"""Ingestion: extract text -> clean -> chunk. Supports PDF, DOCX, TXT, CSV."""
import re

import docx
import fitz  # pymupdf
import pandas as pd
from langchain_text_splitters import RecursiveCharacterTextSplitter

from config import CHUNK_SIZE, CHUNK_OVERLAP

splitter = RecursiveCharacterTextSplitter(
    chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP
)


def clean(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_pages(path: str, ext: str):
    """Returns a list of (page_number, text)."""
    if ext == "pdf":
        with fitz.open(path) as d:
            return [(i + 1, p.get_text()) for i, p in enumerate(d)]

    if ext == "docx":
        d = docx.Document(path)
        parts = [p.text for p in d.paragraphs]
        for t in d.tables:
            for row in t.rows:
                parts.append(" | ".join(cell.text for cell in row.cells))
        return [(1, "\n".join(parts))]

    if ext == "txt":
        with open(path, encoding="utf-8", errors="ignore") as f:
            return [(1, f.read())]

    if ext == "csv":
        df = pd.read_csv(path, encoding_errors="replace").fillna("")
        rows = [", ".join(f"{col}: {val}" for col, val in r.items())
                for _, r in df.iterrows()]
        return [(1, "\n".join(rows))]

    raise ValueError(f"Unsupported file type: {ext}")


def make_chunks(path, ext, doc_id, filename):
    chunks = []
    for page, text in extract_pages(path, ext):
        text = clean(text)
        if not text:
            continue
        for j, piece in enumerate(splitter.split_text(text)):
            chunks.append({
                "chunk_id": f"{doc_id}_{page}_{j}",
                "doc_id": doc_id,
                "filename": filename,
                "page": page,
                "text": piece,
            })
    return chunks
