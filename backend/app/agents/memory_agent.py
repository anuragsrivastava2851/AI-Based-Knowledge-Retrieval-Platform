import threading
import time
from collections import deque
from dataclasses import dataclass, field

import numpy as np

from app.core.llm import LLMError, generate_json
from app.core.logging import get_logger
from app.core.semantic import normalize
from app.ingestion.embedder import embed_texts

log = get_logger(__name__)

CONTEXTUALIZE_PROMPT = """You rewrite user messages in a multi-turn conversation.
Using the conversation excerpts, produce a standalone question that can be understood
without them. If the message is already standalone, return it unchanged. Resolve
references (pronouns, "that document", "the second one") only from the excerpts.
If the message depends on earlier context that the excerpts do not provide, set
"context_sufficient" to false.

Conversation excerpts:
<<CONTEXT>>

Message: <<QUERY>>

Reply with JSON only:
{"standalone_query": "<string>", "context_sufficient": true|false}"""


@dataclass
class Turn:
    query: str
    answer: str
    domain: str | None
    documents: list[str] = field(default_factory=list)
    embedding: list[float] = field(default_factory=list)
    ts: float = field(default_factory=time.time)


@dataclass
class Session:
    turns: deque = field(default_factory=lambda: deque(maxlen=20))
    pending_query: str | None = None      # original query waiting for a clarification reply
    last_active: float = field(default_factory=time.time)


@dataclass
class Contextualized:
    standalone_query: str
    context_missing: bool = False


class MemoryAgent:
    """Keeps conversation history in RAM, separate from the knowledge base."""

    def __init__(self, max_turns_in_context: int = 3, max_context_chars: int = 1500,
                 min_similarity: float = 0.35, session_ttl_s: int = 3600):
        self.max_turns = max_turns_in_context
        self.max_chars = max_context_chars
        self.min_similarity = min_similarity
        self.ttl = session_ttl_s
        self._sessions: dict[str, Session] = {}
        self._lock = threading.Lock()

    # ---------- session handling ----------
    def session(self, session_id: str) -> Session:
        with self._lock:
            now = time.time()
            expired = [s for s, v in self._sessions.items() if now - v.last_active > self.ttl]
            for sid in expired:
                del self._sessions[sid]
            sess = self._sessions.setdefault(session_id, Session())
            sess.last_active = now
            return sess

    def reset(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)

    def add_turn(self, session_id: str, turn: Turn) -> None:
        if not turn.embedding:
            try:
                turn.embedding = embed_texts([f"{turn.query}\n{turn.answer[:300]}"])[0]
            except Exception:
                log.warning("Turn embedding failed; turn will only be used as most-recent context")
        self.session(session_id).turns.append(turn)

    # ---------- relevance ----------
    def relevant_turns(self, session_id: str, query: str, domain: str | None) -> list[Turn]:
        turns = [t for t in self.session(session_id).turns
                 if not (domain and t.domain and t.domain != domain)]   # no cross-domain bleed
        if not turns:
            return []

        picked = [turns[-1]]                                            # latest turn is always kept
        rest = [t for t in turns[:-1] if t.embedding]
        if rest:
            try:
                q = normalize(embed_texts([query]))[0]
                sims = normalize([t.embedding for t in rest]) @ q
                for i in np.argsort(-sims):
                    if sims[i] >= self.min_similarity and len(picked) < self.max_turns:
                        picked.append(rest[i])
            except Exception:
                log.warning("Relevance scoring failed; using most recent turn only")
        return sorted(picked, key=lambda t: t.ts)

    def context_text(self, session_id: str, query: str, domain: str | None) -> str:
        """History text for the LLM, capped so it never grows too large."""
        blocks, used = [], 0
        for t in reversed(self.relevant_turns(session_id, query, domain)):   # newest first
            block = f"User: {t.query}\nAssistant: {t.answer[:300]}"
            if used + len(block) > self.max_chars:
                break
            blocks.append(block)
            used += len(block)
        return "\n\n".join(reversed(blocks))

    # ---------- follow-up resolution ----------
    def contextualize(self, session_id: str, query: str, domain: str | None) -> Contextualized:
        context = self.context_text(session_id, query, domain)
        if not context:
            return Contextualized(query)          # no history: nothing to resolve against

        prompt = CONTEXTUALIZE_PROMPT.replace("<<CONTEXT>>", context).replace("<<QUERY>>", query)
        try:
            data = generate_json(prompt)
        except LLMError:
            log.exception("Contextualization failed; using original query")
            return Contextualized(query)

        standalone = str(data.get("standalone_query", "")).strip()
        if not standalone:
            return Contextualized(query)
        return Contextualized(standalone, context_missing=data.get("context_sufficient") is False)