"""GET /api/evaluation/summary reads the files saved by scripts/e2e_eval.py.
POST /api/evaluation/run starts that script in the background; GET /status reports progress."""
import json
import subprocess
import sys
import threading
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter

router = APIRouter(prefix="/api/evaluation", tags=["evaluation"])

ROOT = Path(__file__).resolve().parents[2]          # backend/
RESULTS_DIR = ROOT / "eval" / "results"
QUESTIONS = ROOT / "eval" / "e2e_questions.json"
RUN_TIMEOUT_S = 40 * 60

# key in e2e_<label>.json -> (display name, description)
SCORES = {
    "retrieval_top1": ("Retrieval Top-1", "Right document ranked first"),
    "retrieval_top3": ("Retrieval Top-3", "Right document in the first three"),
    "retrieval_top5": ("Retrieval Top-5", "Right document in the first five"),
    "answer_grounding": ("Answer grounding", "Answers contain the expected facts"),
    "routing_accuracy": ("Routing accuracy", "Question type classified correctly"),
    "unavailable_handling": ("Unavailable info", "Says so when documents lack the answer"),
    "clarification_accuracy": ("Clarification", "Asks only when it should"),
    "multipart_accuracy": ("Multi-part questions", "Every part answered"),
    "memory_consistency": ("Conversation memory", "Follow-ups resolved correctly"),
    "domain_isolation": ("Domain isolation", "No facts leak between domains"),
    "transparency_valid": ("Transparency", "Sources carry citation, text and score"),
}
# key -> (name, unit, higher_is_better)
COMPARE = {
    **{k: (v[0], "percent", True) for k, v in SCORES.items()},
    "unnecessary_clarifications": ("Unnecessary clarifications", "count", False),
    "avg_latency_ms": ("Average latency", "ms", False),
    "p95_latency_ms": ("Slowest 5% latency", "ms", False),
}


def _load(label: str) -> Optional[dict]:
    path = RESULTS_DIR / f"e2e_{label}.json"
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    data["_mtime"] = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc).isoformat()
    return data


def _domain_map() -> dict[str, str]:
    """The saved cases have no domain, so look it up by id in the question file."""
    try:
        spec = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    out: dict[str, str] = {}
    for group in ("single", "clarification", "multipart", "conversations"):
        for case in spec.get(group, []):
            if case.get("id") and case.get("domain"):
                out[case["id"]] = case["domain"]
    return out


def _correct(row: dict) -> bool:
    if "pass" in row:
        return bool(row["pass"])
    return bool(row.get("grounded")) and bool(row.get("top3"))


def _by_domain(cases: list[dict], domains: dict[str, str]) -> dict[str, float]:
    tally: dict[str, list[bool]] = {}
    for row in cases:
        domain = domains.get(row.get("id", ""))
        if domain:
            tally.setdefault(domain, []).append(_correct(row))
    return {d: round(sum(v) / len(v), 3) for d, v in tally.items()}


@router.get("/summary")
def summary(before: str = "before", after: str = "after"):
    new, old = _load(after), _load(before)
    if new is None and old is not None:        # only one run exists: show it as the latest
        new, old = old, None
        after = before
    if new is None:
        return {
            "run": {"dataset": "e2e_questions.json", "questions": 0, "evaluated_at": "",
                    "before_label": before.capitalize(), "after_label": after.capitalize()},
            "metrics": [], "comparisons": [], "by_domain": [],
        }

    nm, om = new["metrics"], (old["metrics"] if old else {})

    metrics = []
    for key, (name, desc) in SCORES.items():
        if nm.get(key) is None:
            continue
        metrics.append({"key": key, "name": name, "description": desc,
                        "score": nm[key], "previous": om.get(key) or 0})

    comparisons = []
    if old:
        for key, (name, unit, higher) in COMPARE.items():
            if nm.get(key) is None or om.get(key) is None:
                continue
            comparisons.append({"name": name, "before": om[key], "after": nm[key],
                                "unit": unit, "higher_is_better": higher})

    domains = _domain_map()
    after_d = _by_domain(new["cases"], domains)
    before_d = _by_domain(old["cases"], domains) if old else after_d
    by_domain = [{"domain": d, "before": before_d.get(d, 0), "after": s}
                 for d, s in sorted(after_d.items())]

    return {
        "run": {"dataset": "e2e_questions.json", "questions": nm.get("cases", len(new["cases"])),
                "evaluated_at": new["_mtime"],
                "before_label": before.capitalize(), "after_label": after.capitalize()},
        "metrics": metrics,
        "comparisons": comparisons,
        "by_domain": by_domain,
    }


# ---------- run the evaluation from the website ----------
_lock = threading.Lock()
_state: dict = {"status": "idle", "label": None, "message": "", "started_at": None,
                "finished_at": None, "log": []}


def _snapshot() -> dict:
    with _lock:
        return {**_state, "log": list(_state["log"])}


def _set(**changes) -> None:
    with _lock:
        _state.update(changes)


def _worker(label: str) -> None:
    cmd = [sys.executable, "-u", "-m", "scripts.e2e_eval", "--label", label]
    if label == "before":
        cmd.append("--upload")                 # first run also uploads the sample documents
    tail: deque = deque(maxlen=15)
    try:
        proc = subprocess.Popen(
            cmd, cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            text=True, encoding="utf-8", errors="replace",
        )
        timer = threading.Timer(RUN_TIMEOUT_S, proc.kill)
        timer.start()
        try:
            for line in proc.stdout:           # type: ignore[union-attr]
                line = line.rstrip()
                if line:
                    tail.append(line)
                    _set(log=list(tail))
            code = proc.wait()
        finally:
            timer.cancel()
        ok = code == 0 and (RESULTS_DIR / f"e2e_{label}.json").exists()
        _set(status="done" if ok else "error",
             message="" if ok else "The evaluation script stopped with an error. The last lines are below.",
             finished_at=datetime.now(timezone.utc).isoformat(), log=list(tail))
    except Exception as exc:                   # could not even start the script
        _set(status="error", message=f"Could not start the evaluation: {exc}",
             finished_at=datetime.now(timezone.utc).isoformat())


@router.post("/run")
def run_evaluation():
    """First run is saved as 'before', every later run as 'after' so the page can compare them."""
    with _lock:
        if _state["status"] == "running":
            return {**_state, "log": list(_state["log"])}
        label = "before" if not (RESULTS_DIR / "e2e_before.json").exists() else "after"
        _state.update(status="running", label=label, message="",
                      started_at=datetime.now(timezone.utc).isoformat(),
                      finished_at=None, log=[])
    threading.Thread(target=_worker, args=(label,), daemon=True).start()
    return _snapshot()


@router.get("/status")
def run_status():
    return _snapshot()