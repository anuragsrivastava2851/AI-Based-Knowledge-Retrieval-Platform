# Demo Script (about 12 minutes)

## Before the demo

1. Start the server: `uvicorn app.main:app --reload`
2. Confirm that the three domains are indexed (`GET /api/documents`).
3. Open the voice chat page in Chrome.
4. Open `http://localhost:8000/docs` in a second tab.
5. Delete `data/analytics.db` before the session so the analytics start empty.
6. Rehearse once, so the embedding model is already loaded and the first answer is not slow.

## Flow

| # | Time | Show | Say or do | What it proves |
|---|---|---|---|---|
| 1 | 1 min | Architecture diagram | Name the agents and the flow | Design |
| 2 | 1 min | Upload a new document in `/docs` | Upload it under a domain, then list documents | Ingestion across formats |
| 3 | 1 min | Factual query | "What is the daily meal allowance for domestic travel?" | Grounded answer, citation, confidence |
| 4 | 1 min | Open the sources panel | Point to chunk text, score, document, "used in answer" | Transparency |
| 5 | 1 min | Procedural query | "How do I submit an expense claim?" | Step-by-step answer |
| 6 | 1 min | Comparative query | "Compare the reimbursement for a personal car and a two-wheeler." | Multi-fact answer from evidence |
| 7 | 1 min | Ambiguous query | "How much is it?" then reply "the domestic meal allowance" | Clarification and refinement |
| 8 | 1 min | Multi-part query | One message with two questions | Splitting and merging |
| 9 | 1 min | Follow-ups | Hotel limit in Tier-1 cities, then "and in other cities?" | Memory |
| 10 | 1 min | Domain switch | Ask a follow-up after changing domain | No cross-domain leakage |
| 11 | 1 min | Voice | Speak a query, show transcript, play, pause, resume, stop | Voice and TTS |
| 12 | 30 s | Unavailable question | "What is the policy on stock options?" | Low-confidence or no-answer note |
| 13 | 1 min | `/api/analytics/dashboard` and `/gaps` | Ask the unavailable question 2 more times with different wording first | Knowledge-gap detection |
| 14 | 30 s | `eval/results/optimization_report.md` | Show the before/after table | Optimization |

## Tips

1. Say before step 13: "The same unanswered topic, asked three different ways, is grouped as one
   gap because the grouping uses meaning, not keywords."
2. If the microphone fails, show the error message. This demonstrates error handling.
3. Keep a short list of backup questions per domain in case a live answer is weak.
4. Never type the API key on screen.

## Backup plan

If the LLM is unavailable, show the saved results in `eval/results/` and the analytics
dashboard, then explain the fail-open behaviour: the pipeline returns a clear message instead
of an error.