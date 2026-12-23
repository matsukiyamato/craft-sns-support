"""Opt-in live Gemini smoke test for a human operator."""

import os

import pytest

from app.gemini_generation import GeminiGenerationClient
from app.generation import JapaneseGenerationInput, JapaneseGenerationService, PostGenerationState


# Human operators only. Verify permission to use the nihongo rules, Gemini's
# usage terms, consent, and the selected model and project's free quota first.
# Set GEMINI_API_KEY in the managed process environment outside this checkout.
# From src/backend, opt in in PowerShell with $env:RUN_GEMINI_MANUAL = '1'.
# Run python -m pytest tests/api_manual/test_gemini_japanese_generation.py -q.
# Then clear RUN_GEMINI_MANUAL from the shell environment.
@pytest.mark.skipif(os.environ.get("RUN_GEMINI_MANUAL") != "1", reason="Human opt-in required")
def test_japanese_generation_with_gemini():
    data = JapaneseGenerationInput(
        sns="instagram",
        recognitions=[
            {"object": "小皿", "colors": ["青"], "shape": "丸", "pattern": None, "texture": None}
        ],
        summary="青い丸皿を作りました。縁の部分には濃い青が見えます。",
        craft_excerpt=[{"source": "verified_common", "text": "美濃焼は岐阜県の陶磁器です。"}],
    )
    post = PostGenerationState()
    with GeminiGenerationClient.from_environment() as client:
        result = JapaneseGenerationService(client).generate(data, post)
    assert result.caption.body
    assert result.limit_status == "OK"
    assert post.caption("instagram", "ja") == result.caption
