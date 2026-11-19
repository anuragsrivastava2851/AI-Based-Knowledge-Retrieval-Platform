import sqlite3
from datetime import datetime, timezone
from config import DB_PATH


def _now():
    return datetime.now(timezone.utc).isoformat()


def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def init_db():
    with conn() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            filename TEXT,
            type TEXT,
            size INTEGER,
            status TEXT,
            chunk_count INTEGER DEFAULT 0,
            uploaded_at TEXT
        );
        CREATE TABLE IF NOT EXISTS queries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            query TEXT,
            confidence REAL,
            answer_found INTEGER,
            created_at TEXT
        );
        """)


def add_document(doc_id, filename, ext, size):
    with conn() as c:
        c.execute(
            "INSERT INTO documents VALUES (?,?,?,?,?,?,?)",
            (doc_id, filename, ext, size, "Processing", 0, _now()),
        )


def update_document(doc_id, **fields):
    sets = ", ".join(f"{k}=?" for k in fields)
    with conn() as c:
        c.execute(f"UPDATE documents SET {sets} WHERE id=?",
                  (*fields.values(), doc_id))


def get_document(doc_id):
    with conn() as c:
        row = c.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
        return dict(row) if row else None


def list_documents():
    with conn() as c:
        rows = c.execute("SELECT * FROM documents ORDER BY uploaded_at DESC").fetchall()
        return [dict(r) for r in rows]


def delete_document(doc_id):
    with conn() as c:
        c.execute("DELETE FROM documents WHERE id=?", (doc_id,))


def log_query(session_id, query, confidence, answer_found):
    with conn() as c:
        c.execute(
            "INSERT INTO queries (session_id, query, confidence, answer_found, created_at) "
            "VALUES (?,?,?,?,?)",
            (session_id, query, confidence, int(answer_found), _now()),
        )


def analytics():
    with conn() as c:
        total = c.execute("SELECT COUNT(*) FROM queries").fetchone()[0]
        avg = c.execute("SELECT AVG(confidence) FROM queries").fetchone()[0] or 0
        unanswered = c.execute(
            "SELECT COUNT(*) FROM queries WHERE answer_found=0").fetchone()[0]
        docs = c.execute("SELECT COUNT(*) FROM documents").fetchone()[0]

        over_time = [dict(r) for r in c.execute(
            "SELECT date(created_at) AS date, COUNT(*) AS count "
            "FROM queries GROUP BY date(created_at) ORDER BY date")]
        top = [dict(r) for r in c.execute(
            "SELECT query, COUNT(*) AS count FROM queries "
            "GROUP BY query ORDER BY count DESC LIMIT 10")]
        buckets = [dict(r) for r in c.execute("""
            SELECT CASE
                WHEN confidence < 0.25 THEN '0-25%'
                WHEN confidence < 0.5  THEN '25-50%'
                WHEN confidence < 0.75 THEN '50-75%'
                ELSE '75-100%' END AS bucket,
                COUNT(*) AS count
            FROM queries GROUP BY bucket""")]
        gaps = [dict(r) for r in c.execute(
            "SELECT query, COUNT(*) AS count, MAX(created_at) AS last_asked "
            "FROM queries WHERE answer_found=0 OR confidence<0.5 "
            "GROUP BY query ORDER BY count DESC LIMIT 20")]

    return {
        "total_queries": total,
        "avg_confidence": round(avg, 3),
        "unanswered_rate": round(unanswered / total, 3) if total else 0,
        "total_documents": docs,
        "queries_over_time": over_time,
        "top_queries": top,
        "confidence_distribution": buckets,
        "knowledge_gaps": gaps,
    }
