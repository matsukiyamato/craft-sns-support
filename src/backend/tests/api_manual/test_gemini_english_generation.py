"""Opt-in live English generation smoke test for a human operator."""

import os
from uuid import uuid4

import pytest

from app.gemini_generation import GeminiGenerationClient
from app.generation import (
    Caption,
    CraftSpelling,
    EnglishGenerationRequest,
    JapaneseSource,
    PostGenerationState,
    generate_english,
)


# Human operators only. Verify permission to use the humanizer rules, Gemini's
# usage terms, consent, and the selected model and project's free quota first.
# Set GEMINI_API_KEY in the managed process environment outside this checkout.
# From src/backend, opt in in PowerShell with $env:RUN_GEMINI_MANUAL = '1'.
# Run python -m pytest tests/api_manual/test_gemini_english_generation.py -q.
# Then clear RUN_GEMINI_MANUAL from the shell environment.
@pytest.mark.skipif(os.environ.get("RUN_GEMINI_MANUAL") != "1", reason="Human opt-in required")
def test_english_generation_with_gemini():
    japanese = Caption(
        body="美濃焼の青い丸皿を作りました。縁に濃い青が見えます。",
        hashtags=("#美濃焼", "#丸皿"),
    )
    post = PostGenerationState(
        captions={("instagram", "ja"): japanese},
        english_requested=True,
        japanese_sources={
            "instagram": JapaneseSource(
                revision=1,
                approved_spellings=(CraftSpelling(japanese="美濃焼", english="Mino ware"),),
            )
        },
    )
    request = EnglishGenerationRequest(sns="instagram", ja_confirmed=True, source_ja_revision=1)
    with GeminiGenerationClient.from_environment() as client:
        result = generate_english(request, post, request_key=uuid4(), generator=client)

    assert result.caption.body
    assert result.limit_status == "OK"
    assert result.source_ja_revision == 1
    assert result.regeneration_remaining == 3
    assert post.caption("instagram", "en") == result.caption
