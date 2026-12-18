# Run from the backend folder:  python scripts/run_demo.py

import sys
from pathlib import Path
from uuid import uuid4

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.ingestion.extractor import SUPPORTED_EXTENSIONS      # noqa: E402
from app.ingestion.pipeline import ingest_file                # noqa: E402
from app.ingestion.vector_store import get_vector_store       # noqa: E402
from app.orchestrator import resolve_query                    # noqa: E402
from app.schemas import QueryRequest                          # noqa: E402

SAMPLES_DIR = BACKEND_DIR / "data" / "samples"

QUESTIONS = [
    "How many days of annual leave do employees get?",                  # factual (hr)
    "How do I submit an expense claim?",                                # procedural (hr)
    "What is the difference between maternity and paternity leave?",    # comparative (hr)
    "What is the company stock option vesting schedule?",               # unavailable (hr)
    "What is a tuple in Python?",                                       # factual (python)
    "How do I create and activate a virtual environment on Windows?",   # procedural (python)
    "How is a set different from a dictionary?",                        # comparative (python)
    "How do I deploy a Django app to AWS?",                             # unavailable (python)
    "Tell me about it",                                                 # ambiguous
]


def ingest_if_empty() -> None:
    if get_vector_store().count() > 0:
        print(f"Knowledge base already has {get_vector_store().count()} chunks. Skipping ingestion.\n")
        return
    for domain_dir in sorted(p for p in SAMPLES_DIR.iterdir() if p.is_dir()):
        for file in sorted(domain_dir.iterdir()):
            if file.suffix.lower() in SUPPORTED_EXTENSIONS:
                ingest_file(str(file), file.name, domain_dir.name, uuid4().hex)
    print(f"Indexed {get_vector_store().count()} chunks.\n")


def main() -> None:
    ingest_if_empty()
    for q in QUESTIONS:
        r = resolve_query(QueryRequest(query=q))
        print("=" * 70)
        print(f"Q: {q}")
        print(f"Type: {r.query_type.value} | Confidence: {r.confidence_level.value} ({r.confidence_score})")
        print(f"A: {r.answer}")
        for s in r.sources:
            page = f", page {s.page}" if s.page is not None else ""
            print(f"   source: {s.doc_name}{page} (score {s.score})")


if __name__ == "__main__":
    main()