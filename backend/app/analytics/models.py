from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)    # stored as naive UTC


class Base(DeclarativeBase):
    pass


class QueryLog(Base):
    """One row per user interaction (answer, no-answer or clarification request)."""

    __tablename__ = "query_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String, index=True)
    ts: Mapped[datetime] = mapped_column(DateTime, index=True, default=_utcnow)

    domain: Mapped[Optional[str]] = mapped_column(String, index=True, nullable=True)
    query: Mapped[str] = mapped_column(Text)                  # what the user typed or said
    resolved_query: Mapped[str] = mapped_column(Text)         # standalone version used for retrieval
    query_type: Mapped[str] = mapped_column(String, index=True, default="factual")
    status: Mapped[str] = mapped_column(String, index=True)   # answered | no_answer | clarification

    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    num_sources: Mapped[int] = mapped_column(Integer, default=0)
    top_score: Mapped[float] = mapped_column(Float, default=0.0)
    documents: Mapped[str] = mapped_column(Text, default="[]")            # JSON list of document names

    clarification_asked: Mapped[bool] = mapped_column(Boolean, default=False)
    input_mode: Mapped[str] = mapped_column(String, default="text")       # text | voice
    latency_ms: Mapped[float] = mapped_column(Float, default=0.0)

    embedding: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON vector of resolved_query