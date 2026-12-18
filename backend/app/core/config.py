from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ---------- App ----------
    app_name: str = "AI Knowledge Retrieval Platform"
    log_level: str = "INFO"             # DEBUG | INFO | WARNING | ERROR

    # ---------- Storage ----------
    upload_dir: str = "./data/uploads"
    chroma_dir: str = "./data/chroma"
    collection_name: str = "knowledge_base"

    # ---------- Uploads ----------
    max_upload_mb: int = 20                          # biggest file we accept
    registry_path: str = "./data/documents.json"     # list of uploaded documents

    # ---------- Chunking ----------
    chunk_size: int = 500
    chunk_overlap: int = 100

    # ---------- Embeddings ----------
    embedding_model: str = "all-MiniLM-L6-v2"

    # ---------- Retrieval ----------
    top_k: int = 5
    min_relevance_score: float = 0.35

    # ---------- LLM ----------
    llm_model: str = "gemini-3.5-flash"
    llm_temperature: float = 0.2       # claude | gemini | openai
    llm_api_key: str = "" 
    
    # ---------- Retrieval (extra) ----------
    comparative_top_k: int = 8         
    high_confidence: float = 0.60      
    medium_confidence: float = 0.45                 # real value lives in backend/.env

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()