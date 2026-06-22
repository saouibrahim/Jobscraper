from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field


class AIProvider(str, Enum):
    local = "local"
    openai = "openai"
    anthropic = "anthropic"
    mistral = "mistral"
    deepseek = "deepseek"
    custom = "custom"


class AIProviderSettingsRead(BaseModel):
    provider: AIProvider
    model: str
    api_key_present: bool
    custom_base_url: str | None = None
    allowed_providers: list[AIProvider]
    updated_at: datetime


class AIProviderSettingsUpdate(BaseModel):
    provider: AIProvider | None = None
    model: str | None = Field(default=None, min_length=1, max_length=160)
    api_key: str | None = Field(default=None, max_length=500)
    clear_api_key: bool = False
    custom_base_url: str | None = Field(default=None, max_length=500)


class AIProviderTestResponse(BaseModel):
    ok: bool
    provider: AIProvider
    model: str
    message: str


class ResumeParseRequest(BaseModel):
    text: str = Field(min_length=1)
    skill_vocabulary: list[str] = Field(default_factory=lambda: ["python", "typescript", "react", "fastapi", "sql", "aws"])


class ResumeParseResponse(BaseModel):
    summary: str
    skills: list[str]


class ResumeAnalyzeRequest(BaseModel):
    text: str = Field(min_length=1)
    skill_vocabulary: list[str] = Field(default_factory=lambda: ["python", "typescript", "react", "fastapi", "sql", "aws"])


class ResumeScorecardItem(BaseModel):
    dimension: str
    score: int = Field(ge=0, le=100)
    rationale: str


class ResumeSuggestion(BaseModel):
    title: str
    impact: str = Field(pattern="^(high|medium|low)$")
    why: str
    example_rewrite: str | None = None
    copy_prompt: str


class ResumeAnalyzeResponse(BaseModel):
    summary: str
    overall_score: int = Field(default=0, ge=0, le=100)
    scorecard: list[ResumeScorecardItem] = Field(default_factory=list)
    suggestions: list[ResumeSuggestion] = Field(default_factory=list)
    skills: list[str]
    seniority: str | None = None
    years_experience: int | None = None
    target_titles: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)
    recommended_searches: list[str] = Field(default_factory=list)
    provider: str = "local"
    model: str | None = None
    provider_error: str | None = None
    input_tokens: int = Field(default=0, ge=0)
    output_tokens: int = Field(default=0, ge=0)
    analyzed_at: datetime


class JobScoreRequest(BaseModel):
    resume_text: str
    job_title: str
    job_description: str
    required_skills: list[str] = Field(default_factory=list)


class JobScoreResponse(BaseModel):
    score: float
    matching_skills: list[str]
    missing_skills: list[str]
    reasons: list[str]


class CoverLetterRequest(BaseModel):
    title: str
    company: str | None = None
    matching_skills: list[str] = Field(default_factory=list)


class CoverLetterResponse(BaseModel):
    body: str
