from typing import Optional

from app.core.config import settings
from app.core.logging import get_logger
from app.ingestion.vector_store import get_vector_store
from app.schemas import (
    AgentResult,
    QueryClassification,
    QueryType,
    RetrievalResult,
    RetrievalStatus,
)

logger = get_logger(__name__)


def retrieve(
    query: str,
    classification: QueryClassification,
    top_k: Optional[int] = None,
    domain: Optional[str] = None,
) -> AgentResult:
    try:
        # Comparative questions need information about several things, so fetch more
        if top_k:
            k = top_k
        elif classification.query_type == QueryType.COMPARATIVE:
            k = settings.comparative_top_k
        else:
            k = settings.top_k

        found = get_vector_store().search(query, k=k, domain=domain)

        # Rank by score, then drop weak chunks (configurable threshold)
        ranked = sorted(found, key=lambda r: r.score, reverse=True)
        kept = [r for r in ranked if r.score >= settings.min_relevance_score]

        logger.info(
            "Retrieved %d chunk(s), kept %d above threshold %.2f",
            len(found), len(kept), settings.min_relevance_score,
        )

        result = RetrievalResult(
            query=query,
            query_type=classification.query_type,
            status=RetrievalStatus.SUCCESS if kept else RetrievalStatus.NO_RESULTS,
            chunks=kept,
        )
        return AgentResult(status="success", data=result)

    except Exception as e:
        logger.exception("Retrieval failed")
        return AgentResult(status="error", error=f"Retrieval failed: {e}")