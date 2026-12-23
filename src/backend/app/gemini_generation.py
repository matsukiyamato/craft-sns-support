"""Synchronous google-genai adapter for caption generation."""

import os
from collections.abc import Iterator
from contextlib import contextmanager

import httpx2
from google import genai
from google.genai import errors, types

from app.generation import Caption, GenerationError

DEFAULT_GENERATION_MODEL = "gemini-3.5-flash-lite"


class GeminiGenerationClient:
    def __init__(self, sdk: genai.Client, model: str) -> None:
        self._sdk = sdk
        self._model = model

    @classmethod
    @contextmanager
    def from_environment(cls) -> Iterator["GeminiGenerationClient"]:
        """Open the client after the caller has verified consent and reserved quota."""
        model = os.environ.get("GEMINI_GENERATION_MODEL", DEFAULT_GENERATION_MODEL).strip()
        api_key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not model or not api_key:
            raise GenerationError("GENERATION_CONFIG_REQUIRED")

        with genai.Client(
            api_key=api_key,
            vertexai=False,
            http_options=types.HttpOptions(
                base_url="https://generativelanguage.googleapis.com",
                timeout=60_000,
                retry_options=types.HttpRetryOptions(attempts=1),
                client_args={"follow_redirects": False},
            ),
        ) as sdk:
            yield cls(sdk, model)

    def generate(self, *, system_instruction: str, contents: str) -> str | None:
        try:
            response = self._sdk.models.generate_content(
                model=self._model,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_json_schema=Caption.model_json_schema(),
                ),
            )
        except (httpx2.TimeoutException, TimeoutError):
            raise GenerationError("AI_TIMEOUT") from None
        except errors.APIError as error:
            code = "AI_TIMEOUT" if error.code in (408, 504) else "AI_REQUEST_FAILED"
            raise GenerationError(code) from None
        except httpx2.HTTPError:
            raise GenerationError("AI_REQUEST_FAILED") from None

        # A blocked or truncated response must never replace an existing draft.
        if not response.candidates or response.candidates[0].finish_reason != types.FinishReason.STOP:
            raise GenerationError("AI_INVALID_RESPONSE")
        return response.text
