from fastapi import FastAPI, HTTPException, status

from .ai_settings import get_public_ai_settings, update_ai_settings
from .models import (
    AIProviderSettingsRead,
    AIProviderSettingsUpdate,
    AIProviderTestResponse,
    CoverLetterRequest,
    CoverLetterResponse,
    JobScoreRequest,
    JobScoreResponse,
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ResumeParseRequest,
    ResumeParseResponse,
)
from .observability import init_sentry
from .provider import analyze_resume, test_active_provider
from .scoring import score_job

init_sentry()

app = FastAPI(
    title="JobScraper AI Service",
    version="0.1.0",
    description="AI enrichment service for resume parsing, job scoring, and cover letter drafting.",
)


@app.get("/healthz", tags=["system"])
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ai/settings", response_model=AIProviderSettingsRead, tags=["ai settings"])
async def get_ai_settings() -> AIProviderSettingsRead:
    return get_public_ai_settings()


@app.patch("/ai/settings", response_model=AIProviderSettingsRead, tags=["ai settings"])
async def patch_ai_settings(payload: AIProviderSettingsUpdate) -> AIProviderSettingsRead:
    return update_ai_settings(payload)


@app.post("/ai/settings/test", response_model=AIProviderTestResponse, tags=["ai settings"])
async def test_ai_settings() -> AIProviderTestResponse:
    return await test_active_provider()


@app.post("/ai/resumes/parse", response_model=ResumeParseResponse, tags=["ai"])
async def parse_resume(request: ResumeParseRequest) -> ResumeParseResponse:
    tokens = [token.strip(".,:;()[]").lower() for token in request.text.split()]
    skills = sorted({token for token in tokens if token in request.skill_vocabulary})
    return ResumeParseResponse(summary=request.text[:500], skills=skills)


@app.post("/ai/resumes/analyze", response_model=ResumeAnalyzeResponse, tags=["ai"])
async def analyze_resume_endpoint(request: ResumeAnalyzeRequest) -> ResumeAnalyzeResponse:
    try:
        return await analyze_resume(request.text)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@app.post("/ai/jobs/score", response_model=JobScoreResponse, tags=["ai"])
async def job_score(request: JobScoreRequest) -> JobScoreResponse:
    return score_job(request)


@app.post("/ai/cover-letter", response_model=CoverLetterResponse, tags=["ai"])
async def cover_letter(request: CoverLetterRequest) -> CoverLetterResponse:
    company = request.company or "your team"
    body = (
        f"Dear {company},\n\n"
        f"I am excited to apply for the {request.title} role. My background aligns with the role through "
        f"{', '.join(request.matching_skills[:5]) or 'relevant experience'}, and I would welcome the chance "
        "to contribute with practical execution, clear communication, and strong ownership.\n\n"
        "Best regards"
    )
    return CoverLetterResponse(body=body)
