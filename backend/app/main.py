from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.analytics.setup import init_analytics
from app.core.config import settings
from app.routes import analytics, chats, documents, query


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_analytics()          # create analytics.db and start recording chat interactions
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],        # replace with the real frontend URL later
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents.router)
app.include_router(query.router)
app.include_router(chats.router)
app.include_router(analytics.router)


@app.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name}