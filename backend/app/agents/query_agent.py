import re

from app.core import llm
from app.core.logging import get_logger
from app.schemas import AgentResult, QueryClassification, QueryType, Route

logger = get_logger(__name__)

SYSTEM_PROMPT = """You are a query classifier for a knowledge-base question answering system.
Classify the user's question into exactly one type:

- factual: asks for a specific fact, definition, number or short answer.
  Examples: "How many days of annual leave do employees get?", "What is a tuple?"
- procedural: asks how to do something, steps or a process.
  Examples: "How do I apply for leave?", "How do I create a virtual environment?"
- comparative: asks to compare, contrast or choose between two or more things.
  Examples: "Difference between a list and a tuple?", "Remote work vs hybrid work?"
- ambiguous: too vague, incomplete or unclear to search for (missing subject or context).
  Examples: "Tell me about it", "What about the other one?", "policy?"

Return ONLY JSON with these keys:
{"query_type": "factual|procedural|comparative|ambiguous", "confidence": 0.0-1.0, "reasoning": "one short sentence"}"""

COMPARATIVE_RE = re.compile(r"\b(difference|differ|differs|compare|comparison|versus|vs|better than)\b")
PROCEDURAL_RE = re.compile(r"\b(how do i|how to|how can i|steps|procedure|process to|set up|install)\b")


def _rule_based(query: str) -> QueryClassification:
    """Simple keyword rules. Used as a fast path and as a fallback when the LLM fails."""
    q = query.lower().strip()
    words = re.findall(r"\w+", q)
    if len(words) < 3:
        qtype = QueryType.AMBIGUOUS
    elif COMPARATIVE_RE.search(q):
        qtype = QueryType.COMPARATIVE
    elif PROCEDURAL_RE.search(q):
        qtype = QueryType.PROCEDURAL
    else:
        qtype = QueryType.FACTUAL
    return QueryClassification(
        query_type=qtype,
        confidence=0.5,
        route=Route.CLARIFICATION if qtype == QueryType.AMBIGUOUS else Route.RETRIEVAL,
        reasoning="rule-based classification",
    )


def _is_clear(query: str) -> bool:
    """A long, specific question does not need an LLM to be classified."""
    return len(re.findall(r"\w+", query)) >= 5


def classify_query(query: str) -> AgentResult:
    if _is_clear(query):
        classification = _rule_based(query)
    else:
        try:
            data = llm.generate_json(f"Question: {query}", system=SYSTEM_PROMPT)
            qtype = QueryType(str(data["query_type"]).strip().lower())
            confidence = max(0.0, min(1.0, float(data.get("confidence", 0.5))))
            classification = QueryClassification(
                query_type=qtype,
                confidence=confidence,
                route=Route.CLARIFICATION if qtype == QueryType.AMBIGUOUS else Route.RETRIEVAL,
                reasoning=data.get("reasoning"),
            )
        except Exception as e:
            logger.warning("Classification failed (%s). Using fallback rules.", e)
            classification = _rule_based(query)

    logger.info(
        "Query classified as %s (confidence %.2f, route %s)",
        classification.query_type.value, classification.confidence, classification.route.value,
    )
    return AgentResult(status="success", data=classification)