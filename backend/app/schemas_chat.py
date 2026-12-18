from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str = Field(min_length=1, max_length=1000)
    domain: Optional[str] = None
    input_mode: Literal["text", "voice"] = "text"


class SourceOut(BaseModel):
    """One retrieved chunk shown in the Response Transparency Panel."""
    chunk_id: str
    doc_name: str
    page: Optional[int] = None
    score: float
    text: str
    citation: str                       # e.g. "[1] handbook.pdf, p.3"
    used_in_answer: bool                # True if the Response Agent cited this chunk
    metadata: dict[str, Any] = Field(default_factory=dict)


class Transparency(BaseModel):
    query_type: str
    resolved_query: str
    sub_queries: list[str] = Field(default_factory=list)
    confidence_score: float
    confidence_level: Literal["high", "medium", "low", "none"]
    sources: list[SourceOut] = Field(default_factory=list)
    note: Optional[str] = None          # shown for low-confidence / no-evidence answers
    latency_ms: float


class ChatResponse(BaseModel):
    session_id: str
    status: Literal["answered", "clarification", "no_answer"]
    answer: Optional[str] = None
    clarification_question: Optional[str] = None
    transparency: Optional[Transparency] = None