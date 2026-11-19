import os
import uuid

from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import database as db
import vectorstore as vs
from agents import orchestrator
from config import UPLOAD_DIR
from ingestion import make_chunks

ALLOWED = {"pdf", "docx", "txt", "csv"}
MAX_BYTES = 20 * 1024 * 1024

os.makedirs(UPLOAD_DIR, exist_ok=True)
db.init_db()

app = FastAPI(title="AI Knowledge Retrieval Platform")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # development only; restrict in production
    allow_methods=["*"],
    allow_headers=["*"],
)


def process_document(doc_id: str):
    """Ingestion pipeline: extract -> clean -> chunk -> embed -> index."""
    doc = db.get_document(doc_id)
    path = os.path.join(UPLOAD_DIR, f"{doc_id}.{doc['type']}")
    try:
        db.update_document(doc_id, status="Processing")
        vs.delete_doc(doc_id)  # makes re-index safe
        chunks = make_chunks(path, doc["type"], doc_id, doc["filename"])
        if not chunks:
            raise ValueError("No text could be extracted")
        vs.add_chunks(chunks)
        db.update_document(doc_id, status="Indexed", chunk_count=len(chunks))
    except Exception as e:
        print("Ingestion failed:", e)
        db.update_document(doc_id, status="Failed", chunk_count=0)


@app.post("/api/documents/upload")
async def upload(bg: BackgroundTasks, file: UploadFile = File(...)):
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED:
        raise HTTPException(400, "Only PDF, DOCX, TXT and CSV files are allowed")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File too large (max 20MB)")

    doc_id = uuid.uuid4().hex
    with open(os.path.join(UPLOAD_DIR, f"{doc_id}.{ext}"), "wb") as f:
        f.write(data)
    db.add_document(doc_id, file.filename, ext, len(data))
    bg.add_task(process_document, doc_id)
    return {"id": doc_id, "filename": file.filename, "type": ext,
            "size": len(data), "status": "Processing"}


@app.get("/api/documents")
def list_documents():
    return db.list_documents()


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    doc = db.get_document(doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    vs.delete_doc(doc_id)
    path = os.path.join(UPLOAD_DIR, f"{doc_id}.{doc['type']}")
    if os.path.exists(path):
        os.remove(path)
    db.delete_document(doc_id)
    return {"ok": True}


@app.post("/api/documents/{doc_id}/reindex")
def reindex(doc_id: str, bg: BackgroundTasks):
    if not db.get_document(doc_id):
        raise HTTPException(404, "Document not found")
    db.update_document(doc_id, status="Processing")
    bg.add_task(process_document, doc_id)
    return {"ok": True}


class ChatRequest(BaseModel):
    session_id: str
    message: str


@app.post("/api/chat")
def chat(req: ChatRequest):
    result = orchestrator.handle(req.session_id, req.message)
    if not result["needs_clarification"]:
        db.log_query(req.session_id, req.message,
                     result["confidence"], result["answer_found"])
    return result


@app.get("/api/analytics")
def get_analytics():
    return db.analytics()
