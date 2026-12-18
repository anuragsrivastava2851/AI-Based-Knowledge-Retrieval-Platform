from app.analytics import db
from app.analytics.logger import record_event
from app.core.logging import get_logger

log = get_logger(__name__)


def init_analytics() -> None:
    """Create the analytics database and start recording every chat interaction."""
    from app.services.conversation import service      # imported here to avoid import cycles

    db.configure()
    service.recorder = record_event
    log.info("Analytics enabled (separate database: data/analytics.db)")