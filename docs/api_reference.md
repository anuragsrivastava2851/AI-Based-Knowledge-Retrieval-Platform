# API Reference

Base URL: `http://localhost:8000`. Interactive documentation: `/docs`.

## Health

`GET /health` returns `{"status": "ok", "app": "<app name>"}`.

## Documents

> Verify these paths against `app/routes/documents.py` before submitting.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/documents/upload` | Multipart form: `file` (PDF, DOCX, TXT, CSV) and `domain`. Extracts, chunks, embeds and indexes it. |
| GET | `/api/documents` | Lists indexed documents, optionally filtered by domain. |
| DELETE | `/api/documents/{document_id}` | Removes the document and its chunks. |

## Single-shot query

`POST /api/query`

```json
{ "query": "What is the daily meal allowance?", "top_k": 5, "domain": "finance" }
```

Response (`FinalResponse`): `query`, `query_type`, `answer`, `sources[]`
(`doc_name`, `page`, `chunk_id`, `score`), `confidence_level` (high, medium, low, none),
`confidence_score` (0 to 1).

This endpoint has no memory and no clarification. It runs the pipeline once.

## Conversation

### `POST /api/chat`

```json
{
  "session_id": null,
  "message": "What is the hotel limit in Tier-1 cities?",
  "domain": "finance",
  "input_mode": "text"
}
```

`session_id` is `null` on the first message. Send back the returned `session_id` on every later
message. `input_mode` is `text` or `voice`.

Response:

```json
{
  "session_id": "3f1c...",
  "status": "answered",
  "answer": "Hotel stays are reimbursed up to Rs. 6,000 per night in Tier-1 cities.",
  "clarification_question": null,
  "transparency": {
    "query_type": "factual",
    "resolved_query": "What is the hotel limit in Tier-1 cities?",
    "sub_queries": [],
    "confidence_score": 0.82,
    "confidence_level": "high",
    "sources": [
      {
        "chunk_id": "…",
        "doc_name": "finance_expense_policy.txt",
        "page": null,
        "score": 0.8123,
        "text": "3. Accommodation limits …",
        "citation": "[1] finance_expense_policy.txt",
        "used_in_answer": true,
        "metadata": {}
      }
    ],
    "note": null,
    "latency_ms": 1420.5
  }
}
```

`status` values:

| Value | Meaning |
|---|---|
| `answered` | An answer with at least one retrieved source |
| `no_answer` | Nothing relevant was found. `note` explains this. |
| `clarification` | `clarification_question` holds one question. Send the user's reply as the next message in the same session. |

### `POST /api/chat/{session_id}/reset`

Clears that session's memory. Returns 204.

## Analytics

All three endpoints accept the same optional filters: `domain`, `status`
(`answered`, `no_answer`, `clarification`), `query_type`, `since`, `until` (ISO datetimes),
`min_conf` and `max_conf` (0 to 1).

| Method | Path | Returns |
|---|---|---|
| GET | `/api/analytics/dashboard` | `summary`, `themes`, `frequent_questions`, `knowledge_gaps`, `confidence_trend` |
| GET | `/api/analytics/unanswered` | Queries that got no answer or low confidence |
| GET | `/api/analytics/gaps` | Question clusters identified as knowledge gaps, each with a recommendation |

`summary` fields: total_queries, answered, no_answer, clarifications, clarification_rate,
low_confidence, avg_confidence, avg_latency_ms, and counts by domain, query type and input mode.

## Errors

Validation errors return HTTP 422 with FastAPI's standard body. Pipeline failures do not raise
errors. They return a normal response with an apologetic answer and `confidence_level = "none"`.