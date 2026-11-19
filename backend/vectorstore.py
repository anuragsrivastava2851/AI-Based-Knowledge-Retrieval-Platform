"""Embeddings (sentence-transformers) + vector index (ChromaDB, cosine)."""
import chromadb
from sentence_transformers import SentenceTransformer

from config import CHROMA_DIR, EMBED_MODEL

_model = SentenceTransformer(EMBED_MODEL)
_client = chromadb.PersistentClient(path=CHROMA_DIR)
# Collection names must be 3+ characters in current ChromaDB versions.
_col = _client.get_or_create_collection("knowledge_base", metadata={"hnsw:space": "cosine"})


def embed(texts):
    return _model.encode(texts, normalize_embeddings=True).tolist()


def add_chunks(chunks):
    if not chunks:
        return
    _col.add(
        ids=[c["chunk_id"] for c in chunks],
        documents=[c["text"] for c in chunks],
        embeddings=embed([c["text"] for c in chunks]),
        metadatas=[{"doc_id": c["doc_id"], "filename": c["filename"],
                    "page": c["page"]} for c in chunks],
    )


def delete_doc(doc_id):
    _col.delete(where={"doc_id": doc_id})


def search(query, k=5, doc_id=None):
    n = _col.count()
    if n == 0:
        return []
    res = _col.query(
        query_embeddings=embed([query]),
        n_results=min(k, n),
        where={"doc_id": doc_id} if doc_id else None,
    )
    out = []
    for i in range(len(res["ids"][0])):
        meta = res["metadatas"][0][i]
        out.append({
            "chunk_id": res["ids"][0][i],
            "doc_id": meta["doc_id"],
            "filename": meta["filename"],
            "page": meta["page"],
            "text": res["documents"][0][i],
            "score": round(1 - res["distances"][0][i], 4),  # cosine similarity
        })
    return out
