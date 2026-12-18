# Retrieval validation for Milestone 1.
# Indexes the sample documents, runs the test questions, measures
# Top-1 / Top-3 / Top-5 accuracy and writes a report.
#
# Run from the backend folder:  python scripts/evaluate_retrieval.py

import json
import shutil
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))   # so "import app..." works from here

from app.core.config import settings                                  # noqa: E402
from app.ingestion.chunker import chunk_pages                         # noqa: E402
from app.ingestion.extractor import SUPPORTED_EXTENSIONS, extract     # noqa: E402
from app.ingestion.vector_store import VectorStore                    # noqa: E402

SAMPLES_DIR = BACKEND_DIR / "data" / "samples"
EVAL_DIR = BACKEND_DIR / "eval"
EVAL_DB = BACKEND_DIR / ".chroma_eval"
KS = (1, 3, 5)


# ---------- 1. Index the sample documents ----------
def ingest_samples(store: VectorStore) -> tuple[int, int]:
    """Each sub-folder of data/samples is one domain. Returns (documents, chunks)."""
    docs = chunks_total = 0
    for domain_dir in sorted(p for p in SAMPLES_DIR.iterdir() if p.is_dir()):
        for file in sorted(domain_dir.iterdir()):
            if file.suffix.lower() not in SUPPORTED_EXTENSIONS:
                continue
            pages = extract(str(file))
            chunks = chunk_pages(
                pages,
                document_id=f"{domain_dir.name}-{file.stem}",
                doc_name=file.name,
                extra_metadata={"domain": domain_dir.name},
            )
            chunks_total += store.add_chunks(chunks)
            docs += 1
    return docs, chunks_total


# ---------- 2. Run the questions ----------
def is_hit(result, question: dict) -> bool:
    chunk = result.chunk
    if chunk.doc_name != question["expected_doc"]:
        return False
    text = chunk.text.lower()
    return any(kw.lower() in text for kw in question["expected_keywords"])


def run_question(store: VectorStore, q: dict) -> dict:
    results = store.search(q["question"], k=max(KS))
    row = {
        "id": q["id"],
        "domain": q["domain"],
        "type": q["type"],
        "question": q["question"],
        "top_score": results[0].score if results else 0.0,
        "top_doc": results[0].chunk.doc_name if results else "-",
        "first_hit_rank": None,
        "rejected": None,
        "weak_chunks": sum(1 for r in results if r.score < settings.min_relevance_score),
    }
    if q["type"] == "unavailable":
        # Correct behaviour: nothing should pass the relevance threshold
        row["rejected"] = row["top_score"] < settings.min_relevance_score
    else:
        for rank, r in enumerate(results, start=1):
            if is_hit(r, q):
                row["first_hit_rank"] = rank
                break
    return row


# ---------- 3. Metrics ----------
def accuracy(rows: list[dict], k: int) -> float:
    answerable = [r for r in rows if r["type"] != "unavailable"]
    if not answerable:
        return 0.0
    hits = sum(1 for r in answerable if r["first_hit_rank"] and r["first_hit_rank"] <= k)
    return hits / len(answerable)


def accuracy_rows(rows: list[dict], key: str) -> list[str]:
    groups = defaultdict(list)
    for r in rows:
        if r["type"] != "unavailable":
            groups[r[key]].append(r)
    lines = []
    for name, items in sorted(groups.items()):
        cells = " | ".join(f"{accuracy(items, k):.0%}" for k in KS)
        lines.append(f"| {name} | {len(items)} | {cells} |")
    return lines


# ---------- 4. Report ----------
def build_report(rows: list[dict], docs: int, chunks: int) -> str:
    answerable = [r for r in rows if r["type"] != "unavailable"]
    unavailable = [r for r in rows if r["type"] == "unavailable"]
    missed = [r for r in answerable if not r["first_hit_rank"]]

    hit_scores = [r["top_score"] for r in answerable if r["first_hit_rank"]]
    miss_scores = [r["top_score"] for r in unavailable]
    rejected = sum(1 for r in unavailable if r["rejected"])

    lines = [
        "# Retrieval Validation Report",
        "",
        f"Generated: {datetime.now():%Y-%m-%d %H:%M}",
        "",
        "## Setup",
        f"- Documents indexed: {docs} (2 domains)",
        f"- Chunks created: {chunks}",
        f"- Embedding model: {settings.embedding_model}",
        f"- Chunk size / overlap: {settings.chunk_size} / {settings.chunk_overlap}",
        f"- Relevance threshold: {settings.min_relevance_score}",
        f"- Questions: {len(answerable)} answerable, {len(unavailable)} unavailable-information",
        "",
        "## Overall accuracy (answerable questions)",
        "| Metric | Accuracy |",
        "|---|---|",
    ]
    for k in KS:
        lines.append(f"| Top-{k} | {accuracy(rows, k):.0%} |")

    lines += [
        "",
        "## Accuracy by query type",
        "| Type | Questions | Top-1 | Top-3 | Top-5 |",
        "|---|---|---|---|---|",
        *accuracy_rows(rows, "type"),
        "",
        "## Accuracy by domain",
        "| Domain | Questions | Top-1 | Top-3 | Top-5 |",
        "|---|---|---|---|---|",
        *accuracy_rows(rows, "domain"),
        "",
        "## Unavailable-information questions",
        f"Correctly rejected (best score below {settings.min_relevance_score}): "
        f"{rejected} of {len(unavailable)}",
        "",
        "| ID | Question | Best score | Rejected |",
        "|---|---|---|---|",
    ]
    for r in unavailable:
        lines.append(f"| {r['id']} | {r['question']} | {r['top_score']:.3f} | {'yes' if r['rejected'] else 'NO'} |")

    lines += [
        "",
        "## Every question",
        "| ID | Type | First correct rank | Best score | Weak chunks in Top-5 |",
        "|---|---|---|---|---|",
    ]
    for r in rows:
        rank = r["first_hit_rank"] if r["first_hit_rank"] else ("n/a" if r["type"] == "unavailable" else "miss")
        lines.append(f"| {r['id']} | {r['type']} | {rank} | {r['top_score']:.3f} | {r['weak_chunks']} |")

    lines += ["", "## Low-relevance results", ""]
    if missed:
        lines.append("Answerable questions with no correct chunk in the Top-5:")
        lines += [f"- {r['id']}: {r['question']} (best doc: {r['top_doc']}, score {r['top_score']:.3f})" for r in missed]
    else:
        lines.append("Every answerable question found a correct chunk in the Top-5.")
    lines.append("")
    lines.append(f"Chunks scoring below {settings.min_relevance_score} across all questions: "
                 f"{sum(r['weak_chunks'] for r in rows)} (these would be filtered out by the Retrieval Agent).")

    lines += ["", "## Threshold guidance"]
    if hit_scores and miss_scores:
        lowest_good, highest_bad = min(hit_scores), max(miss_scores)
        lines.append(f"- Lowest best-score of a correctly answered question: {lowest_good:.3f}")
        lines.append(f"- Highest best-score of an unavailable question: {highest_bad:.3f}")
        if highest_bad < lowest_good:
            lines.append(f"- The scores are separable. A threshold near {(lowest_good + highest_bad) / 2:.2f} fits this data.")
        else:
            lines.append("- The scores overlap, so one threshold cannot separate every case. "
                         "See the improvements below.")

    lines += [
        "",
        "## Limitations (edit after reviewing the numbers)",
        "- Small test set (about 20 questions), so results are indicative, not final.",
        "- Hit check uses keywords, which can mark a correct paraphrase as a miss.",
        "- Comparative questions need information from more than one chunk.",
        "- Sample documents are short and clean. Real documents will be harder.",
        "",
        "## Proposed improvements for Milestone 2",
        "- Retrieve more chunks for comparative queries (higher Top-K).",
        "- Tune chunk size and overlap and re-run this script to compare.",
        "- Add keyword (hybrid) search for exact terms such as codes and numbers.",
        "- Add re-ranking of the Top-K chunks.",
        "- Let the Query Understanding Agent rewrite vague queries before searching.",
        "- Tune the relevance threshold using the scores above.",
    ]
    return "\n".join(lines) + "\n"


# ---------- 5. Main ----------
def main() -> None:
    questions = json.loads((EVAL_DIR / "test_questions.json").read_text(encoding="utf-8"))

    shutil.rmtree(EVAL_DB, ignore_errors=True)         # start from a clean test database
    store = VectorStore(persist_dir=str(EVAL_DB), collection_name="eval_kb")

    docs, chunks = ingest_samples(store)
    print(f"Indexed {docs} documents ({chunks} chunks)")

    rows = [run_question(store, q) for q in questions]

    report = build_report(rows, docs, chunks)
    report_path = EVAL_DIR / "retrieval_report.md"
    report_path.write_text(report, encoding="utf-8")

    print()
    for k in KS:
        print(f"Top-{k} accuracy: {accuracy(rows, k):.0%}")
    print()
    for r in rows:
        if r["type"] == "unavailable":
            result = "rejected" if r["rejected"] else "NOT rejected"
        else:
            result = f"hit at rank {r['first_hit_rank']}" if r["first_hit_rank"] else "MISS"
        print(f"{r['id']:7} {r['type']:12} best score {r['top_score']:.3f}  {result}")
    print(f"\nFull report written to: {report_path}")


if __name__ == "__main__":
    main()