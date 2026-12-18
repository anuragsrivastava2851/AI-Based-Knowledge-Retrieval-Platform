from pathlib import Path

from app.core.logging import get_logger
from app.ingestion import registry
from app.ingestion.chunker import chunk_pages
from app.ingestion.extractor import extract
from app.ingestion.vector_store import get_vector_store
from app.schemas import DocumentRecord

logger = get_logger(__name__)


def ingest_file(
    file_path: str,
    original_name: str,
    domain: str,
    document_id: str,
) -> DocumentRecord:
    pages = extract(file_path)                                   # 1. read text
    chunks = chunk_pages(                                        # 2. split
        pages,
        document_id=document_id,
        doc_name=original_name,
        extra_metadata={"domain": domain},
    )
    get_vector_store().add_chunks(chunks)                        # 3. embed + store

    record = DocumentRecord(                                     # 4. remember it
        document_id=document_id,
        filename=original_name,
        file_type=Path(original_name).suffix.lower().lstrip("."),
        domain=domain,
        num_chunks=len(chunks),
    )
    registry.add(record)
    logger.info("Ingested %s (%d chunks, domain=%s)", original_name, len(chunks), domain)
    return record