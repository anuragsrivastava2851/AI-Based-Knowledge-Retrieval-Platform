# Splits extracted text into overlapping chunks and attaches
# metadata (document name, page number, chunk index).

from typing import Optional

from app.core.config import settings
from app.core.logging import get_logger
from app.ingestion.extractor import ExtractedPage
from app.schemas import Chunk

logger = get_logger(__name__)

# Preferred places to cut, best first
_SEPARATORS = ["\n\n", "\n", ". ", " "]


def split_text(
    text: str,
    chunk_size: Optional[int] = None,
    overlap: Optional[int] = None,
) -> list[str]:
    """Split text into overlapping pieces of at most chunk_size characters."""
    chunk_size = chunk_size or settings.chunk_size
    overlap = settings.chunk_overlap if overlap is None else overlap

    if overlap >= chunk_size:
        raise ValueError("chunk_overlap must be smaller than chunk_size")

    text = text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    pieces: list[str] = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        # If we are not at the end, try to cut at a natural boundary
        if end < len(text):
            window_start = start + int(chunk_size * 0.7)   # only look in the last 30%
            for sep in _SEPARATORS:
                idx = text.rfind(sep, window_start, end)
                if idx != -1:
                    end = idx + len(sep)
                    break

        piece = text[start:end].strip()
        if piece:
            pieces.append(piece)

        if end >= len(text):
            break

        # Next chunk starts 'overlap' characters back (always move forward)
        next_start = max(end - overlap, start + 1)

        # Avoid starting in the middle of a word
        if not text[next_start - 1].isspace():
            space = text.find(" ", next_start, end)
            if space != -1:
                next_start = space + 1

        start = next_start

    return pieces


def chunk_pages(
    pages: list[ExtractedPage],
    document_id: str,
    doc_name: str,
    extra_metadata: Optional[dict] = None,
) -> list[Chunk]:
    """Turn extracted pages into Chunk objects with metadata."""
    chunks: list[Chunk] = []
    index = 0

    for page in pages:
        for piece in split_text(page.text):
            chunks.append(
                Chunk(
                    document_id=document_id,
                    doc_name=doc_name,
                    page=page.page,
                    chunk_index=index,
                    text=piece,
                    metadata=dict(extra_metadata or {}),
                )
            )
            index += 1

    logger.info("Created %d chunk(s) from %s", len(chunks), doc_name)
    return chunks