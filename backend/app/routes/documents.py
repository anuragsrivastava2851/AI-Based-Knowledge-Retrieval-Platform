import shutil
from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import settings
from app.core.logging import get_logger
from app.ingestion import registry
from app.ingestion.extractor import SUPPORTED_EXTENSIONS, ExtractionError
from app.ingestion.pipeline import ingest_file
from app.ingestion.vector_store import get_vector_store
from app.schemas import DocumentRecord

logger = get_logger(__name__)
router = APIRouter(prefix="/documents", tags=["documents"])


# "def" (not "async def") on purpose: embedding is slow and blocking,
# so FastAPI runs it in a worker thread and the server stays responsive.
@router.post("/upload", response_model=DocumentRecord)
def upload_document(file: UploadFile = File(...), domain: str = Form(...)):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type '{ext}'. Use PDF, DOCX, TXT or CSV.")

    document_id = uuid4().hex
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    saved_path = upload_dir / f"{document_id}{ext}"

    try:
        # Keep the file on disk only while it is being read and indexed
        with saved_path.open("wb") as out:
            shutil.copyfileobj(file.file, out)

        # Reject files that are too big
        if saved_path.stat().st_size > settings.max_upload_mb * 1024 * 1024:
            raise HTTPException(413, f"File is larger than {settings.max_upload_mb} MB.")

        return ingest_file(
            str(saved_path),
            original_name=file.filename,
            domain=domain.strip().lower(),
            document_id=document_id,
        )
    except HTTPException:
        raise
    except ExtractionError as e:
        raise HTTPException(422, str(e))
    except Exception:
        logger.exception("Ingestion failed for %s", file.filename)
        raise HTTPException(500, "Something went wrong while processing the document.")
    finally:
        # The text now lives in the vector store, so the original file is not kept
        saved_path.unlink(missing_ok=True)


@router.get("", response_model=list[DocumentRecord])
def list_documents(domain: Optional[str] = None, owner: Optional[str] = None):
    items = registry.list_all()
    if owner:
        prefix = f"{owner.strip().lower()}__"
        items = [d for d in items if d.domain.startswith(prefix)]
    if domain:
        items = [d for d in items if d.domain == domain.strip().lower()]
    return items


@router.delete("/{document_id}")
def delete_document(document_id: str):
    if registry.get(document_id) is None:
        raise HTTPException(404, "Document not found.")
    get_vector_store().delete_document(document_id)      # remove its chunks
    for f in Path(settings.upload_dir).glob(f"{document_id}.*"):
        f.unlink(missing_ok=True)                         # remove any leftover file from before
    registry.remove(document_id)
    return {"deleted": document_id}