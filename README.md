# AI-Based Knowledge Retrieval Platform

A multi-agent RAG system that answers questions from uploaded documents. Answers are grounded in
retrieved chunks and shown with sources, relevance scores and a confidence level. The system asks
follow-up questions when a query is unclear, remembers earlier turns, supports voice input and
spoken answers, and logs usage to detect gaps in the knowledge base.

## Features

| Milestone | Feature |
|---|---|
| 1 | Upload PDF, DOCX, TXT and CSV. Extraction, cleaning, chunking, embeddings and vector indexing. Top-1, Top-3 and Top-5 retrieval validation. |
| 2 | Query Understanding, Retrieval and Response Generation agents, coordinated by an orchestrator with error handling. |
| 3 | Clarification Agent, Conversation Memory Agent, voice input and text-to-speech, Response Transparency Panel. |
| 4 | Query analytics, knowledge-gap detection, end-to-end evaluation across three domains, optimization with before/after metrics. |

## Quick start

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
# create backend/.env containing:  LLM_API_KEY=your_gemini_key
uvicorn app.main:app --reload
```

Open `http://localhost:8000/docs`.

## Project structure

```
AI-Based Knowledge Retrieval/
├── README.md
├── docs/                 architecture, API reference, setup, report, demo script
├── frontend/             voice and chat interface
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
    ├── data/                 vector store, registry, samples, analytics database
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

Memory is held in RAM per server process, the API has no authentication, and speech recognition
works best in Chrome and Edge. See the project report for details.