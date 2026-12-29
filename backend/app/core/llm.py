import json
import re
import time
from functools import lru_cache
from typing import Optional

from google import genai
from google.genai import types

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

REQUEST_TIMEOUT_MS = 20_000      # one call gives up after 20 seconds
MAX_TOTAL_S = 40                 # stop trying new calls after this long
COOLDOWN_S = 10                  # after every model fails, skip calls for 10 seconds

# Tried in this order when the model in your settings is busy
BACKUP_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]

_down_until = 0.0
_last_error = ""


class LLMError(Exception):
    """Raised when the LLM call fails or returns nothing usable."""


@lru_cache(maxsize=1)
def _client() -> genai.Client:
    if not settings.llm_api_key:
        raise LLMError("LLM_API_KEY is not set in backend/.env")
    return genai.Client(
        api_key=settings.llm_api_key,
        http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
    )


def generate(
    prompt: str,
    system: Optional[str] = None,
    json_output: bool = False,
    temperature: Optional[float] = None,   # ignored, kept so old callers still work
    retries: int = 1,
) -> str:
    global _down_until, _last_error

    if time.time() < _down_until:          # everything just failed: fail instantly
        raise LLMError(f"LLM unavailable: {_last_error}")

    config = types.GenerateContentConfig(
        system_instruction=system,
        response_mime_type="application/json" if json_output else None,
    )
    models = list(dict.fromkeys([settings.llm_model, *BACKUP_MODELS]))
    started = time.time()
    last_error: Optional[Exception] = None

    for _ in range(max(1, retries)):
        for model in models:
            if time.time() - started > MAX_TOTAL_S:
                break
            try:
                response = _client().models.generate_content(
                    model=model, contents=prompt, config=config
                )
                text = (response.text or "").strip()
                if text:
                    _down_until = 0.0
                    return text
                last_error = LLMError("Empty response from the model")
            except LLMError:
                raise
            except Exception as e:
                last_error = e
                logger.warning("LLM call to %s failed: %s", model, str(e)[:200])

    _last_error = str(last_error)[:300]
    _down_until = time.time() + COOLDOWN_S
    raise LLMError(_last_error)


def generate_json(prompt: str, system: Optional[str] = None) -> dict:
    text = generate(prompt, system=system, json_output=True)
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.MULTILINE).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise LLMError(f"Model did not return valid JSON: {e}") from e