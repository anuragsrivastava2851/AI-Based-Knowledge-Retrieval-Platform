# Setup and Configuration

## Requirements

- Python 3.11 or newer
- Node.js and npm
- A Gemini API key
- A Supabase project
- About 1 GB of free disk space for dependencies and the embedding model

## Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows
# source venv/bin/activate       # macOS or Linux
pip install -r requirements.txt psycopg2-binary
python -m uvicorn app.main:app --reload --port 8000
```

API documentation: `http://localhost:8000/docs`

## Frontend

```bash
cd frontend
npm install
npm run dev
```

## Environment variables

### `backend/.env`

| Variable | Purpose |
|---|---|
| `LLM_API_KEY` | Gemini API key (required) |
| `ANALYTICS_DATABASE_URL` | Supabase Session pooler connection string |
| `ANALYTICS_LOW_CONFIDENCE` | Low-confidence threshold (default 0.4) |
| `ANALYTICS_CLUSTER_THRESHOLD` | Similarity for grouping questions (default 0.78) |
| `ANALYTICS_GAP_MIN_OCCURRENCES` | Minimum queries for a gap (default 2) |
| `ANALYTICS_GAP_LOW_RATIO` | Minimum low-confidence share for a gap (default 0.5) |

Other settings are defined in `app/core/config.py`.

### `frontend/.env`

Holds the Supabase project URL and publishable key.

Never commit `.env` files. Never place the database connection string in the frontend.

## Supabase setup

Run once in the Supabase SQL Editor:

```sql
create extension if not exists vector with schema extensions;

create table if not exists public.chat_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.chat_state enable row level security;
grant select, insert, update, delete on public.chat_state to authenticated;

drop policy if exists "own chat" on public.chat_state;
create policy "own chat" on public.chat_state for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
```

The backend creates its own tables on startup or first use.

## Sample data

```bash
cd backend
python -m scripts.create_sample_docs
```

Upload the files in `data/samples` using the domains `finance`, `hr` and `python`.

## Evaluation and tests

```bash
python -m scripts.evaluate_retrieval
python -m scripts.e2e_eval --label before --upload
python -m scripts.optimize_threshold
python -m scripts.e2e_eval --label after
python -m scripts.optimization_report --before before --after after
python -m pytest tests -q
```

Results are written to `backend/eval/results/`.

## Data locations

| Data | Supabase (default) | Local fallback |
|---|---|---|
| Vectors | `vector_chunks` | `backend/data/chroma/` |
| Document registry | `documents_registry` | `backend/data/documents.json` |
| Follow-up memory | `chat_memory` | Held in RAM only |
| Analytics | Supabase Postgres | `backend/data/analytics.db` |
| Chat history | `chat_state` | Browser storage |

To use the local fallback, comment out `ANALYTICS_DATABASE_URL`, restart the backend and upload
the documents again.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `LLM_API_KEY is not set` | Add the key to `backend/.env` and restart |
| `No module named 'psycopg2'` | Run `pip install psycopg2-binary` |
| Gemini `503 UNAVAILABLE` | The model is busy. Wait and try again. |
| Slow first request | The embedding model is loading |
| `ModuleNotFoundError: app` | Run commands from the `backend` folder |
| No data in Supabase | Check the startup log for "Supabase Postgres" |
