import json
from typing import Dict, Any, Optional
from ..config import settings

try:
    from groq import Groq
except Exception:  # pragma: no cover - import guard
    Groq = None


class GroqService:
    """Thin wrapper over the Groq chat API with JSON-mode output.

    Returns ``None`` on any failure (no key, network error, bad JSON) so callers
    can transparently fall back to the deterministic NLU layer. When a key is
    present it uses the mandated ``gemma2-9b-it`` model and automatically retries
    on ``llama-3.3-70b-versatile``.
    """

    def __init__(self):
        self.client = None
        if settings.GROQ_API_KEY and Groq is not None:
            try:
                self.client = Groq(api_key=settings.GROQ_API_KEY)
            except Exception as e:  # pragma: no cover
                print(f"[groq] client init failed: {e}")
        self.model = settings.GROQ_MODEL
        self.fallback_model = settings.GROQ_FALLBACK_MODEL

    @property
    def enabled(self) -> bool:
        return self.client is not None

    def _call(self, model: str, prompt: str, system_prompt: str) -> Dict[str, Any]:
        response = self.client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt},
            ],
            model=model,
            temperature=0.2,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content)

    def extract_json(self, prompt: str, system_prompt: str) -> Optional[Dict[str, Any]]:
        if not self.client:
            return None
        try:
            return self._call(self.model, prompt, system_prompt)
        except Exception as e:
            print(f"[groq] primary model '{self.model}' failed: {e}")
            try:
                return self._call(self.fallback_model, prompt, system_prompt)
            except Exception as e2:
                print(f"[groq] fallback model '{self.fallback_model}' failed: {e2}")
                return None

    def _chat(self, model: str, messages: list) -> str:
        response = self.client.chat.completions.create(
            messages=messages, model=model, temperature=0.6, max_tokens=400,
        )
        return response.choices[0].message.content

    def converse(self, message: str, system_prompt: str, history: Optional[list] = None) -> Optional[str]:
        """Free-form conversational reply (plain text). Returns None if the LLM is
        unavailable so the caller can fall back to a canned response."""
        if not self.client:
            return None
        msgs = [{"role": "system", "content": system_prompt}]
        if history:
            msgs.extend(history)
        msgs.append({"role": "user", "content": message})
        try:
            return self._chat(self.model, msgs)
        except Exception as e:
            print(f"[groq] converse primary '{self.model}' failed: {e}")
            try:
                return self._chat(self.fallback_model, msgs)
            except Exception as e2:
                print(f"[groq] converse fallback failed: {e2}")
                return None


groq_service = GroqService()
