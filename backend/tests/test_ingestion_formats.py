import pytest
from docx import Document

from app.ingestion import pipeline, registry
from app.ingestion.vector_store import VectorStore


@pytest.fixture
def isolated(tmp_path, monkeypatch):
    store = VectorStore(persist_dir=str(tmp_path / "db"), collection_name="formats_test")
    monkeypatch.setattr(pipeline, "get_vector_store", lambda: store)
    monkeypatch.setattr(registry, "add", lambda record: None)    # don't touch the real registry
    return store


def test_txt_ingestion(isolated, tmp_path):
    f = tmp_path / "a.txt"
    f.write_text("Annual leave is 24 days. " * 40, encoding="utf-8")
    record = pipeline.ingest_file(str(f), "a.txt", "hr", "doc-txt")
    assert record.num_chunks > 0 and isolated.count() == record.num_chunks


def test_csv_ingestion(isolated, tmp_path):
    f = tmp_path / "a.csv"
    f.write_text("name,dept\n" + "\n".join(f"Person{i},HR" for i in range(50)), encoding="utf-8")
    record = pipeline.ingest_file(str(f), "a.csv", "hr", "doc-csv")
    assert record.num_chunks > 0


def test_docx_ingestion(isolated, tmp_path):
    f = tmp_path / "a.docx"
    d = Document()
    for i in range(30):
        d.add_paragraph(f"Policy paragraph number {i} about annual leave and sick leave rules.")
    d.save(f)
    record = pipeline.ingest_file(str(f), "a.docx", "hr", "doc-docx")
    assert record.num_chunks > 0