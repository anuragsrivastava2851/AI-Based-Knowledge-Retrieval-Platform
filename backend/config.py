import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-2.0-flash")
EMBED_MODEL = "all-MiniLM-L6-v2"

UPLOAD_DIR = "uploads"
CHROMA_DIR = os.getenv("CHROMA_DIR", "chroma_db")
DB_PATH = "app.db"

CHUNK_SIZE = 800      # characters (about 200 tokens; model limit is 256 tokens)
CHUNK_OVERLAP = 100
