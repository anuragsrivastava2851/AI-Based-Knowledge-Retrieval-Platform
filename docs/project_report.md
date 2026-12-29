# Project Report: AI-Based Knowledge Retrieval Platform

## 1. Problem statement

Organisations keep policies, guides and manuals across many documents, and finding a specific
answer is slow. Keyword search misses paraphrased questions, and a general language model may
invent answers. This project answers from the organisation's own documents, shows the evidence and
states when it does not know.

## 2. Objectives

1. Ingest PDF, DOCX, TXT and CSV files into a searchable vector index.
2. Answer factual, procedural and comparative questions from retrieved evidence.
3. Handle unclear, multi-part and follow-up questions.
4. Support voice input and spoken answers.
5. Show sources, scores and confidence for answers.
6. Detect knowledge gaps from usage analytics.

## 3. System design

The system has a React frontend, a FastAPI backend, sentence-transformer embeddings, Google Gemini
as the language model and five specialised agents. Supabase provides authentication, the pgvector
store and the database. See `architecture.md` for details.

| Decision | Reason |
|---|---|
| LLM and embeddings handle ambiguity, follow-ups and gap detection | Works with paraphrased questions |
| Common `AgentResult` envelope | One error-handling path |
| Clarification and memory fail open | An LLM failure does not block the user |
| Supabase for vectors, memory and analytics | Data persists across restarts |
| Conversation data kept separate from document vectors | The knowledge base stays clean |
| Recorder callback for analytics | Analytics stays independent of chat logic |

## 4. Implementation

| Milestone | Delivered |
|---|---|
| M1 | Extraction, cleaning, chunking, embedding, vector store, registry, retrieval validation |
| M2 | Query Understanding, Retrieval and Response Generation agents, orchestrator |
| M3 | Clarification and Memory agents, chat service, transparency data, voice interface |
| M4 | Analytics, gap detection, evaluation and optimization |

## 5. Knowledge domains

| Domain | Documents | Purpose |
|---|---|---|
| finance | `finance_expense_policy.txt` | Expense and reimbursement questions |
| hr | `expense_reimbursement.txt`, `leave_policy.txt`, `remote_work_policy.txt` | Employee policy questions |
| python | `dictionaries_and_sets.txt`, `lists_and_tuples.txt`, `virtual_environments.txt` | Technical questions |

## 6. Testing

### 6.1 Retrieval validation

Top-1, Top-3 and Top-5 accuracy per domain: [FILL from `eval/retrieval_report.md`]

### 6.2 End-to-end testing

`scripts/e2e_eval.py` runs the cases in `eval/e2e_questions.json` against the API.

| Area | Check |
|---|---|
| Retrieval accuracy | Expected document in Top-1, Top-3, Top-5 |
| Grounding | Expected facts appear in the answer |
| Query routing | Query type matches the expected type |
| Unavailable information | `no_answer`, or low or no confidence |
| Clarification | Only ambiguous queries receive a question |
| Multi-part and follow-up queries | All parts answered with correct context |
| Domain isolation | No facts from other domains |
| Transparency | Every source has a name, text, citation and score |
| Latency | Average and 95th percentile response time |

Voice tests are manual:

| Test | Expected result | Result |
|---|---|---|
| Speak a query in Chrome | Transcript appears before sending | [FILL] |
| Deny microphone permission | Clear error message | [FILL] |
| Open in Firefox | Unsupported message; typing still works | [FILL] |
| Pause, resume and stop playback | Controls respond correctly | [FILL] |
| Press the mic during playback | Playback stops | [FILL] |
| Quiet or noisy speech | Error message and retry work | [FILL] |

### 6.3 Analytics accuracy

Repeated unanswered questions with different wording should appear as one gap with correct counts.
Results: [FILL]

## 7. Optimization

| Area | What was tuned | Method |
|---|---|---|
| Retrieval threshold | Minimum chunk score | Threshold sweep |
| Chunk size and overlap | [FILL] | Re-index and re-run tests |
| Clarification prompt | Ask only when needed | Count unnecessary clarifications |
| Memory | Turns, character cap, similarity floor | Memory consistency tests |
| Voice | Language and error handling | Manual tests |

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

Regressions found and fixed: [FILL, or "none"]

## 8. Results and discussion

[FILL: which metrics improved, which cases still fail and why, and what the analytics showed]

## 9. Limitations

1. The API has no authorisation or rate limiting.
2. Confidence is based on retrieval scores and is not a calibrated probability.
3. Additional LLM calls add latency and cost.
4. Small evaluation sets give indicative results only.
5. Speech recognition depends on the browser.
6. Scanned PDFs without a text layer are not supported.
7. Answer quality depends on the availability of the Gemini service.

## 10. Future enhancements

1. API authentication and per-user access to domains.
2. Hybrid keyword and vector search with re-ranking.
3. Streaming responses.
4. OCR for scanned documents.
5. Alerts for new knowledge gaps.
6. Larger, human-reviewed evaluation sets.

## 11. Conclusion

[FILL: what was built, what the measurements showed and the next step]
