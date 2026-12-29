from dataclasses import dataclass, field

from app.core.llm import LLMError, generate, generate_json
from app.core.logging import get_logger

log = get_logger(__name__)

PROMPT = """You are a clarification detector for a knowledge-base assistant.
Decide whether the query can be answered as written.
Ask for clarification ONLY if essential information is missing (unclear term,
missing subject, several incompatible interpretations). If a reasonable
interpretation exists, do NOT ask. If the query has several independent
questions, split them into sub_queries.

Recent conversation (may be empty):
<<CONTEXT>>

Query: <<QUERY>>

Reply with JSON only:
{"needs_clarification": true|false, "question": "<one short targeted question or null>", "reason": "<short or null>", "sub_queries": ["<independent question>", ...]}"""


@dataclass
class ClarificationDecision:
    needs_clarification: bool = False
    question: str | None = None
    reason: str | None = None
    sub_queries: list[str] = field(default_factory=list)


class ClarificationAgent:
    """Decides whether a query needs a follow-up question, and splits multi-part queries."""

    def decide(self, query: str, context: str = "") -> ClarificationDecision:
        # Fast path: a clear, self-contained question with no history needs no LLM call.
        if len(query.split()) >= 5 and query.count("?") <= 1 and not context:
            return ClarificationDecision()

        prompt = PROMPT.replace("<<CONTEXT>>", context or "(none)").replace("<<QUERY>>", query)
        try:
            data = generate_json(prompt)
        except (LLMError, Exception):
            log.exception("Clarification check failed; continuing without clarification")
            return ClarificationDecision()      # fail open: never block the user

        question = data.get("question")
        needs = bool(data.get("needs_clarification")) and isinstance(question, str) and bool(question.strip())
        subs = [s.strip() for s in data.get("sub_queries", []) if isinstance(s, str) and s.strip()]
        return ClarificationDecision(
            needs_clarification=needs,
            question=question.strip() if needs else None,
            reason=data.get("reason"),
            sub_queries=subs if len(subs) > 1 else [],
        )

    def refine(self, original_query: str, user_answer: str) -> str:
        prompt = (
            "Combine the original question and the user's clarification into ONE "
            "clear standalone question. Return only the question.\n"
            f"Original: {original_query}\nClarification: {user_answer}"
        )
        try:
            refined = generate(prompt).strip()
            if refined:
                return refined
        except Exception:
            log.exception("Refine failed; using concatenation")
        return f"{original_query} ({user_answer})"