from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status

from app.ai_client import (
    analyze_resume_with_ai_service,
    get_ai_provider_settings,
    test_ai_provider_settings,
    update_ai_provider_settings,
)
from app.billing import (
    BillingConfigurationError,
    StripeBillingError,
    construct_stripe_webhook_event,
    create_stripe_checkout,
    create_stripe_portal,
    handle_stripe_webhook_event,
    stripe_billing_detail,
    stripe_billing_ready,
)
from app.config import settings
from app.dependencies import get_repository
from app.models import (
    AIScoreRead,
    AIScoreRequest,
    AIProviderSettingsRead,
    AIProviderSettingsUpdate,
    AIProviderTestRead,
    AnalyticsOverview,
    ApplicationCreate,
    ApplicationRead,
    ApplicationStage,
    ApplicationUpdate,
    AuthSessionCreate,
    AuthSessionRead,
    BillingCheckoutRead,
    BillingCheckoutRequest,
    BillingPortalRead,
    BillingPortalRequest,
    BookmarkCreate,
    BookmarkRead,
    JobCreate,
    JobRead,
    JobSearchPreferences,
    JobSearchPreferencesUpdate,
    KanbanBoard,
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ResumeMetadataCreate,
    ResumeMetadataRead,
    ResumeMetadataUpdate,
    SavedSearchCreate,
    SavedSearchRead,
    SavedSearchUpdate,
    ScrapeRunCreate,
    ScrapeRunRead,
    ScrapeRunStatus,
    SourceCreate,
    SourceRecommendationRead,
    SourceRead,
    SourceUpdate,
    TenantCreate,
    TenantRead,
    TenantUpdate,
    UserProfile,
    UserProfileUpdate,
)
from app.repository import InMemoryRepository, NotFoundError
from app.resume_extractor import ResumeExtractionError, extract_resume_text
from app.scraper_client import run_scrape_source
from app.storage import ResumeStorageError, resume_storage_configured, store_resume_file
from app.support import report_internal_error

router = APIRouter(prefix="/v1")
STARTER_SOURCE_LIMIT = 4


def _platform_admin_emails() -> set[str]:
    return {
        email.strip().lower()
        for email in settings.platform_admin_emails.split(",")
        if email.strip()
    }


def _require_platform_admin(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only platform admins can manage the global AI provider.",
    )


def _require_source_management(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user

    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    if "sources:write" in user.permissions and str(tenant.plan) in {"growth", "scale"}:
        return user
    if "sources:write" in user.permissions and len(repo.list_sources(tenant_id=user.tenant_id)) < STARTER_SOURCE_LIMIT:
        return user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"Starter workspaces can use up to {STARTER_SOURCE_LIMIT} sources. Adding more sources is available on Pro plans or for platform admins.",
    )


@router.get("/me", response_model=UserProfile, tags=["me"])
def get_me(repo: InMemoryRepository = Depends(get_repository)) -> UserProfile:
    return repo.get_me()


@router.post("/auth/session", response_model=AuthSessionRead, tags=["auth"])
def create_auth_session(
    payload: AuthSessionCreate, repo: InMemoryRepository = Depends(get_repository)
) -> AuthSessionRead:
    return repo.create_auth_session(payload)


@router.get("/profile", response_model=UserProfile, tags=["profile"])
def get_profile(repo: InMemoryRepository = Depends(get_repository)) -> UserProfile:
    return repo.get_me()


@router.patch("/profile", response_model=UserProfile, tags=["profile"])
def update_profile(
    payload: UserProfileUpdate, repo: InMemoryRepository = Depends(get_repository)
) -> UserProfile:
    return repo.update_profile(payload)


@router.delete(
    "/profile/account",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["profile"],
)
def delete_account(repo: InMemoryRepository = Depends(get_repository)) -> Response:
    repo.delete_current_account()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/profile/preferences",
    response_model=JobSearchPreferences,
    tags=["profile"],
)
def get_job_search_preferences(
    repo: InMemoryRepository = Depends(get_repository),
) -> JobSearchPreferences:
    return repo.get_preferences()


@router.put(
    "/profile/preferences",
    response_model=JobSearchPreferences,
    tags=["profile"],
)
def update_job_search_preferences(
    payload: JobSearchPreferencesUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> JobSearchPreferences:
    return repo.update_preferences(payload)


@router.get(
    "/admin/ai-provider",
    response_model=AIProviderSettingsRead,
    tags=["admin"],
)
async def get_platform_ai_provider_settings(
    _: UserProfile = Depends(_require_platform_admin),
) -> AIProviderSettingsRead:
    return await _ai_or_502(get_ai_provider_settings)


@router.patch(
    "/admin/ai-provider",
    response_model=AIProviderSettingsRead,
    tags=["admin"],
)
async def update_platform_ai_provider_settings(
    payload: AIProviderSettingsUpdate,
    _: UserProfile = Depends(_require_platform_admin),
) -> AIProviderSettingsRead:
    return await _ai_or_502(lambda: update_ai_provider_settings(payload))


@router.post(
    "/admin/ai-provider/test",
    response_model=AIProviderTestRead,
    tags=["admin"],
)
async def test_platform_ai_provider_settings(
    _: UserProfile = Depends(_require_platform_admin),
) -> AIProviderTestRead:
    return await _ai_or_502(test_ai_provider_settings)


@router.get("/admin/deployment-readiness", tags=["admin"])
def get_deployment_readiness(
    _: UserProfile = Depends(_require_platform_admin),
) -> dict:
    checks = [
        {
            "key": "auth",
            "label": "OAuth enforcement",
            "ready": settings.auth_provider.lower() == "clerk"
            and settings.auth_required
            and bool(settings.clerk_jwks_url),
            "detail": "Set Clerk as the API auth provider, require auth, and configure the Clerk JWKS URL.",
        },
        {
            "key": "state",
            "label": "Persistent state",
            "ready": bool(settings.state_database_url or settings.state_file_path),
            "detail": "Use JOBSCRAPER_API_STATE_DATABASE_URL for deploys. File state is only for local demos.",
        },
        {
            "key": "scraper",
            "label": "Scraper service",
            "ready": bool(settings.scraper_url),
            "detail": "The API must reach the Scrapling scraper service through JOBSCRAPER_API_SCRAPER_URL.",
        },
        {
            "key": "ai",
            "label": "AI service",
            "ready": bool(settings.ai_url),
            "detail": "The API must reach the AI service through JOBSCRAPER_API_AI_URL.",
        },
        {
            "key": "platform_admin",
            "label": "Platform admin",
            "ready": bool(settings.platform_admin_emails)
            and "demo@jobscraper.local" not in settings.platform_admin_emails.lower(),
            "detail": "Replace the demo admin email with your real owner email.",
        },
        {
            "key": "resume_storage",
            "label": "Private CV file storage",
            "ready": resume_storage_configured(),
            "detail": "Configure Supabase Storage or another S3-compatible bucket to keep uploaded PDF/DOCX files.",
        },
        {
            "key": "billing",
            "label": "Stripe billing",
            "ready": stripe_billing_ready(),
            "detail": stripe_billing_detail(),
        },
        {
            "key": "error_reporting",
            "label": "Error reporting",
            "ready": bool(settings.discord_error_webhook_url),
            "detail": "Configure JOBSCRAPER_API_DISCORD_ERROR_WEBHOOK_URL so server-side billing and AI errors create Discord tickets.",
        },
    ]
    return {
        "ready": all(item["ready"] for item in checks),
        "environment": settings.environment,
        "checks": checks,
    }


@router.get("/tenants", response_model=list[TenantRead], tags=["tenants"])
def list_tenants(repo: InMemoryRepository = Depends(get_repository)) -> list[TenantRead]:
    return repo.list_tenants()


@router.post(
    "/tenants",
    response_model=TenantRead,
    status_code=status.HTTP_201_CREATED,
    tags=["tenants"],
)
def create_tenant(
    payload: TenantCreate, repo: InMemoryRepository = Depends(get_repository)
) -> TenantRead:
    return repo.create_tenant(payload)


@router.get("/tenants/{tenant_id}", response_model=TenantRead, tags=["tenants"])
def get_tenant(
    tenant_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> TenantRead:
    return _or_404(lambda: repo.get_tenant(tenant_id))


@router.patch("/tenants/{tenant_id}", response_model=TenantRead, tags=["tenants"])
def update_tenant(
    tenant_id: str,
    payload: TenantUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> TenantRead:
    return _or_404(lambda: repo.update_tenant(tenant_id, payload))


@router.get("/sources", response_model=list[SourceRead], tags=["sources"])
def list_sources(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[SourceRead]:
    return repo.list_sources(tenant_id=tenant_id)


@router.post(
    "/sources",
    response_model=SourceRead,
    status_code=status.HTTP_201_CREATED,
    tags=["sources"],
)
def create_source(
    payload: SourceCreate,
    tenant_id: str | None = None,
    user: UserProfile = Depends(_require_source_management),
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceRead:
    is_platform_admin = "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails()
    if tenant_id and tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot create sources in another workspace.",
        )
    return repo.create_source(payload, tenant_id=tenant_id if is_platform_admin else None)


@router.get(
    "/sources/recommendations",
    response_model=list[SourceRecommendationRead],
    tags=["sources"],
)
def recommend_sources(
    repo: InMemoryRepository = Depends(get_repository),
) -> list[SourceRecommendationRead]:
    return repo.recommend_sources()


@router.get("/sources/{source_id}", response_model=SourceRead, tags=["sources"])
def get_source(
    source_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> SourceRead:
    return _or_404(lambda: repo.get_source(source_id))


@router.patch("/sources/{source_id}", response_model=SourceRead, tags=["sources"])
def update_source(
    source_id: str,
    payload: SourceUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceRead:
    return _or_404(lambda: repo.update_source(source_id, payload))


@router.get("/scrape-runs", response_model=list[ScrapeRunRead], tags=["scrape runs"])
def list_scrape_runs(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ScrapeRunRead]:
    return repo.list_scrape_runs(tenant_id=tenant_id)


@router.post(
    "/scrape-runs",
    response_model=ScrapeRunRead,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["scrape runs"],
)
async def create_scrape_run(
    payload: ScrapeRunCreate, repo: InMemoryRepository = Depends(get_repository)
) -> ScrapeRunRead:
    run = _or_404(lambda: repo.create_scrape_run(payload))
    source = _or_404(lambda: repo.get_source(run.source_id))
    return await _execute_scrape_run(repo, run, source, payload.limit)


@router.post(
    "/scrape-runs/scheduled",
    tags=["scrape runs"],
)
async def run_scheduled_scrapes(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    max_sources: int = Query(default=10, ge=1, le=50),
    repo: InMemoryRepository = Depends(get_repository),
) -> dict:
    if not settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Scheduled scraping is not configured.",
        )
    if request.headers.get("x-jobscraper-cron-secret") != settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid scheduled scraping secret.",
        )

    sources = repo.list_due_sources(max_sources=max_sources)
    runs = []
    for source in sources:
        run = repo.create_scrape_run(ScrapeRunCreate(source_id=source.id, limit=limit))
        runs.append(await _execute_scrape_run(repo, run, source, limit))

    return {
        "checked": len(sources),
        "runs": runs,
    }


async def _execute_scrape_run(
    repo: InMemoryRepository,
    run: ScrapeRunRead,
    source: SourceRead,
    limit: int,
) -> ScrapeRunRead:
    try:
        scrape_result = await run_scrape_source(source, limit=limit)
    except RuntimeError as exc:
        return repo.complete_scrape_run(
            run.id,
            jobs_discovered=0,
            status=ScrapeRunStatus.failed,
            error=str(exc),
        )

    if scrape_result.get("status") != "succeeded":
        return repo.complete_scrape_run(
            run.id,
            jobs_discovered=0,
            status=ScrapeRunStatus.failed,
            error=scrape_result.get("error") or "Scraper did not finish successfully.",
        )

    jobs_created = repo.ingest_scraped_jobs(run.source_id, scrape_result.get("normalized", []))
    return repo.complete_scrape_run(run.id, jobs_discovered=jobs_created)


@router.get("/scrape-runs/{run_id}", response_model=ScrapeRunRead, tags=["scrape runs"])
def get_scrape_run(
    run_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> ScrapeRunRead:
    return _or_404(lambda: repo.get_scrape_run(run_id))


@router.get("/jobs", response_model=list[JobRead], tags=["jobs"])
def list_jobs(
    tenant_id: str | None = None,
    query: str | None = Query(default=None, max_length=300),
    source_id: str | None = None,
    remote: bool | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[JobRead]:
    return repo.list_jobs(
        tenant_id=tenant_id, query=query, source_id=source_id, remote=remote
    )


@router.post(
    "/jobs",
    response_model=JobRead,
    status_code=status.HTTP_201_CREATED,
    tags=["jobs"],
)
def create_job(
    payload: JobCreate,
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> JobRead:
    return _or_404(lambda: repo.create_job(payload, tenant_id=tenant_id))


@router.get("/jobs/{job_id}", response_model=JobRead, tags=["jobs"])
def get_job(job_id: str, repo: InMemoryRepository = Depends(get_repository)) -> JobRead:
    return _or_404(lambda: repo.get_job(job_id))


@router.get("/bookmarks", response_model=list[BookmarkRead], tags=["bookmarks"])
def list_bookmarks(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[BookmarkRead]:
    return repo.list_bookmarks(tenant_id=tenant_id)


@router.post(
    "/bookmarks",
    response_model=BookmarkRead,
    status_code=status.HTTP_201_CREATED,
    tags=["bookmarks"],
)
def create_bookmark(
    payload: BookmarkCreate, repo: InMemoryRepository = Depends(get_repository)
) -> BookmarkRead:
    return _or_404(lambda: repo.create_bookmark(payload))


@router.delete(
    "/bookmarks/{bookmark_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["bookmarks"],
)
def delete_bookmark(
    bookmark_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> Response:
    _or_404(lambda: repo.delete_bookmark(bookmark_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/saved-searches", response_model=list[SavedSearchRead], tags=["saved searches"]
)
def list_saved_searches(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[SavedSearchRead]:
    return repo.list_saved_searches(tenant_id=tenant_id)


@router.post(
    "/saved-searches",
    response_model=SavedSearchRead,
    status_code=status.HTTP_201_CREATED,
    tags=["saved searches"],
)
def create_saved_search(
    payload: SavedSearchCreate, repo: InMemoryRepository = Depends(get_repository)
) -> SavedSearchRead:
    return repo.create_saved_search(payload)


@router.get(
    "/saved-searches/{search_id}",
    response_model=SavedSearchRead,
    tags=["saved searches"],
)
def get_saved_search(
    search_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> SavedSearchRead:
    return _or_404(lambda: repo.get_saved_search(search_id))


@router.patch(
    "/saved-searches/{search_id}",
    response_model=SavedSearchRead,
    tags=["saved searches"],
)
def update_saved_search(
    search_id: str,
    payload: SavedSearchUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> SavedSearchRead:
    return _or_404(lambda: repo.update_saved_search(search_id, payload))


@router.delete(
    "/saved-searches/{search_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["saved searches"],
)
def delete_saved_search(
    search_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> Response:
    _or_404(lambda: repo.delete_saved_search(search_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/applications/kanban", response_model=KanbanBoard, tags=["applications"]
)
def get_applications_kanban(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> KanbanBoard:
    return repo.get_kanban_board(tenant_id=tenant_id)


@router.get(
    "/applications", response_model=list[ApplicationRead], tags=["applications"]
)
def list_applications(
    tenant_id: str | None = None,
    stage: ApplicationStage | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ApplicationRead]:
    return repo.list_applications(tenant_id=tenant_id, stage=stage)


@router.post(
    "/applications",
    response_model=ApplicationRead,
    status_code=status.HTTP_201_CREATED,
    tags=["applications"],
)
def create_application(
    payload: ApplicationCreate, repo: InMemoryRepository = Depends(get_repository)
) -> ApplicationRead:
    return _or_404(lambda: repo.create_application(payload))


@router.get(
    "/applications/{application_id}",
    response_model=ApplicationRead,
    tags=["applications"],
)
def get_application(
    application_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> ApplicationRead:
    return _or_404(lambda: repo.get_application(application_id))


@router.patch(
    "/applications/{application_id}",
    response_model=ApplicationRead,
    tags=["applications"],
)
def update_application(
    application_id: str,
    payload: ApplicationUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> ApplicationRead:
    return _or_404(lambda: repo.update_application(application_id, payload))


@router.get("/resumes", response_model=list[ResumeMetadataRead], tags=["resumes"])
@router.get(
    "/resumes/metadata", response_model=list[ResumeMetadataRead], tags=["resumes"]
)
def list_resume_metadata(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ResumeMetadataRead]:
    return repo.list_resumes(tenant_id=tenant_id)


@router.post(
    "/resumes",
    response_model=ResumeMetadataRead,
    status_code=status.HTTP_201_CREATED,
    tags=["resumes"],
)
def create_resume_metadata(
    payload: ResumeMetadataCreate, repo: InMemoryRepository = Depends(get_repository)
) -> ResumeMetadataRead:
    return repo.create_resume(payload)


@router.get(
    "/resumes/{resume_id}", response_model=ResumeMetadataRead, tags=["resumes"]
)
def get_resume_metadata(
    resume_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> ResumeMetadataRead:
    return _or_404(lambda: repo.get_resume(resume_id))


@router.patch(
    "/resumes/{resume_id}", response_model=ResumeMetadataRead, tags=["resumes"]
)
def update_resume_metadata(
    resume_id: str,
    payload: ResumeMetadataUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> ResumeMetadataRead:
    return _or_404(lambda: repo.update_resume(resume_id, payload))


@router.delete(
    "/resumes/{resume_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["resumes"],
)
def delete_resume_metadata(
    resume_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> Response:
    _or_404(lambda: repo.delete_resume(resume_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/resumes/analyze",
    response_model=ResumeAnalyzeResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["resumes"],
)
async def analyze_resume(
    payload: ResumeAnalyzeRequest,
    repo: InMemoryRepository = Depends(get_repository),
) -> ResumeAnalyzeResponse:
    ai_analysis = await _resume_ai_or_502(payload)
    return _or_404(lambda: repo.analyze_resume(payload, analysis=ai_analysis))


@router.post(
    "/resumes/upload-analyze",
    response_model=ResumeAnalyzeResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["resumes"],
)
async def upload_and_analyze_resume(
    file: UploadFile = File(...),
    label: str = Form("Primary CV"),
    is_default: bool = Form(True),
    repo: InMemoryRepository = Depends(get_repository),
) -> ResumeAnalyzeResponse:
    content = await file.read()
    user = repo.get_me()
    object_key = None
    try:
        object_key = store_resume_file(
            tenant_id=user.tenant_id,
            user_id=user.id,
            file_name=file.filename or "resume",
            content_type=file.content_type or "application/octet-stream",
            content=content,
        )
    except ResumeStorageError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    try:
        text = extract_resume_text(file.filename or "resume", file.content_type, content)
    except ResumeExtractionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    payload = ResumeAnalyzeRequest(
        label=label,
        file_name=file.filename or "resume",
        content_type=file.content_type or "application/octet-stream",
        size_bytes=len(content),
        is_default=is_default,
        object_key=object_key,
        text=text,
    )
    ai_analysis = await _resume_ai_or_502(payload)
    return _or_404(lambda: repo.analyze_resume(payload, analysis=ai_analysis))


@router.post(
    "/resumes/{resume_id}/analyze",
    response_model=ResumeAnalyzeResponse,
    tags=["resumes"],
)
async def reanalyze_resume(
    resume_id: str,
    payload: ResumeAnalyzeRequest,
    repo: InMemoryRepository = Depends(get_repository),
) -> ResumeAnalyzeResponse:
    payload = _copy_payload(payload, {"resume_id": resume_id})
    ai_analysis = await _resume_ai_or_502(payload)
    return _or_404(lambda: repo.analyze_resume(payload, analysis=ai_analysis))


@router.post("/ai/score", response_model=AIScoreRead, tags=["ai"])
def score_job(
    payload: AIScoreRequest, repo: InMemoryRepository = Depends(get_repository)
) -> AIScoreRead:
    return _or_404(lambda: repo.score_job(payload))


@router.get(
    "/analytics/overview",
    response_model=AnalyticsOverview,
    tags=["analytics"],
)
def get_analytics_overview(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> AnalyticsOverview:
    return repo.get_analytics_overview(tenant_id=tenant_id)


@router.post(
    "/billing/checkout",
    response_model=BillingCheckoutRead,
    status_code=status.HTTP_201_CREATED,
    tags=["billing"],
)
async def create_billing_checkout(
    payload: BillingCheckoutRequest,
    repo: InMemoryRepository = Depends(get_repository),
) -> BillingCheckoutRead:
    user = repo.get_me()
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    try:
        return create_stripe_checkout(payload, tenant=tenant, user=user)
    except BillingConfigurationError as exc:
        await report_internal_error(
            title="Stripe checkout configuration failed",
            message=str(exc),
            severity="high",
            context={"tenant_id": user.tenant_id, "user_id": user.id, "plan": payload.plan.value},
        )
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except StripeBillingError as exc:
        await report_internal_error(
            title="Stripe checkout failed",
            message=str(exc),
            severity="high",
            context={"tenant_id": user.tenant_id, "user_id": user.id, "plan": payload.plan.value},
        )
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.post(
    "/billing/portal",
    response_model=BillingPortalRead,
    status_code=status.HTTP_201_CREATED,
    tags=["billing"],
)
async def create_billing_portal(
    payload: BillingPortalRequest,
    repo: InMemoryRepository = Depends(get_repository),
) -> BillingPortalRead:
    user = repo.get_me()
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    try:
        return create_stripe_portal(payload, tenant=tenant)
    except BillingConfigurationError as exc:
        await report_internal_error(
            title="Stripe portal configuration failed",
            message=str(exc),
            severity="medium",
            context={"tenant_id": user.tenant_id, "user_id": user.id},
        )
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except StripeBillingError as exc:
        await report_internal_error(
            title="Stripe portal failed",
            message=str(exc),
            severity="medium",
            context={"tenant_id": user.tenant_id, "user_id": user.id},
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/billing/stripe/webhook", tags=["billing"])
async def receive_stripe_webhook(
    request: Request,
    repo: InMemoryRepository = Depends(get_repository),
) -> dict:
    try:
        event = construct_stripe_webhook_event(
            await request.body(),
            request.headers.get("stripe-signature"),
        )
        result = handle_stripe_webhook_event(event, repo)
    except BillingConfigurationError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except StripeBillingError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return {"received": True, **result}


def _or_404(callback):
    try:
        return callback()
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


async def _ai_or_502(callback):
    try:
        return await callback()
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


async def _resume_ai_or_502(payload: ResumeAnalyzeRequest):
    try:
        return await analyze_resume_with_ai_service(payload)
    except RuntimeError as exc:
        await report_internal_error(
            title="CV analysis failed",
            message=str(exc),
            severity="high",
            context={"file_name": payload.file_name, "content_type": payload.content_type, "size_bytes": payload.size_bytes},
        )
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


def _copy_payload(payload, update: dict):
    if hasattr(payload, "model_copy"):
        return payload.model_copy(update=update)
    return payload.copy(update=update)
