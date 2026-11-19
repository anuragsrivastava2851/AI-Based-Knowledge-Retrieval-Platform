from google import genai

from config import GEMINI_API_KEY, LLM_MODEL

_client = genai.Client(api_key=GEMINI_API_KEY)


def generate(prompt: str) -> str:
    resp = _client.models.generate_content(model=LLM_MODEL, contents=prompt)
    return (resp.text or "").strip()
