import time
from dataclasses import dataclass
from typing import Optional

from app.agents.query_agent import classify_query
from app.agents.response_agent import compute_confidence, generate_response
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
FALLBACK_INTRO = "The AI writer is unavailable right now. This is the most relevant passage from your documents:\n\n"


@dataclass
class Resolution:
    """Everything the pipeline produced for one query."""
    response: FinalResponse
    classification: QueryClassification
    retrieval: Optional[RetrievalResult] = None


def _simple_response(query: str, qtype: QueryType, answer: str) -> FinalResponse:
    return FinalResponse(
        query=query,
        query_type=qtype,
        answer=answer,
        sources=[],
        confidence_level=ConfidenceLevel.NONE,
        confidence_score=0.0,
    )


def _extractive_response(query: str, classification: QueryClassification,
                         retrieval: RetrievalResult) -> FinalResponse:
    """Used when the LLM fails: show the best passage with real confidence and sources."""
    level, value = compute_confidence(retrieval)
    best = retrieval.chunks[0]
    c = best.chunk
    where = f", page {c.page}" if c.page is not None else ""
    text = " ".join(c.text.split())
    if len(text) > 700:
        text = text[:700].rsplit(" ", 1)[0] + "..."
    return FinalResponse(
        query=query,
        query_type=classification.query_type,
        answer=f"{FALLBACK_INTRO}{text}\n\n(Source: {c.doc_name}{where})",
        sources=[SourceCitation(doc_name=c.doc_name, page=c.page, chunk_id=c.chunk_id,
                                score=round(best.score, 3))],
        confidence_level=level,
        confidence_score=value,
    )


def resolve_query_detailed(request: QueryRequest, *, allow_clarification_route: bool = True) -> Resolution:
    """User query -> Query Understanding -> Retrieval -> Response Generation."""
    started = time.perf_counter()
    query = request.query.strip()
    logger.info("New query: %s", query)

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

    retrieved = retrieve(query, classification, top_k=request.top_k, domain=request.domain)
    if retrieved.status != "success" or retrieved.data is None:
        logger.error("Retrieval error: %s", retrieved.error)
        return Resolution(
            response=_simple_response(query, classification.query_type, RETRIEVAL_ERROR_MESSAGE),
            classification=classification,
        )
    retrieval = retrieved.data

    generated = generate_response(query, classification, retrieval)
    if generated.status != "success" or generated.data is None:
        logger.error("Generation error: %s", generated.error)
        if retrieval.chunks:
            return Resolution(
                response=_extractive_response(query, classification, retrieval),
                classification=classification,
                retrieval=retrieval,
            )
        return Resolution(
            response=_simple_response(query, classification.query_type, RETRIEVAL_ERROR_MESSAGE),
            classification=classification,
            retrieval=retrieval,
        )

    logger.info("Query resolved in %.2fs", time.perf_counter() - started)
    return Resolution(response=generated.data, classification=classification, retrieval=retrieval)


def resolve_query(request: QueryRequest) -> FinalResponse:
    return resolve_query_detailed(request).response