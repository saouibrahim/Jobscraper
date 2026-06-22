from __future__ import annotations

import json
import logging
import re
from datetime import datetime, timezone
from typing import Any

import httpx

from .ai_settings import ActiveAISettings, get_active_ai_settings
from .config import settings
from .models import AIProvider, AIProviderTestResponse, ResumeAnalyzeResponse
from .scoring import analyze_resume_locally

logger = logging.getLogger(__name__)

RESUME_ANALYSIS_INSTRUCTIONS = (
    "You are a senior resume reviewer and ATS optimization specialist. JSON only. Keys: summary, "
    "overall_score, scorecard, suggestions, skills, seniority, years_experience, target_titles, "
    "strengths, gaps, recommended_searches. Evaluate clarity, quantified impact, ATS coverage, "
    "structure, completeness, language quality, and relevance. No contact info or personal header "
    "details in summary. Never invent facts. Score 0-100. Keep summary 1 sentence. Max 5 scorecard "
    "items, 6 suggestions, 20 skills, 6 titles, 5 strengths, 5 gaps, 6 searches."
)

CONTACT_PATTERNS = [
    re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
]

LOW_SIGNAL_LINE_PREFIXES = (
    "email:",
    "phone:",
    "mobile:",
    "address:",
    "linkedin:",
    "github:",
    "portfolio:",
    "website:",
)


async def analyze_resume(text: str) -> ResumeAnalyzeResponse:
    active = get_active_ai_settings()

    if active.provider == AIProvider.local:
        return _copy_response(
            analyze_resume_locally(text),
            {"provider": "local", "model": active.model, "provider_error": None},
        )

    response, provider_error = await _analyze_with_configured_provider(text, active)
    if response is not None:
        return response

    raise RuntimeError(provider_error or f"{active.provider.value.title()} resume analysis failed.")


async def test_active_provider() -> AIProviderTestResponse:
    active = get_active_ai_settings()
    if active.provider == AIProvider.local:
        return AIProviderTestResponse(
            ok=True,
            provider=active.provider,
            model=active.model,
            message="Local AI mode is active. No external API key is required.",
        )

    response, provider_error = await _analyze_with_configured_provider(
        "Test CV: Python, FastAPI, PostgreSQL, React, TypeScript, Docker.",
        active,
    )
    return AIProviderTestResponse(
        ok=response is not None,
        provider=active.provider,
        model=active.model,
        message="Provider responded successfully." if response else provider_error or "Provider test failed.",
    )


async def _analyze_with_configured_provider(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    if active.provider != AIProvider.local and not active.api_key:
        return None, f"{active.provider.value.title()} is selected, but its API key is missing."

    if active.provider == AIProvider.openai:
        return await _analyze_with_openai(text, active)
    if active.provider == AIProvider.anthropic:
        return await _analyze_with_anthropic(text, active)
    if active.provider == AIProvider.mistral:
        return await _analyze_with_mistral(text, active)
    if active.provider == AIProvider.deepseek:
        return await _analyze_with_deepseek(text, active)
    if active.provider == AIProvider.custom:
        return await _analyze_with_custom_provider(text, active)

    return None, f"Unsupported AI provider: {active.provider.value}."


async def _analyze_with_openai(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {active.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    **_chat_completion_payload(active.model, text),
                    "response_format": _openai_resume_response_format(),
                },
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        reason = _provider_error_message("OpenAI", exc.response)
        logger.warning("OpenAI resume analysis failed: %s", reason)
        return None, reason
    except httpx.RequestError as exc:
        reason = f"OpenAI request failed before a response was received: {exc.__class__.__name__}."
        logger.warning("OpenAI resume analysis request failed", exc_info=exc)
        return None, reason

    data = response.json()
    output_text = _extract_chat_completion_text(data)
    return _response_from_output_text(
        output_text,
        active,
        text,
        "OpenAI",
        usage=_usage_from_payload(data),
    )


async def _analyze_with_anthropic(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": active.api_key or "",
                    "anthropic-version": settings.anthropic_api_version,
                    "Content-Type": "application/json",
                },
                json={
                    "model": active.model,
                    "max_tokens": settings.ai_resume_max_output_tokens,
                    "system": RESUME_ANALYSIS_INSTRUCTIONS,
                    "messages": [{"role": "user", "content": _compact_json(_resume_prompt(text))}],
                },
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        reason = _provider_error_message("Anthropic", exc.response)
        logger.warning("Anthropic resume analysis failed: %s", reason)
        return None, reason
    except httpx.RequestError as exc:
        reason = f"Anthropic request failed before a response was received: {exc.__class__.__name__}."
        logger.warning("Anthropic resume analysis request failed", exc_info=exc)
        return None, reason

    data = response.json()
    output_text = _extract_anthropic_text(data)
    return _response_from_output_text(
        output_text,
        active,
        text,
        "Anthropic",
        usage=_usage_from_payload(data),
    )


async def _analyze_with_mistral(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.mistral.ai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {active.api_key}",
                    "Content-Type": "application/json",
                },
                json=_chat_completion_payload(active.model, text),
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        reason = _provider_error_message("Mistral", exc.response)
        logger.warning("Mistral resume analysis failed: %s", reason)
        return None, reason
    except httpx.RequestError as exc:
        reason = f"Mistral request failed before a response was received: {exc.__class__.__name__}."
        logger.warning("Mistral resume analysis request failed", exc_info=exc)
        return None, reason

    data = response.json()
    output_text = _extract_chat_completion_text(data)
    return _response_from_output_text(
        output_text,
        active,
        text,
        "Mistral",
        usage=_usage_from_payload(data),
    )


async def _analyze_with_deepseek(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.deepseek.com/chat/completions",
                headers={
                    "Authorization": f"Bearer {active.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    **_chat_completion_payload(active.model, text),
                    "stream": False,
                    "thinking": {"type": "disabled"},
                },
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        reason = _provider_error_message("DeepSeek", exc.response)
        logger.warning("DeepSeek resume analysis failed: %s", reason)
        return None, reason
    except httpx.RequestError as exc:
        reason = f"DeepSeek request failed before a response was received: {exc.__class__.__name__}."
        logger.warning("DeepSeek resume analysis request failed", exc_info=exc)
        return None, reason

    data = response.json()
    output_text = _extract_chat_completion_text(data)
    return _response_from_output_text(
        output_text,
        active,
        text,
        "DeepSeek",
        usage=_usage_from_payload(data),
    )


async def _analyze_with_custom_provider(
    text: str, active: ActiveAISettings
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    if not active.custom_base_url:
        return None, "Custom/self-hosted provider is selected, but AI_CUSTOM_BASE_URL is missing."

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            headers = {"Content-Type": "application/json"}
            if active.api_key:
                headers["Authorization"] = f"Bearer {active.api_key}"
            response = await client.post(
                _custom_chat_endpoint(active.custom_base_url),
                headers=headers,
                json=_chat_completion_payload(active.model, text),
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        reason = _provider_error_message("Custom AI provider", exc.response)
        logger.warning("Custom AI resume analysis failed: %s", reason)
        return None, reason
    except httpx.RequestError as exc:
        reason = f"Custom AI provider request failed before a response was received: {exc.__class__.__name__}."
        logger.warning("Custom AI resume analysis request failed", exc_info=exc)
        return None, reason

    data = response.json()
    output_text = _extract_chat_completion_text(data)
    return _response_from_output_text(
        output_text,
        active,
        text,
        "Custom AI provider",
        usage=_usage_from_payload(data),
    )


def _resume_prompt(text: str) -> dict[str, Any]:
    return {
        "task": "cv_job_search_analysis",
        "schema": {
            "summary": "str",
            "overall_score": "int 0-100",
            "scorecard": [{"dimension": "str", "score": "int 0-100", "rationale": "str"}],
            "suggestions": [
                {
                    "title": "str",
                    "impact": "high|medium|low",
                    "why": "str",
                    "example_rewrite": "str|null",
                    "copy_prompt": "str",
                }
            ],
            "skills": ["str"],
            "seniority": "junior|mid|senior|lead|null",
            "years_experience": "int|null",
            "target_titles": ["str"],
            "strengths": ["str"],
            "gaps": ["str"],
            "recommended_searches": ["str"],
        },
        "cv": _prepare_resume_text(text),
    }


def _chat_completion_payload(model: str, text: str) -> dict[str, Any]:
    return {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": RESUME_ANALYSIS_INSTRUCTIONS,
            },
            {"role": "user", "content": _compact_json(_resume_prompt(text))},
        ],
        "temperature": 0.2,
        "max_tokens": settings.ai_resume_max_output_tokens,
    }


def _openai_resume_response_format() -> dict[str, Any]:
    string_array = {
        "type": "array",
        "items": {"type": "string"},
    }
    return {
        "type": "json_schema",
        "json_schema": {
            "name": "resume_analysis",
            "strict": True,
            "schema": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "summary",
                    "overall_score",
                    "scorecard",
                    "suggestions",
                    "skills",
                    "seniority",
                    "years_experience",
                    "target_titles",
                    "strengths",
                    "gaps",
                    "recommended_searches",
                ],
                "properties": {
                    "summary": {"type": "string"},
                    "overall_score": {"type": "integer", "minimum": 0, "maximum": 100},
                    "scorecard": {
                        "type": "array",
                        "maxItems": 5,
                        "items": {
                            "type": "object",
                            "additionalProperties": False,
                            "required": ["dimension", "score", "rationale"],
                            "properties": {
                                "dimension": {"type": "string"},
                                "score": {"type": "integer", "minimum": 0, "maximum": 100},
                                "rationale": {"type": "string"},
                            },
                        },
                    },
                    "suggestions": {
                        "type": "array",
                        "maxItems": 6,
                        "items": {
                            "type": "object",
                            "additionalProperties": False,
                            "required": ["title", "impact", "why", "example_rewrite", "copy_prompt"],
                            "properties": {
                                "title": {"type": "string"},
                                "impact": {"type": "string", "enum": ["high", "medium", "low"]},
                                "why": {"type": "string"},
                                "example_rewrite": {"type": ["string", "null"]},
                                "copy_prompt": {"type": "string"},
                            },
                        },
                    },
                    "skills": {**string_array, "maxItems": 20},
                    "seniority": {"type": ["string", "null"]},
                    "years_experience": {"type": ["integer", "null"], "minimum": 0},
                    "target_titles": {**string_array, "maxItems": 6},
                    "strengths": {**string_array, "maxItems": 5},
                    "gaps": {**string_array, "maxItems": 5},
                    "recommended_searches": {**string_array, "maxItems": 6},
                },
            },
        },
    }


def _prepare_resume_text(text: str) -> str:
    cleaned = text.replace("\x00", " ")
    for pattern in CONTACT_PATTERNS:
        cleaned = pattern.sub(" ", cleaned)

    lines = []
    for raw_line in cleaned.splitlines():
        line = " ".join(raw_line.strip().split())
        if not line:
            continue
        if line.lower().startswith(LOW_SIGNAL_LINE_PREFIXES):
            continue
        lines.append(line)

    compact = "\n".join(_dedupe_keep_order(lines))
    if len(compact) <= settings.ai_resume_input_char_limit:
        return compact

    return _prioritize_resume_text(compact, settings.ai_resume_input_char_limit)


def _prioritize_resume_text(text: str, limit: int) -> str:
    lines = text.splitlines()
    selected: list[str] = []
    remaining: list[str] = []

    priority_pattern = re.compile(
        r"\b("
        r"experience|work|employment|project|skill|technical|technology|stack|"
        r"achievement|impact|education|certification|python|typescript|react|"
        r"fastapi|django|sql|postgres|aws|azure|gcp|docker|kubernetes|"
        r"salesforce|crm|analytics|scraping|automation|machine learning|ai"
        r")\b",
        re.IGNORECASE,
    )

    for line in lines:
        if priority_pattern.search(line):
            selected.append(line)
        else:
            remaining.append(line)

    ordered = selected + remaining
    output: list[str] = []
    used = 0
    for line in ordered:
        cost = len(line) + 1
        if used + cost > limit:
            continue
        output.append(line)
        used += cost
    return "\n".join(output)


def _dedupe_keep_order(values: list[str]) -> list[str]:
    seen = set()
    output = []
    for value in values:
        fingerprint = value.lower()
        if fingerprint in seen:
            continue
        seen.add(fingerprint)
        output.append(value)
    return output


def _response_from_output_text(
    output_text: str | None,
    active: ActiveAISettings,
    source_text: str,
    provider_label: str,
    usage: tuple[int, int] = (0, 0),
) -> tuple[ResumeAnalyzeResponse | None, str | None]:
    if not output_text:
        return None, f"{provider_label} returned a response without readable output text."

    try:
        parsed = _parse_json_output(output_text)
    except json.JSONDecodeError:
        logger.warning("%s resume analysis returned non-JSON output.", provider_label)
        return None, f"{provider_label} returned output that could not be parsed as JSON."

    safe_source_text = _prepare_resume_text(source_text)
    return ResumeAnalyzeResponse(
        summary=_short_text(parsed.get("summary"), safe_source_text[:320], 320),
        overall_score=_int_score(parsed.get("overall_score") or parsed.get("overallScore")),
        scorecard=_scorecard_items(parsed.get("scorecard")),
        suggestions=_suggestions(parsed.get("suggestions")),
        skills=_string_list(parsed.get("skills"), max_items=20, max_chars=48),
        seniority=parsed.get("seniority"),
        years_experience=parsed.get("years_experience")
        if isinstance(parsed.get("years_experience"), int)
        else None,
        target_titles=_string_list(parsed.get("target_titles"), max_items=6, max_chars=80),
        strengths=_string_list(parsed.get("strengths"), max_items=4, max_chars=140),
        gaps=_string_list(parsed.get("gaps"), max_items=4, max_chars=140),
        recommended_searches=_string_list(parsed.get("recommended_searches"), max_items=6, max_chars=120),
        provider=active.provider.value,
        model=active.model,
        provider_error=None,
        input_tokens=usage[0],
        output_tokens=usage[1],
        analyzed_at=datetime.now(timezone.utc),
    ), None


def _usage_from_payload(payload: dict[str, Any]) -> tuple[int, int]:
    usage = payload.get("usage")
    if not isinstance(usage, dict):
        return 0, 0
    return (
        _non_negative_int(usage.get("prompt_tokens") or usage.get("input_tokens")),
        _non_negative_int(usage.get("completion_tokens") or usage.get("output_tokens")),
    )


def _non_negative_int(value: object) -> int:
    try:
        return max(0, int(value or 0))
    except (TypeError, ValueError):
        return 0


def _provider_error_message(provider_name: str, response: httpx.Response) -> str:
    status_text = f"{provider_name} returned HTTP {response.status_code}"
    try:
        payload = response.json()
    except json.JSONDecodeError:
        return f"{status_text}: {response.text[:240]}"

    error = payload.get("error")
    if isinstance(error, dict):
        code = error.get("code") or error.get("type")
        message = error.get("message")
        if code == "insufficient_quota":
            return f"{provider_name} quota exceeded for this API key/project. Add billing or credits, then retry."
        if message and code:
            return f"{status_text} ({code}): {message}"
        if message:
            return f"{status_text}: {message}"

    if isinstance(error, str):
        return f"{status_text}: {error}"
    if "message" in payload:
        return f"{status_text}: {payload['message']}"
    return status_text


def _extract_anthropic_text(data: dict[str, Any]) -> str | None:
    chunks: list[str] = []
    for content in data.get("content", []):
        if isinstance(content, dict) and isinstance(content.get("text"), str):
            chunks.append(content["text"])
    return "".join(chunks) or None


def _extract_chat_completion_text(data: dict[str, Any]) -> str | None:
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices:
        return None
    message = choices[0].get("message") if isinstance(choices[0], dict) else None
    if not isinstance(message, dict):
        return None
    content = message.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        chunks = [
            item.get("text")
            for item in content
            if isinstance(item, dict) and isinstance(item.get("text"), str)
        ]
        return "".join(chunks) or None
    return None


def _custom_chat_endpoint(base_url: str) -> str:
    normalized = base_url.rstrip("/")
    if normalized.endswith("/chat/completions"):
        return normalized
    if normalized.endswith("/v1"):
        return f"{normalized}/chat/completions"
    return f"{normalized}/v1/chat/completions"


def _strip_json_fence(value: str) -> str:
    stripped = value.strip()
    if not stripped.startswith("```"):
        return stripped

    lines = stripped.splitlines()
    if len(lines) >= 3 and lines[-1].strip() == "```":
        return "\n".join(lines[1:-1]).strip()
    return stripped


def _parse_json_output(value: str) -> dict[str, Any]:
    stripped = _strip_json_fence(value)
    try:
        parsed = json.loads(stripped)
    except json.JSONDecodeError:
        start = stripped.find("{")
        end = stripped.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise
        parsed = json.loads(stripped[start : end + 1])
    if not isinstance(parsed, dict):
        raise json.JSONDecodeError("Root JSON value must be an object.", stripped, 0)
    return parsed


def _copy_response(response: ResumeAnalyzeResponse, update: dict[str, Any]) -> ResumeAnalyzeResponse:
    if hasattr(response, "model_copy"):
        return response.model_copy(update=update)
    return response.copy(update=update)


def _compact_json(value: dict[str, Any]) -> str:
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def _short_text(value: Any, default: str, max_chars: int) -> str:
    text = str(value if value is not None else default)
    text = " ".join(text.split())
    if len(text) <= max_chars:
        return text
    return text[: max_chars - 1].rstrip() + "."


def _int_score(value: Any, default: int = 0) -> int:
    try:
        number = int(round(float(value)))
    except (TypeError, ValueError):
        number = default
    return max(0, min(100, number))


def _scorecard_items(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []

    items: list[dict[str, Any]] = []
    for item in value:
        if not isinstance(item, dict):
            continue
        dimension = _short_text(item.get("dimension"), "", 80)
        rationale = _short_text(item.get("rationale"), "", 220)
        if not dimension or not rationale:
            continue
        items.append(
            {
                "dimension": dimension,
                "score": _int_score(item.get("score")),
                "rationale": rationale,
            }
        )
        if len(items) >= 5:
            break
    return items


def _suggestions(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []

    suggestions: list[dict[str, Any]] = []
    for item in value:
        if not isinstance(item, dict):
            continue
        title = _short_text(item.get("title"), "", 90)
        why = _short_text(item.get("why"), "", 240)
        impact = str(item.get("impact", "medium")).lower()
        if impact not in {"high", "medium", "low"}:
            impact = "medium"
        if not title or not why:
            continue
        suggestions.append(
            {
                "title": title,
                "impact": impact,
                "why": why,
                "example_rewrite": _nullable_text(item.get("example_rewrite") or item.get("exampleRewrite"), 220),
                "copy_prompt": _short_text(item.get("copy_prompt") or item.get("copyPrompt"), why, 280),
            }
        )
        if len(suggestions) >= 6:
            break
    return suggestions


def _nullable_text(value: Any, max_chars: int) -> str | None:
    if value is None:
        return None
    text = _short_text(value, "", max_chars)
    return text or None


def _string_list(value: Any, max_items: int = 10, max_chars: int = 80) -> list[str]:
    if not isinstance(value, list):
        return []
    cleaned: list[str] = []
    seen = set()
    for item in value:
        text = _short_text(item, "", max_chars)
        if not text:
            continue
        fingerprint = text.lower()
        if fingerprint in seen:
            continue
        seen.add(fingerprint)
        cleaned.append(text)
        if len(cleaned) >= max_items:
            break
    return cleaned
