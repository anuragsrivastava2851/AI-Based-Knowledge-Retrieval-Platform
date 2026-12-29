# AskDocs

AskDocs is a multi-agent RAG system that answers questions from uploaded documents. Answers are
grounded in retrieved chunks and shown with sources, relevance scores and a confidence level. It asks
follow-up questions when a query is unclear, remembers earlier turns, supports voice input and spoken
answers, and logs usage to find gaps in the knowledge base.

## Features

| Milestone | Feature |
|---|---|
| 1 | Upload PDF, DOCX, TXT and CSV. Extraction, cleaning, chunking, embeddings and vector indexing. Top-1, Top-3 and Top-5 retrieval validation. |
| 2 | Query Understanding, Retrieval and Response Generation agents, coordinated by an orchestrator with error handling. |
| 3 | Clarification Agent, Conversation Memory Agent, voice input and text-to-speech, Response Transparency Panel. |
| 4 | Query analytics, knowledge-gap detection, end-to-end evaluation across three domains, optimization with before/after metrics. |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React and TypeScript |
| Backend | Python and FastAPI |
| Language model | Google Gemini |
| Embeddings | all-MiniLM-L6-v2 |
| Database and vector store | Supabase (PostgreSQL with pgvector) |
| Login and chat history | Supabase |

ChromaDB is used as a local fallback when no database link is set, and for tests and evaluation.

## Quick start

### Backend

```bat
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt psycopg2-binary
```

Create `backend/.env`:

```
LLM_API_KEY=your_gemini_key
ANALYTICS_DATABASE_URL=your_supabase_postgres_link
```

Start the server:

```bat
python -m uvicorn app.main:app --reload --port 8000
```

The API documentation is at `http://localhost:8000/docs`.

### Frontend

Add your Supabase URL and publishable key to `frontend/.env`, then run:

```bat
cd frontend
npm install
npm run dev
```

Never commit `.env` files. They contain secrets.

## Project structure

```
AskDocs/
├── README.md
├── docs/                 architecture, API reference, setup, report, demo script
├── frontend/             web, voice and chat interface
└── backend/
    ├── app/
    │   ├── main.py           application entry point
    │   ├── orchestrator.py   query pipeline
    │   ├── schemas*.py       data contracts
    │   ├── core/             settings, logging, LLM client, embedding maths
    │   ├── ingestion/        document processing and vector store
    │   ├── agents/           query, retrieval, response, clarification, memory
    │   ├── services/         conversation service
    │   ├── analytics/        analytics store and knowledge-gap detection
    │   └── routes/           HTTP endpoints
    ├── data/                 samples and local data
    ├── eval/                 test questions and results
    ├── scripts/              sample data and evaluation scripts
    └── tests/                automated tests
```

## Documentation

1. [Architecture](docs/architecture.md)
2. [API reference](docs/api_reference.md)
3. [Setup and configuration](docs/setup_and_configuration.md)
4. [Project report](docs/project_report.md)
5. [Demo script](docs/demo_script.md)

## Limitations

The backend API has no authentication, and speech recognition works best in Chrome and Edge. See the
project report for details.