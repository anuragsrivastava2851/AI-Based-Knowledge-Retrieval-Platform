"""Build the before/after optimization report.

Usage:
    python -m scripts.optimization_report --before before --after after
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "eval" / "results"
CHANGES = ROOT / "eval" / "optimization_changes.json"

LOWER_IS_BETTER = {"unnecessary_clarifications", "avg_latency_ms", "p95_latency_ms"}
SKIP = {"cases"}


def load(label: str) -> dict:
    return json.loads((RESULTS / f"e2e_{label}.json").read_text(encoding="utf-8"))["metrics"]


def verdict(name: str, before, after) -> str:
    if before is None or after is None or before == after:
        return "same"
    better = after < before if name in LOWER_IS_BETTER else after > before
    return "improved" if better else "regressed"


def fmt_delta(before, after) -> str:
    if before is None or after is None:
        return "n/a"
    return f"{after - before:+.3f}"


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--before", default="before")
    p.add_argument("--after", default="after")
    args = p.parse_args()

    b, a = load(args.before), load(args.after)
    lines = ["# Optimization report: before vs after", "",
             "## Metrics", "",
             f"| Metric | {args.before} | {args.after} | Change | Result |", "|---|---|---|---|---|"]
    regressions = []
    for name in b:
        if name in SKIP:
            continue
        v = verdict(name, b[name], a.get(name))
        if v == "regressed":
            regressions.append(name)
        lines.append(f"| {name} | {b[name]} | {a.get(name)} | {fmt_delta(b[name], a.get(name))} | {v} |")

    lines += ["", "## Changes made", ""]
    if CHANGES.exists():
        changes = json.loads(CHANGES.read_text(encoding="utf-8")).get("changes", [])
        lines += ["| Component | Parameter | Before | After | Reason |", "|---|---|---|---|---|"]
        lines += [f"| {c['component']} | {c['parameter']} | {c['before']} | {c['after']} | {c['reason']} |"
                  for c in changes]
    else:
        lines.append("No change log found (eval/optimization_changes.json).")

    lines += ["", "## Regression check", "",
              ("No metric regressed." if not regressions
               else "Metrics that got worse and need investigation: " + ", ".join(regressions))]

    out = RESULTS / "optimization_report.md"
    out.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))
    print(f"\nSaved {out}")


if __name__ == "__main__":
    main()