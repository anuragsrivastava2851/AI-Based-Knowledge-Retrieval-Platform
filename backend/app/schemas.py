# The "contract" for all data moving between parts of the system.

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Generic, Optional, TypeVar
from uuid import uuid4

from pydantic import BaseModel, Field


# ---------- Enums (fixed lists of allowed values) ----------
class QueryType(str, Enum):
    FACTUAL = "factual"
    PROCEDURAL = "procedural"
    COMPARATIVE = "comparative"
    AMBIGUOUS = "ambiguous"


class Route(str, Enum):
    RETRIEVAL = "retrieval"
    CLARIFICATION = "clarification"   # handled in Milestone 3


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    NONE = "none"


class RetrievalStatus(str, Enum):
    SUCCESS = "success"
    NO_RESULTS = "no_results"


# ---------- Knowledge base ----------
class Chunk(BaseModel):
    chunk_id: str = Field(default_factory=lambda: str(uuid4()))
    document_id: str
    doc_name: str
    page: Optional[int] = None
    chunk_index: int
    text: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class DocumentRecord(BaseModel):
    document_id: str = Field(default_factory=lambda: str(uuid4()))
    filename: str
    file_type: str                      # pdf | docx | txt | csv
    domain: str                         # e.g. "hr" or "python"
    num_chunks: int = 0
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# ---------- Query flow ----------
class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    top_k: Optional[int] = None


class QueryClassification(BaseModel):
    query_type: QueryType
    confidence: float = Field(ge=0.0, le=1.0)
    route: Route
    reasoning: Optional[str] = None


class RetrievedChunk(BaseModel):
    chunk: Chunk
    score: float = Field(ge=0.0, le=1.0)


class RetrievalResult(BaseModel):
    query: str
    query_type: QueryType
    status: RetrievalStatus
    chunks: list[RetrievedChunk] = Field(default_factory=list)


# ---------- Final output ----------
class SourceCitation(BaseModel):
    doc_name: str
    page: Optional[int] = None
    chunk_id: str
    score: float

class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    top_k: Optional[int] = None
    

class FinalResponse(BaseModel):
    query: str
    query_type: QueryType
    answer: str
    sources: list[SourceCitation] = Field(default_factory=list)
    confidence_level: ConfidenceLevel
    confidence_score: float = Field(ge=0.0, le=1.0)


# ---------- Standard envelope every agent returns (needed for M2.4) ----------
T = TypeVar("T")


class AgentResult(BaseModel, Generic[T]):
    status: str                         # "success" | "error"
    data: Optional[T] = None
    error: Optional[str] = None