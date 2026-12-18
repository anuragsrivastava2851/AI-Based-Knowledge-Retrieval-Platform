import json

from app.analytics import db
from app.analytics.models import QueryLog
from app.core.logging import get_logger
from app.ingestion.embedder import embed_texts

log = get_logger(__name__)


def _embed_json(text: str) -> str | None:
    """Vector of the resolved question, stored so insights.py can group similar questions."""
    try:
        return json.dumps(embed_texts([text])[0])
    except Exception:
        log.warning("Embedding failed; this row will be left out of topic clustering")
        return None


def record_event(event) -> None:
    """Save one interaction. Used as ConversationService.recorder."""
    # Clarification requests are not real questions, so they are never clustered.
    embedding = None if event.status == "clarification" else _embed_json(event.resolved_query)

    with db.session() as s:
        s.add(QueryLog(
            session_id=event.session_id,
            domain=event.domain,
            query=event.query,
            resolved_query=event.resolved_query,
            query_type=event.query_type,
            status=event.status,
            confidence=float(event.confidence),
            num_sources=int(event.num_sources),
            top_score=float(event.top_score),
            documents=json.dumps(event.documents),
            clarification_asked=bool(event.clarification_asked),
            input_mode=event.input_mode,
            latency_ms=float(event.latency_ms),
            embedding=embedding,
        ))
        s.commit()