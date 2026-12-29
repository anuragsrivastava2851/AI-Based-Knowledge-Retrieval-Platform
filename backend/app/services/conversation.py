import json
import time
import uuid
from dataclasses import dataclass, field
from typing import Callable, Optional

from sqlalchemy import text

from app.agents.clarification_agent import ClarificationAgent
from app.agents.memory_agent import MemoryAgent, Turn
from app.core.logging import get_logger
from app.orchestrator import Resolution, resolve_query_detailed
from app.schemas import ConfidenceLevel, QueryRequest, RetrievedChunk
from app.schemas_chat import ChatResponse, SourceOut, Transparency

log = get_logger(__name__)

NO_ANSWER_TEXT = (
    "I could not find enough information in the knowledge base to answer this reliably. "
    "Try rephrasing, or the topic may not be covered yet."
)
PIPELINE_ERROR_TEXT = "Something went wrong while answering this question. Please try again."
CONTEXT_MISSING_QUESTION = "Which topic or document are you referring to?"
MAX_SAVED_TURNS = 20

LEVEL_RANK = {
    ConfidenceLevel.NONE: 0,
    ConfidenceLevel.LOW: 1,
    ConfidenceLevel.MEDIUM: 2,
    ConfidenceLevel.HIGH: 3,
}
NOTES = {
    ConfidenceLevel.LOW: "Low confidence: the retrieved evidence is only weakly related to your question.",
    ConfidenceLevel.NONE: "No sufficiently relevant source was found in the knowledge base.",
}


@dataclass
class QueryEvent:
    """One interaction, handed to the analytics module (Step 5)."""
    session_id: str
    domain: Optional[str]
    query: str
    resolved_query: str
    query_type: str
    status: str                          # answered | no_answer | clarification
    confidence: float
    documents: list[str]
    num_sources: int
    top_score: float
    clarification_asked: bool
    input_mode: str
    latency_ms: float


@dataclass
class _Outcome:
    answer: str
    query_type: str
    confidence_score: float
    confidence_level: ConfidenceLevel
    evidence: list[tuple[RetrievedChunk, bool]] = field(default_factory=list)   # (chunk, used_in_answer)


def _to_outcome(resolution: Resolution) -> _Outcome:
    response = resolution.response
    used_ids = {s.chunk_id for s in response.sources}
    chunks = resolution.retrieval.chunks if resolution.retrieval else []
    return _Outcome(
        answer=response.answer,
        query_type=response.query_type.value,
        confidence_score=response.confidence_score,
        confidence_level=response.confidence_level,
        evidence=[(rc, rc.chunk.chunk_id in used_ids) for rc in chunks],
    )


def _merge(questions: list[str], outcomes: list[_Outcome]) -> _Outcome:
    """Combine the answers of a multi-part query. The weakest part sets the confidence."""
    if len(outcomes) == 1:
        return outcomes[0]

    answer = "\n\n".join(f"**{q}**\n{o.answer}" for q, o in zip(questions, outcomes))

    best: dict[str, tuple[RetrievedChunk, bool]] = {}
    for o in outcomes:
        for rc, used in o.evidence:
            cid = rc.chunk.chunk_id
            if cid not in best or rc.score > best[cid][0].score:
                best[cid] = (rc, used)

    types = {o.query_type for o in outcomes}
    return _Outcome(
        answer=answer,
        query_type=types.pop() if len(types) == 1 else "multi_part",
        confidence_score=min(o.confidence_score for o in outcomes),
        confidence_level=min((o.confidence_level for o in outcomes), key=LEVEL_RANK.get),
        evidence=list(best.values()),
    )


def _to_source(index: int, rc: RetrievedChunk, used: bool) -> SourceOut:
    c = rc.chunk
    citation = f"[{index}] {c.doc_name}" + (f", p.{c.page}" if c.page else "")
    return SourceOut(
        chunk_id=c.chunk_id, doc_name=c.doc_name, page=c.page, score=round(rc.score, 4),
        text=c.text, citation=citation, used_in_answer=used, metadata=c.metadata,
    )


# ---------- Supabase storage for follow-up memory ----------
_table_ready = False


def _memory_db():
    """Return the database module, or None if Supabase is not configured."""
    global _table_ready
    from app.analytics import db                      # imported here to avoid import cycles
    from app.analytics.config import analytics_settings

    if not analytics_settings.database_url.strip():
        return None
    if not _table_ready:
        with db.session() as s:
            s.execute(text(
                "CREATE TABLE IF NOT EXISTS chat_memory (session_id TEXT PRIMARY KEY, "
                "turns TEXT NOT NULL, pending_query TEXT, updated_at TIMESTAMPTZ DEFAULT now())"
            ))
            s.execute(text("ALTER TABLE chat_memory ENABLE ROW LEVEL SECURITY"))
            s.commit()
        _table_ready = True
    return db


def _read_memory(db, sid: str) -> tuple[list[dict], Optional[str]]:
    with db.session() as s:
        row = s.execute(
            text("SELECT turns, pending_query FROM chat_memory WHERE session_id = :id"), {"id": sid}
        ).first()
    return (json.loads(row[0]), row[1]) if row else ([], None)


class ConversationService:
    """Turns one chat message into an answer: memory -> clarification -> pipeline -> transparency."""

    def __init__(self, recorder: Optional[Callable[[QueryEvent], None]] = None):
        self.memory = MemoryAgent()
        self.clarifier = ClarificationAgent()
        self.recorder = recorder            # set by the analytics module in Step 5
        self._loaded: set[str] = set()      # sessions already read from Supabase

    # ---------- public ----------
    def handle(self, session_id: Optional[str], message: str, domain: Optional[str] = None,
               input_mode: str = "text") -> ChatResponse:
        if session_id:
            self._load_memory(session_id)
        response = self._answer(session_id, message, domain, input_mode)
        self._save_memory(response, domain)
        return response

    def reset(self, session_id: str) -> None:
        self.memory.reset(session_id)
        self._loaded.discard(session_id)
        try:
            db = _memory_db()
            if db:
                with db.session() as s:
                    s.execute(text("DELETE FROM chat_memory WHERE session_id = :id"), {"id": session_id})
                    s.commit()
        except Exception:
            log.exception("Could not delete chat memory")

    # ---------- internals ----------
    def _load_memory(self, sid: str) -> None:
        if sid in self._loaded:
            return
        try:
            db = _memory_db()
            if not db:
                return
            turns, pending = _read_memory(db, sid)
            for t in turns:
                self.memory.add_turn(sid, Turn(**t))
            self.memory.session(sid).pending_query = pending
            self._loaded.add(sid)
        except Exception:
            log.exception("Could not load chat memory")

    def _save_memory(self, response: ChatResponse, domain: Optional[str]) -> None:
        sid = response.session_id
        self._loaded.add(sid)
        try:
            db = _memory_db()
            if not db:
                return
            turns, _ = _read_memory(db, sid)
            info = response.transparency
            if info:                                   # clarification replies have none
                turns.append({
                    "query": info.resolved_query,
                    "answer": response.answer,
                    "domain": (domain or "").strip().lower() or None,
                    "documents": sorted({src.doc_name for src in info.sources}),
                })
            with db.session() as s:
                s.execute(text(
                    "INSERT INTO chat_memory (session_id, turns, pending_query) VALUES (:id, :t, :p) "
                    "ON CONFLICT (session_id) DO UPDATE SET turns = EXCLUDED.turns, "
                    "pending_query = EXCLUDED.pending_query, updated_at = now()"
                ), {"id": sid, "t": json.dumps(turns[-MAX_SAVED_TURNS:]),
                    "p": self.memory.session(sid).pending_query})
                s.commit()
        except Exception:
            log.exception("Could not save chat memory")

    def _answer(self, session_id: Optional[str], message: str, domain: Optional[str],
                input_mode: str) -> ChatResponse:
        started = time.perf_counter()
        sid = session_id or uuid.uuid4().hex
        message = message.strip()
        domain = (domain or "").strip().lower() or None
        session = self.memory.session(sid)

        clarified = False
        sub_queries: list[str] = []

        if session.pending_query:
            # The user is answering our clarification question.
            original, session.pending_query = session.pending_query, None
            query = self.clarifier.refine(original, message)
            clarified = True
        else:
            contextual = self.memory.contextualize(sid, message, domain)
            query = contextual.standalone_query
            if contextual.context_missing:
                return self._ask(sid, session, domain, message, query, CONTEXT_MISSING_QUESTION,
                                 input_mode, started)

            history = self.memory.context_text(sid, message, domain)
            decision = self.clarifier.decide(query, history)
            if decision.needs_clarification:
                return self._ask(sid, session, domain, message, query, decision.question,
                                 input_mode, started)
            sub_queries = decision.sub_queries

        questions = sub_queries or [query]
        outcome = _merge(questions, [self._resolve_one(q, domain) for q in questions])

        status = ("answered"
                  if outcome.evidence and outcome.confidence_level != ConfidenceLevel.NONE
                  else "no_answer")
        answer = outcome.answer.strip() or (NO_ANSWER_TEXT if status == "no_answer" else PIPELINE_ERROR_TEXT)
        latency_ms = (time.perf_counter() - started) * 1000

        documents = sorted({rc.chunk.doc_name for rc, _ in outcome.evidence})
        self.memory.add_turn(sid, Turn(query=query, answer=answer, domain=domain, documents=documents))
        self._record(QueryEvent(
            session_id=sid, domain=domain, query=message, resolved_query=query,
            query_type=outcome.query_type, status=status, confidence=outcome.confidence_score,
            documents=documents, num_sources=len(outcome.evidence),
            top_score=max((rc.score for rc, _ in outcome.evidence), default=0.0),
            clarification_asked=clarified, input_mode=input_mode, latency_ms=latency_ms,
        ))

        return ChatResponse(
            session_id=sid,
            status=status,
            answer=answer,
            transparency=Transparency(
                query_type=outcome.query_type,
                resolved_query=query,
                sub_queries=sub_queries,
                confidence_score=round(outcome.confidence_score, 3),
                confidence_level=outcome.confidence_level.value,
                sources=[_to_source(i, rc, used) for i, (rc, used) in enumerate(outcome.evidence, 1)],
                note=NOTES.get(outcome.confidence_level),
                latency_ms=round(latency_ms, 1),
            ),
        )

    def _resolve_one(self, question: str, domain: Optional[str]) -> _Outcome:
        try:
            request = QueryRequest(query=question[:1000], domain=domain)
            return _to_outcome(resolve_query_detailed(request, allow_clarification_route=False))
        except Exception:
            log.exception("Pipeline failed for: %s", question)
            return _Outcome(answer=PIPELINE_ERROR_TEXT, query_type="factual",
                            confidence_score=0.0, confidence_level=ConfidenceLevel.NONE)

    def _ask(self, sid, session, domain, message, query, question, input_mode, started) -> ChatResponse:
        session.pending_query = query            # keep the original query while we wait
        self._record(QueryEvent(
            session_id=sid, domain=domain, query=message, resolved_query=query,
            query_type="ambiguous", status="clarification", confidence=0.0, documents=[],
            num_sources=0, top_score=0.0, clarification_asked=True, input_mode=input_mode,
            latency_ms=(time.perf_counter() - started) * 1000,
        ))
        return ChatResponse(session_id=sid, status="clarification", clarification_question=question)

    def _record(self, event: QueryEvent) -> None:
        if self.recorder is None:
            return
        try:
            self.recorder(event)
        except Exception:
            log.exception("Analytics recording failed")     # analytics must never break a chat


service = ConversationService()