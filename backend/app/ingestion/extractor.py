# Reads PDF, DOCX, TXT and CSV files and returns clean text,
# page by page (we keep page numbers for source citations later).

import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import pandas as pd
from docx import Document
from pypdf import PdfReader

from app.core.logging import get_logger

logger = get_logger(__name__)

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".csv"}


# ---------- Custom errors ----------
class UnsupportedFileTypeError(Exception):
    """Raised when the file type is not PDF, DOCX, TXT or CSV."""


class ExtractionError(Exception):
    """Raised when a file cannot be read or has no text."""


# ---------- Output container ----------
@dataclass
class ExtractedPage:
    page: Optional[int]   # page number (None for TXT / DOCX / CSV)
    text: str


# ---------- Cleaning ----------
def clean_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)                 # unify odd characters
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", text)   # remove control characters
    text = re.sub(r"[ \t]+", " ", text)                        # many spaces -> one
    text = re.sub(r"\n{3,}", "\n\n", text)                     # many blank lines -> one
    return text.strip()


# ---------- One extractor per file type ----------
def _extract_pdf(path: Path) -> list[ExtractedPage]:
    reader = PdfReader(str(path))
    pages = []
    for number, page in enumerate(reader.pages, start=1):
        text = clean_text(page.extract_text() or "")
        if text:
            pages.append(ExtractedPage(page=number, text=text))
    return pages


def _extract_docx(path: Path) -> list[ExtractedPage]:
    doc = Document(str(path))
    parts = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:                       # many policies live in tables
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            parts.append(" | ".join(cells))
    text = clean_text("\n".join(parts))
    return [ExtractedPage(page=None, text=text)] if text else []


def _extract_txt(path: Path) -> list[ExtractedPage]:
    try:
        raw = path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        raw = path.read_text(encoding="latin-1")   # fallback for older files
    text = clean_text(raw)
    return [ExtractedPage(page=None, text=text)] if text else []


def _extract_csv(path: Path) -> list[ExtractedPage]:
    df = pd.read_csv(path).fillna("")
    lines = []
    for _, row in df.iterrows():
        # turn each row into a readable sentence: "name: Ravi, dept: HR"
        lines.append(", ".join(f"{col}: {val}" for col, val in row.items()))
    text = clean_text("\n".join(lines))
    return [ExtractedPage(page=None, text=text)] if text else []


# ---------- Public entry point ----------
_EXTRACTORS = {
    ".pdf": _extract_pdf,
    ".docx": _extract_docx,
    ".txt": _extract_txt,
    ".csv": _extract_csv,
}


def extract(file_path: str) -> list[ExtractedPage]:
    path = Path(file_path)
    ext = path.suffix.lower()

    if ext not in SUPPORTED_EXTENSIONS:
        raise UnsupportedFileTypeError(f"Unsupported file type: {ext}")
    if not path.exists():
        raise ExtractionError(f"File not found: {path}")

    try:
        pages = _EXTRACTORS[ext](path)
    except Exception as e:
        logger.error("Failed to extract %s: %s", path.name, e)
        raise ExtractionError(f"Could not read {path.name}: {e}") from e

    if not pages:
        raise ExtractionError(f"No text found in {path.name} (scanned PDF or empty file?)")

    logger.info("Extracted %d page(s) from %s", len(pages), path.name)
    return pages