# ------------------------------------------------------------
# logging.py
# PURPOSE: Write notes ("logs") about what our program is doing.
# Think of it as a diary: it records the time, how important the
# message is, which file wrote it, and the message itself.
# ------------------------------------------------------------

# "logging" is Python's built-in tool for writing logs.
# Nothing to install.
import logging

# "sys" lets us talk to the terminal (where messages will be shown).
import sys

# We import our settings so the log level (INFO, DEBUG...) can be
# changed from the .env file instead of editing this code.
from app.core.config import settings


# This is the LAYOUT of each log line. It prints:
#   time | importance level | file name | message
# Example: 2026-11-28 20:15:03 | INFO | extractor | Read 12 pages
_LOG_FORMAT = "%(asctime)s | %(levelname)s | %(name)s | %(message)s"

# This is how the time is written: year-month-day hour:minute:second
_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


# This function gives us a "logger" (a diary writer) for any file.
# We use it in every file like:  logger = get_logger(__name__)
# "name" is the file's name, so each message shows who wrote it.
def get_logger(name: str) -> logging.Logger:

    # Get (or create) a logger with this name.
    # If we ask for the same name again, Python gives back the SAME logger.
    logger = logging.getLogger(name)

    # A "handler" decides WHERE the messages go (terminal, file, etc.).
    # We only add it if the logger has none yet.
    # Why? If we added one every time, each message would print
    # twice, three times, and so on.
    if not logger.handlers:

        # Send messages to the terminal screen.
        handler = logging.StreamHandler(sys.stdout)

        # Tell the handler to use our layout from above.
        handler.setFormatter(logging.Formatter(_LOG_FORMAT, _DATE_FORMAT))

        # Attach the handler to the logger.
        logger.addHandler(handler)

    # Read the level from settings, for example the text "INFO".
    # getattr turns the text "INFO" into the real logging level.
    # If the text is wrong, we use INFO as a safe default.
    #
    # Levels from least to most serious:
    #   DEBUG   -> tiny details for developers
    #   INFO    -> normal events ("created 24 chunks")
    #   WARNING -> something odd ("no results found")
    #   ERROR   -> something failed ("could not read file")
    level = getattr(logging, settings.log_level.upper(), logging.INFO)

    # Show messages of this level and above. INFO hides DEBUG messages.
    logger.setLevel(level)

    # Do not pass the message to the parent (root) logger.
    # Otherwise the same message can appear twice in the terminal.
    logger.propagate = False

    # Give the ready logger back to whoever asked.
    return logger