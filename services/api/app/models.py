from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field


class APIStatus(BaseModel):
    status: str
    service: str = "api"
    version: str
    environment: str


class UserProfile(BaseModel):
    id: str
    tenant_id: str
    name: str
    email: str
    role: str
    permissions: list[str] = Field(default_factory=list)
    phone: str | None = None
    location: str | None = None
    current_title: str | None = None
    years_experience: int | None = Field(default=None, ge=0, le=80)
    linkedin_url: AnyHttpUrl | None = None
    github_url: AnyHttpUrl | None = None
    portfolio_url: AnyHttpUrl | None = None
    work_authorization: str | None = None
    languages: list[str] = Field(default_factory=list)
    terms_version: str | None = None
    privacy_version: str | None = None
    legal_accepted_at: datetime | None = None
    product_tour_completed_at: datetime | None = None


class AuthSessionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=240)


class AuthSessionRead(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile
    message: str


class UserProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    email: str | None = Field(default=None, min_length=3, max_length=240)
    phone: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=160)
    current_title: str | None = Field(default=None, max_length=160)
    years_experience: int | None = Field(default=None, ge=0, le=80)
    linkedin_url: AnyHttpUrl | None = None
    github_url: AnyHttpUrl | None = None
    portfolio_url: AnyHttpUrl | None = None
    work_authorization: str | None = Field(default=None, max_length=160)
    languages: list[str] | None = None
    product_tour_completed_at: datetime | None = None


class LegalAcceptanceCreate(BaseModel):
    accepted: bool
    data_processing_acknowledged: bool


class LegalAcceptanceRead(BaseModel):
    terms_version: str
    privacy_version: str
    accepted_at: datetime | None = None
    is_current: bool


class JobSearchPreferences(BaseModel):
    tenant_id: str
    user_id: str
    target_titles: list[str] = Field(default_factory=list)
    target_locations: list[str] = Field(default_factory=list)
    remote_preference: str = "hybrid_or_remote"
    seniority: str = "mid_senior"
    employment_types: list[str] = Field(default_factory=lambda: ["any"])
    salary_min: int | None = Field(default=None, ge=0)
    # EUR, not USD. This product is France-first — French job boards, French
    # copy, EUR pricing — so a new tenant searching Paris was being shown "USD -
    # US Dollar" as their salary currency, which reads as a product built for
    # somewhere else. The web form already preferred EUR when preferences were
    # absent; this default was what overrode it.
    salary_currency: str = Field(default="EUR", min_length=3, max_length=3)
    industries: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    excluded_keywords: list[str] = Field(default_factory=list)
    visa_sponsorship_required: bool = False
    updated_at: datetime


class JobSearchPreferencesUpdate(BaseModel):
    target_titles: list[str] | None = None
    target_locations: list[str] | None = None
    remote_preference: str | None = Field(default=None, max_length=80)
    seniority: str | None = Field(default=None, max_length=80)
    employment_types: list[str] | None = None
    salary_min: int | None = Field(default=None, ge=0)
    salary_currency: str | None = Field(default=None, min_length=3, max_length=3)
    industries: list[str] | None = None
    skills: list[str] | None = None
    excluded_keywords: list[str] | None = None
    visa_sponsorship_required: bool | None = None


class ProfilePreferencesUpdate(BaseModel):
    profile: UserProfileUpdate
    preferences: JobSearchPreferencesUpdate


class ProfilePreferencesRead(BaseModel):
    profile: UserProfile
    preferences: JobSearchPreferences


class ProductEventCreate(BaseModel):
    event_name: str = Field(min_length=1, max_length=80)
    event_key: str | None = Field(default=None, max_length=160)
    metadata: dict[str, Any] = Field(default_factory=dict)


class TenantPlan(str, Enum):
    starter = "starter"
    growth = "growth"
    scale = "scale"


class TenantStatus(str, Enum):
    active = "active"
    trialing = "trialing"
    suspended = "suspended"


class TenantCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    plan: TenantPlan = TenantPlan.starter


class TenantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    model_config = ConfigDict(extra="forbid")


class OwnerTestingPlanUpdate(BaseModel):
    plan: TenantPlan


class TenantRead(BaseModel):
    id: str
    name: str
    plan: TenantPlan
    status: TenantStatus
    stripe_customer_id: str | None = None
    stripe_subscription_id: str | None = None
    current_period_end: datetime | None = None
    created_at: datetime
    updated_at: datetime


class SourceType(str, Enum):
    job_board = "job_board"
    company_site = "company_site"
    ats = "ats"
    rss = "rss"
    api = "api"


class SourceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    type: SourceType
    url: AnyHttpUrl
    is_active: bool = True
    cadence_minutes: int = Field(default=1440, ge=15, le=10080)
    tags: list[str] = Field(default_factory=list)


class SourceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    type: SourceType | None = None
    url: AnyHttpUrl | None = None
    is_active: bool | None = None
    cadence_minutes: int | None = Field(default=None, ge=15, le=10080)
    tags: list[str] | None = None


class SourceRead(BaseModel):
    id: str
    tenant_id: str
    name: str
    type: SourceType
    url: AnyHttpUrl
    is_active: bool
    cadence_minutes: int
    tags: list[str]
    total_jobs_discovered: int
    last_run_at: datetime | None
    created_at: datetime
    updated_at: datetime


class SourceCatalogCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    adapter_id: str = Field(min_length=1, max_length=80)
    type: SourceType
    url: AnyHttpUrl
    is_active: bool = True
    priority: int = Field(default=100, ge=1, le=10000)
    cadence_minutes: int = Field(default=180, ge=15, le=10080)
    tags: list[str] = Field(default_factory=list)
    required_env: list[str] = Field(default_factory=list)
    access_method: str = Field(default="public_feed", max_length=80)
    verification_status: str = Field(default="verified", max_length=80)
    permission_required: bool = False
    permission_reference: str | None = Field(default=None, max_length=500)
    authorization_url: AnyHttpUrl | None = None
    documentation_url: AnyHttpUrl | None = None
    terms_url: AnyHttpUrl | None = None
    setup_steps: list[str] = Field(default_factory=list)


class SourceCatalogUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    adapter_id: str | None = Field(default=None, min_length=1, max_length=80)
    type: SourceType | None = None
    url: AnyHttpUrl | None = None
    is_active: bool | None = None
    priority: int | None = Field(default=None, ge=1, le=10000)
    cadence_minutes: int | None = Field(default=None, ge=15, le=10080)
    tags: list[str] | None = None
    required_env: list[str] | None = None
    access_method: str | None = Field(default=None, max_length=80)
    verification_status: str | None = Field(default=None, max_length=80)
    permission_required: bool | None = None
    permission_reference: str | None = Field(default=None, max_length=500)
    authorization_url: AnyHttpUrl | None = None
    documentation_url: AnyHttpUrl | None = None
    terms_url: AnyHttpUrl | None = None
    setup_steps: list[str] | None = None


class SourceCatalogRead(SourceCatalogCreate):
    id: str
    created_at: datetime
    updated_at: datetime


class ScrapeRunStatus(str, Enum):
    queued = "queued"
    running = "running"
    succeeded = "succeeded"
    failed = "failed"
    cancelled = "cancelled"


# The ceiling has to clear the largest per-plan fetch budget the API itself
# asks for. Stage 1.5 raised Pro's budget to 120 while this stayed at 100, so
# _execute_job_search_run raised ValidationError building the very first
# ScrapeRunCreate of every paid run — before a single source was contacted. The
# run was then abandoned mid-flight and left "running" forever, so the listings
# page span on "Scraping…" with nothing to show. Free tenants fetch 40 and
# stayed under the old ceiling, which is why only paying customers hit it.
#
# SOURCE_FETCH_LIMIT_CEILING is asserted against SOURCE_FETCH_LIMITS in the API
# tests, so raising a plan budget past this line fails the suite instead of
# breaking production silently.
SOURCE_FETCH_LIMIT_CEILING = 200


class ScrapeRunCreate(BaseModel):
    source_id: str
    limit: int = Field(default=25, ge=1, le=SOURCE_FETCH_LIMIT_CEILING)
    rewarded_ad_credit: str | None = Field(default=None, max_length=160)


class ScrapeRunBatchCreate(BaseModel):
    source_ids: list[str] = Field(min_length=1, max_length=24)
    limit: int = Field(default=25, ge=1, le=SOURCE_FETCH_LIMIT_CEILING)
    rewarded_ad_credit: str | None = Field(default=None, max_length=160)


class ScrapeRunRead(BaseModel):
    id: str
    tenant_id: str
    source_id: str
    status: ScrapeRunStatus
    jobs_discovered: int = 0
    error: str | None = None
    started_at: datetime
    finished_at: datetime | None = None


class JobSearchRunStatus(str, Enum):
    queued = "queued"
    running = "running"
    completed = "completed"
    completed_with_errors = "completed_with_errors"
    failed = "failed"
    cancelled = "cancelled"


class JobSearchStartRequest(BaseModel):
    cv_profile_id: str | None = None
    rewarded_ad_credit: str | None = Field(default=None, max_length=160)


class JobSearchStartResponse(BaseModel):
    scrape_run_id: str
    status: JobSearchRunStatus
    coverage_count: int


class RewardedAdSessionStatus(str, Enum):
    pending = "pending"
    granted = "granted"
    consumed = "consumed"
    expired = "expired"


class RewardedAdSessionRecord(BaseModel):
    id: str
    user_id: str
    tenant_id: str
    status: RewardedAdSessionStatus
    credit_token: str | None = None
    outcome: str | None = None
    created_at: datetime
    expires_at: datetime
    granted_at: datetime | None = None
    consumed_at: datetime | None = None


class RewardedAdSessionRead(BaseModel):
    session_id: str
    ad_required: bool
    status: RewardedAdSessionStatus
    expires_at: datetime
    allow_no_fill: bool = False


class RewardedAdGrantRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=160)
    outcome: str = Field(pattern="^(rewarded|no_fill)$")


class RewardedAdCreditRead(BaseModel):
    credit_token: str
    expires_at: datetime


class JobSearchRunRead(BaseModel):
    id: str
    tenant_id: str
    user_id: str
    country: str
    city: str | None = None
    region: str | None = None
    locations: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    selected_sources: list[str] = Field(default_factory=list)
    source_ids: list[str] = Field(default_factory=list)
    status: JobSearchRunStatus
    jobs_found: int = 0
    # Listings the sources returned, summed across every source in the run,
    # before the relevance filter ran. `jobs_found` counts what was saved, so
    # `jobs_fetched > jobs_found` means the filter discarded the difference —
    # which is the distinction between "the sources are broken" and "your
    # filters are narrow", and the user could not previously tell them apart.
    jobs_fetched: int = 0
    current_source: str | None = None
    error_message: str | None = None
    started_at: datetime
    finished_at: datetime | None = None


class JobStatus(str, Enum):
    active = "active"
    expired = "expired"
    archived = "archived"


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    company: str = Field(min_length=1, max_length=180)
    location: str = Field(default="Remote", max_length=180)
    remote: bool = True
    employment_type: str = Field(default="unspecified", max_length=40)
    url: AnyHttpUrl
    source_id: str | None = None
    description: str = ""
    salary_min: int | None = Field(default=None, ge=0)
    salary_max: int | None = Field(default=None, ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    tags: list[str] = Field(default_factory=list)
    posted_at: datetime | None = None


class JobRead(BaseModel):
    id: str
    tenant_id: str
    source_id: str | None
    title: str
    company: str
    location: str
    remote: bool
    employment_type: str = "unspecified"
    url: AnyHttpUrl
    description: str
    salary_min: int | None
    salary_max: int | None
    currency: str
    tags: list[str]
    posted_at: datetime | None
    discovered_at: datetime
    status: JobStatus
    ai_score: float | None = None


class JobSearchRunListingsResponse(BaseModel):
    status: JobSearchRunStatus
    jobs_found: int
    jobs_fetched: int = 0
    current_source: str | None = None
    coverage_count: int = 0
    jobs: list[JobRead] = Field(default_factory=list)


class BookmarkCreate(BaseModel):
    job_id: str
    notes: str | None = Field(default=None, max_length=1000)


class BookmarkRead(BaseModel):
    id: str
    tenant_id: str
    job_id: str
    notes: str | None
    created_at: datetime


class SavedSearchCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    query: str = Field(default="", max_length=300)
    filters: dict[str, Any] = Field(default_factory=dict)
    alert_enabled: bool = False
    alert_frequency: str = Field(default="daily", max_length=40)


class SavedSearchUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    query: str | None = Field(default=None, max_length=300)
    filters: dict[str, Any] | None = None
    alert_enabled: bool | None = None
    alert_frequency: str | None = Field(default=None, max_length=40)


class SavedSearchRead(BaseModel):
    id: str
    tenant_id: str
    name: str
    query: str
    filters: dict[str, Any]
    alert_enabled: bool
    alert_frequency: str
    matched_jobs: int
    last_run_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ApplicationStage(str, Enum):
    wishlist = "wishlist"
    applied = "applied"
    screening = "screening"
    interview = "interview"
    offer = "offer"
    rejected = "rejected"


class ApplicationCreate(BaseModel):
    job_id: str
    stage: ApplicationStage = ApplicationStage.wishlist
    notes: str | None = Field(default=None, max_length=2000)
    resume_id: str | None = None
    applied_at: datetime | None = None


class ApplicationUpdate(BaseModel):
    stage: ApplicationStage | None = None
    notes: str | None = Field(default=None, max_length=2000)
    resume_id: str | None = None
    applied_at: datetime | None = None


class ApplicationRead(BaseModel):
    id: str
    tenant_id: str
    job_id: str
    stage: ApplicationStage
    notes: str | None
    resume_id: str | None
    applied_at: datetime | None
    created_at: datetime
    updated_at: datetime


class KanbanColumn(BaseModel):
    stage: ApplicationStage
    count: int
    applications: list[ApplicationRead]


class KanbanBoard(BaseModel):
    tenant_id: str
    columns: list[KanbanColumn]


class ResumeMetadataCreate(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    file_name: str = Field(min_length=1, max_length=240)
    content_type: str = Field(default="application/pdf", max_length=120)
    size_bytes: int = Field(default=0, ge=0)
    is_default: bool = False
    object_key: str | None = Field(default=None, max_length=1024)
    extracted_text: str | None = Field(default=None, max_length=120000)


class ResumeMetadataUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=120)
    file_name: str | None = Field(default=None, min_length=1, max_length=240)
    content_type: str | None = Field(default=None, max_length=120)
    size_bytes: int | None = Field(default=None, ge=0)
    is_default: bool | None = None
    object_key: str | None = Field(default=None, max_length=1024)


class ResumeMetadataRead(BaseModel):
    id: str
    tenant_id: str
    label: str
    file_name: str
    content_type: str
    size_bytes: int
    is_default: bool
    object_key: str | None = None
    extracted_text: str | None = None
    analysis: "ResumeAnalysisRead | None" = None
    created_at: datetime
    updated_at: datetime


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


class ResumeAnalysisRead(BaseModel):
    summary: str
    overall_score: int = Field(default=0, ge=0, le=100)
    scorecard: list[ResumeScorecardItem] = Field(default_factory=list)
    suggestions: list[ResumeSuggestion] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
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


class ResumeAnalyzeRequest(BaseModel):
    resume_id: str | None = None
    label: str = Field(default="Uploaded resume", min_length=1, max_length=120)
    file_name: str = Field(default="resume.pdf", min_length=1, max_length=240)
    content_type: str = Field(default="application/pdf", max_length=120)
    size_bytes: int = Field(default=0, ge=0)
    is_default: bool = True
    object_key: str | None = Field(default=None, max_length=1024)
    text: str = Field(min_length=1, max_length=120000)


class ResumeAnalyzeResponse(BaseModel):
    resume: ResumeMetadataRead
    analysis: ResumeAnalysisRead


class AIScoreRequest(BaseModel):
    job_id: str | None = None
    resume_id: str | None = None
    job_title: str | None = None
    job_description: str | None = None
    resume_text: str | None = None


class AIScoreRead(BaseModel):
    score: float = Field(ge=0, le=1)
    verdict: str
    matched_keywords: list[str]
    missing_keywords: list[str]
    explanation: str


class AnalyticsOverview(BaseModel):
    tenant_id: str
    total_jobs: int
    total_sources: int
    total_scrape_runs: int
    total_bookmarks: int
    total_saved_searches: int
    total_applications: int
    jobs_discovered_7d: int
    saved_search_alerts: int
    applications_by_stage: dict[ApplicationStage, int]


class BillingCheckoutRequest(BaseModel):
    plan: TenantPlan
    seats: int = Field(default=1, ge=1, le=500)
    success_url: AnyHttpUrl
    cancel_url: AnyHttpUrl


class BillingCheckoutRead(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    provider: str
    plan: TenantPlan
    checkout_url: AnyHttpUrl
    expires_at: datetime
    message: str


class BillingPortalRequest(BaseModel):
    return_url: AnyHttpUrl


class BillingPortalRead(BaseModel):
    provider: str
    portal_url: AnyHttpUrl
    message: str


class AIProvider(str, Enum):
    local = "local"
    openai = "openai"
    anthropic = "anthropic"
    mistral = "mistral"
    deepseek = "deepseek"
    custom = "custom"


class AIProviderSettingsRead(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    provider: AIProvider
    model: str
    api_key_present: bool
    custom_base_url: str | None = None
    allowed_providers: list[AIProvider]
    updated_at: datetime


class AIProviderSettingsUpdate(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    provider: AIProvider | None = None
    model: str | None = Field(default=None, min_length=1, max_length=160)
    api_key: str | None = Field(default=None, max_length=500)
    clear_api_key: bool = False
    custom_base_url: str | None = Field(default=None, max_length=500)


class AIProviderTestRead(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    ok: bool
    provider: AIProvider
    model: str
    message: str
