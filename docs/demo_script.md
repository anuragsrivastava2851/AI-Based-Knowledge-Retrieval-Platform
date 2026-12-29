# Demo Script (about 12 minutes)

## Before the demo

1. Start the backend from `backend`: `python -m uvicorn app.main:app --port 8000`
2. Start the frontend from `frontend`: `npm run dev`
3. Confirm the startup log shows Supabase Postgres.
4. Upload the sample documents for the `finance`, `hr` and `python` domains.
5. Open the app in Chrome and sign in.
6. Open `http://localhost:8000/docs` in a second tab.
7. Ask one question so the embedding model is already loaded.

## Flow

| # | Time | Show | Say or do | What it proves |
|---|---|---|---|---|
| 1 | 1 min | Architecture diagram | Name the agents and the flow | Design |
| 2 | 1 min | Documents page | Upload a document under a domain | Ingestion |
| 3 | 1 min | Factual query | "What is the daily meal allowance for domestic travel?" | Grounded answer with citation |
| 4 | 1 min | Sources panel | Show chunk text, score and document | Transparency |
| 5 | 1 min | Procedural query | "How do I submit an expense claim? Answer in numbered steps." | Format control |
| 6 | 1 min | Comparative query | "Compare the reimbursement for a personal car and a two-wheeler." | Multi-fact answer |
| 7 | 1 min | Ambiguous query | "How much is it?" in a new chat, then "the domestic meal allowance" | Clarification |
| 8 | 1 min | Multi-part query | Two questions in one message | Splitting and merging |
| 9 | 1 min | Follow-up | Ask the Tier-1 hotel limit, then "and in other cities?" | Memory |
| 10 | 1 min | Domain switch | Change domain and ask a follow-up | Domain isolation |
| 11 | 1 min | Voice | Speak a query, then play, pause, resume and stop | Voice support |
| 12 | 30 s | Unavailable question | "What is the policy on stock options?" | No-answer handling and suggested options |
| 13 | 1 min | Analytics page | Ask the unavailable question twice more in different words | Knowledge-gap detection |
| 14 | 30 s | `eval/results/optimization_report.md` | Show the before and after table | Optimization |

## Tips

- Before step 13, explain that questions are grouped by meaning, not keywords.
- If the microphone fails, show the error message as an example of error handling.
- Keep backup questions ready for each domain.
- Never show `.env` files or API keys on screen.

## Backup plan

If Gemini is unavailable, show the saved results in `eval/results/` and the Analytics page, and
explain that the app returns a clear message instead of failing.
