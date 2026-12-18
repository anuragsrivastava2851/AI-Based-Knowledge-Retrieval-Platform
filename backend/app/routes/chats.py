from fastapi import APIRouter

from app.schemas_chat import ChatRequest, ChatResponse
from app.services.conversation import service

router = APIRouter(prefix="/api", tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    return service.handle(req.session_id, req.message, req.domain, req.input_mode)


@router.post("/chat/{session_id}/reset", status_code=204)
def reset_conversation(session_id: str) -> None:
    service.reset(session_id)