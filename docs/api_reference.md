# API Reference

**Base URL (local):** `http://localhost:8000`
**Interactive documentation:** `/docs`

## Health

`GET /health` returns `{"status": "ok", "app": "<app name>"}`.

## Documents

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/documents/upload` | Multipart form with `file` (PDF, DOCX, TXT, CSV) and `domain`. Extracts, chunks, embeds and indexes the file. |
| GET | `/api/documents` | Lists indexed documents, optionally filtered by domain. |
| DELETE | `/api/documents/{document_id}` | Removes a document and its chunks. |

## Single-shot query

`POST /api/query`

```json
{ "query": "What is the daily meal allowance?", "top_k": 5, "domain": "finance" }
```

Returns `query`, `query_type`, `answer`, `sources[]` (`doc_name`, `page`, `chunk_id`, `score`),
`confidence_level` (`high`, `medium`, `low`, `none`) and `confidence_score` (0 to 1).

This endpoint has no memory and no clarification.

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

Send `session_id` as `null` on the first message, then send back the returned value.
`input_mode` is `text` or `voice`.

**Response**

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
        "chunk_id": "...",
        "doc_name": "finance_expense_policy.txt",
        "page": null,
        "score": 0.8123,
        "text": "3. Accommodation limits ...",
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

| `status` | Meaning |
|---|---|
| `answered` | An answer with at least one retrieved source |
| `no_answer` | Nothing sufficiently relevant was found |
| `clarification` | `clarification_question` holds one question. Send the reply in the same session. |

### `POST /api/chat/{session_id}/reset`

Clears the session's conversation memory. Returns `204`.

## Analytics

All endpoints accept the optional filters `domain`, `status`, `query_type`, `since`, `until`
(ISO datetimes), `min_conf` and `max_conf` (0 to 1).

| Method | Path | Returns |
|---|---|---|
| GET | `/api/analytics/dashboard` | `summary`, `themes`, `frequent_questions`, `knowledge_gaps`, `confidence_trend` |
| GET | `/api/analytics/unanswered` | Queries with no answer or low confidence |
| GET | `/api/analytics/gaps` | Question clusters identified as knowledge gaps, with recommendations |

`summary` contains `total_queries`, `answered`, `no_answer`, `clarifications`,
`clarification_rate`, `low_confidence`, `avg_confidence`, `avg_latency_ms`, and counts by
domain, query type and input mode.

## Errors

Validation errors return HTTP `422`. Pipeline failures return a normal response with an
apologetic answer and `confidence_level = "none"`.
