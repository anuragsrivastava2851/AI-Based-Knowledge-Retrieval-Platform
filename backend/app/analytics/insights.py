import json
from collections import Counter
from datetime import datetime

import numpy as np

from app.analytics import db
from app.analytics.config import analytics_settings as cfg
from app.analytics.models import QueryLog
from app.core.semantic import cluster, normalize


def fetch(domain=None, status=None, query_type=None, since: datetime | None = None,
          until: datetime | None = None, min_conf: float | None = None,
          max_conf: float | None = None) -> list[QueryLog]:
    with db.session() as s:
        q = s.query(QueryLog)
        if domain: q = q.filter(QueryLog.domain == domain)
        if status: q = q.filter(QueryLog.status == status)
        if query_type: q = q.filter(QueryLog.query_type == query_type)
        if since: q = q.filter(QueryLog.ts >= since)
        if until: q = q.filter(QueryLog.ts <= until)
        if min_conf is not None: q = q.filter(QueryLog.confidence >= min_conf)
        if max_conf is not None: q = q.filter(QueryLog.confidence <= max_conf)
        return q.order_by(QueryLog.ts.desc()).all()


def is_low(r: QueryLog) -> bool:
    return r.status == "no_answer" or (r.status == "answered" and r.confidence < cfg.low_confidence)


def summary(rows: list[QueryLog]) -> dict:
    total = len(rows)
    answered = [r for r in rows if r.status == "answered"]
    clar = sum(r.status == "clarification" for r in rows)
    return {
        "total_queries": total, "answered": len(answered),
        "no_answer": sum(r.status == "no_answer" for r in rows),
        "clarifications": clar, "clarification_rate": round(clar / total, 3) if total else 0,
        "low_confidence": sum(is_low(r) for r in rows),
        "avg_confidence": round(sum(r.confidence for r in answered) / len(answered), 3) if answered else 0,
        "avg_latency_ms": round(sum(r.latency_ms for r in rows) / total, 1) if total else 0,
        "by_domain": dict(Counter(r.domain or "unspecified" for r in rows)),
        "by_query_type": dict(Counter(r.query_type for r in rows)),
        "by_input_mode": dict(Counter(r.input_mode for r in rows)),
    }


def unanswered(rows: list[QueryLog]) -> list[dict]:
    return [{"query": r.resolved_query, "domain": r.domain, "status": r.status,
             "confidence": r.confidence, "top_score": r.top_score, "ts": r.ts.isoformat()}
            for r in rows if is_low(r)]


def query_clusters(rows: list[QueryLog]) -> list[dict]:
    """Group semantically similar questions. Clarification turns are excluded."""
    usable = [r for r in rows if r.status != "clarification" and r.embedding]
    if not usable:
        return []
    X = normalize([json.loads(r.embedding) for r in usable])
    out = []
    for idx in cluster(X, cfg.cluster_threshold):
        members = [usable[i] for i in idx]
        centroid = X[idx].mean(axis=0)
        rep = members[int(np.argmax(X[idx] @ centroid))]           # member closest to the centroid
        low = [m for m in members if is_low(m)]
        out.append({
            "representative_query": rep.resolved_query,
            "count": len(members), "low_confidence_count": len(low),
            "avg_confidence": round(sum(m.confidence for m in members) / len(members), 3),
            "domains": sorted({m.domain or "unspecified" for m in members}),
            "documents": sorted({d for m in members for d in json.loads(m.documents)}),
            "last_seen": max(m.ts for m in members).isoformat(),
        })
    return sorted(out, key=lambda c: c["count"], reverse=True)


def themes(rows, n: int = 10) -> list[dict]:
    return query_clusters(rows)[:n]


def frequent_questions(rows, n: int = 10) -> list[dict]:
    return [c for c in query_clusters(rows) if c["count"] >= 2][:n]


def gaps(rows) -> list[dict]:
    """A knowledge gap is a recurring question cluster that is mostly unanswered or low-confidence."""
    found = []
    for c in query_clusters(rows):
        if (c["low_confidence_count"] >= cfg.gap_min_occurrences
                and c["low_confidence_count"] / c["count"] >= cfg.gap_low_ratio):
            found.append({**c, "recommendation": "Add or improve source documents covering this topic."})
    return sorted(found, key=lambda c: c["low_confidence_count"], reverse=True)


def trend(rows: list[QueryLog]) -> list[dict]:
    by_day: dict[str, list[float]] = {}
    for r in rows:
        if r.status == "answered":
            by_day.setdefault(r.ts.date().isoformat(), []).append(r.confidence)
    return [{"date": d, "avg_confidence": round(sum(v) / len(v), 3), "queries": len(v)}
            for d, v in sorted(by_day.items())]