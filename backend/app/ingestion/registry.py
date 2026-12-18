import json
from pathlib import Path
from typing import Optional

from app.core.config import settings
from app.schemas import DocumentRecord


def _load() -> list[dict]:
    path = Path(settings.registry_path)
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def _save(items: list[dict]) -> None:
    path = Path(settings.registry_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(items, indent=2), encoding="utf-8")


def add(record: DocumentRecord) -> None:
    items = _load()
    items.append(record.model_dump(mode="json"))   # mode="json" turns datetime into text
    _save(items)


def list_all() -> list[DocumentRecord]:
    return [DocumentRecord(**item) for item in _load()]


def get(document_id: str) -> Optional[DocumentRecord]:
    for item in _load():
        if item["document_id"] == document_id:
            return DocumentRecord(**item)
    return None


def remove(document_id: str) -> None:
    _save([i for i in _load() if i["document_id"] != document_id])