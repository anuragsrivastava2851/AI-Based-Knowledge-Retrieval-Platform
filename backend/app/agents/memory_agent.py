import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Optional

from app.core.llm import LLMError, generate_json
from app.core.logging import get_logger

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

# Messages with at least this many words are treated as already standalone (saves an LLM call).
STANDALONE_MIN_WORDS = 8


@dataclass
class Turn:
    query: str
    answer: str
    domain: Optional[str]
    documents: list[str] = field(default_factory=list)
    ts: float = field(default_factory=time.time)


@dataclass
class Session:
    turns: deque = field(default_factory=lambda: deque(maxlen=20))
    pending_query: Optional[str] = None
    last_active: float = field(default_factory=time.time)


@dataclass
class Contextualized:
    standalone_query: str
    context_missing: bool = False


class MemoryAgent:
    """Keeps short-term conversation history in RAM, separate from the knowledge base."""

    def __init__(self, max_turns_in_context: int = 3, max_context_chars: int = 1500,
                 session_ttl_s: int = 3600):
        self.max_turns = max_turns_in_context
        self.max_chars = max_context_chars
        self.ttl = session_ttl_s
        self._sessions: dict[str, Session] = {}
        self._lock = threading.Lock()

    # ---------- sessions ----------
    def session(self, session_id: str) -> Session:
        with self._lock:
            now = time.time()
            for sid in [s for s, v in self._sessions.items() if now - v.last_active > self.ttl]:
                del self._sessions[sid]
            sess = self._sessions.setdefault(session_id, Session())
            sess.last_active = now
            return sess

    def reset(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)

    def add_turn(self, session_id: str, turn: Turn) -> None:
        self.session(session_id).turns.append(turn)

    # ---------- context ----------
    def relevant_turns(self, session_id: str, query: str, domain: Optional[str]) -> list[Turn]:
        """Most recent turns from the same domain (no cross-domain bleed)."""
        turns = [t for t in self.session(session_id).turns
                 if not (domain and t.domain and t.domain != domain)]
        return turns[-self.max_turns:]

    def context_text(self, session_id: str, query: str, domain: Optional[str]) -> str:
        blocks, used = [], 0
        for t in reversed(self.relevant_turns(session_id, query, domain)):   # newest first under the cap
            block = f"User: {t.query}\nAssistant: {t.answer[:300]}"
            if used + len(block) > self.max_chars:
                break
            blocks.append(block)
            used += len(block)
        return "\n\n".join(reversed(blocks))

    def contextualize(self, session_id: str, query: str, domain: Optional[str]) -> Contextualized:
        context = self.context_text(session_id, query, domain)
        if not context:
            return Contextualized(query)                    # no history: nothing to resolve against
        if len(query.split()) >= STANDALONE_MIN_WORDS:
            return Contextualized(query)                    # long message: already standalone, skip LLM

        prompt = CONTEXTUALIZE_PROMPT.replace("<<CONTEXT>>", context).replace("<<QUERY>>", query)
        try:
            data = generate_json(prompt)
        except (LLMError, Exception):
            log.exception("Contextualization failed; using original query")
            return Contextualized(query)

        standalone = str(data.get("standalone_query", "")).strip()
        if not standalone:
            return Contextualized(query)
        return Contextualized(standalone, context_missing=data.get("context_sufficient") is False)