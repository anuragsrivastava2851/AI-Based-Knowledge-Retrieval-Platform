"""End-to-end evaluation through the running API.

Usage (server must be running):
    python -m scripts.e2e_eval --label before --upload
    python -m scripts.e2e_eval --label after
    python -m scripts.e2e_eval --compare before after
"""
import argparse
import json
import statistics
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS = ROOT / "eval" / "e2e_questions.json"
RESULTS_DIR = ROOT / "eval" / "results"


# ---------------- API helpers ----------------
def upload_documents(base: str, docs: list[dict]) -> None:
    for d in docs:
        path = ROOT / d["path"]
        with open(path, "rb") as f:
            r = requests.post(f"{base}/api/documents/upload",
                              files={"file": (path.name, f)}, data={"domain": d["domain"]}, timeout=300)
        print(f"  upload {path.name} [{d['domain']}] -> HTTP {r.status_code}")


def chat(base: str, sid: str | None, message: str, domain: str | None) -> tuple[dict, float]:
    started = time.perf_counter()
    r = requests.post(f"{base}/api/chat", timeout=120,
                      json={"session_id": sid, "message": message, "domain": domain})
    r.raise_for_status()
    return r.json(), (time.perf_counter() - started) * 1000


# ---------------- checks ----------------
def facts_present(answer: str | None, facts: list[str]) -> bool:
    text = (answer or "").lower()
    return all(f.lower() in text for f in facts)


def transparency_ok(data: dict) -> bool:
    """Every source must carry a citation, text, a document name and a score in [0, 1]."""
    t = data.get("transparency")
    if not t:
        return False
    for s in t.get("sources", []):
        if not (s.get("citation") and s.get("text") and s.get("doc_name")
                and 0.0 <= s.get("score", -1) <= 1.0):
            return False
    if data.get("status") == "answered" and not t.get("sources"):
        return False
    return t.get("confidence_level") in {"high", "medium", "low", "none"}


# ---------------- test groups ----------------
def run_single(base, cases):
    out = []
    for c in cases:
        data, ms = chat(base, None, c["question"], c["domain"])
        t = data.get("transparency") or {}
        sources = t.get("sources", [])
        names = [s["doc_name"] for s in sources]
        if c["type"] == "unavailable":
            ok = data["status"] == "no_answer" or t.get("confidence_level") in ("low", "none")
            out.append({"id": c["id"], "group": "unavailable", "pass": ok, "latency_ms": ms,
                        "transparency_ok": transparency_ok(data)})
            continue
        out.append({
            "id": c["id"], "group": c["type"], "latency_ms": ms,
            "top1": bool(names) and names[0] == c["expected_doc"],
            "top3": c["expected_doc"] in names[:3],
            "top5": c["expected_doc"] in names[:5],
            "grounded": facts_present(data.get("answer"), c["expected_facts"]),
            "route_ok": t.get("query_type") == c["type"],
            "confidence": t.get("confidence_score", 0.0),
            "transparency_ok": transparency_ok(data),
        })
    return out


def run_clarification(base, cases):
    out = []
    for c in cases:
        data, ms = chat(base, None, c["message"], c["domain"])
        asked = data["status"] == "clarification"
        ok = asked == c["expect_clarification"]
        if asked and ok and c.get("reply"):
            data, ms2 = chat(base, data["session_id"], c["reply"], c["domain"])
            ms += ms2
            ok = data["status"] == "answered" and facts_present(data.get("answer"), c["expected_facts"])
        elif not asked and ok:
            ok = facts_present(data.get("answer"), c["expected_facts"])
        out.append({"id": c["id"], "group": "clarification", "pass": ok, "latency_ms": ms,
                    "unnecessary": asked and not c["expect_clarification"]})
    return out


def run_multipart(base, cases):
    out = []
    for c in cases:
        data, ms = chat(base, None, c["message"], c["domain"])
        subs = (data.get("transparency") or {}).get("sub_queries", [])
        out.append({"id": c["id"], "group": "multipart", "latency_ms": ms,
                    "pass": facts_present(data.get("answer"), c["expected_facts"]) and len(subs) >= 2})
    return out


def run_conversations(base, cases):
    out = []
    for c in cases:
        sid, ok, total_ms = None, True, 0.0
        for turn in c["turns"]:
            data, ms = chat(base, sid, turn["message"], c["domain"])
            sid, total_ms = data["session_id"], total_ms + ms
            if data["status"] != "answered" or not facts_present(data.get("answer"), turn["expected_facts"]):
                ok = False
        out.append({"id": c["id"], "group": "memory", "pass": ok, "latency_ms": total_ms})
    return out


def run_domain_switch(base, cases):
    out = []
    for c in cases:
        first, second = c["first"], c["second"]
        data, _ = chat(base, None, first["message"], first["domain"])
        data, ms = chat(base, data["session_id"], second["message"], second["domain"])
        leaked = any(f.lower() in (data.get("answer") or "").lower() for f in second["forbidden_facts"])
        out.append({"id": c["id"], "group": "domain_switch", "pass": not leaked, "latency_ms": ms})
    return out


# ---------------- metrics ----------------
def rate(rows, key):
    rows = [r for r in rows if key in r]
    return round(sum(bool(r[key]) for r in rows) / len(rows), 3) if rows else None


def metrics(all_rows: list[dict]) -> dict:
    retrieval = [r for r in all_rows if "top1" in r]
    lat = [r["latency_ms"] for r in all_rows]
    by_group = lambda g: [r for r in all_rows if r["group"] == g]
    return {
        "cases": len(all_rows),
        "retrieval_top1": rate(retrieval, "top1"),
        "retrieval_top3": rate(retrieval, "top3"),
        "retrieval_top5": rate(retrieval, "top5"),
        "answer_grounding": rate(retrieval, "grounded"),
        "routing_accuracy": rate(retrieval, "route_ok"),
        "unavailable_handling": rate(by_group("unavailable"), "pass"),
        "clarification_accuracy": rate(by_group("clarification"), "pass"),
        "unnecessary_clarifications": sum(r.get("unnecessary", False) for r in by_group("clarification")),
        "multipart_accuracy": rate(by_group("multipart"), "pass"),
        "memory_consistency": rate(by_group("memory"), "pass"),
        "domain_isolation": rate(by_group("domain_switch"), "pass"),
        "transparency_valid": rate([r for r in all_rows if "transparency_ok" in r], "transparency_ok"),
        "avg_confidence": round(statistics.mean(r["confidence"] for r in retrieval), 3) if retrieval else None,
        "avg_latency_ms": round(statistics.mean(lat), 1) if lat else None,
        "p95_latency_ms": round(sorted(lat)[int(0.95 * (len(lat) - 1))], 1) if lat else None,
    }


def save(label: str, rows: list[dict], m: dict) -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / f"e2e_{label}.json").write_text(
        json.dumps({"metrics": m, "cases": rows}, indent=2), encoding="utf-8")
    lines = [f"# End-to-end evaluation: {label}", "", "| Metric | Value |", "|---|---|"]
    lines += [f"| {k} | {v} |" for k, v in m.items()]
    failed = [r["id"] for r in rows if r.get("pass") is False or r.get("grounded") is False
              or r.get("top3") is False]
    lines += ["", f"Cases needing attention: {', '.join(failed) if failed else 'none'}"]
    (RESULTS_DIR / f"e2e_{label}.md").write_text("\n".join(lines), encoding="utf-8")


def compare(a: str, b: str) -> None:
    ma = json.loads((RESULTS_DIR / f"e2e_{a}.json").read_text())["metrics"]
    mb = json.loads((RESULTS_DIR / f"e2e_{b}.json").read_text())["metrics"]
    print(f"{'metric':32}{a:>12}{b:>12}")
    for k in ma:
        print(f"{k:32}{str(ma[k]):>12}{str(mb[k]):>12}")


# ---------------- main ----------------
def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--base", default="http://localhost:8000")
    p.add_argument("--label", default="run")
    p.add_argument("--upload", action="store_true", help="upload the sample documents first")
    p.add_argument("--compare", nargs=2, metavar=("BEFORE", "AFTER"))
    args = p.parse_args()

    if args.compare:
        compare(*args.compare)
        return

    spec = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    if args.upload:
        print("Uploading documents...")
        upload_documents(args.base, spec["documents"])

    rows: list[dict] = []
    for name, fn in [("single", run_single), ("clarification", run_clarification),
                     ("multipart", run_multipart), ("conversations", run_conversations),
                     ("domain_switch", run_domain_switch)]:
        print(f"Running {name}...")
        rows += fn(args.base, spec.get(name, []))

    m = metrics(rows)
    save(args.label, rows, m)
    print(json.dumps(m, indent=2))
    print(f"\nSaved eval/results/e2e_{args.label}.md and .json")


if __name__ == "__main__":
    main()