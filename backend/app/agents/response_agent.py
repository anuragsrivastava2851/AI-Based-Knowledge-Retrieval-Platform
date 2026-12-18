import re

from app.core import llm
from app.core.config import settings
from app.core.logging import get_logger
from app.schemas import (
    AgentResult,
    ConfidenceLevel,
    FinalResponse,
    QueryClassification,
    QueryType,
    RetrievalResult,
    SourceCitation,
)

logger = get_logger(__name__)

NOT_FOUND_MESSAGE = (
    "I could not find enough information in the knowledge base to answer this question. "
    "Try rephrasing it, or upload a document that covers this topic."
)
LOW_CONFIDENCE_NOTE = (
    "Note: the information found is only weakly related to your question, "
    "so this answer may be incomplete.\n\n"
)

SYSTEM_PROMPT = """You answer questions using ONLY the numbered context passages provided.
Rules:
1. Use only facts that appear in the context. Never use outside knowledge.
2. If the context does not contain enough information to answer, reply with exactly: INSUFFICIENT_INFORMATION
3. Do not guess, and do not invent numbers, names or steps.
4. After each statement, cite the passages that support it like [1] or [1][2].
5. Write clearly and simply for a non-expert."""

FORMAT_HINTS = {
    QueryType.FACTUAL: "Give a short, direct answer in 1-3 sentences.",
    QueryType.PROCEDURAL: "Give the answer as clear numbered steps.",
    QueryType.COMPARATIVE: "Compare the items side by side, using short bullet points or a small table.",
}


def _build_context(retrieval: RetrievalResult) -> str:
    blocks = []
    for i, rc in enumerate(retrieval.chunks, start=1):
        c = rc.chunk
        where = f", page {c.page}" if c.page is not None else ""
        blocks.append(f"[{i}] (source: {c.doc_name}{where})\n{c.text}")
    return "\n\n".join(blocks)


def compute_confidence(retrieval: RetrievalResult) -> tuple[ConfidenceLevel, float]:
    """Confidence comes from retrieval quality, not from the LLM."""
    if not retrieval.chunks:
        return ConfidenceLevel.NONE, 0.0
    scores = [rc.score for rc in retrieval.chunks]
    top = scores[0]
    avg_top3 = sum(scores[:3]) / len(scores[:3])
    value = round(0.7 * top + 0.3 * avg_top3, 3)
    if value >= settings.high_confidence:
        return ConfidenceLevel.HIGH, value
    if value >= settings.medium_confidence:
        return ConfidenceLevel.MEDIUM, value
    return ConfidenceLevel.LOW, value


def _citations(retrieval: RetrievalResult, answer: str) -> list[SourceCitation]:
    cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
    chosen = [
        (i, rc) for i, rc in enumerate(retrieval.chunks, start=1) if i in cited
    ] or list(enumerate(retrieval.chunks, start=1))     # if the model cited nothing, list all
    return [
        SourceCitation(
            doc_name=rc.chunk.doc_name,
            page=rc.chunk.page,
            chunk_id=rc.chunk.chunk_id,
            score=round(rc.score, 3),
        )
        for _, rc in chosen
    ]


def generate_response(
    query: str,
    classification: QueryClassification,
    retrieval: RetrievalResult,
) -> AgentResult:
    level, value = compute_confidence(retrieval)

    # No evidence: do not call the LLM at all
    if not retrieval.chunks:
        return AgentResult(
            status="success",
            data=FinalResponse(
                query=query,
                query_type=classification.query_type,
                answer=NOT_FOUND_MESSAGE,
                sources=[],
                confidence_level=ConfidenceLevel.NONE,
                confidence_score=0.0,
            ),
        )

    hint = FORMAT_HINTS.get(classification.query_type, FORMAT_HINTS[QueryType.FACTUAL])
    prompt = (
        f"Context passages:\n\n{_build_context(retrieval)}\n\n"
        f"Question: {query}\n\nFormat: {hint}"
    )

    try:
        answer = llm.generate(prompt, system=SYSTEM_PROMPT)
    except Exception as e:
        logger.error("Response generation failed: %s", e)
        return AgentResult(status="error", error=f"Response generation failed: {e}")

    # The model says the context is not enough -> be honest with the user
    if "INSUFFICIENT_INFORMATION" in answer:
        return AgentResult(
            status="success",
            data=FinalResponse(
                query=query,
                query_type=classification.query_type,
                answer=NOT_FOUND_MESSAGE,
                sources=[],
                confidence_level=ConfidenceLevel.NONE,
                confidence_score=0.0,
            ),
        )

    if level == ConfidenceLevel.LOW:
        answer = LOW_CONFIDENCE_NOTE + answer

    return AgentResult(
        status="success",
        data=FinalResponse(
            query=query,
            query_type=classification.query_type,
            answer=answer,
            sources=_citations(retrieval, answer),
            confidence_level=level,
            confidence_score=value,
        ),
    )