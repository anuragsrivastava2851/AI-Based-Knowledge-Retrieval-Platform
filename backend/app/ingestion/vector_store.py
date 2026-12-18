# ------------------------------------------------------------
# vector_store.py
# PURPOSE: Save chunks (text + embedding + metadata) in ChromaDB
# and search them by meaning.
# ------------------------------------------------------------

from functools import lru_cache
from typing import Optional

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.core.config import settings
from app.core.logging import get_logger
from app.ingestion.embedder import embed_query, embed_texts
from app.schemas import Chunk, RetrievedChunk

logger = get_logger(__name__)

# These keys are filled by us from the Chunk fields, so extra metadata can't overwrite them
_RESERVED_KEYS = {"document_id", "doc_name", "page", "chunk_index"}

_BATCH_SIZE = 100   # save 100 chunks at a time


def _build_metadata(chunk: Chunk) -> dict:
    """ChromaDB only accepts str, int, float, bool as metadata (no None, no lists)."""
    meta = {
        k: v
        for k, v in chunk.metadata.items()
        if isinstance(v, (str, int, float, bool)) and k not in _RESERVED_KEYS
    }
    meta["document_id"] = chunk.document_id
    meta["doc_name"] = chunk.doc_name
    meta["page"] = chunk.page if chunk.page is not None else -1   # -1 means "no page"
    meta["chunk_index"] = chunk.chunk_index
    return meta


def _to_chunk(chunk_id: str, text: str, meta: dict) -> Chunk:
    """Rebuild a Chunk object from what ChromaDB stored."""
    meta = dict(meta)
    page = meta.pop("page", -1)
    return Chunk(
        chunk_id=chunk_id,
        document_id=meta.pop("document_id"),
        doc_name=meta.pop("doc_name"),
        page=None if page == -1 else page,
        chunk_index=meta.pop("chunk_index"),
        text=text,
        metadata=meta,   # whatever is left (for example "domain")
    )


class VectorStore:
    def __init__(
        self,
        persist_dir: Optional[str] = None,
        collection_name: Optional[str] = None,
    ):
        # PersistentClient saves the database on disk, so data survives restarts
        self._client = chromadb.PersistentClient(
            path=persist_dir or settings.chroma_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        # A "collection" is like a table that holds our chunks.
        # "cosine" tells ChromaDB to compare meaning using cosine distance.
        self._collection = self._client.get_or_create_collection(
            name=collection_name or settings.collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    # ---------- Save ----------
    def add_chunks(self, chunks: list[Chunk]) -> int:
        """Embed chunks and save them. Returns how many were saved."""
        if not chunks:
            return 0

        for i in range(0, len(chunks), _BATCH_SIZE):
            batch = chunks[i : i + _BATCH_SIZE]
            texts = [c.text for c in batch]
            self._collection.upsert(           # upsert = insert, or update if the id exists
                ids=[c.chunk_id for c in batch],
                documents=texts,
                embeddings=embed_texts(texts),
                metadatas=[_build_metadata(c) for c in batch],
            )

        logger.info("Indexed %d chunk(s) into the vector store", len(chunks))
        return len(chunks)

    # ---------- Search ----------
    def search(
        self,
        query: str,
        k: Optional[int] = None,
        domain: Optional[str] = None,
    ) -> list[RetrievedChunk]:
        """Return the k chunks closest in meaning to the query, best first."""
        k = k or settings.top_k
        total = self._collection.count()
        if total == 0:
            logger.warning("Search on an empty vector store")
            return []

        result = self._collection.query(
            query_embeddings=[embed_query(query)],
            n_results=min(k, total),
            where={"domain": domain} if domain else None,   # optional filter by domain
            include=["documents", "metadatas", "distances"],
        )

        found: list[RetrievedChunk] = []
        for chunk_id, text, meta, distance in zip(
            result["ids"][0],
            result["documents"][0],
            result["metadatas"][0],
            result["distances"][0],
        ):
            # cosine distance = 1 - similarity, so we flip it to get a 0..1 score
            score = max(0.0, min(1.0, 1.0 - distance))
            found.append(RetrievedChunk(chunk=_to_chunk(chunk_id, text, meta), score=score))

        return found   # ChromaDB already returns the closest first

    # ---------- Manage ----------
    def delete_document(self, document_id: str) -> None:
        self._collection.delete(where={"document_id": document_id})
        logger.info("Deleted chunks of document %s", document_id)

    def count(self) -> int:
        return self._collection.count()


# One shared store for the whole app (created on first use)
@lru_cache(maxsize=1)
def get_vector_store() -> VectorStore:
    return VectorStore()