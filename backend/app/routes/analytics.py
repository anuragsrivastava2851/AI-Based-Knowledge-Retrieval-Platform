from datetime import datetime

from fastapi import APIRouter, Depends, Query

from app.analytics import insights

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


class Filters:
    def __init__(self, domain: str | None = None, status: str | None = None,
                 query_type: str | None = None, since: datetime | None = None,
                 until: datetime | None = None,
                 min_conf: float | None = Query(None, ge=0, le=1),
                 max_conf: float | None = Query(None, ge=0, le=1)):
        self.args = (domain, status, query_type, since, until, min_conf, max_conf)

    def rows(self):
        return insights.fetch(*self.args)


@router.get("/dashboard")
def dashboard(f: Filters = Depends()):
    rows = f.rows()
    return {"summary": insights.summary(rows), "themes": insights.themes(rows),
            "frequent_questions": insights.frequent_questions(rows),
            "knowledge_gaps": insights.gaps(rows), "confidence_trend": insights.trend(rows)}


@router.get("/unanswered")
def unanswered(f: Filters = Depends()):
    return insights.unanswered(f.rows())


@router.get("/gaps")
def gaps(f: Filters = Depends()):
    return insights.gaps(f.rows())