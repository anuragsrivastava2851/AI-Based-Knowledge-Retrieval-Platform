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


class LLMError(Exception):
    """Raised when the LLM call fails or returns nothing usable."""


@lru_cache(maxsize=1)
def _client() -> genai.Client:
    if not settings.llm_api_key:
        raise LLMError("LLM_API_KEY is not set in backend/.env")
    return genai.Client(api_key=settings.llm_api_key)


def generate(
    prompt: str,
    system: Optional[str] = None,
    json_output: bool = False,
    temperature: Optional[float] = None,
    retries: int = 2,
) -> str:
    config = types.GenerateContentConfig(
        system_instruction=system,
        temperature=settings.llm_temperature if temperature is None else temperature,
        response_mime_type="application/json" if json_output else None,
    )
    last_error: Optional[Exception] = None
    for attempt in range(1, retries + 1):
        try:
            response = _client().models.generate_content(
                model=settings.llm_model, contents=prompt, config=config
            )
            text = (response.text or "").strip()
            if text:
                return text
            last_error = LLMError("Empty response from the model")
        except LLMError:
            raise
        except Exception as e:                      # network, quota, bad model name...
            last_error = e
            logger.warning("LLM call failed (attempt %d/%d): %s", attempt, retries, e)
        time.sleep(1)
    raise LLMError(str(last_error))


def generate_json(prompt: str, system: Optional[str] = None) -> dict:
    text = generate(prompt, system=system, json_output=True, temperature=0.0)
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.MULTILINE).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise LLMError(f"Model did not return valid JSON: {e}") from e