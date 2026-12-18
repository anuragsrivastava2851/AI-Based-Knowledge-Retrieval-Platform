from fastapi import APIRouter

from app.orchestrator import resolve_query
from app.schemas import FinalResponse, QueryRequest

router = APIRouter(tags=["query"])


# "def" (not "async def") on purpose: the pipeline blocks, so FastAPI runs it in a worker thread
@router.post("/query", response_model=FinalResponse)
def ask(request: QueryRequest):
    return resolve_query(request)