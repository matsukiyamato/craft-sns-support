from unittest.mock import MagicMock

import httpx2
import pytest
from google.genai import types

from app.gemini_generation import GeminiGenerationClient
from app.generation import GenerationError


@pytest.fixture
def sdk(monkeypatch):
    constructor = MagicMock()
    monkeypatch.setattr("app.gemini_generation.genai.Client", constructor)
    monkeypatch.setenv("GEMINI_API_KEY", "synthetic-test-key")
    monkeypatch.delenv("GEMINI_GENERATION_MODEL", raising=False)
    return constructor, constructor.return_value.__enter__.return_value.models.generate_content


@pytest.mark.parametrize("configured_model", [None, "configured-text-model"])
def test_model_timeout_retry_and_structured_output(sdk, monkeypatch, configured_model):
    constructor, send = sdk
    if configured_model is not None:
        monkeypatch.setenv("GEMINI_GENERATION_MODEL", configured_model)
    send.return_value = types.GenerateContentResponse(
        candidates=[
            types.Candidate(
                finish_reason=types.FinishReason.STOP,
                content=types.Content(parts=[types.Part(text='{"body":"青い小皿","hashtags":[]}')]),
            )
        ]
    )

    with GeminiGenerationClient.from_environment() as client:
        assert client.generate(system_instruction="rules", contents='{"sns":"instagram"}') == (
            '{"body":"青い小皿","hashtags":[]}'
        )

    constructor.assert_called_once()
    assert constructor.call_args.kwargs["api_key"] == "synthetic-test-key"
    options = constructor.call_args.kwargs["http_options"]
    assert options.timeout == 60_000
    assert options.retry_options.attempts == 1
    send.assert_called_once()
    assert send.call_args.kwargs["model"] == (configured_model or "gemini-3.5-flash-lite")
    assert send.call_args.kwargs["contents"] == '{"sns":"instagram"}'
    config = send.call_args.kwargs["config"]
    assert config.system_instruction == "rules"
    assert config.response_mime_type == "application/json"
    assert set(config.response_json_schema["required"]) == {"body", "hashtags"}
    assert "synthetic-test-key" not in repr(send.call_args)
    constructor.return_value.__exit__.assert_called_once()


def test_timeout_does_not_retry(sdk):
    _, send = sdk
    send.side_effect = httpx2.ReadTimeout("private upstream detail")
    with GeminiGenerationClient.from_environment() as client:
        with pytest.raises(GenerationError, match="^AI_TIMEOUT$"):
            client.generate(system_instruction="rules", contents="{}")
    send.assert_called_once()


def test_truncated_response_is_rejected(sdk):
    _, send = sdk
    send.return_value = types.GenerateContentResponse(
        candidates=[types.Candidate(finish_reason=types.FinishReason.MAX_TOKENS)]
    )
    with GeminiGenerationClient.from_environment() as client:
        with pytest.raises(GenerationError, match="AI_INVALID_RESPONSE"):
            client.generate(system_instruction="rules", contents="{}")


@pytest.mark.parametrize("setting", ["GEMINI_API_KEY", "GEMINI_GENERATION_MODEL"])
def test_blank_required_setting_stops_before_client_creation(sdk, monkeypatch, setting):
    constructor, _ = sdk
    monkeypatch.setenv(setting, " ")
    with pytest.raises(GenerationError, match="GENERATION_CONFIG_REQUIRED"):
        with GeminiGenerationClient.from_environment():
            pytest.fail("The SDK client should not be opened")
    constructor.assert_not_called()
