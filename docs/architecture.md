# System Architecture

## 1. Overview

The platform answers questions from an uploaded knowledge base. Answers are grounded in retrieved
document chunks and shown with sources, relevance scores and a confidence level. A Clarification
Agent asks follow-up questions for unclear queries, and a Conversation Memory Agent resolves
follow-ups such as "and for other cities?". Interactions are logged separately from the knowledge
base and used to detect knowledge gaps.

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React and TypeScript |
| API | FastAPI, Uvicorn, Pydantic |
| LLM | Google Gemini through the `google-genai` SDK, with backup models |
| Embeddings | sentence-transformers `all-MiniLM-L6-v2` (384 dimensions, normalised) |
| Vector store | Supabase Postgres with pgvector |
| Document registry | Supabase (`documents_registry`) |
| Follow-up memory | Supabase (`chat_memory`) |
| Chat history | Supabase (`chat_state`, protected by row level security) |
| Analytics | Supabase Postgres through SQLAlchemy |
| Authentication | Supabase Auth |
| Voice | Web Speech API: SpeechRecognition and SpeechSynthesis |

When `ANALYTICS_DATABASE_URL` is not set, the backend falls back to local storage
(ChromaDB and SQLite under `backend/data`). Tests and evaluation use a local ChromaDB folder.

## 3. Component diagram

```mermaid
flowchart TD
    UI[React web app: text, voice, transparency panel] --> API[FastAPI routes]
    UI --> AUTH[(Supabase Auth and chat history)]
    API --> CONV[Conversation Service]
    CONV --> MEM[Conversation Memory Agent]
    CONV --> CLAR[Clarification Agent]
    CONV --> ORCH[Orchestrator]
    ORCH --> QU[Query Understanding Agent]
    ORCH --> RET[Retrieval Agent]
    ORCH --> RESP[Response Generation Agent]
    RET --> VS[(Supabase pgvector)]
    QU --> LLM[Gemini LLM]
    RESP --> LLM
    CLAR --> LLM
    MEM --> LLM
    CONV --> CM[(Supabase chat memory)]
    CONV -. recorder .-> AN[(Supabase analytics)]
    AN --> INS[Insights: clusters, gaps, trends]
    API --> ING[Ingestion pipeline]
    ING --> VS
```

## 4. Backend folder guide

| Folder or file | Responsibility |
|---|---|
| `app/main.py` | Creates the app, registers routers, starts analytics |
| `app/schemas.py` | Data contracts for the query pipeline |
| `app/schemas_chat.py` | Data contracts for chat and transparency |
| `app/orchestrator.py` | Runs Query Understanding, Retrieval and Response Generation |
| `app/core/` | Settings, logging, LLM client, embedding maths and clustering |
| `app/ingestion/` | Extraction, cleaning, chunking, embedding, vector store, registry |
| `app/agents/` | The five agents |
| `app/services/conversation.py` | Joins memory, clarification and the pipeline; persists memory |
| `app/analytics/` | Settings, database models, logger, insights |
| `app/routes/` | HTTP endpoints |
| `data/samples/` | Sample documents |
| `eval/` | Test questions and results |
| `scripts/` | Sample data, evaluation and optimization |
| `tests/` | Automated tests |

## 5. Agents

| Agent | File | Responsibility |
|---|---|---|
| Query Understanding | `agents/query_agent.py` | Classifies the query (factual, procedural, comparative, ambiguous) and chooses a route |
| Retrieval | `agents/retrieval_agent.py` | Returns ranked chunks and filters low scores |
| Response Generation | `agents/response_agent.py` | Writes a grounded, cited answer in the requested format |
| Clarification | `agents/clarification_agent.py` | Asks one targeted question or splits multi-part input |
| Conversation Memory | `agents/memory_agent.py` | Turns follow-ups into standalone questions |

Pipeline agents return a common `AgentResult` (`status`, `data`, `error`).

**Design decisions**

1. The LLM makes ambiguity and follow-up decisions. Embeddings select relevant history and group
   analytics queries.
2. Clarification and memory fail open: if the LLM fails, the original query continues unchanged.
3. Conversation memory is kept separate from the knowledge base and never mixes domains.

## 6. Query resolution flow

1. The route calls `ConversationService.handle()`, which loads the session's saved memory.
2. A reply to a clarification question is merged with the original query.
3. Otherwise, the Memory Agent rewrites follow-ups into a standalone question.
4. The Clarification Agent either asks one question or returns the sub-queries.
5. Each question runs through Query Understanding, Retrieval and Response Generation.
6. Multi-part answers are merged, and the weakest part sets the confidence.
7. The turn is saved, analytics are recorded and the response is returned.

## 7. Ingestion flow

Upload (PDF, DOCX, TXT, CSV), text extraction, cleaning, overlapping chunking, embedding, then
indexing in pgvector with metadata. The document is recorded in `documents_registry`.

## 8. Data models

| Model | File | Key fields |
|---|---|---|
| `Chunk` | `schemas.py` | chunk_id, document_id, doc_name, page, chunk_index, text, metadata |
| `DocumentRecord` | `schemas.py` | document_id, filename, file_type, domain, num_chunks, uploaded_at |
| `QueryClassification` | `schemas.py` | query_type, confidence, route, reasoning |
| `RetrievedChunk` | `schemas.py` | chunk, score |
| `FinalResponse` | `schemas.py` | answer, sources, confidence_level, confidence_score |
| `ChatRequest` | `schemas_chat.py` | session_id, message, domain, input_mode |
| `ChatResponse` | `schemas_chat.py` | session_id, status, answer, clarification_question, transparency |
| `Transparency` | `schemas_chat.py` | query_type, resolved_query, sub_queries, confidence, sources, note, latency_ms |
| `QueryLog` | `analytics/models.py` | query, status, confidence, documents, embedding, latency_ms |

## 9. Analytics and knowledge-gap detection

Each interaction is stored as a `QueryLog` row. Similar questions are grouped by meaning using
embedding similarity. A group with repeated unanswered or low-confidence queries is reported as a
knowledge gap, with a recommendation.
