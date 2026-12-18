import time
from dataclasses import dataclass
from typing import Optional

from app.agents.query_agent import classify_query
from app.agents.response_agent import generate_response
from app.agents.retrieval_agent import retrieve
from app.core.logging import get_logger
from app.schemas import (
    ConfidenceLevel,
    FinalResponse,
    QueryClassification,
    QueryRequest,
    QueryType,
    RetrievalResult,
    Route,
    SourceCitation,
)

logger = get_logger(__name__)

CLARIFICATION_MESSAGE = (
    "Your question is a bit unclear. Could you add more detail, "
    "such as the topic or document you are asking about?"
)
RETRIEVAL_ERROR_MESSAGE = "Something went wrong while searching the knowledge base. Please try again."
GENERATION_ERROR_MESSAGE = (
    "I found related information but could not write the answer right now. "
    "The sources below may help."
)


@dataclass
class Resolution:
    """Everything the pipeline produced for one query."""
    response: FinalResponse
    classification: QueryClassification
    retrieval: Optional[RetrievalResult] = None   # None if retrieval itself failed


def _simple_response(query: str, qtype: QueryType, answer: str, sources=None) -> FinalResponse:
    return FinalResponse(
        query=query,
        query_type=qtype,
        answer=answer,
        sources=sources or [],
        confidence_level=ConfidenceLevel.NONE,
        confidence_score=0.0,
    )


def resolve_query_detailed(request: QueryRequest, *, allow_clarification_route: bool = True) -> Resolution:
    """User query -> Query Understanding -> Retrieval -> Response Generation.

    allow_clarification_route=False is used by the chat service, which has already run
    the Clarification Agent, so an 'ambiguous' label must not stop the query again.
    """
    started = time.perf_counter()
    query = request.query.strip()
    logger.info("New query: %s", query)

    # 1. Query Understanding
    understood = classify_query(query)
    if understood.status != "success" or understood.data is None:
        classification = QueryClassification(
            query_type=QueryType.FACTUAL, confidence=0.0, route=Route.RETRIEVAL,
            reasoning="classification failed",
        )
    else:
        classification = understood.data

    if classification.route == Route.CLARIFICATION:
        if allow_clarification_route:
            return Resolution(
                response=_simple_response(query, classification.query_type, CLARIFICATION_MESSAGE),
                classification=classification,
            )
        classification = QueryClassification(
            query_type=QueryType.FACTUAL, confidence=classification.confidence,
            route=Route.RETRIEVAL, reasoning=classification.reasoning,
        )

    # 2. Retrieval
    retrieved = retrieve(query, classification, top_k=request.top_k, domain=request.domain)
    if retrieved.status != "success" or retrieved.data is None:
        logger.error("Retrieval error: %s", retrieved.error)
        return Resolution(
            response=_simple_response(query, classification.query_type, RETRIEVAL_ERROR_MESSAGE),
            classification=classification,
        )
    retrieval = retrieved.data

    # 3. Response generation
    generated = generate_response(query, classification, retrieval)
    if generated.status != "success" or generated.data is None:
        logger.error("Generation error: %s", generated.error)
        sources = [
            SourceCitation(
                doc_name=rc.chunk.doc_name, page=rc.chunk.page,
                chunk_id=rc.chunk.chunk_id, score=round(rc.score, 3),
            )
            for rc in retrieval.chunks
        ]
        return Resolution(
            response=_simple_response(query, classification.query_type, GENERATION_ERROR_MESSAGE, sources),
            classification=classification,
            retrieval=retrieval,
        )

    logger.info("Query resolved in %.2fs", time.perf_counter() - started)
    return Resolution(response=generated.data, classification=classification, retrieval=retrieval)


def resolve_query(request: QueryRequest) -> FinalResponse:
    """Original entry point, used by routes/query.py. Unchanged behaviour."""
    return resolve_query_detailed(request).response