from datetime import datetime

import httpx

from app.config import settings
from app.models import (
    AIProviderSettingsRead,
    AIProviderSettingsUpdate,
    AIProviderTestRead,
    ResumeAnalysisRead,
    ResumeAnalyzeRequest,
)


async def analyze_resume_with_ai_service(
    payload: ResumeAnalyzeRequest,
) -> ResumeAnalysisRead:
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"{settings.ai_url.rstrip('/')}/ai/resumes/analyze",
                json={"text": payload.text},
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise RuntimeError(_ai_error_detail(exc.response)) from exc
    except httpx.HTTPError as exc:
        raise RuntimeError(f"AI service request failed: {exc}") from exc

    try:
        data = response.json()
    except ValueError as exc:
        raise RuntimeError("AI service returned a non-JSON response.") from exc
    analyzed_at = data.get("analyzed_at")
    return ResumeAnalysisRead(
        summary=data.get("summary", payload.text[:500]),
        overall_score=data.get("overall_score", 0),
        scorecard=data.get("scorecard", []),
        suggestions=data.get("suggestions", []),
        skills=data.get("skills", []),
        seniority=data.get("seniority"),
        years_experience=data.get("years_experience"),
        target_titles=data.get("target_titles", []),
        strengths=data.get("strengths", []),
        gaps=data.get("gaps", []),
        recommended_searches=data.get("recommended_searches", []),
        provider=data.get("provider", "ai-service"),
        model=data.get("model"),
        provider_error=data.get("provider_error"),
        input_tokens=data.get("input_tokens", 0),
        output_tokens=data.get("output_tokens", 0),
        analyzed_at=datetime.fromisoformat(analyzed_at)
        if isinstance(analyzed_at, str)
        else datetime.now().astimezone(),
    )


async def get_ai_provider_settings() -> AIProviderSettingsRead:
    data = await _ai_request("GET", "/ai/settings")
    return AIProviderSettingsRead(**data)


async def update_ai_provider_settings(
    payload: AIProviderSettingsUpdate,
) -> AIProviderSettingsRead:
    data = await _ai_request("PATCH", "/ai/settings", json=_model_payload(payload))
    return AIProviderSettingsRead(**data)


async def test_ai_provider_settings() -> AIProviderTestRead:
    data = await _ai_request("POST", "/ai/settings/test")
    return AIProviderTestRead(**data)


async def _ai_request(method: str, path: str, json: dict | None = None) -> dict:
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.request(
                method,
                f"{settings.ai_url.rstrip('/')}{path}",
                json=json,
            )
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise RuntimeError(f"AI service request failed: {exc}") from exc
    return response.json()


def _model_payload(model: object) -> dict:
    if hasattr(model, "model_dump"):
        return model.model_dump(exclude_none=True)  # type: ignore[attr-defined]
    return model.dict(exclude_none=True)  # type: ignore[attr-defined]


def _ai_error_detail(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return response.text or f"AI service failed with HTTP {response.status_code}."

    detail = payload.get("detail")
    if isinstance(detail, str):
        return detail
    return f"AI service failed with HTTP {response.status_code}."
