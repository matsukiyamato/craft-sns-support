import json
from unittest.mock import Mock
from uuid import uuid4

import pytest

from app.generation import (
    HUMANIZER_PATH,
    Caption,
    CraftSpelling,
    EnglishGenerationRequest,
    GenerationError,
    JapaneseGenerationInput,
    JapaneseGenerationService,
    JapaneseSource,
    PostGenerationState,
    generate_english,
)


JA = Caption(body="美濃焼の青い小皿を作りました。", hashtags=("#美濃焼", "#小皿"))
OLD_EN = Caption(body="The previous caption.", hashtags=("#Previous",))
SPELLING = CraftSpelling(japanese="美濃焼", english="Mino ware")


def english_request(**overrides):
    values = {"sns": "instagram", "ja_confirmed": True, "source_ja_revision": 7}
    values.update(overrides)
    return EnglishGenerationRequest(**values)


def working_post(*, english_requested=True, with_spelling=True, with_english=False, with_japanese=True):
    captions = {("instagram", "ja"): JA} if with_japanese else {("facebook", "ja"): JA}
    if with_english:
        captions["instagram", "en"] = OLD_EN
    return PostGenerationState(
        captions=captions,
        english_requested=english_requested,
        japanese_sources={
            "instagram": JapaneseSource(
                revision=7, approved_spellings=(SPELLING,) if with_spelling else ()
            ),
            "facebook": JapaneseSource(
                revision=7,
                approved_spellings=(CraftSpelling(japanese="九谷焼", english="Kutani ware"),),
            ),
        },
    )


@pytest.fixture
def generator():
    fake = Mock()
    fake.generate.return_value = '{"body":"I made a small blue Mino ware plate.","hashtags":["Pottery","#MinoWare"]}'
    return fake


@pytest.mark.parametrize("with_spelling", [True, False])
def test_sends_current_confirmed_caption_and_full_humanizer_rules(generator, with_spelling):
    post = working_post(with_spelling=with_spelling)
    for overwrite_confirmed in (False, True):
        result = generate_english(
            english_request(overwrite_confirmed=overwrite_confirmed),
            post,
            request_key=uuid4(),
            generator=generator,
        )
    rules = HUMANIZER_PATH.read_text(encoding="utf-8").split("```text\n")[1].split("```")[0]
    for call in generator.generate.call_args_list:
        assert rules in call.kwargs["system_instruction"]
        assert "Do not add, change, or infer facts" in call.kwargs["system_instruction"]
        assert "英語推敲スキル" not in call.kwargs["system_instruction"]
        assert json.loads(call.kwargs["contents"]) == {
            "sns": "instagram",
            "confirmed_ja_body": JA.body,
            "confirmed_ja_hashtags": list(JA.hashtags),
            "approved_spellings": [SPELLING.model_dump()] if with_spelling else [],
        }
    assert generator.generate.call_count == 2
    assert result.caption.hashtags == ("#Pottery", "#MinoWare")
    assert result.source_ja_revision == 7
    assert post.caption("instagram", "en") == result.caption
    assert post.caption("instagram", "ja") == JA


@pytest.mark.parametrize(
    ("request_options", "post_options", "code", "status"),
    [
        ({"ja_confirmed": False}, {}, "VALIDATION_ERROR", 422),
        ({"source_ja_revision": 6}, {}, "VERSION_CONFLICT", 412),
        ({}, {"with_japanese": False}, "TEXT_NOT_GENERATED", 422),
        ({}, {"english_requested": False}, "VALIDATION_ERROR", 422),
    ],
)
def test_preconditions_block_sending(generator, request_options, post_options, code, status):
    post = working_post(with_english=True, **post_options)
    with pytest.raises(GenerationError, match=f"^{code}$") as error:
        generate_english(english_request(**request_options), post, request_key=uuid4(), generator=generator)
    assert error.value.status_code == status
    generator.generate.assert_not_called()
    assert post.caption("instagram", "en") is OLD_EN
    assert post.regeneration_remaining == 3


def test_japanese_regeneration_advances_revision_and_updates_approved_spellings(generator):
    post = working_post()
    japanese = JapaneseGenerationInput(
        sns="instagram",
        recognitions=[dict(object="小皿", colors=["青"], shape=None, pattern=None, texture=None)],
        craft_excerpt=[{"source": "verified_common", "text": "美濃焼"}],
    )
    ja_generator = Mock()
    ja_generator.generate.return_value = '{"body":"青い皿です。","hashtags":["#皿"]}'
    JapaneseGenerationService(ja_generator).generate(japanese, post, overwrite_confirmed=True)

    with pytest.raises(GenerationError, match="VERSION_CONFLICT"):
        generate_english(english_request(), post, request_key=uuid4(), generator=generator)
    generator.generate.assert_not_called()
    result = generate_english(
        english_request(source_ja_revision=8), post, request_key=uuid4(), generator=generator
    )
    payload = json.loads(generator.generate.call_args.kwargs["contents"])
    assert payload["confirmed_ja_body"] == "青い皿です。"
    assert payload["approved_spellings"] == []
    assert result.regeneration_remaining == 2
    assert result.source_ja_revision == 8


@pytest.mark.parametrize("changed_fields", [{"ja_confirmed": False}, {"source_ja_revision": 8}])
def test_idempotency_replays_and_identifies_changes_to_confirmation_or_source_revision(
    generator, changed_fields
):
    post = working_post(with_english=True)
    request = english_request(overwrite_confirmed=True)
    key = uuid4()
    first = generate_english(request, post, request_key=key, generator=generator)
    repeated = generate_english(request, post, request_key=key, generator=generator)
    assert repeated == first
    with pytest.raises(GenerationError, match="IDEMPOTENCY_KEY_CONFLICT") as error:
        changed_request = english_request(overwrite_confirmed=True, **changed_fields)
        generate_english(changed_request, post, request_key=key, generator=generator)
    assert error.value.status_code == 409
    generator.generate.assert_called_once()
    assert post.regeneration_remaining == 2


@pytest.mark.parametrize(
    ("raw", "code"),
    [
        ('{"body":"English post","hashtags":["##Pottery"]}', "AI_INVALID_RESPONSE"),
        (json.dumps({"body": "x" * 2201, "hashtags": []}), "AI_INVALID_RESPONSE"),
        (json.dumps({"body": "English post", "hashtags": [f"Tag{i}" for i in range(31)]}), "AI_INVALID_RESPONSE"),
        (None, "AI_TIMEOUT"),
    ],
)
def test_generation_error_retains_previous_english_caption_and_is_not_resent(generator, raw, code):
    post = working_post(with_english=True)
    request = english_request(overwrite_confirmed=True)
    key = uuid4()
    if raw is None:
        generator.generate.side_effect = GenerationError(code)
    else:
        generator.generate.return_value = raw
    for _ in range(2):
        with pytest.raises(GenerationError, match=f"^{code}$"):
            generate_english(request, post, request_key=key, generator=generator)
    assert post.caption("instagram", "en") is OLD_EN
    assert post.caption("instagram", "ja") == JA
    assert post.regeneration_remaining == 3
    generator.generate.assert_called_once()


def test_english_returns_violations_for_safe_edit_candidate(generator):
    generator.generate.return_value = json.dumps(
        {"body": "x" * 501, "hashtags": [f"Tag{i}" for i in range(11)]}
    )
    result = generate_english(english_request(), working_post(), request_key=uuid4(), generator=generator)
    assert result.limit_status == "EXCEEDED"
    assert {item.field for item in result.violations} == {"body", "hashtags"}
    assert result.caption.hashtags[0] == "#Tag0"


def test_shared_counter_counts_regeneration_across_languages_and_sns(generator):
    post = PostGenerationState(
        captions={("instagram", "ja"): JA, ("facebook", "ja"): JA, ("facebook", "en"): OLD_EN},
        english_requested=True,
        japanese_sources={"instagram": JapaneseSource(revision=7), "facebook": JapaneseSource(revision=7)},
    )
    request = english_request()
    first = generate_english(request, post, request_key=uuid4(), generator=generator)
    assert first.regeneration_remaining == 3

    for sns in ("instagram", "facebook"):
        post.generate(sns, "ja", overwrite_confirmed=True, generate_caption=lambda: JA)

    last = generate_english(
        english_request(sns="facebook", overwrite_confirmed=True, source_ja_revision=8),
        post,
        request_key=uuid4(),
        generator=generator,
    )
    assert last.regeneration_remaining == 0
    with pytest.raises(GenerationError, match="REGENERATION_LIMIT"):
        generate_english(
            english_request(overwrite_confirmed=True, source_ja_revision=8),
            post,
            request_key=uuid4(),
            generator=generator,
        )
    assert generator.generate.call_count == 2
    assert post.caption("instagram", "en") == first.caption


def test_no_send_when_humanizer_asset_is_missing(generator, monkeypatch, tmp_path):
    monkeypatch.setattr("app.generation.HUMANIZER_PATH", tmp_path / "missing.md")
    with pytest.raises(GenerationError, match="STYLE_RULES_UNAVAILABLE"):
        generate_english(english_request(), working_post(), request_key=uuid4(), generator=generator)
    generator.generate.assert_not_called()
