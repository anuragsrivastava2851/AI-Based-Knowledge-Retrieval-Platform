from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.analytics.models import Base

DATA_DIR = Path(__file__).resolve().parents[2] / "data"          # backend/data
DEFAULT_URL = f"sqlite:///{DATA_DIR / 'analytics.db'}"

_engine: Engine | None = None
_session_factory: sessionmaker | None = None


def configure(url: str | None = None) -> None:
    """Create the engine and tables. Pass "sqlite://" for an in-memory database in tests."""
    global _engine, _session_factory
    url = url or DEFAULT_URL
    kwargs: dict = {"connect_args": {"check_same_thread": False}}

    if url in ("sqlite://", "sqlite:///:memory:"):
        kwargs["poolclass"] = StaticPool                          # one shared in-memory connection
    else:
        DATA_DIR.mkdir(parents=True, exist_ok=True)

    engine = create_engine(url, **kwargs)

    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_conn, _record):                 # allow readers while a write happens
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA busy_timeout=5000")
            cur.close()

    Base.metadata.create_all(engine)
    _engine = engine
    _session_factory = sessionmaker(bind=engine, expire_on_commit=False)


def session() -> Session:
    """Use as: with db.session() as s: ..."""
    if _session_factory is None:
        configure()
    return _session_factory()