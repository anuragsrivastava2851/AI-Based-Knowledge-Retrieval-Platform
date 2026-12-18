import pytest

from app.ingestion.vector_store import VectorStore
from app.schemas import Chunk


@pytest.fixture
def store(tmp_path):
    # A fresh temporary database for each test, so nothing pollutes your real data
    return VectorStore(persist_dir=str(tmp_path), collection_name="test_kb")


def make_chunk(text, doc="doc.pdf", doc_id="d1", index=0, page=1, domain="hr"):
    return Chunk(
        document_id=doc_id,
        doc_name=doc,
        page=page,
        chunk_index=index,
        text=text,
        metadata={"domain": domain},
    )


def test_add_and_count(store):
    saved = store.add_chunks([make_chunk("Employees get 24 days of annual leave.")])
    assert saved == 1
    assert store.count() == 1


def test_search_finds_meaning_not_just_words(store):
    store.add_chunks([
        make_chunk("Employees are entitled to 24 days of annual leave.", index=0),
        make_chunk("Python lists are created with square brackets.", index=1, domain="python"),
    ])
    results = store.search("How many vacation days do I get?", k=2)
    assert "annual leave" in results[0].chunk.text
    assert results[0].score > results[1].score


def test_metadata_is_preserved(store):
    store.add_chunks([make_chunk("Leave policy text.", doc="hr_policy.pdf", page=3)])
    r = store.search("leave policy", k=1)[0]
    assert r.chunk.doc_name == "hr_policy.pdf"
    assert r.chunk.page == 3
    assert r.chunk.metadata["domain"] == "hr"
    assert 0.0 <= r.score <= 1.0


def test_missing_page_comes_back_as_none(store):
    store.add_chunks([make_chunk("Some csv row text.", page=None)])
    assert store.search("csv row", k=1)[0].chunk.page is None


def test_domain_filter(store):
    store.add_chunks([
        make_chunk("Annual leave is 24 days.", index=0, domain="hr"),
        make_chunk("Use a for loop to repeat code.", index=1, domain="python"),
    ])
    results = store.search("loop", k=5, domain="python")
    assert len(results) == 1
    assert results[0].chunk.metadata["domain"] == "python"


def test_delete_document(store):
    store.add_chunks([
        make_chunk("Chunk of doc one.", doc_id="d1", index=0),
        make_chunk("Chunk of doc two.", doc_id="d2", index=0),
    ])
    store.delete_document("d1")
    assert store.count() == 1


def test_search_empty_store_returns_nothing(store):
    assert store.search("anything") == []