from pathlib import Path

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.analytics.config import analytics_settings
from app.analytics.models import Base
from app.core.logging import get_logger

log = get_logger(__name__)

DATA_DIR = Path(__file__).resolve().parents[2] / "data"          # backend/data
DEFAULT_URL = f"sqlite:///{DATA_DIR / 'analytics.db'}"

_engine: Engine | None = None
_session_factory: sessionmaker | None = None


def _normalize(url: str) -> str:
    """Make a Supabase/Postgres URL work with SQLAlchemy + psycopg2."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg2://" + url[len(prefix):]
    return url


def configure(url: str | None = None) -> None:
    """Create the engine and tables.

    Pass "sqlite://" for an in-memory database in tests. With no argument, uses
    ANALYTICS_DATABASE_URL (Supabase Postgres) if set, otherwise a local SQLite file.
    """
    global _engine, _session_factory
    url = _normalize((url or analytics_settings.database_url.strip() or DEFAULT_URL))

    if url.startswith("sqlite"):
        kwargs: dict = {"connect_args": {"check_same_thread": False}}
        if url in ("sqlite://", "sqlite:///:memory:"):
            kwargs["poolclass"] = StaticPool                      # one shared in-memory connection
        else:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
    else:
        kwargs = {"pool_pre_ping": True, "pool_size": 3, "max_overflow": 2, "pool_recycle": 1800}

    engine = create_engine(url, **kwargs)

    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_conn, _record):                 # allow readers while a write happens
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA busy_timeout=5000")
            cur.close()

    Base.metadata.create_all(engine)

    if engine.dialect.name == "postgresql":
        # Only the backend may touch these tables: block access through Supabase's public API.
        with engine.begin() as conn:
            for table in Base.metadata.sorted_tables:
                conn.execute(text(f'ALTER TABLE public."{table.name}" ENABLE ROW LEVEL SECURITY'))

    _engine = engine
    _session_factory = sessionmaker(bind=engine, expire_on_commit=False)


def session() -> Session:
    """Use as: with db.session() as s: ..."""
    if _session_factory is None:
        configure()
    return _session_factory()