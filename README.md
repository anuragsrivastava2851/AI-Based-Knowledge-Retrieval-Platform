# AI-Based Knowledge Retrieval Platform with Query Resolution System

Infosys Springboard internship project, **Milestone 1: Foundation & Knowledge Retrieval**.

Users upload documents (PDF, DOCX, TXT, CSV), the system indexes them in a vector database, and questions are answered from the retrieved chunks with citations.

## System Architecture

![System architecture](docs/architecture.png)

Full description (components, agent roles, orchestration flow, schemas, data flow): [`docs/Milestone1_Submission.docx`](docs/Milestone1_Submission.docx), section 2.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Voice | Web Speech API (SpeechRecognition, speechSynthesis) |
| Backend | Python 3.11, FastAPI, Uvicorn |
| Text extraction | PyMuPDF (PDF), python-docx (DOCX), pandas (CSV) |
| Chunking | LangChain RecursiveCharacterTextSplitter (800 characters, 100 overlap) |
| Embeddings | sentence-transformers, all-MiniLM-L6-v2 (384 dimensions) |
| Vector database | ChromaDB (cosine similarity) |
| Metadata database | SQLite |
| LLM | Gemini API |
| Agents | Custom Python orchestrator (5 agents) |

## Milestone 1 Scope

| Part | Where |
|---|---|
| M1.1 Research | `docs/Milestone1_Submission.docx`, section 1 |
| M1.2 Architecture, agents, schemas, data flow | `docs/Milestone1_Submission.docx`, section 2 |
| M1.3 Ingestion module (PDF, DOCX, TXT, CSV) | `backend/ingestion.py`, `backend/vectorstore.py`, `backend/main.py` |
| M1.4 Retrieval validation (2 domains, Top-1/3/5) | `evaluation/`, `data/` |

## Repository Structure

```
backend/      FastAPI app, ingestion, vector store, agents, database
data/         hr_policy/ and product_support/ sample knowledge bases
evaluation/   test_queries.json, evaluate.py, results.md
scripts/      generate_sample_data.py
docs/         Milestone 1 document, architecture diagram
```

## Setup

```bash
python -m venv venv
venv\Scripts\activate          # Windows   (Mac/Linux: source venv/bin/activate)
pip install -r backend/requirements.txt
```

The first run downloads the embedding model (about 90 MB).

## Run the validation (M1.3 and M1.4)

```bash
python evaluation/evaluate.py
```

This ingests every file in `data/`, prints chunk counts per file, runs the 29 test queries and writes the Top-1 / Top-3 / Top-5 results to `evaluation/results.md`.

## Run the API

```bash
cd backend
copy .env.example .env         # then add your GEMINI_API_KEY (Mac/Linux: cp)
uvicorn main:app --reload --port 8000
```

Open http://localhost:8000/docs to upload documents and test `/api/chat`.

## Sample Data

Two fictional knowledge bases covering all four formats:

- **Domain A, HR and company policy:** Leave_Policy.docx, WFH_Policy.docx, Employee_Handbook.pdf, Expense_Policy.pdf
- **Domain B, product and support:** Product_FAQ.txt, Troubleshooting_Guide.txt, Products.csv

Regenerate them with `python scripts/generate_sample_data.py`.

## Results

See [`evaluation/results.md`](evaluation/results.md) after running the evaluation.
