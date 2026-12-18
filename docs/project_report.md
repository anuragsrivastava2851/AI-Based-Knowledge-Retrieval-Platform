# Project Report: AI-Based Knowledge Retrieval Platform

## 1. Problem statement

Organisations keep policies, guides and manuals in many documents, and finding a specific answer
is slow. Plain keyword search misses paraphrased questions, and a plain LLM may invent answers.
The goal is a system that answers from the organisation's own documents, shows the evidence, and
admits when it does not know.

## 2. Objectives

1. Ingest PDF, DOCX, TXT and CSV files into a searchable vector index.
2. Answer factual, procedural and comparative questions using only retrieved evidence.
3. Handle unclear, multi-part and follow-up questions through a clarification agent and memory.
4. Support voice input and spoken answers.
5. Show sources, chunks, scores and confidence for every answer.
6. Detect knowledge gaps from usage analytics.

## 3. System design

See `architecture.md` for the component diagram, agent table and data models. In summary: a
FastAPI backend, ChromaDB vector store, sentence-transformer embeddings, Gemini as the language
model, five specialised agents joined by an orchestrator and a conversation service, and a
separate SQLite analytics store. The frontend uses the Web Speech API.

Key design decisions:

| Decision | Reason |
|---|---|
| LLM and embeddings make ambiguity, follow-up and gap decisions, with no keyword rules | Works on paraphrases and new wording without maintaining word lists |
| Agents return a common `AgentResult` envelope | One error-handling path in the orchestrator |
| Clarification and Memory fail open | An LLM outage never blocks the user |
| Memory in RAM, separate from the vector store | Conversation data never pollutes the knowledge base |
| Analytics in its own database | Meets the requirement to store analytics separately, with document names as references |
| Recorder callback in the conversation service | Analytics can be added or removed without changing chat logic |

## 4. Implementation

| Milestone | Delivered |
|---|---|
| M1 | Extraction, cleaning, overlapping chunker, embedder, vector store, registry, ingestion pipeline, retrieval validation script and report |
| M2 | Query Understanding Agent, Retrieval Agent with low-score filtering, Response Generation Agent with citations and confidence, orchestrator |
| M3 | Clarification Agent, Memory Agent (embedding-based relevance, capped context, domain isolation), chat service and endpoint, transparency data, voice and TTS interface |
| M4 | Analytics logger, clustering-based gap detection, dashboard endpoints, e2e evaluation, threshold sweep, optimization report |

## 5. Knowledge domains used

| Domain | Documents | Purpose |
|---|---|---|
| [FILL: domain 1] | [FILL] | [FILL] |
| [FILL: domain 2] | [FILL] | [FILL] |
| finance | `finance_expense_policy.txt` | Added for M4.2 end-to-end testing |

## 6. Testing

### 6.1 Retrieval validation (M1.4)

Top-1, Top-3 and Top-5 accuracy per domain: [FILL from `eval/retrieval_report.md`].

### 6.2 End-to-end testing (M4.2)

`scripts/e2e_eval.py` drives the running API using the cases in `eval/e2e_questions.json`.

| Area tested | How it is checked |
|---|---|
| Retrieval accuracy | Expected document ranked in Top-1, Top-3, Top-5 |
| Response grounding | Expected facts appear in the answer |
| Query routing | Reported query type equals the expected type |
| Unavailable information | Status is `no_answer` or confidence is low or none |
| Clarification | Ambiguous queries get one question, clear queries get none, and the refined query is answered correctly |
| Multi-part queries | Query is split and every part is answered |
| Multi-turn memory | Follow-ups are answered correctly without restating context |
| Domain switching | Facts from one domain do not appear in another domain's answer |
| Transparency | Every source has a document name, text, citation and a score from 0 to 1 |
| Latency | Average and 95th percentile response time |

Voice interaction is tested manually, because speech recognition runs in the browser:

| Test | Expected result | Result |
|---|---|---|
| Speak a query in Chrome | Transcript appears before sending | [FILL] |
| Deny microphone permission | Clear error message | [FILL] |
| Open in Firefox | "Not supported" message, text input still works | [FILL] |
| Pause, resume and stop playback | Speech responds to each control | [FILL] |
| Interrupt playback by pressing the mic | Playback stops | [FILL] |
| Quiet or noisy speech | Error message and retry works | [FILL] |

### 6.3 Analytics accuracy

Ask a set of questions that the knowledge base cannot answer, several times and with different
wording. Open `/api/analytics/gaps` and confirm that these questions appear as one gap, that the
counts match the number of interactions you made, and that answered topics are not listed.
Results: [FILL].

## 7. Optimization (M4.3)

| Area | What was tuned | Method |
|---|---|---|
| Retrieval threshold | Minimum score for a chunk | `scripts/optimize_threshold.py` sweep |
| Chunk size and overlap | [FILL] | Re-index and re-run e2e |
| Clarification prompt | Ask only when a reasonable guess would likely be wrong | Compare unnecessary clarification counts |
| Memory | Number of turns, character cap, similarity floor | Compare memory consistency |
| Voice | Language setting, error messages, interruption handling | Manual tests |

Before and after results (copy from `eval/results/optimization_report.md`):

| Metric | Before | After |
|---|---|---|
| Retrieval Top-1 | [FILL] | [FILL] |
| Retrieval Top-3 | [FILL] | [FILL] |
| Answer grounding | [FILL] | [FILL] |
| Routing accuracy | [FILL] | [FILL] |
| Unavailable handling | [FILL] | [FILL] |
| Clarification accuracy | [FILL] | [FILL] |
| Unnecessary clarifications | [FILL] | [FILL] |
| Memory consistency | [FILL] | [FILL] |
| Domain isolation | [FILL] | [FILL] |
| Average latency (ms) | [FILL] | [FILL] |

Regressions found and fixed: [FILL, or "none"].

## 8. Results and discussion

Write three to five sentences: which metrics improved most, which cases still fail and why
(read the "cases needing attention" line in the e2e report), and what the analytics showed
during the demo.

## 9. Limitations

1. Memory is lost on restart and not shared between workers.
2. No authentication, authorisation or rate limiting.
3. Confidence is an indicator based on retrieval scores, not a calibrated probability.
4. Every chat message makes extra LLM calls (contextualisation and clarification), which adds
   latency and cost.
5. Evaluation sets are small, so percentages are indicative rather than statistically strong.
6. Speech recognition depends on the browser and its cloud speech service.
7. Scanned PDFs without a text layer are not supported (no OCR).

## 10. Future enhancements

1. Persist sessions in Redis or a database.
2. Add authentication and per-user access to domains.
3. Hybrid search (keyword plus vector) and a re-ranking model.
4. Streaming responses.
5. OCR for scanned documents.
6. An analytics dashboard page in the frontend, and alerts for new knowledge gaps.
7. Larger automated evaluation sets with human-reviewed labels.

## 11. Conclusion

Summarise in three sentences: what was built, what the measurements showed, and what the next
step would be.