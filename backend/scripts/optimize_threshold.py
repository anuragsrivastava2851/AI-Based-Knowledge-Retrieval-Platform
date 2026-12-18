"""Sweep the retrieval score threshold using the running API.

Usage (server running, documents already indexed):
    python -m scripts.optimize_threshold
"""
import argparse
import json
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS = ROOT / "eval" / "e2e_questions.json"
OUT_DIR = ROOT / "eval" / "results"


def fetch_scored_sources(base: str, question: str, domain: str | None, top_k: int) -> list[dict]:
    r = requests.post(f"{base}/api/query", timeout=120,
                      json={"query": question, "top_k": top_k, "domain": domain})
    r.raise_for_status()
    sources = r.json().get("sources", [])
    return sorted(sources, key=lambda s: s["score"], reverse=True)


def evaluate(threshold: float, cases: list[dict]) -> dict:
    answerable = [c for c in cases if c["expected_doc"]]
    unavailable = [c for c in cases if not c["expected_doc"]]

    def kept(c):
        return [s for s in c["sources"] if s["score"] >= threshold]

    top1 = sum(bool(kept(c)) and kept(c)[0]["doc_name"] == c["expected_doc"] for c in answerable)
    top3 = sum(c["expected_doc"] in [s["doc_name"] for s in kept(c)[:3]] for c in answerable)
    rejected = sum(not kept(c) for c in unavailable)

    r1 = top1 / len(answerable) if answerable else 0.0
    r3 = top3 / len(answerable) if answerable else 0.0
    rej = rejected / len(unavailable) if unavailable else 1.0
    return {
        "threshold": round(threshold, 2),
        "top1": round(r1, 3), "top3": round(r3, 3),
        "unavailable_rejected": round(rej, 3),
        "balanced_score": round((r3 + rej) / 2, 3),      # answer what exists, refuse what doesn't
    }


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--base", default="http://localhost:8000")
    p.add_argument("--top-k", type=int, default=10)
    p.add_argument("--start", type=float, default=0.10)
    p.add_argument("--stop", type=float, default=0.80)
    p.add_argument("--step", type=float, default=0.05)
    args = p.parse_args()

    spec = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    cases = []
    for c in spec["single"]:
        sources = fetch_scored_sources(args.base, c["question"], c["domain"], args.top_k)
        cases.append({"expected_doc": c["expected_doc"], "sources": sources})
        print(f"  {c['id']}: {len(sources)} sources")

    results, t = [], args.start
    while t <= args.stop + 1e-9:
        results.append(evaluate(t, cases))
        t += args.step

    best = max(results, key=lambda r: (r["balanced_score"], -r["threshold"]))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "threshold_sweep.json").write_text(
        json.dumps({"best": best, "results": results}, indent=2), encoding="utf-8")

    lines = ["# Retrieval threshold sweep", "",
             "| Threshold | Top-1 | Top-3 | Unavailable rejected | Balanced |", "|---|---|---|---|---|"]
    for r in results:
        mark = " **<- best**" if r is best else ""
        lines.append(f"| {r['threshold']} | {r['top1']} | {r['top3']} | "
                     f"{r['unavailable_rejected']} | {r['balanced_score']}{mark} |")
    lines += ["", f"Recommended threshold: **{best['threshold']}**",
              "", "Note: the API already drops chunks below the current threshold, so values below "
                 "it cannot be measured. To test lower values, lower the threshold in your config first."]
    (OUT_DIR / "threshold_sweep.md").write_text("\n".join(lines), encoding="utf-8")

    print(f"\nBest threshold: {best['threshold']} (balanced score {best['balanced_score']})")
    print("Saved eval/results/threshold_sweep.md")


if __name__ == "__main__":
    main()