import pytest

from app import orchestrator
from app.agents import query_agent, response_agent, retrieval_agent
from backend.app.core import llm2
from app.ingestion.vector_store import VectorStore
from app.schemas import (
    Chunk,
    ConfidenceLevel,
    QueryClassification,
    QueryRequest,
    QueryType,
    RetrievalResult,
    RetrievalStatus,
    RetrievedChunk,
    Route,
)


@pytest.fixture
def store(tmp_path, monkeypatch):
    s = VectorStore(persist_dir=str(tmp_path), collection_name="agents_test")
    s.add_chunks([
        Chunk(document_id="d1", doc_name="leave.txt", chunk_index=0, page=None,
              text="Every full-time employee gets 24 paid days of annual leave per year.",
              metadata={"domain": "hr"}),
        Chunk(document_id="d2", doc_name="lists.txt", chunk_index=0, page=None,
              text="A tuple is an immutable ordered collection written with parentheses.",
              metadata={"domain": "python"}),
    ])
    monkeypatch.setattr(retrieval_agent, "get_vector_store", lambda: s)
    return s


def classification(qtype=QueryType.FACTUAL):
    return QueryClassification(query_type=qtype, confidence=0.9, route=Route.RETRIEVAL)


# ---------- Query Understanding ----------
def test_classifier_uses_llm_output(monkeypatch):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "procedural", "confidence": 0.93, "reasoning": "x"})
    r = query_agent.classify_query("How do I apply for leave?")
    assert r.data.query_type == QueryType.PROCEDURAL
    assert r.data.route == Route.RETRIEVAL


def test_classifier_marks_ambiguous_for_clarification(monkeypatch):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "ambiguous", "confidence": 0.8})
    r = query_agent.classify_query("Tell me about it")
    assert r.data.route == Route.CLARIFICATION


def test_classifier_falls_back_when_llm_fails(monkeypatch):
    def boom(*a, **k):
        raise llm2.LLMError("down")
    monkeypatch.setattr(llm2, "generate_json", boom)
    r = query_agent.classify_query("What is the difference between a list and a tuple?")
    assert r.status == "success"
    assert r.data.query_type == QueryType.COMPARATIVE


# ---------- Retrieval ----------
def test_retrieval_finds_relevant_chunk(store):
    r = retrieval_agent.retrieve("How many days of annual leave do I get?", classification())
    assert r.status == "success"
    assert r.data.status == RetrievalStatus.SUCCESS
    assert r.data.chunks[0].chunk.doc_name == "leave.txt"


def test_retrieval_filters_irrelevant_query(store):
    r = retrieval_agent.retrieve("quantum chromodynamics gluon plasma", classification())
    assert r.data.status == RetrievalStatus.NO_RESULTS
    assert r.data.chunks == []


def test_retrieval_error_is_returned_not_raised(monkeypatch):
    def boom():
        raise RuntimeError("db down")
    monkeypatch.setattr(retrieval_agent, "get_vector_store", boom)
    r = retrieval_agent.retrieve("anything", classification())
    assert r.status == "error"


# ---------- Response generation ----------
def make_retrieval(score):
    chunk = Chunk(document_id="d1", doc_name="leave.txt", page=2, chunk_index=0,
                  text="Employees get 24 paid days of annual leave.")
    return RetrievalResult(query="q", query_type=QueryType.FACTUAL, status=RetrievalStatus.SUCCESS,
                           chunks=[RetrievedChunk(chunk=chunk, score=score)])


def test_response_with_no_chunks_never_calls_llm(monkeypatch):
    def boom(*a, **k):
        raise AssertionError("LLM must not be called")
    monkeypatch.setattr(llm2, "generate", boom)
    empty = RetrievalResult(query="q", query_type=QueryType.FACTUAL,
                            status=RetrievalStatus.NO_RESULTS, chunks=[])
    r = response_agent.generate_response("q", classification(), empty)
    assert r.data.confidence_level == ConfidenceLevel.NONE
    assert "could not find" in r.data.answer.lower()


def test_response_has_sources_and_high_confidence(monkeypatch):
    monkeypatch.setattr(llm2, "generate", lambda *a, **k: "Employees get 24 days [1].")
    r = response_agent.generate_response("q", classification(), make_retrieval(0.8))
    assert r.data.confidence_level == ConfidenceLevel.HIGH
    assert r.data.sources[0].doc_name == "leave.txt"
    assert r.data.sources[0].page == 2


def test_response_insufficient_information(monkeypatch):
    monkeypatch.setattr(llm2, "generate", lambda *a, **k: "INSUFFICIENT_INFORMATION")
    r = response_agent.generate_response("q", classification(), make_retrieval(0.5))
    assert r.data.confidence_level == ConfidenceLevel.NONE
    assert r.data.sources == []


def test_response_low_confidence_adds_note(monkeypatch):
    monkeypatch.setattr(llm2, "generate", lambda *a, **k: "Maybe 24 days [1].")
    r = response_agent.generate_response("q", classification(), make_retrieval(0.36))
    assert r.data.confidence_level == ConfidenceLevel.LOW
    assert r.data.answer.startswith("Note:")


def test_response_llm_failure_returns_error(monkeypatch):
    def boom(*a, **k):
        raise llm2.LLMError("quota")
    monkeypatch.setattr(llm2, "generate", boom)
    r = response_agent.generate_response("q", classification(), make_retrieval(0.8))
    assert r.status == "error"


# ---------- Orchestrator (end to end, fake LLM) ----------
def fake_llm(monkeypatch, answer="Employees get 24 days [1]."):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "factual", "confidence": 0.9})
    monkeypatch.setattr(llm2, "generate", lambda *a, **k: answer)


def test_pipeline_end_to_end(store, monkeypatch):
    fake_llm(monkeypatch)
    r = orchestrator.resolve_query(QueryRequest(query="How many days of annual leave do employees get?"))
    assert "24" in r.answer
    assert r.sources[0].doc_name == "leave.txt"
    assert r.confidence_level != ConfidenceLevel.NONE


def test_pipeline_unavailable_information(store, monkeypatch):
    fake_llm(monkeypatch)
    r = orchestrator.resolve_query(QueryRequest(query="quantum chromodynamics gluon plasma theory"))
    assert r.confidence_level == ConfidenceLevel.NONE
    assert r.sources == []


def test_pipeline_ambiguous_goes_to_clarification(store, monkeypatch):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "ambiguous", "confidence": 0.9})
    r = orchestrator.resolve_query(QueryRequest(query="Tell me about it"))
    assert r.query_type == QueryType.AMBIGUOUS
    assert "unclear" in r.answer.lower()


def test_pipeline_survives_generation_failure(store, monkeypatch):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "factual", "confidence": 0.9})
    def boom(*a, **k):
        raise llm2.LLMError("down")
    monkeypatch.setattr(llm2, "generate", boom)
    r = orchestrator.resolve_query(QueryRequest(query="How many days of annual leave do employees get?"))
    assert "could not write the answer" in r.answer
    assert r.sources


def test_pipeline_survives_retrieval_failure(monkeypatch):
    monkeypatch.setattr(llm2, "generate_json",
                        lambda *a, **k: {"query_type": "factual", "confidence": 0.9})
    def boom():
        raise RuntimeError("db down")
    monkeypatch.setattr(retrieval_agent, "get_vector_store", boom)
    r = orchestrator.resolve_query(QueryRequest(query="How many days of annual leave?"))
    assert "went wrong" in r.answer