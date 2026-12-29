import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from sqlalchemy import text

from app.analytics import db
from app.analytics.config import analytics_settings
from app.core.config import settings
from app.schemas import DocumentRecord

_TABLE = "documents_registry"
_ready = False


def _online() -> bool:
    """True when a Supabase/Postgres URL is configured, otherwise the old JSON file is used."""
    return bool(analytics_settings.database_url.strip())


# ---------- local JSON file (used when no database URL is set) ----------

def _load() -> list[dict]:
    path = Path(settings.registry_path)
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def _save(items: list[dict]) -> None:
    path = Path(settings.registry_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(items, indent=2), encoding="utf-8")


# ---------- database table ----------

def _ensure() -> None:
    """Create the table once, lock it from the public API, and copy in any old JSON entries."""
    global _ready
    if _ready:
        return

    with db.session() as s:
        s.execute(
            text(
                f"CREATE TABLE IF NOT EXISTS {_TABLE} ("
                "document_id TEXT PRIMARY KEY, record TEXT NOT NULL, created_at TEXT NOT NULL)"
            )
        )
        s.commit()

    with db.session() as s:
        try:
            s.execute(text(f"ALTER TABLE public.{_TABLE} ENABLE ROW LEVEL SECURITY"))
            s.commit()
        except Exception:
            s.rollback()  # not Postgres, or already enabled

    # One-time copy of entries from the old JSON file into an empty table.
    with db.session() as s:
        count = s.execute(text(f"SELECT COUNT(*) FROM {_TABLE}")).scalar() or 0
        if count == 0:
            for item in _load():
                s.execute(
                    text(
                        f"INSERT INTO {_TABLE} (document_id, record, created_at) "
                        "VALUES (:id, :rec, :ts) ON CONFLICT (document_id) DO NOTHING"
                    ),
                    {
                        "id": item["document_id"],
                        "rec": json.dumps(item),
                        "ts": str(item.get("uploaded_at") or datetime.now(timezone.utc).isoformat()),
                    },
                )
            s.commit()

    _ready = True


def add(record: DocumentRecord) -> None:
    item = record.model_dump(mode="json")   # mode="json" turns datetime into text
    if not _online():
        items = _load()
        items.append(item)
        _save(items)
        return

    _ensure()
    with db.session() as s:
        s.execute(
            text(
                f"INSERT INTO {_TABLE} (document_id, record, created_at) VALUES (:id, :rec, :ts) "
                "ON CONFLICT (document_id) DO UPDATE SET record = EXCLUDED.record"
            ),
            {"id": item["document_id"], "rec": json.dumps(item), "ts": datetime.now(timezone.utc).isoformat()},
        )
        s.commit()


def list_all() -> list[DocumentRecord]:
    if not _online():
        return [DocumentRecord(**item) for item in _load()]

    _ensure()
    with db.session() as s:
        rows = s.execute(text(f"SELECT record FROM {_TABLE} ORDER BY created_at")).all()
    return [DocumentRecord(**json.loads(r[0])) for r in rows]


def get(document_id: str) -> Optional[DocumentRecord]:
    if not _online():
        for item in _load():
            if item["document_id"] == document_id:
                return DocumentRecord(**item)
        return None

    _ensure()
    with db.session() as s:
        row = s.execute(
            text(f"SELECT record FROM {_TABLE} WHERE document_id = :id"), {"id": document_id}
        ).first()
    return DocumentRecord(**json.loads(row[0])) if row else None


def remove(document_id: str) -> None:
    if not _online():
        _save([i for i in _load() if i["document_id"] != document_id])
        return

    _ensure()
    with db.session() as s:
        s.execute(text(f"DELETE FROM {_TABLE} WHERE document_id = :id"), {"id": document_id})
        s.commit()