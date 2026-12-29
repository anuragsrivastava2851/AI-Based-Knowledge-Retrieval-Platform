# ------------------------------------------------------------
# vector_store.py
# PURPOSE: Save chunks (text + embedding + metadata) and search them by meaning.
#
# Two storage backends behind the same VectorStore class:
#   - Supabase pgvector (online) when ANALYTICS_DATABASE_URL is set in backend/.env
#   - local ChromaDB when it is not set, or when a persist_dir is passed (tests, eval)
# ------------------------------------------------------------

import json
from functools import lru_cache
from typing import Optional

from sqlalchemy import text

from app.analytics import db
from app.analytics.config import analytics_settings
from app.core.config import settings
from app.core.logging import get_logger
from app.ingestion.embedder import embed_query, embed_texts
from app.schemas import Chunk, RetrievedChunk

logger = get_logger(__name__)

# These keys are filled by us from the Chunk fields, so extra metadata can't overwrite them
_RESERVED_KEYS = {"document_id", "doc_name", "page", "chunk_index"}

_BATCH_SIZE = 100   # save 100 chunks at a time
_TABLE = "vector_chunks"


def _plain_metadata(chunk: Chunk) -> dict:
    """Extra metadata we keep (for example "domain"): simple values only."""
    return {
        k: v
        for k, v in chunk.metadata.items()
        if isinstance(v, (str, int, float, bool)) and k not in _RESERVED_KEYS
    }


# ============================================================
# Backend 1: local ChromaDB (the original behaviour)
# ============================================================
def _build_metadata(chunk: Chunk) -> dict:
    """ChromaDB only accepts str, int, float, bool as metadata (no None, no lists)."""
    meta = _plain_metadata(chunk)
    meta["document_id"] = chunk.document_id
    meta["doc_name"] = chunk.doc_name
    meta["page"] = chunk.page if chunk.page is not None else -1   # -1 means "no page"
    meta["chunk_index"] = chunk.chunk_index
    return meta


def _to_chunk(chunk_id: str, text_: str, meta: dict) -> Chunk:
    """Rebuild a Chunk object from what ChromaDB stored."""
    meta = dict(meta)
    page = meta.pop("page", -1)
    return Chunk(
        chunk_id=chunk_id,
        document_id=meta.pop("document_id"),
        doc_name=meta.pop("doc_name"),
        page=None if page == -1 else page,
        chunk_index=meta.pop("chunk_index"),
        text=text_,
        metadata=meta,   # whatever is left (for example "domain")
    )


class _ChromaBackend:
    def __init__(self, persist_dir: Optional[str], collection_name: Optional[str]):
        import chromadb
        from chromadb.config import Settings as ChromaSettings

        self._client = chromadb.PersistentClient(
            path=persist_dir or settings.chroma_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self._collection = self._client.get_or_create_collection(
            name=collection_name or settings.collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def add_chunks(self, chunks: list[Chunk]) -> int:
        for i in range(0, len(chunks), _BATCH_SIZE):
            batch = chunks[i : i + _BATCH_SIZE]
            texts = [c.text for c in batch]
            self._collection.upsert(
                ids=[c.chunk_id for c in batch],
                documents=texts,
                embeddings=embed_texts(texts),
                metadatas=[_build_metadata(c) for c in batch],
            )
        return len(chunks)

    def search(self, query: str, k: int, domain: Optional[str]) -> list[RetrievedChunk]:
        total = self._collection.count()
        if total == 0:
            logger.warning("Search on an empty vector store")
            return []

        result = self._collection.query(
            query_embeddings=[embed_query(query)],
            n_results=min(k, total),
            where={"domain": domain} if domain else None,
            include=["documents", "metadatas", "distances"],
        )

        found: list[RetrievedChunk] = []
        for chunk_id, text_, meta, distance in zip(
            result["ids"][0],
            result["documents"][0],
            result["metadatas"][0],
            result["distances"][0],
        ):
            score = max(0.0, min(1.0, 1.0 - distance))
            found.append(RetrievedChunk(chunk=_to_chunk(chunk_id, text_, meta), score=score))
        return found

    def delete_document(self, document_id: str) -> None:
        self._collection.delete(where={"document_id": document_id})

    def count(self) -> int:
        return self._collection.count()


# ============================================================
# Backend 2: Supabase pgvector
# ============================================================
_table_ready = False


def _vec(values) -> str:
    """A list of numbers as pgvector text, like [0.1,0.2,0.3]."""
    return "[" + ",".join(f"{float(x):.7g}" for x in values) + "]"


def _ensure_table() -> None:
    """Create the vector table once. The backend is the only thing allowed to use it."""
    global _table_ready
    if _table_ready:
        return

    dim = len(embed_query("dimension probe"))   # 384 for all-MiniLM-L6-v2

    with db.session() as s:
        try:
            s.execute(text("CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions"))
            s.commit()
        except Exception:
            s.rollback()   # already enabled from the dashboard, or not allowed here

    with db.session() as s:
        s.execute(
            text(
                f"CREATE TABLE IF NOT EXISTS {_TABLE} ("
                "collection TEXT NOT NULL, "
                "chunk_id TEXT NOT NULL, "
                "document_id TEXT NOT NULL, "
                "doc_name TEXT NOT NULL, "
                "page INTEGER, "
                "chunk_index INTEGER NOT NULL, "
                "content TEXT NOT NULL, "
                "domain TEXT, "
                "metadata JSONB NOT NULL DEFAULT '{}'::jsonb, "
                f"embedding vector({dim}) NOT NULL, "
                "PRIMARY KEY (collection, chunk_id))"
            )
        )
        s.execute(text(f"CREATE INDEX IF NOT EXISTS {_TABLE}_doc_idx ON {_TABLE} (collection, document_id)"))
        s.execute(text(f"CREATE INDEX IF NOT EXISTS {_TABLE}_domain_idx ON {_TABLE} (collection, domain)"))
        s.commit()

    with db.session() as s:
        try:
            s.execute(text(f"ALTER TABLE public.{_TABLE} ENABLE ROW LEVEL SECURITY"))
            s.commit()
        except Exception:
            s.rollback()

    _table_ready = True


class _PgBackend:
    def __init__(self, collection_name: Optional[str]):
        self._collection = collection_name or settings.collection_name
        _ensure_table()

    def add_chunks(self, chunks: list[Chunk]) -> int:
        sql = text(
            f"INSERT INTO {_TABLE} "
            "(collection, chunk_id, document_id, doc_name, page, chunk_index, content, domain, metadata, embedding) "
            "VALUES (:collection, :chunk_id, :document_id, :doc_name, :page, :chunk_index, :content, :domain, "
            "CAST(:metadata AS jsonb), CAST(:embedding AS vector)) "
            "ON CONFLICT (collection, chunk_id) DO UPDATE SET "
            "document_id = EXCLUDED.document_id, doc_name = EXCLUDED.doc_name, page = EXCLUDED.page, "
            "chunk_index = EXCLUDED.chunk_index, content = EXCLUDED.content, domain = EXCLUDED.domain, "
            "metadata = EXCLUDED.metadata, embedding = EXCLUDED.embedding"
        )
        for i in range(0, len(chunks), _BATCH_SIZE):
            batch = chunks[i : i + _BATCH_SIZE]
            embeddings = embed_texts([c.text for c in batch])
            rows = []
            for c, emb in zip(batch, embeddings):
                meta = _plain_metadata(c)
                domain = meta.get("domain")
                rows.append(
                    {
                        "collection": self._collection,
                        "chunk_id": c.chunk_id,
                        "document_id": c.document_id,
                        "doc_name": c.doc_name,
                        "page": c.page,
                        "chunk_index": c.chunk_index,
                        "content": c.text,
                        "domain": str(domain) if domain is not None else None,
                        "metadata": json.dumps(meta),
                        "embedding": _vec(emb),
                    }
                )
            with db.session() as s:
                s.execute(sql, rows)
                s.commit()
        return len(chunks)

    def search(self, query: str, k: int, domain: Optional[str]) -> list[RetrievedChunk]:
        sql = (
            "SELECT chunk_id, document_id, doc_name, page, chunk_index, content, metadata, "
            "embedding <=> CAST(:q AS vector) AS distance "
            f"FROM {_TABLE} WHERE collection = :c"
        )
        params: dict = {"q": _vec(embed_query(query)), "c": self._collection, "k": k}
        if domain:
            sql += " AND domain = :d"
            params["d"] = domain
        sql += " ORDER BY distance LIMIT :k"

        with db.session() as s:
            rows = s.execute(text(sql), params).all()

        if not rows and self.count() == 0:
            logger.warning("Search on an empty vector store")

        found: list[RetrievedChunk] = []
        for chunk_id, document_id, doc_name, page, chunk_index, content, meta, distance in rows:
            if isinstance(meta, str):
                meta = json.loads(meta)
            chunk = Chunk(
                chunk_id=chunk_id,
                document_id=document_id,
                doc_name=doc_name,
                page=page,
                chunk_index=chunk_index,
                text=content,
                metadata=dict(meta or {}),
            )
            score = max(0.0, min(1.0, 1.0 - float(distance)))
            found.append(RetrievedChunk(chunk=chunk, score=score))
        return found   # closest first

    def delete_document(self, document_id: str) -> None:
        with db.session() as s:
            s.execute(
                text(f"DELETE FROM {_TABLE} WHERE collection = :c AND document_id = :d"),
                {"c": self._collection, "d": document_id},
            )
            s.commit()

    def count(self) -> int:
        with db.session() as s:
            return int(
                s.execute(text(f"SELECT COUNT(*) FROM {_TABLE} WHERE collection = :c"), {"c": self._collection}).scalar()
                or 0
            )


# ============================================================
# The class the rest of the app uses (same as before)
# ============================================================
class VectorStore:
    def __init__(
        self,
        persist_dir: Optional[str] = None,
        collection_name: Optional[str] = None,
    ):
        # An explicit persist_dir (tests, evaluation) always means a local ChromaDB folder.
        online = persist_dir is None and bool(analytics_settings.database_url.strip())
        self._impl = _PgBackend(collection_name) if online else _ChromaBackend(persist_dir, collection_name)
        logger.info("Vector store: %s", "Supabase pgvector" if online else "local ChromaDB")

    # ---------- Save ----------
    def add_chunks(self, chunks: list[Chunk]) -> int:
        """Embed chunks and save them. Returns how many were saved."""
        if not chunks:
            return 0
        saved = self._impl.add_chunks(chunks)
        logger.info("Indexed %d chunk(s) into the vector store", saved)
        return saved

    # ---------- Search ----------
    def search(
        self,
        query: str,
        k: Optional[int] = None,
        domain: Optional[str] = None,
    ) -> list[RetrievedChunk]:
        """Return the k chunks closest in meaning to the query, best first."""
        return self._impl.search(query, k or settings.top_k, domain)

    # ---------- Manage ----------
    def delete_document(self, document_id: str) -> None:
        self._impl.delete_document(document_id)
        logger.info("Deleted chunks of document %s", document_id)

    def count(self) -> int:
        return self._impl.count()


# One shared store for the whole app (created on first use)
@lru_cache(maxsize=1)
def get_vector_store() -> VectorStore:
    return VectorStore()