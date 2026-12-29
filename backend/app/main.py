from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.analytics.setup import init_analytics
from app.core.config import settings
from app.routes import analytics, chats, documents, evaluation, query

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_analytics()
    try:                                   # load the embedding model now, not on the first question
        from app.ingestion.vector_store import get_vector_store
        get_vector_store().search("warm up", k=1)
    except Exception:
        pass
    yield

app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],        # replace with the real frontend URL later
    allow_methods=["*"],
    allow_headers=["*"],
)

# documents -> /api/documents, query -> /api/query (chats and analytics already include /api)
app.include_router(documents.router, prefix="/api")
app.include_router(query.router, prefix="/api")
app.include_router(chats.router)
app.include_router(analytics.router)
app.include_router(evaluation.router)


@app.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name}