from pathlib import Path

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"      # backend/.env


class AnalyticsSettings(BaseSettings):
    # Where analytics, the document list and vectors are stored.
    # Empty = local SQLite file. Set it to your Supabase connection string to use Supabase.
    database_url: str = Field(
        default="",
        validation_alias=AliasChoices("ANALYTICS_DATABASE_URL", "DATABASE_URL"),
    )

    # A answered query below this confidence counts as "low confidence".
    low_confidence: float = 0.4

    # Two questions are treated as the same topic when their embedding
    # cosine similarity is at least this value.
    cluster_threshold: float = 0.78

    # A topic is a knowledge gap only if it has at least this many
    # low-confidence or unanswered queries...
    gap_min_occurrences: int = 2

    # ...and at least this share of that topic's queries were low/unanswered.
    gap_low_ratio: float = 0.5

    model_config = SettingsConfigDict(env_file=str(ENV_FILE), env_prefix="ANALYTICS_", extra="ignore")


analytics_settings = AnalyticsSettings()