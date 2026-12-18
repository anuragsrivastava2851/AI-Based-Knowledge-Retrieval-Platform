# Setup and Configuration

## Requirements

Python 3.11 or newer (the code uses `str | None` type hints), a Gemini API key, and about 1 GB of
disk space for the embedding model download on the first run.

## Install

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows
# source venv/bin/activate       # macOS or Linux
pip install -r requirements.txt
```

## Environment file (`backend/.env`)

| Variable | Purpose |
|---|---|
| `LLM_API_KEY` | Gemini API key (required) |
| `ANALYTICS_LOW_CONFIDENCE` | Answers below this confidence count as low confidence (default 0.4) |
| `ANALYTICS_CLUSTER_THRESHOLD` | Cosine similarity at which two questions are the same topic (default 0.78) |
| `ANALYTICS_GAP_MIN_OCCURRENCES` | Minimum low-confidence queries for a gap (default 2) |
| `ANALYTICS_GAP_LOW_RATIO` | Minimum share of low-confidence queries in a topic (default 0.5) |

Model names, chunk size, overlap and the retrieval score threshold are defined in
`app/core/config.py` and can be overridden in `.env` using the field names defined there.

Never commit `.env`. Confirm it is listed in `.gitignore`.

## Run

```bash
cd backend
uvicorn app.main:app --reload
```

Open `http://localhost:8000/docs`.

## Load sample data

```bash
python -m scripts.create_sample_docs
python -m scripts.run_demo
```

Upload the files in `data/samples` through `POST /api/documents/upload`, using one `domain` per
file group, for example `hr`, `python` and `finance`.

## Evaluation

```bash
python -m scripts.evaluate_retrieval                       # Top-1, Top-3, Top-5 retrieval accuracy
python -m scripts.e2e_eval --label before --upload         # end-to-end, three domains
python -m scripts.optimize_threshold                       # threshold sweep
python -m scripts.e2e_eval --label after
python -m scripts.optimization_report --before before --after after
```

Results are written to `backend/eval/results/`.

## Tests

```bash
python -m pytest tests -q
```

## Data locations

| Path | Content |
|---|---|
| `backend/data/chroma/` | Vector store |
| `backend/data/documents.json` | Registry of indexed documents |
| `backend/data/uploads/` | Original uploaded files |
| `backend/data/analytics.db` | Analytics (separate from the knowledge base) |

To reset the knowledge base, stop the server and delete `data/chroma` and `data/documents.json`.
To reset analytics, delete `data/analytics.db`.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `LLMError: LLM_API_KEY is not set` | Add the key to `backend/.env` and restart |
| Slow first request | The embedding model loads once, and later requests are fast |
| `ModuleNotFoundError: app...` | Run commands from the `backend` folder, using `python -m` for scripts |
| Analytics shows no rows | Check the server log for "Analytics enabled" at start-up, and use `/api/chat`, not `/api/query` |