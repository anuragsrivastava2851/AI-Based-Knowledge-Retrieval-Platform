# ------------------------------------------------------------
# embedder.py
# PURPOSE: Turn text into embeddings (lists of numbers that
# represent the MEANING of the text).
# Similar meaning = similar numbers.
# ------------------------------------------------------------

from functools import lru_cache

from sentence_transformers import SentenceTransformer

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


# Loading the model is slow (a few seconds), so we do it ONCE and reuse it.
# lru_cache remembers the result, so the second call is instant.
@lru_cache(maxsize=1)
def _get_model() -> SentenceTransformer:
    logger.info("Loading embedding model: %s", settings.embedding_model)
    return SentenceTransformer(settings.embedding_model)


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Convert many texts into embeddings (used for document chunks)."""
    if not texts:
        return []
    model = _get_model()
    vectors = model.encode(
        texts,
        batch_size=32,                # process 32 texts at a time
        normalize_embeddings=True,    # make every vector length 1 (needed for cosine similarity)
        show_progress_bar=False,
    )
    return vectors.tolist()           # numpy array -> plain Python list


def embed_query(query: str) -> list[float]:
    """Convert one user question into an embedding."""
    return embed_texts([query])[0]