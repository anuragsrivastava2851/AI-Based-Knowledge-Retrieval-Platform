from app.analytics import db
from app.analytics.config import ENV_FILE, analytics_settings
from app.analytics.logger import record_event
from app.core.logging import get_logger

log = get_logger(__name__)


def init_analytics() -> None:
    """Create the analytics database and start recording every chat interaction."""
    from app.services.conversation import service      # imported here to avoid import cycles

    if analytics_settings.database_url.strip():
        log.info("Connecting to Supabase Postgres ...")
    else:
        log.warning(
            "ANALYTICS_DATABASE_URL is NOT set, so a local SQLite file is used and nothing goes to Supabase. "
            "Add it to %s and restart.",
            ENV_FILE,
        )

    db.configure()
    service.recorder = record_event
    log.info("Analytics enabled (%s)", "Supabase Postgres" if db._engine.dialect.name == "postgresql" else "local SQLite")