# System Architecture

## 1. Overview

The platform answers questions from an uploaded knowledge base. Every answer is grounded in
retrieved document chunks and comes with sources, relevance scores and a confidence level.
A Clarification Agent asks follow-up questions for unclear queries. A Conversation Memory
Agent resolves follow-ups such as "and for other cities?". Every interaction is logged to a
separate analytics store, which is used to detect knowledge gaps.

## 2. Technology stack

| Layer | Technology |
|---|---|
| API | FastAPI, Uvicorn, Pydantic |
| LLM | Google Gemini through the `google-genai` SDK (`app/core/llm.py`) |
| Embeddings | sentence-transformers (`app/ingestion/embedder.py`), normalised vectors |
| Vector store | ChromaDB, persisted in `backend/data/chroma` |
| Document registry | `backend/data/documents.json` |
| Analytics store | SQLite through SQLAlchemy, `backend/data/analytics.db` |
| Voice (frontend) | Web Speech API: SpeechRecognition and SpeechSynthesis |

## 3. Component diagram

```mermaid
flowchart TD
    UI[Web UI: text, voice, transparency panel] --> API[FastAPI routes]
    API --> CONV[Conversation Service]
    CONV --> MEM[Conversation Memory Agent]
    CONV --> CLAR[Clarification Agent]
    CONV --> ORCH[Orchestrator]
    ORCH --> QU[Query Understanding Agent]
    ORCH --> RET[Retrieval Agent]
    ORCH --> RESP[Response Generation Agent]
    RET --> VS[(ChromaDB vector store)]
    QU --> LLM[Gemini LLM]
    RESP --> LLM
    CLAR --> LLM
    MEM --> LLM
    CONV -. recorder .-> AN[(Analytics SQLite)]
    AN --> INS[Insights: clusters, gaps, trends]
    API --> ING[Ingestion pipeline]
    ING --> VS
```

## 4. Folder guide (backend)

| Folder or file | Responsibility |
|---|---|
| `app/main.py` | Creates the FastAPI app, registers routers, starts analytics |
| `app/schemas.py` | Data contracts for the query pipeline |
| `app/schemas_chat.py` | Data contracts for chat and the transparency panel |
| `app/orchestrator.py` | Runs Query Understanding, Retrieval and Response Generation in order |
| `app/core/` | Settings, logging, LLM client, embedding maths and clustering |
| `app/ingestion/` | Extraction, cleaning, chunking, embedding, vector store, registry |
| `app/agents/` | The five agents |
| `app/services/conversation.py` | Joins memory, clarification and the pipeline for one chat message |
| `app/analytics/` | Analytics settings, database model, logger, insights |
| `app/routes/` | HTTP endpoints: documents, query, chats, analytics |
| `data/` | Vector store, registry, uploads, sample documents, analytics database |
| `eval/` | Test questions and evaluation results |
| `scripts/` | Sample data, retrieval evaluation, e2e evaluation, optimization |
| `tests/` | Automated tests |

## 5. Agents

| Agent | File | Input | Output |
|---|---|---|---|
| Query Understanding | `agents/query_agent.py` | query text | type (factual, procedural, comparative, ambiguous), confidence, route |
| Retrieval | `agents/retrieval_agent.py` | query, classification, top_k, domain | ranked chunks with scores, low-score chunks filtered |
| Response Generation | `agents/response_agent.py` | query, classification, retrieved chunks | grounded answer, citations, confidence level and score |
| Clarification | `agents/clarification_agent.py` | query, recent context | needs_clarification, one targeted question, sub-queries for multi-part input; `refine()` merges the user's reply with the original query |
| Conversation Memory | `agents/memory_agent.py` | session id, query | standalone query, relevant history, a flag when context is missing |

All pipeline agents return `AgentResult` (`status`, `data`, `error`), so the orchestrator handles
failures the same way for every agent.

Design decisions:

1. No keyword or regex rules. The LLM makes the ambiguity and follow-up decisions, and embeddings
   (cosine similarity) select relevant history and group analytics queries.
2. Fail-open. If the LLM fails in the Clarification or Memory Agent, the original query goes
   through unchanged, so the user is never blocked.
3. Memory is separate from the knowledge base. It lives in RAM per session, is capped at 3 turns
   and 1,500 characters in the LLM prompt, and never mixes domains.

## 6. Query resolution flow

1. The route calls `ConversationService.handle(session_id, message, domain, input_mode)`.
2. If the session is waiting for a clarification reply, `ClarificationAgent.refine()` merges the
   original query and the reply. Go to step 6.
3. `MemoryAgent.contextualize()` rewrites follow-ups into a standalone question. If the needed
   context does not exist, the service asks "Which topic or document are you referring to?".
4. `ClarificationAgent.decide()` returns a question (the original query is stored as
   `pending_query`) or a list of sub-queries for a multi-part message.
5. A question ends the turn with `status = "clarification"`.
6. For each question, `resolve_query_detailed()` runs Query Understanding, then Retrieval, then
   Response Generation.
7. Multi-part answers are merged. The weakest part sets the confidence, and sources are
   de-duplicated by chunk id.
8. The turn is saved to memory, the interaction is sent to the analytics recorder, and the
   response is returned with transparency data.

## 7. Ingestion flow

Upload (PDF, DOCX, TXT, CSV), then text extraction, cleaning, chunking with overlap, embedding,
then indexing in ChromaDB with metadata (document id, document name, domain, page, chunk id).
The document is recorded in `documents.json`.

## 8. Data models

| Model | File | Key fields |
|---|---|---|
| `Chunk` | `schemas.py` | chunk_id, document_id, doc_name, page, chunk_index, text, metadata |
| `DocumentRecord` | `schemas.py` | document_id, filename, file_type, domain, num_chunks, uploaded_at |
| `QueryClassification` | `schemas.py` | query_type, confidence, route, reasoning |
| `RetrievedChunk` | `schemas.py` | chunk, score (0 to 1) |
| `FinalResponse` | `schemas.py` | answer, sources, confidence_level, confidence_score |
| `ChatRequest` | `schemas_chat.py` | session_id, message, domain, input_mode |
| `ChatResponse` | `schemas_chat.py` | session_id, status, answer, clarification_question, transparency |
| `SourceOut` | `schemas_chat.py` | chunk_id, doc_name, page, score, text, citation, used_in_answer, metadata |
| `Transparency` | `schemas_chat.py` | query_type, resolved_query, sub_queries, confidence, sources, note, latency_ms |
| `QueryLog` | `analytics/models.py` | one row per interaction: query, resolved_query, status, confidence, top_score, documents, embedding, latency_ms |

## 9. Analytics and knowledge-gap detection

`QueryLog` rows are stored in