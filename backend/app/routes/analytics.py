from datetime import datetime, time
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import inspect

from app.analytics import db, insights
from app.analytics.models import Base

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

SEP = "__"      # documents are stored under "<user id>__<domain>"


def _day(value: Optional[str], end: bool = False) -> Optional[datetime]:
    """Accepts 2026-12-18 or a full ISO timestamp. An end date includes the whole day."""
    if not value:
        return None
    day = datetime.fromisoformat(value[:10]).date()
    return datetime.combine(day, time.max if end else time.min)


def _plain(domain: Optional[str]) -> str:
    """'<user id>__sql' -> 'sql'"""
    if not domain:
        return "unspecified"
    return domain.split(SEP, 1)[1] if SEP in domain else domain


class Filters:
    def __init__(self, owner: Optional[str] = None, domain: Optional[str] = None,
                 status: Optional[str] = None, query_type: Optional[str] = None,
                 since: Optional[str] = None, until: Optional[str] = None,
                 min_conf: Optional[float] = Query(None, ge=0, le=1),
                 max_conf: Optional[float] = Query(None, ge=0, le=1)):
        self.owner = (owner or "").strip().lower() or None
        self.domain = (domain or "").strip().lower() or None
        self.rest = (status or None, query_type or None, _day(since), _day(until, end=True),
                     min_conf, max_conf)

    def rows(self):
        if not self.owner:                       # no owner given: everything (scripts, tests)
            return insights.fetch(self.domain, *self.rest)
        rows = insights.fetch(None, *self.rest)
        prefix = f"{self.owner}{SEP}"
        wanted = f"{prefix}{self.domain}" if self.domain else None
        return [
            r for r in rows
            if r.domain and (r.domain == wanted if wanted else r.domain.startswith(prefix))
        ]


def _summary(s: dict) -> dict:
    out = dict(s)
    out["clarification"] = out.pop("clarifications")
    out["by_domain"] = {_plain(k): v for k, v in out.get("by_domain", {}).items()}
    return out


def _theme(c: dict) -> dict:
    return {"theme": c["representative_query"], "count": c["count"]}


def _frequent(c: dict) -> dict:
    return {"question": c["representative_query"], "count": c["count"],
            "domain": ", ".join(sorted({_plain(d) for d in c["domains"]})),
            "avg_confidence": c["avg_confidence"]}


def _gap(c: dict) -> dict:
    return {"topic": c["representative_query"], "occurrences": c["low_confidence_count"],
            "avg_confidence": c["avg_confidence"],
            "domains": sorted({_plain(d) for d in c["domains"]}),
            "documents": c["documents"], "recommendation": c["recommendation"]}


def _unanswered(rows) -> list[dict]:
    return [{"query_id": str(r.id), "query": r.resolved_query, "domain": _plain(r.domain),
             "query_type": r.query_type, "status": r.status, "confidence_score": r.confidence,
             "asked_at": r.ts.isoformat()}
            for r in rows if insights.is_low(r)]


@router.get("/dashboard")
def dashboard(f: Filters = Depends()):
    rows = f.rows()
    return {
        "summary": _summary(insights.summary(rows)),
        "themes": [_theme(c) for c in insights.themes(rows)],
        "frequent_questions": [_frequent(c) for c in insights.frequent_questions(rows)],
        "knowledge_gaps": [_gap(c) for c in insights.gaps(rows)],
        "confidence_trend": insights.trend(rows),
    }


@router.get("/unanswered")
def unanswered(f: Filters = Depends()):
    return _unanswered(f.rows())


@router.get("/gaps")
def gaps(f: Filters = Depends()):
    return [_gap(c) for c in insights.gaps(f.rows())]


@router.delete("")
def clear_analytics(owner: str):
    """Delete the logged analytics rows that belong to this account only."""
    prefix = f"{owner.strip().lower()}{SEP}"
    deleted = 0
    with db.session() as s:
        for table in Base.metadata.sorted_tables:
            if "domain" not in table.c:
                continue
            result = s.execute(table.delete().where(table.c.domain.startswith(prefix, autoescape=True)))
            deleted += result.rowcount or 0
        s.commit()
    return {"deleted": deleted}