import json
from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from app.generation import (
    NIHONGO_PATH,
    Caption,
    EnglishGenerationRequest,
    GenerationError,
    JapaneseGenerationInput,
    JapaneseGenerationService,
    PostGenerationState,
    generate_english,
)


def input_data(**overrides):
    values = {
        "sns": "instagram",
        "recognitions": [
            {"object": "小皿", "colors": ["青"], "shape": "丸", "pattern": None, "texture": None}
        ],
        "summary": "食卓に並べるために作りました。",
        "craft_excerpt": [
            {"source": "verified_common", "text": "美濃焼は岐阜県で作られる陶磁器です。"},
            {"source": "user_provided", "text": "今回の作品では青を使いました。"},
        ],
    }
    values.update(overrides)
    return values


@pytest.fixture
def service():
    generator = Mock()
    generator.generate.return_value = '{"body":"青い小皿ができました。","hashtags":["#小皿"]}'
    return JapaneseGenerationService(generator), generator.generate


def test_prompt_uses_only_caption_materials_and_includes_entire_rules_every_time(service):
    generation, send = service
    data = JapaneseGenerationInput.model_validate(input_data())
    post = PostGenerationState()
    generation.generate(data, post)
    generation.generate(data, post, overwrite_confirmed=True)

    rules = NIHONGO_PATH.read_text(encoding="utf-8").split("```text\n")[1].split("```")[0]
    for call in send.call_args_list:
        assert rules in call.kwargs["system_instruction"]
        assert "日本語推敲スキル nihongo v3.1.1" not in call.kwargs["system_instruction"]
        assert json.loads(call.kwargs["contents"]) == data.model_dump(mode="json")


@pytest.mark.parametrize("extra", ["user_id", "post_id", "password", "authorization", "model"])
def test_private_fields_and_client_model_override_are_rejected_before_sending(service, extra):
    generation, send = service
    with pytest.raises(ValidationError):
        generation.generate(
            JapaneseGenerationInput.model_validate(input_data(**{extra: "synthetic-private-value"})),
            PostGenerationState(),
        )
    send.assert_not_called()


def test_nested_records_reject_internal_ids():
    values = input_data()
    values["recognitions"][0]["image_id"] = "synthetic-image-id"
    values["craft_excerpt"][0]["craft_item_id"] = "synthetic-item-id"
    with pytest.raises(ValidationError) as error:
        JapaneseGenerationInput.model_validate(values)
    assert {item["loc"] for item in error.value.errors() if item["type"] == "extra_forbidden"} == {
        ("recognitions", 0, "image_id"),
        ("craft_excerpt", 0, "craft_item_id"),
    }


@pytest.mark.parametrize(
    "overrides",
    [
        {"sns": "other"},
        {"summary": "陶" * 401},
        {"summary": "陶\0器"},
        {"summary": "陶\ud800"},
        {"recognitions": []},
        {"recognitions": [{}]},
        {"recognitions": [dict(input_data()["recognitions"][0], colors="青")]},
        {"recognitions": [dict(input_data()["recognitions"][0], colors=["青" * 20, "黒" * 11])]},
        {"craft_excerpt": [{"source": "unknown", "text": "小皿"}]},
        {"craft_excerpt": [{"source": "verified_common", "text": "陶" * 201}]},
        {"craft_excerpt": [{"source": "verified_common", "text": "陶" * 200}] * 5},
    ],
)
def test_invalid_input(overrides):
    with pytest.raises(ValidationError):
        JapaneseGenerationInput.model_validate(input_data(**overrides))


def test_input_boundaries():
    data = JapaneseGenerationInput.model_validate(
        input_data(
            summary="🍵" * 400,
            recognitions=[dict(input_data()["recognitions"][0], colors=["青" * 30])] * 10,
            craft_excerpt=[{"source": "verified_common", "text": "陶" * 200}] * 4,
        )
    )
    assert len(data.summary) == 400
    assert len(data.recognitions) == 10
    assert sum(len(item.text) for item in data.craft_excerpt) == 800


@pytest.mark.parametrize(
    ("body_size", "tag_count", "fields"),
    [(500, 10, ()), (501, 10, ("body",)), (500, 11, ("hashtags",)), (2200, 30, ("body", "hashtags"))],
)
def test_limits_return_safe_candidates(service, body_size, tag_count, fields):
    generation, send = service
    send.return_value = json.dumps(
        {"body": "🍵" * body_size, "hashtags": [f"#陶{number}" for number in range(tag_count)]}
    )
    post = PostGenerationState()
    result = generation.generate(JapaneseGenerationInput.model_validate(input_data()), post)
    assert tuple(violation.field for violation in result.violations) == fields
    assert result.limit_status == ("EXCEEDED" if fields else "OK")
    assert post.caption("instagram", "ja") == result.caption


def test_generation_adds_missing_hashtag_prefixes_before_saving(service):
    generation, send = service
    send.return_value = '{"body":"青い小皿","hashtags":["美濃焼","#小皿","陶器"]}'
    post = PostGenerationState()
    result = generation.generate(JapaneseGenerationInput.model_validate(input_data()), post)
    assert result.limit_status == "OK"
    assert result.caption.hashtags == ("#美濃焼", "#小皿", "#陶器")
    assert post.caption("instagram", "ja") == result.caption


def test_caption_still_requires_hashtag_prefix_outside_generation_parsing():
    with pytest.raises(ValidationError):
        Caption(body="青い小皿", hashtags=("美濃焼",))


@pytest.mark.parametrize(
    "response",
    [
        None,
        "{",
        '{"body":" ","hashtags":[]}',
        '{"body":12,"hashtags":[]}',
        '{"body":"本文","hashtags":"#陶"}',
        '{"body":"本文","hashtags":[12]}',
        '{"body":"本文","hashtags":[""]}',
        '{"body":"本文","hashtags":["#"]}',
        '{"body":"本文","hashtags":["##陶"]}',
        '{"body":"本文","hashtags":["青#色"]}',
        '{"body":"本文","hashtags":["#青 色"]}',
        '{"body":"本文","hashtags":["青 色"]}',
        '{"body":"本文","hashtags":[],"post_id":"internal"}',
        json.dumps({"body": "陶" * 2201, "hashtags": []}),
        json.dumps({"body": "本文", "hashtags": [f"#陶{number}" for number in range(31)]}),
    ],
)
def test_invalid_responses_keep_previous_body_tags_and_counter(service, response):
    generation, send = service
    send.return_value = response
    previous = Caption(body="以前の投稿文", hashtags=("#以前",))
    post = PostGenerationState(captions={("instagram", "ja"): previous}, regeneration_count=1)
    with pytest.raises(GenerationError, match="AI_INVALID_RESPONSE"):
        generation.generate(
            JapaneseGenerationInput.model_validate(input_data()), post, overwrite_confirmed=True
        )
    assert post.caption("instagram", "ja") is previous
    assert post.regeneration_remaining == 2


def test_shared_counter_counts_only_successful_adoptions(service):
    generation, send = service
    instagram = JapaneseGenerationInput.model_validate(input_data())
    facebook = JapaneseGenerationInput.model_validate(input_data(sns="facebook"))
    post = PostGenerationState()
    english_caption = Caption(body="A small blue plate.", hashtags=("#Pottery",))

    assert generation.generate(instagram, post).regeneration_remaining == 3
    assert generation.generate(facebook, post).regeneration_remaining == 3
    assert post.generate(
        "facebook", "en", overwrite_confirmed=False, generate_caption=lambda: english_caption
    ).regeneration_remaining == 3

    with pytest.raises(GenerationError, match="OVERWRITE_CONFIRM_REQUIRED"):
        generation.generate(instagram, post)
    assert send.call_count == 2

    assert generation.generate(instagram, post, overwrite_confirmed=True).regeneration_remaining == 2
    assert generation.generate(facebook, post, overwrite_confirmed=True).regeneration_remaining == 1
    assert post.generate(
        "facebook", "en", overwrite_confirmed=True, generate_caption=lambda: english_caption
    ).regeneration_remaining == 0

    with pytest.raises(GenerationError, match="REGENERATION_LIMIT"):
        generation.generate(instagram, post, overwrite_confirmed=True)
    assert send.call_count == 4
    assert post.generate(
        "instagram", "en", overwrite_confirmed=False, generate_caption=lambda: english_caption
    ).regeneration_remaining == 0
    assert PostGenerationState().regeneration_remaining == 3


def test_generation_history_keeps_spent_slots_after_caption_removal(service):
    generation, send = service
    post = PostGenerationState(previously_generated=frozenset({("instagram", "ja")}), regeneration_count=3)
    with pytest.raises(GenerationError, match="REGENERATION_LIMIT"):
        generation.generate(
            JapaneseGenerationInput.model_validate(input_data()), post, overwrite_confirmed=True
        )
    send.assert_not_called()


def test_generation_in_progress_rejects_second_send(service):
    generation, send = service
    data = JapaneseGenerationInput.model_validate(input_data())
    post = PostGenerationState()

    def send_first(**kwargs):
        with pytest.raises(GenerationError, match="GENERATION_IN_PROGRESS"):
            generation.generate(data, post)
        return '{"body":"青い小皿","hashtags":[]}'

    send.side_effect = send_first
    assert generation.generate(data, post).caption.body == "青い小皿"
    send.assert_called_once()


def test_missing_rules_prevents_sending(service, monkeypatch, tmp_path):
    generation, send = service
    monkeypatch.setattr("app.generation.NIHONGO_PATH", tmp_path / "missing.md")
    with pytest.raises(GenerationError, match="STYLE_RULES_UNAVAILABLE"):
        generation.generate(JapaneseGenerationInput.model_validate(input_data()), PostGenerationState())
    send.assert_not_called()


def test_english_entry_point_uses_separate_request_and_does_not_change_post():
    request = EnglishGenerationRequest(sns="instagram", ja_confirmed=True, source_ja_revision=1)
    with pytest.raises(ValidationError):
        JapaneseGenerationInput.model_validate(request.model_dump())
    post = PostGenerationState()
    with pytest.raises(NotImplementedError):
        generate_english(request, Caption(body="青い小皿", hashtags=()), post)
    assert post.caption("instagram", "en") is None
    assert post.regeneration_remaining == 3
