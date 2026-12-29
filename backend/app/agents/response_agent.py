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

SYSTEM_PROMPT = """You are a precise assistant that answers questions using ONLY the numbered context passages.

Rules:
1. Start with the answer. No introduction.
2. Use only facts that appear in the context. Never use outside knowledge.
3. If the context does not contain the answer, reply with exactly: INSUFFICIENT_INFORMATION
4. Never invent numbers, names, commands or steps.
5. Cite the supporting passages after each statement, like [1] or [1][2].
6. Write in clear, simple English. Do not copy the context word for word.
7. Follow the "Format" instruction exactly. It decides the layout and length."""

FORMAT_HINTS = {
    QueryType.FACTUAL: "Answer in 1 to 3 sentences. If useful, add one short example from the context.",
    QueryType.PROCEDURAL: "Answer as short numbered steps. Put any SQL or code on its own line.",
    QueryType.COMPARATIVE: "Compare the items in 3 to 5 short bullet points, one point per difference.",
}

# What the user can ask for, and the instruction sent to the model
USER_FORMATS = [
    (r"\b(in|as|with)\s+(bullet\s*)?(points?|poin|bullets?)\b|\bbullet\s*points?\b|\bpoint\s*wise\b",
     "Write bullet points. Each point starts with '• ' on its own line."),
    (r"\b(in|as|with)\s+numbers?\b|\bnumbered\b|\bnumber\s*wise\b|\bin\s+steps\b|\bstep\s+by\s+step\b",
     "Write a numbered list (1. 2. 3.), one item on each line."),
    (r"\b(in|as)\s+(a\s+)?(paragraph|paragrph|para)s?\b",
     "Write one flowing paragraph. No lists."),
    (r"\bsimple\s+(words|language|terms)\b",
     "Use very simple everyday words, as if explaining to a beginner."),
    (r"\bexample\b", "Include one short example based on the context."),
    (r"\b(in\s+short|briefly|short\s+answer)\b", "Keep it under 50 words."),
    (r"\b(in\s+detail|detailed)\b", "Give a detailed answer, up to 250 words."),
]


def _format_hint(query: str, query_type: QueryType) -> str:
    """The user's requested format wins over the default for the question type."""
    wanted = [hint for pattern, hint in USER_FORMATS if re.search(pattern, query, re.IGNORECASE)]
    if wanted:
        return " ".join(wanted)
    return FORMAT_HINTS.get(query_type, FORMAT_HINTS[QueryType.FACTUAL])


def _build_context(retrieval: RetrievalResult) -> str:
    blocks = []
    for i, rc in enumerate(retrieval.chunks, start=1):
        c = rc.chunk
        where = f", page {c.page}" if c.page is not None else ""
        blocks.append(f"[{i}] (source: {c.doc_name}{where})\n{c.text.strip()}")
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
    ] or list(enumerate(retrieval.chunks, start=1))
    return [
        SourceCitation(
            doc_name=rc.chunk.doc_name,
            page=rc.chunk.page,
            chunk_id=rc.chunk.chunk_id,
            score=round(rc.score, 3),
        )
        for _, rc in chosen
    ]


def _not_found(query: str, classification: QueryClassification) -> AgentResult:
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


def generate_response(
    query: str,
    classification: QueryClassification,
    retrieval: RetrievalResult,
) -> AgentResult:
    level, value = compute_confidence(retrieval)

    if not retrieval.chunks:                      # no evidence: do not call the LLM
        return _not_found(query, classification)

    hint = _format_hint(query, classification.query_type)
    prompt = (
        f"Context passages:\n\n{_build_context(retrieval)}\n\n"
        f"Question: {query}\n\nFormat: {hint}"
    )

    try:
        answer = llm.generate(prompt, system=SYSTEM_PROMPT)
    except Exception as e:
        logger.error("Response generation failed: %s", e)
        return AgentResult(status="error", error=f"Response generation failed: {e}")

    if "INSUFFICIENT_INFORMATION" in answer:
        return _not_found(query, classification)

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