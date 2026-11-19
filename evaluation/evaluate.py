"""M1.3 + M1.4: ingest the sample data, then measure retrieval accuracy.

Usage (from the repo root, with the backend dependencies installed):
    python evaluation/evaluate.py
    python evaluation/evaluate.py --threshold 0.30 --low 0.40

What it does
  1. Ingests every PDF/DOCX/TXT/CSV under data/ into a fresh ChromaDB index
     (same code path as the API) and prints chunk counts per file  -> M1.3 evidence
  2. Runs every query in test_queries.json and measures Top-1/3/5 accuracy
  3. Lists low-relevance results and unavailable queries that scored too high
  4. Writes evaluation/results.json and evaluation/results.md  -> M1.4 evidence

A retrieved chunk counts as CORRECT when it comes from the expected file AND
contains the answer keyword listed for that query (strict, chunk-level check).
"""
import argparse
import json
import os
import shutil
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))

# Use a throw-away index so the evaluation never touches the app's database.
EVAL_DB = os.path.join(HERE, ".chroma_eval")
shutil.rmtree(EVAL_DB, ignore_errors=True)
os.environ["CHROMA_DIR"] = EVAL_DB

import vectorstore as vs                      # noqa: E402  (after env is set)
from ingestion import make_chunks             # noqa: E402

EXTS = {".pdf": "pdf", ".docx": "docx", ".txt": "txt", ".csv": "csv"}


def ingest_all(data_dir):
    report = []
    for dirpath, _, files in os.walk(data_dir):
        for name in sorted(files):
            ext = EXTS.get(os.path.splitext(name)[1].lower())
            if not ext:
                continue
            path = os.path.join(dirpath, name)
            doc_id = name.replace(".", "_")
            chunks = make_chunks(path, ext, doc_id, name)
            vs.add_chunks(chunks)
            domain = os.path.basename(dirpath)
            report.append({"file": name, "domain": domain, "format": ext,
                           "chunks": len(chunks),
                           "status": "Indexed" if chunks else "FAILED"})
    return sorted(report, key=lambda r: (r["domain"], r["file"]))


def first_correct_rank(results, expected_file, keyword):
    for i, r in enumerate(results, start=1):
        if r["filename"] == expected_file and keyword.lower() in r["text"].lower():
            return i, r["score"]
    return None, None


def pct(n, d):
    return f"{100 * n / d:.1f}%" if d else "n/a"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--threshold", type=float, default=0.30,
                    help="top score below this = 'not in knowledge base'")
    ap.add_argument("--low", type=float, default=0.40,
                    help="correct chunk scoring below this is flagged low-relevance")
    ap.add_argument("--k", type=int, default=5)
    args = ap.parse_args()

    ingest = ingest_all(os.path.join(ROOT, "data"))
    print("\nINGESTION")
    for r in ingest:
        print(f"  {r['domain']:<16} {r['file']:<26} {r['format']:<5} "
              f"{r['chunks']:>3} chunks  {r['status']}")

    queries = json.load(open(os.path.join(HERE, "test_queries.json"), encoding="utf-8"))
    by_type = defaultdict(lambda: {"n": 0, "t1": 0, "t3": 0, "t5": 0, "rej": 0})
    rows, low, false_accept = [], [], []

    for q in queries:
        res = vs.search(q["query"], k=args.k)
        top_score = res[0]["score"] if res else 0.0
        s = by_type[q["type"]]
        s["n"] += 1
        row = {"id": q["id"], "type": q["type"], "query": q["query"],
               "expected_file": q["expected_file"], "top_file": res[0]["filename"] if res else None,
               "top_score": top_score}

        if q["type"] == "unavailable":
            rejected = top_score < args.threshold
            s["rej"] += rejected
            row.update(rank=None, correct_score=None, ok=rejected)
            if not rejected:
                false_accept.append(row)
        else:
            rank, score = first_correct_rank(res, q["expected_file"], q["answer_keyword"])
            s["t1"] += rank == 1
            s["t3"] += rank is not None and rank <= 3
            s["t5"] += rank is not None and rank <= 5
            row.update(rank=rank, correct_score=score, ok=rank == 1)
            if rank is None or score < args.low:
                low.append(row)
        rows.append(row)

    ans = [t for t in by_type if t != "unavailable"]
    tot = {k: sum(by_type[t][k] for t in ans) for k in ("n", "t1", "t3", "t5")}
    un = by_type.get("unavailable", {"n": 0, "rej": 0})

    # ---------- console + markdown report
    md = ["# Retrieval Evaluation Results", "",
          f"Embedding model: all-MiniLM-L6-v2 | Chunk size/overlap: see backend/config.py | "
          f"K = {args.k} | not-found threshold = {args.threshold} | low-relevance < {args.low}", "",
          "## Ingestion (M1.3)", "",
          "| Domain | File | Format | Chunks | Status |", "|---|---|---|---|---|"]
    md += [f"| {r['domain']} | {r['file']} | {r['format']} | {r['chunks']} | {r['status']} |"
           for r in ingest]
    md += ["", "## Retrieval accuracy (M1.4)", "",
           "| Query type | Queries | Top-1 | Top-3 | Top-5 |", "|---|---|---|---|---|"]
    for t in ("factual", "procedural", "comparative"):
        if t in by_type:
            s = by_type[t]
            md.append(f"| {t.title()} | {s['n']} | {pct(s['t1'], s['n'])} | "
                      f"{pct(s['t3'], s['n'])} | {pct(s['t5'], s['n'])} |")
    md.append(f"| **Overall (answerable)** | {tot['n']} | {pct(tot['t1'], tot['n'])} | "
              f"{pct(tot['t3'], tot['n'])} | {pct(tot['t5'], tot['n'])} |")
    md.append(f"| Unavailable: correctly rejected | {un['n']} | {pct(un['rej'], un['n'])} | n/a | n/a |")

    md += ["", "## Low-relevance or missed results", ""]
    if low:
        md += ["| # | Type | Query | Expected | Rank of correct chunk | Score of correct chunk | Top result |",
               "|---|---|---|---|---|---|---|"]
        for r in low:
            md.append(f"| {r['id']} | {r['type']} | {r['query']} | {r['expected_file']} | "
                      f"{r['rank'] or 'not in top ' + str(args.k)} | "
                      f"{r['correct_score'] if r['correct_score'] is not None else '-'} | "
                      f"{r['top_file']} ({r['top_score']}) |")
    else:
        md.append("None.")

    md += ["", "## Unavailable queries wrongly accepted (score >= threshold)", ""]
    if false_accept:
        md += ["| # | Query | Top result | Top score |", "|---|---|---|---|"]
        md += [f"| {r['id']} | {r['query']} | {r['top_file']} | {r['top_score']} |"
               for r in false_accept]
    else:
        md.append("None.")

    md += ["", "## All queries", "",
           "| # | Type | Query | Expected | Rank | Top score | OK |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        md.append(f"| {r['id']} | {r['type']} | {r['query']} | {r['expected_file'] or '-'} | "
                  f"{r['rank'] or '-'} | {r['top_score']} | {'yes' if r['ok'] else 'no'} |")

    report = "\n".join(md) + "\n"
    open(os.path.join(HERE, "results.md"), "w", encoding="utf-8").write(report)
    json.dump({"ingestion": ingest, "rows": rows, "threshold": args.threshold},
              open(os.path.join(HERE, "results.json"), "w"), indent=2)

    print("\nRETRIEVAL ACCURACY")
    for t in ("factual", "procedural", "comparative"):
        if t in by_type:
            s = by_type[t]
            print(f"  {t:<12} n={s['n']:<3} Top-1 {pct(s['t1'], s['n']):>6}  "
                  f"Top-3 {pct(s['t3'], s['n']):>6}  Top-5 {pct(s['t5'], s['n']):>6}")
    print(f"  {'OVERALL':<12} n={tot['n']:<3} Top-1 {pct(tot['t1'], tot['n']):>6}  "
          f"Top-3 {pct(tot['t3'], tot['n']):>6}  Top-5 {pct(tot['t5'], tot['n']):>6}")
    print(f"  unavailable  n={un['n']:<3} correctly rejected {pct(un['rej'], un['n'])}")
    print(f"\n  low-relevance/missed: {len(low)}   wrongly accepted: {len(false_accept)}")
    print("\nWrote evaluation/results.md and evaluation/results.json")


if __name__ == "__main__":
    main()
