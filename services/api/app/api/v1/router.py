from datetime import datetime, timezone

from fastapi.concurrency import run_in_threadpool
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status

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
from app.dependencies import get_repository, operations_store, persist_repository_state
from app.email_service import (
    process_email_outbox,
    queue_first_scrape_completed,
    queue_preferences_incomplete,
    queue_pro_scrape_result,
    queue_welcome_pro,
)
from app.observability import capture_exception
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
    JobSearchRunStatus,
    JobSearchRunListingsResponse,
    JobSearchStartRequest,
    JobSearchStartResponse,
    KanbanBoard,
    LegalAcceptanceCreate,
    LegalAcceptanceRead,
    OwnerTestingPlanUpdate,
    ProductEventCreate,
    ProfilePreferencesRead,
    ProfilePreferencesUpdate,
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ResumeMetadataCreate,
    ResumeMetadataRead,
    ResumeMetadataUpdate,
    RewardedAdCreditRead,
    RewardedAdGrantRequest,
    RewardedAdSessionRead,
    RewardedAdSessionStatus,
    SavedSearchCreate,
    SavedSearchRead,
    SavedSearchUpdate,
    ScrapeRunCreate,
    ScrapeRunBatchCreate,
    ScrapeRunRead,
    ScrapeRunStatus,
    SourceCatalogCreate,
    SourceCatalogRead,
    SourceCatalogUpdate,
    SourceCreate,
    SourceRead,
    SourceUpdate,
    TenantCreate,
    TenantPlan,
    TenantRead,
    TenantStatus,
    TenantUpdate,
    UserProfile,
    UserProfileUpdate,
)
from app.repository import InMemoryRepository, NotFoundError, reset_request_context, set_request_context
from app.resume_extractor import ResumeExtractionError, extract_resume_text, looks_like_resume
from app.scraper_client import run_scrape_source
from app.source_catalog import (
    matching_catalog_sources,
    primary_search_location,
    source_create_from_catalog,
)
from app.storage import ResumeStorageError, resume_storage_configured, store_resume_file
from app.support import report_internal_error

router = APIRouter(prefix="/v1")
MAX_RESUMES_PER_TENANT = 3
CURRENT_TERMS_VERSION = "2026-06-07"
CURRENT_PRIVACY_VERSION = "2026-06-07"
CLIENT_EVENT_ALLOWLIST = {
    "upgrade_clicked",
    "ad_modal_opened",
    "ad_closed",
}


def _platform_admin_emails() -> set[str]:
    emails = {
        email.strip().lower()
        for email in settings.platform_admin_emails.split(",")
        if email.strip()
    }
    if settings.platform_owner_email.strip():
        emails.add(settings.platform_owner_email.strip().lower())
    return emails


def _require_platform_admin(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only platform admins can manage this global setting.",
    )


def _require_platform_owner(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if user.email.lower() == settings.platform_owner_email.strip().lower():
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only the JobScraper owner can use testing subscription controls.",
    )


def _require_source_management(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user

    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    tenant_plan = getattr(tenant.plan, "value", str(tenant.plan))
    if "sources:write" in user.permissions and tenant_plan in {"growth", "scale"}:
        return user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Custom sources are available on Pro plans. Free users can still choose discovered public sources and start scraping from them.",
    )


def _require_application_tracker(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user

    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    tenant_plan = getattr(tenant.plan, "value", str(tenant.plan))
    if tenant_plan in {"growth", "scale"}:
        return user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Application Tracker is available on Pro plans.",
    )


def _require_source_write(
    repo: InMemoryRepository = Depends(get_repository),
) -> UserProfile:
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return user
    if "sources:write" in user.permissions:
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to manage sources.",
    )


def _tenant_scope(
    repo: InMemoryRepository,
    tenant_id: str | None,
) -> str:
    user = repo.get_me()
    is_platform_admin = (
        "platform:admin" in user.permissions
        or user.email.lower() in _platform_admin_emails()
    )
    if tenant_id and tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"tenant '{tenant_id}' was not found",
        )
    return tenant_id if is_platform_admin and tenant_id else user.tenant_id


@router.get("/me", response_model=UserProfile, tags=["me"])
def get_me(repo: InMemoryRepository = Depends(get_repository)) -> UserProfile:
    return repo.get_me()


@router.post("/auth/session", response_model=AuthSessionRead, tags=["auth"])
def create_auth_session(
    payload: AuthSessionCreate, repo: InMemoryRepository = Depends(get_repository)
) -> AuthSessionRead:
    if (
        settings.auth_provider.lower() != "demo"
        or settings.environment.lower() in {"production", "prod"}
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo authentication is not available.",
        )
    return repo.create_auth_session(payload)


@router.get("/profile", response_model=UserProfile, tags=["profile"])
def get_profile(repo: InMemoryRepository = Depends(get_repository)) -> UserProfile:
    return repo.get_me()


@router.patch("/profile", response_model=UserProfile, tags=["profile"])
def update_profile(
    payload: UserProfileUpdate, repo: InMemoryRepository = Depends(get_repository)
) -> UserProfile:
    return repo.update_profile(payload)


@router.get(
    "/profile/legal-acceptance",
    response_model=LegalAcceptanceRead,
    tags=["profile"],
)
def get_legal_acceptance(
    repo: InMemoryRepository = Depends(get_repository),
) -> LegalAcceptanceRead:
    return repo.get_legal_acceptance(
        CURRENT_TERMS_VERSION,
        CURRENT_PRIVACY_VERSION,
    )


@router.post(
    "/profile/legal-acceptance",
    response_model=LegalAcceptanceRead,
    tags=["profile"],
)
def accept_legal_terms(
    payload: LegalAcceptanceCreate,
    repo: InMemoryRepository = Depends(get_repository),
) -> LegalAcceptanceRead:
    if not payload.accepted or not payload.data_processing_acknowledged:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Terms, Privacy Policy, and required service data processing must be acknowledged.",
        )
    return repo.accept_legal_terms(
        CURRENT_TERMS_VERSION,
        CURRENT_PRIVACY_VERSION,
    )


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


@router.put(
    "/profile/setup",
    response_model=ProfilePreferencesRead,
    tags=["profile"],
)
def update_profile_setup(
    payload: ProfilePreferencesUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> ProfilePreferencesRead:
    profile = repo.update_profile(payload.profile)
    preferences = repo.update_preferences(payload.preferences)
    operations_store.record_event(
        "preferences_saved",
        user_id=profile.id,
        tenant_id=profile.tenant_id,
        metadata={
            "target_title_count": len(preferences.target_titles),
            "target_location_count": len(preferences.target_locations),
            "skill_count": len(preferences.skills),
        },
    )
    return ProfilePreferencesRead(profile=profile, preferences=preferences)


@router.post("/events", status_code=status.HTTP_202_ACCEPTED, tags=["events"])
def record_product_event(
    payload: ProductEventCreate,
    repo: InMemoryRepository = Depends(get_repository),
) -> dict[str, bool]:
    if payload.event_name not in CLIENT_EVENT_ALLOWLIST:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="This client event is not allowed.",
        )
    user = repo.get_me()
    operations_store.record_event(
        payload.event_name,
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata=payload.metadata,
        source="web",
        event_key=payload.event_key,
    )
    return {"accepted": True}


@router.get("/admin/operations/overview", tags=["admin"])
def get_admin_operations_overview(
    _: UserProfile = Depends(_require_platform_admin),
) -> dict:
    return operations_store.admin_overview()


@router.post("/admin/email/process", tags=["admin"])
async def process_transactional_email(
    request: Request,
    limit: int = Query(default=20, ge=1, le=100),
) -> dict:
    if not settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email processing is not configured.",
        )
    if request.headers.get("x-jobscraper-cron-secret") != settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email processing secret.",
        )
    return await process_email_outbox(operations_store, limit)


@router.post("/admin/email/schedule", tags=["admin"])
def schedule_transactional_email(
    request: Request,
    repo: InMemoryRepository = Depends(get_repository),
) -> dict[str, int]:
    if not settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email scheduling is not configured.",
        )
    if request.headers.get("x-jobscraper-cron-secret") != settings.cron_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email scheduling secret.",
        )
    incomplete = 0
    weekly = 0
    for profile in repo.profiles.values():
        preferences = repo.preferences_by_user.get(profile.id)
        if preferences and (
            not preferences.target_titles
            or not preferences.target_locations
            or not preferences.skills
        ):
            queue_preferences_incomplete(
                operations_store,
                user_id=profile.id,
                tenant_id=profile.tenant_id,
                email=profile.email,
                name=profile.name,
            )
            incomplete += 1
        tenant = repo.tenants.get(profile.tenant_id)
        if not tenant or getattr(tenant.plan, "value", str(tenant.plan)) == "starter":
            continue
        jobs_found = sum(
            1 for job in repo.jobs.values() if job.tenant_id == profile.tenant_id
        )
        operations_store.enqueue_email(
            idempotency_key=f"weekly-summary:{profile.id}:{datetime.now(timezone.utc).strftime('%G-%V')}",
            template="weekly_job_summary",
            recipient_email=profile.email,
            recipient_name=profile.name,
            user_id=profile.id,
            tenant_id=profile.tenant_id,
            payload={
                "jobs_found": jobs_found,
                "listings_url": f"{settings.app_url.rstrip('/')}/workspace/listings",
            },
        )
        weekly += 1
    return {"preferences_reminders": incomplete, "weekly_summaries": weekly}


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
    user = repo.get_me()
    if "platform:admin" in user.permissions:
        return repo.list_tenants()
    return [_or_404(lambda: repo.get_tenant(user.tenant_id))]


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
    user = repo.get_me()
    if tenant_id != user.tenant_id and "platform:admin" not in user.permissions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"tenant '{tenant_id}' was not found",
        )
    return _or_404(lambda: repo.get_tenant(tenant_id))


@router.patch("/tenants/{tenant_id}", response_model=TenantRead, tags=["tenants"])
def update_tenant(
    tenant_id: str,
    payload: TenantUpdate,
    repo: InMemoryRepository = Depends(get_repository),
) -> TenantRead:
    user = repo.get_me()
    if tenant_id != user.tenant_id and "platform:admin" not in user.permissions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"tenant '{tenant_id}' was not found",
        )
    return _or_404(lambda: repo.update_tenant(tenant_id, payload))


@router.patch(
    "/admin/testing-plan",
    response_model=TenantRead,
    tags=["admin"],
)
def update_owner_testing_plan(
    payload: OwnerTestingPlanUpdate,
    owner: UserProfile = Depends(_require_platform_owner),
    repo: InMemoryRepository = Depends(get_repository),
) -> TenantRead:
    if payload.plan not in {TenantPlan.starter, TenantPlan.growth}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Testing controls support only the Free and Pro plans.",
        )
    return _or_404(
        lambda: repo.update_tenant_billing(
            owner.tenant_id,
            plan=payload.plan,
            status=TenantStatus.active,
        )
    )


@router.get(
    "/admin/source-catalog",
    response_model=list[SourceCatalogRead],
    tags=["admin"],
)
def list_source_catalog(
    _admin: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> list[SourceCatalogRead]:
    return repo.list_catalog_sources()


@router.post(
    "/admin/source-catalog",
    response_model=SourceCatalogRead,
    status_code=status.HTTP_201_CREATED,
    tags=["admin"],
)
def create_source_catalog_entry(
    payload: SourceCatalogCreate,
    _admin: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceCatalogRead:
    _validate_catalog_activation(payload)
    return repo.create_catalog_source(payload)


@router.patch(
    "/admin/source-catalog/{source_id}",
    response_model=SourceCatalogRead,
    tags=["admin"],
)
def update_source_catalog_entry(
    source_id: str,
    payload: SourceCatalogUpdate,
    _admin: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceCatalogRead:
    current = _or_404(lambda: repo.get_catalog_source(source_id))
    _validate_catalog_activation(payload, current)
    return _or_404(lambda: repo.update_catalog_source(source_id, payload))


@router.delete(
    "/admin/source-catalog/{source_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["admin"],
)
def delete_source_catalog_entry(
    source_id: str,
    _admin: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> Response:
    _or_404(lambda: repo.delete_catalog_source(source_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/sources", response_model=list[SourceRead], tags=["sources"])
def list_sources(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[SourceRead]:
    user = repo.get_me()
    is_platform_admin = "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails()
    if tenant_id and tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot view sources from another workspace.",
        )
    return repo.list_sources(tenant_id=tenant_id if is_platform_admin else user.tenant_id)


@router.post(
    "/sources",
    response_model=SourceRead,
    status_code=status.HTTP_201_CREATED,
    tags=["sources"],
)
def create_source(
    payload: SourceCreate,
    tenant_id: str | None = None,
    user: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceRead:
    is_platform_admin = "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails()
    if tenant_id and tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot create sources in another workspace.",
        )
    target_tenant_id = tenant_id if is_platform_admin and tenant_id else user.tenant_id
    return repo.create_source(payload, tenant_id=target_tenant_id)


@router.post(
    "/job-search/start",
    response_model=JobSearchStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["job search"],
)
@router.post(
    "/api/job-search/start",
    response_model=JobSearchStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["job search"],
)
def start_job_search(
    payload: JobSearchStartRequest,
    background_tasks: BackgroundTasks,
    repo: InMemoryRepository = Depends(get_repository),
) -> JobSearchStartResponse:
    user = repo.get_me()
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    preferences = repo.get_preferences()
    if not preferences.target_titles or not preferences.target_locations:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Complete target job titles and locations in Preferences before starting a search.",
        )

    catalog_sources = matching_catalog_sources(
        repo.list_catalog_sources(),
        preferences,
    )
    if not catalog_sources:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No configured public job coverage is available for your saved locations yet.",
        )

    resolved_sources: list[SourceRead] = []
    for catalog_source in catalog_sources:
        source_payload = source_create_from_catalog(catalog_source, preferences)
        existing_source = repo.find_source(source_payload, tenant_id=user.tenant_id)
        if existing_source is not None:
            resolved_sources.append(
                repo.update_source(
                    existing_source.id,
                    SourceUpdate(
                        name=source_payload.name,
                        type=source_payload.type,
                        url=source_payload.url,
                        is_active=source_payload.is_active,
                        cadence_minutes=source_payload.cadence_minutes,
                        tags=source_payload.tags,
                    ),
                )
            )
        else:
            resolved_sources.append(
                repo.create_source(source_payload, tenant_id=user.tenant_id)
            )

    _consume_free_scrape_credit(
        repo,
        user,
        getattr(tenant.plan, "value", str(tenant.plan)),
        payload.rewarded_ad_credit,
    )

    source_ids = [source.id for source in resolved_sources]
    repo.set_active_job_search_sources(user.tenant_id, source_ids)
    country, city, region = primary_search_location(preferences.target_locations)

    run = repo.create_job_search_run(
        country=country,
        city=city,
        region=region,
        locations=preferences.target_locations,
        keywords=preferences.target_titles,
        selected_sources=[source.id for source in catalog_sources],
        source_ids=source_ids,
    )
    operations_store.record_event(
        "sources_saved",
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata={"source_count": len(source_ids)},
    )
    operations_store.record_event(
        "scrape_started",
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata={"run_id": run.id, "source_count": len(source_ids)},
        event_key=f"scrape-started:{run.id}",
    )
    persist_repository_state()
    background_tasks.add_task(
        _execute_job_search_run,
        repo,
        run.id,
        payload,
        user.id,
        user.tenant_id,
    )
    return JobSearchStartResponse(
        scrape_run_id=run.id,
        status=run.status,
        coverage_count=len(source_ids),
    )


def _complete_scrape_run_safe(
    repo: InMemoryRepository,
    run_id: str,
    *,
    jobs_discovered: int,
    status: ScrapeRunStatus = ScrapeRunStatus.succeeded,
    error: str | None = None,
    source_name: str | None = None,
    job_search_run_id: str | None = None,
) -> ScrapeRunRead | None:
    try:
        return repo.complete_scrape_run(
            run_id,
            jobs_discovered=jobs_discovered,
            status=status,
            error=error,
        )
    except NotFoundError as exc:
        capture_exception(
            exc,
            operation="scrape_run_completion",
            endpoint="/v1/job-search/start",
            run_id=run_id,
            source_name=source_name or "",
            job_search_run_id=job_search_run_id or "",
        )
        return None


@router.post(
    "/ads/rewarded/session",
    response_model=RewardedAdSessionRead,
    status_code=status.HTTP_201_CREATED,
    tags=["ads"],
)
def create_rewarded_ad_session(
    repo: InMemoryRepository = Depends(get_repository),
) -> RewardedAdSessionRead:
    user = repo.get_me()
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    tenant_plan = getattr(tenant.plan, "value", str(tenant.plan))
    ad_required = _rewarded_ads_active() and tenant_plan == "starter"
    if (
        ad_required
        and repo.count_recent_rewarded_credits(user.id, user.tenant_id)
        >= settings.free_rewarded_scrapes_per_day
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Free includes {settings.free_rewarded_scrapes_per_day} ad-supported scrape starts per 24 hours. Upgrade to Pro for automatic monitoring and more frequent searches.",
        )
    session = repo.create_rewarded_ad_session(
        user.id,
        user.tenant_id,
        settings.rewarded_ad_credit_ttl_minutes,
    )
    operations_store.record_event(
        "ad_session_created",
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata={"ad_required": ad_required},
    )
    return RewardedAdSessionRead(
        session_id=session.id,
        ad_required=ad_required,
        status=session.status,
        expires_at=session.expires_at,
        allow_no_fill=settings.rewarded_ads_allow_no_fill,
    )


@router.post(
    "/ads/rewarded/grant",
    response_model=RewardedAdCreditRead,
    tags=["ads"],
)
def grant_rewarded_ad_session(
    payload: RewardedAdGrantRequest,
    request: Request,
    repo: InMemoryRepository = Depends(get_repository),
) -> RewardedAdCreditRead:
    user = repo.get_me()
    if _rewarded_ads_active():
        if not settings.rewarded_ad_server_secret:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Rewarded ad verification is not configured.",
            )
        if request.headers.get("x-jobscraper-ad-secret") != settings.rewarded_ad_server_secret:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid rewarded ad verification secret.",
            )
    session_record = _or_404(
        lambda: repo.get_rewarded_ad_session(payload.session_id)
    )
    elapsed_seconds = (
        datetime.now(timezone.utc) - session_record.created_at
    ).total_seconds()
    if (
        payload.outcome == "rewarded"
        and elapsed_seconds < max(1, settings.rewarded_ad_minimum_seconds)
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The rewarded ad completion arrived too early.",
        )
    if payload.outcome == "no_fill" and not settings.rewarded_ads_allow_no_fill:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A rewarded ad is required before starting this free search.",
        )
    if payload.outcome == "no_fill" and repo.has_recent_no_fill_credit(
        user.id,
        user.tenant_id,
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="The no-ad fallback was already used in the last 24 hours. Please try again when an ad is available.",
        )
    session = _or_404(
        lambda: repo.grant_rewarded_ad_credit(
            payload.session_id,
            user.id,
            user.tenant_id,
            payload.outcome,
        )
    )
    if (
        session.status != RewardedAdSessionStatus.granted
        or not session.credit_token
    ):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This rewarded ad session has expired or was already used.",
        )
    operations_store.record_event(
        "ad_completed",
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata={"outcome": payload.outcome},
        event_key=f"ad-completed:{session.id}",
    )
    return RewardedAdCreditRead(
        credit_token=session.credit_token,
        expires_at=session.expires_at,
    )


@router.get(
    "/job-search/runs/{scrape_run_id}/listings",
    response_model=JobSearchRunListingsResponse,
    tags=["job search"],
)
@router.get(
    "/api/job-search/runs/{scrape_run_id}/listings",
    response_model=JobSearchRunListingsResponse,
    tags=["job search"],
)
def get_job_search_run_listings(
    scrape_run_id: str,
    repo: InMemoryRepository = Depends(get_repository),
) -> JobSearchRunListingsResponse:
    run = _or_404(lambda: repo.get_job_search_run(scrape_run_id))
    user = repo.get_me()
    if run.tenant_id != user.tenant_id and "platform:admin" not in user.permissions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"job search run '{scrape_run_id}' was not found",
        )
    jobs = _or_404(lambda: repo.list_job_search_run_jobs(scrape_run_id))
    return JobSearchRunListingsResponse(
        status=run.status,
        jobs_found=run.jobs_found,
        jobs_fetched=run.jobs_fetched,
        current_source=run.current_source,
        coverage_count=len(run.source_ids),
        jobs=jobs,
    )


@router.get("/sources/{source_id}", response_model=SourceRead, tags=["sources"])
def get_source(
    source_id: str, repo: InMemoryRepository = Depends(get_repository)
) -> SourceRead:
    source = _or_404(lambda: repo.get_source(source_id))
    user = repo.get_me()
    is_platform_admin = "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails()
    if source.tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"source '{source_id}' was not found",
        )
    return source


@router.patch("/sources/{source_id}", response_model=SourceRead, tags=["sources"])
def update_source(
    source_id: str,
    payload: SourceUpdate,
    user: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> SourceRead:
    _ensure_source_in_current_workspace(repo, user, source_id)
    return _or_404(lambda: repo.update_source(source_id, payload))


@router.delete(
    "/sources/{source_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["sources"],
)
def delete_source(
    source_id: str,
    user: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> Response:
    _ensure_source_in_current_workspace(repo, user, source_id)
    _or_404(lambda: repo.delete_source(source_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/scrape-runs", response_model=list[ScrapeRunRead], tags=["scrape runs"])
def list_scrape_runs(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ScrapeRunRead]:
    return repo.list_scrape_runs(tenant_id=_tenant_scope(repo, tenant_id))


@router.post(
    "/scrape-runs",
    response_model=ScrapeRunRead,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["scrape runs"],
)
async def create_scrape_run(
    payload: ScrapeRunCreate,
    user: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> ScrapeRunRead:
    source = _ensure_source_in_current_workspace(repo, user, payload.source_id)
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    _consume_free_scrape_credit(
        repo,
        user,
        getattr(tenant.plan, "value", str(tenant.plan)),
        payload.rewarded_ad_credit,
    )
    run = _or_404(lambda: repo.create_scrape_run(payload))
    return await _execute_scrape_run(repo, run, source, payload.limit)


@router.post(
    "/scrape-runs/batch",
    response_model=list[ScrapeRunRead],
    status_code=status.HTTP_202_ACCEPTED,
    tags=["scrape runs"],
)
async def create_scrape_runs_batch(
    payload: ScrapeRunBatchCreate,
    user: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ScrapeRunRead]:
    tenant = _or_404(lambda: repo.get_tenant(user.tenant_id))
    sources = [
        _ensure_source_in_current_workspace(repo, user, source_id)
        for source_id in list(dict.fromkeys(payload.source_ids))
    ]
    _consume_free_scrape_credit(
        repo,
        user,
        getattr(tenant.plan, "value", str(tenant.plan)),
        payload.rewarded_ad_credit,
    )
    results = []
    for source in sources:
        run = repo.create_scrape_run(
            ScrapeRunCreate(source_id=source.id, limit=payload.limit)
        )
        results.append(await _execute_scrape_run(repo, run, source, payload.limit))
    return results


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

    sources = [
        source
        for source in repo.list_due_sources(max_sources=max_sources * 3)
        if (
            (tenant := repo.tenants.get(source.tenant_id))
            and getattr(tenant.plan, "value", str(tenant.plan)) != "starter"
        )
    ][:max_sources]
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
    persist_repository_state()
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

    jobs = repo.ingest_scraped_jobs_detailed(run.source_id, scrape_result.get("normalized", []))
    return repo.complete_scrape_run(run.id, jobs_discovered=len(jobs))


# How many listings a plan may see. The free tier is capped at the BEST matches
# by CV score rather than the first found: a free user should see the product
# working well, just not much of it — a wall reads as broken, a curated ten
# reads as a preview.
#
# This is the Pro differentiator. Until it existed, Pro was "the same product
# with fewer restrictions", which is a weak thing to charge for.
LISTING_VISIBILITY_LIMITS = {"starter": 10, "growth": 200, "scale": 200}
DEFAULT_LISTING_VISIBILITY_LIMIT = 10

# Which plans get the draining inbox, where a saved or applied listing leaves
# the main list and lives in Saved or Applied instead.
#
# Pro-only by the user's decision. The Application Tracker is Pro-gated, so a
# free tenant cannot mark anything applied — half the lifecycle is unreachable
# for them, and a list that drained on save alone would read as listings going
# missing rather than as a queue being worked through.
LISTING_LIFECYCLE_PLANS = {"growth", "scale"}


def _current_plan(repo: InMemoryRepository) -> str | None:
    """The caller's plan. None means platform admin: uncapped, every surface on."""
    user = repo.get_me()
    if "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails():
        return None
    tenant = repo.get_tenant(user.tenant_id)
    return getattr(tenant.plan, "value", str(tenant.plan))


def _visible_listing_limit(repo: InMemoryRepository) -> int | None:
    """None means uncapped (platform admins, so support can see everything)."""
    try:
        plan = _current_plan(repo)
    except Exception:  # noqa: BLE001 - a lookup failure must not hide every listing
        return DEFAULT_LISTING_VISIBILITY_LIMIT
    if plan is None:
        return None
    return LISTING_VISIBILITY_LIMITS.get(plan, DEFAULT_LISTING_VISIBILITY_LIMIT)


def _has_listing_lifecycle(repo: InMemoryRepository) -> bool:
    try:
        plan = _current_plan(repo)
    except Exception:  # noqa: BLE001 - fail safe towards nothing disappearing
        return False
    return plan is None or plan in LISTING_LIFECYCLE_PLANS


def _actioned_job_ids(repo: InMemoryRepository, tenant_id: str | None) -> set[str]:
    """Jobs the caller has already acted on: bookmarked, or tracked as an application.

    Read from both because they are written at different tiers. Saving posts a
    bookmark and *also* attempts a wishlist application, but the application
    half 403s for a free tenant, so bookmarks are the only cross-tier record of
    "saved". Each lookup fails independently: losing one must not silently
    promote every actioned listing back into the inbox.
    """
    actioned: set[str] = set()
    try:
        actioned.update(bookmark.job_id for bookmark in repo.list_bookmarks(tenant_id=tenant_id))
    except Exception:  # noqa: BLE001
        pass
    try:
        actioned.update(
            application.job_id for application in repo.list_applications(tenant_id=tenant_id)
        )
    except Exception:  # noqa: BLE001
        pass
    return actioned


def _inbox_first(
    jobs: list[JobRead], actioned: set[str], limit: int | None
) -> list[JobRead]:
    """Cap the *inbox*, not the pool, then return the actioned listings uncapped.

    Applying the cap to the pool would be self-defeating: a saved listing keeps
    its CV score, so it would hold its place in the top N forever and the inbox
    would shrink towards empty with no way to refill. Acting on a listing has
    to free the slot it occupied.

    Actioned listings are still returned, because the Saved and Applied views
    render from this same collection — they are moved, not hidden.
    """
    inbox = [job for job in jobs if job.id not in actioned]
    kept = [job for job in jobs if job.id in actioned]
    return _best_matches_first(inbox, limit) + _best_matches_first(kept, None)


def _best_matches_first(jobs: list[JobRead], limit: int | None) -> list[JobRead]:
    """Rank by CV fit, then truncate. Unscored listings sort last but stay eligible.

    Ranking has to happen across the whole result, not per source: scoring runs
    inside the per-source loop during a run, so a global "best ten" does not
    otherwise exist.
    """
    ranked = sorted(jobs, key=lambda job: (job.ai_score is None, -(job.ai_score or 0.0)))
    return ranked if limit is None else ranked[:limit]


# Per-source fetch budget. Was a hardcoded 25 for everyone, which capped a run
# at 25 x sources regardless of what the sources held — a ceiling unrelated to
# coverage. Raising it only became worthwhile once role-family matching stopped
# the relevance filter discarding ~99% of what was fetched (Stage 1.5); before
# that, a bigger fetch bought more discards and a bigger bill.
#
# Plan-aware because fetch volume is the cost driver: a free tenant is shown a
# small ranked slice, so fetching Pro-sized volumes for them would be spending
# DigitalOcean CPU on listings nobody will see.
SOURCE_FETCH_LIMITS = {"starter": 40, "growth": 120, "scale": 120}
DEFAULT_SOURCE_FETCH_LIMIT = 40


def _source_fetch_limit(repo: InMemoryRepository, tenant_id: str) -> int:
    try:
        tenant = repo.get_tenant(tenant_id)
    except Exception:  # noqa: BLE001 - budget must never fail a run
        return DEFAULT_SOURCE_FETCH_LIMIT
    plan = getattr(tenant.plan, "value", str(tenant.plan))
    return SOURCE_FETCH_LIMITS.get(plan, DEFAULT_SOURCE_FETCH_LIMIT)


async def _execute_job_search_run(
    repo: InMemoryRepository,
    run_id: str,
    payload: JobSearchStartRequest,
    user_id: str,
    tenant_id: str,
) -> None:
    tokens = set_request_context(user_id, tenant_id)
    errors: list[str] = []

    try:
        run = repo.get_job_search_run(run_id)
    except NotFoundError as exc:
        capture_exception(
            exc,
            operation="job_search_run",
            endpoint="/v1/job-search/start",
            run_id=run_id,
        )
        reset_request_context(tokens)
        return

    unexpected_exception: Exception | None = None
    fetch_limit = _source_fetch_limit(repo, tenant_id)

    try:
        for source_id in run.source_ids:
            # Everything before the scrape call — the source lookup and the two
            # repository writes — used to sit outside any per-source guard, so a
            # failure there escaped the loop entirely and abandoned the run.
            # That is not hypothetical: a ScrapeRunCreate ValidationError on the
            # first source ended every paid run this way, leaving it "running"
            # forever with the listings page spinning. A single bad source has
            # to cost that source, not the other twenty.
            try:
                source = repo.get_source(source_id)
                repo.mark_job_search_source_running(run_id, source.name)
                await run_in_threadpool(persist_repository_state)
                source_run = repo.create_scrape_run(
                    ScrapeRunCreate(source_id=source.id, limit=fetch_limit)
                )
                await run_in_threadpool(persist_repository_state)
            except Exception as exc:  # noqa: BLE001 - one source must not end the run
                capture_exception(exc, operation="job_search_source_setup")
                errors.append(f"{source_id}: {exc}")
                continue

            scrape_result: dict[str, str | list] | None = None
            try:
                scrape_result = await run_scrape_source(source, limit=fetch_limit)
            except Exception as exc:
                capture_exception(
                    exc,
                    operation="job_search_source",
                    source_type=source.type.value,
                )
                message = str(exc)
                errors.append(f"{source.name}: {message}")
                scrape_result = {"status": "failed", "error": message}

            if scrape_result.get("status") != "succeeded":
                message = scrape_result.get("error") or "Scraper did not finish successfully."
                _complete_scrape_run_safe(
                    repo,
                    source_run.id,
                    jobs_discovered=0,
                    status=ScrapeRunStatus.failed,
                    error=message,
                    source_name=source.name,
                    job_search_run_id=run_id,
                )
                await run_in_threadpool(persist_repository_state)
                continue

            # Off the event loop: ingest writes every listing and scoring runs CV
            # comparison per job. Both are synchronous CPU, and this coroutine is
            # a BackgroundTask on the loop that also serves /v1/sources, /v1/jobs
            # and the four other dashboard endpoints. Blocking here is what made
            # all six fail together and raise the workspace-unavailable banner.
            jobs = await run_in_threadpool(
                repo.ingest_scraped_jobs_detailed, source.id, scrape_result.get("normalized", [])
            )
            jobs = await run_in_threadpool(
                repo.score_jobs_for_current_profile, jobs, payload.cv_profile_id
            )
            repo.record_job_search_jobs(run_id, jobs)
            # Falls back to the post-filter length for older scraper builds that
            # do not send fetched_count, so the number is never wrong-low.
            repo.record_job_search_fetched(
                run_id,
                int(
                    scrape_result.get("fetched_count")
                    or len(scrape_result.get("normalized", []))
                ),
            )
            await run_in_threadpool(persist_repository_state)
            _complete_scrape_run_safe(
                repo,
                source_run.id,
                jobs_discovered=len(jobs),
                source_name=source.name,
                job_search_run_id=run_id,
            )
            await run_in_threadpool(persist_repository_state)
    except Exception as exc:
        unexpected_exception = exc
        capture_exception(exc, operation="job_search_run")
        errors.append(str(exc))
    finally:
        try:
            repo.complete_job_search_run(run_id, errors)
            await run_in_threadpool(persist_repository_state)
            completed = repo.get_job_search_run(run_id)
            operations_store.record_event(
                "scrape_completed",
                user_id=user_id,
                tenant_id=tenant_id,
                metadata={
                    "run_id": run_id,
                    "status": completed.status.value,
                    "jobs_found": completed.jobs_found,
                    "error_count": len(errors),
                },
                event_key=f"scrape-completed:{run_id}",
            )
            profile = repo.profiles.get(user_id)
            tenant = repo.tenants.get(tenant_id)
            if profile:
                queue_first_scrape_completed(
                    operations_store,
                    user_id=user_id,
                    tenant_id=tenant_id,
                    email=profile.email,
                    name=profile.name,
                    jobs_found=completed.jobs_found,
                )
                if (
                    tenant
                    and getattr(tenant.plan, "value", str(tenant.plan)) != "starter"
                ):
                    queue_pro_scrape_result(
                        operations_store,
                        run_id=run_id,
                        user_id=user_id,
                        tenant_id=tenant_id,
                        email=profile.email,
                        name=profile.name,
                        jobs_found=completed.jobs_found,
                        failed=completed.status == JobSearchRunStatus.failed,
                    )
        except NotFoundError as completion_exc:
            capture_exception(
                completion_exc,
                operation="job_search_run_completion",
                endpoint="/v1/job-search/start",
                run_id=run_id,
            )
        finally:
            reset_request_context(tokens)
    if unexpected_exception is not None:
        return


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
    scope = _tenant_scope(repo, tenant_id)
    jobs = repo.list_jobs(
        tenant_id=scope,
        query=query,
        source_id=source_id,
        remote=remote,
    )
    limit = _visible_listing_limit(repo)
    if not _has_listing_lifecycle(repo):
        return _best_matches_first(jobs, limit)
    return _inbox_first(jobs, _actioned_job_ids(repo, scope), limit)


@router.post(
    "/jobs",
    response_model=JobRead,
    status_code=status.HTTP_201_CREATED,
    tags=["jobs"],
)
def create_job(
    payload: JobCreate,
    tenant_id: str | None = None,
    _: UserProfile = Depends(_require_platform_admin),
    repo: InMemoryRepository = Depends(get_repository),
) -> JobRead:
    return _or_404(
        lambda: repo.create_job(payload, tenant_id=_tenant_scope(repo, tenant_id))
    )


@router.get("/jobs/{job_id}", response_model=JobRead, tags=["jobs"])
def get_job(job_id: str, repo: InMemoryRepository = Depends(get_repository)) -> JobRead:
    return _or_404(lambda: repo.get_job(job_id))


@router.get("/bookmarks", response_model=list[BookmarkRead], tags=["bookmarks"])
def list_bookmarks(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[BookmarkRead]:
    return repo.list_bookmarks(tenant_id=_tenant_scope(repo, tenant_id))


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
    return repo.list_saved_searches(tenant_id=_tenant_scope(repo, tenant_id))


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
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
) -> KanbanBoard:
    return repo.get_kanban_board(tenant_id=_tenant_scope(repo, tenant_id))


@router.get(
    "/applications", response_model=list[ApplicationRead], tags=["applications"]
)
def list_applications(
    tenant_id: str | None = None,
    stage: ApplicationStage | None = None,
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ApplicationRead]:
    return repo.list_applications(
        tenant_id=_tenant_scope(repo, tenant_id),
        stage=stage,
    )


@router.post(
    "/applications",
    response_model=ApplicationRead,
    status_code=status.HTTP_201_CREATED,
    tags=["applications"],
)
def create_application(
    payload: ApplicationCreate,
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
) -> ApplicationRead:
    return _or_404(lambda: repo.create_application(payload))


@router.get(
    "/applications/{application_id}",
    response_model=ApplicationRead,
    tags=["applications"],
)
def get_application(
    application_id: str,
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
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
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
) -> ApplicationRead:
    return _or_404(lambda: repo.update_application(application_id, payload))


@router.delete(
    "/applications/{application_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["applications"],
)
def delete_application(
    application_id: str,
    _: UserProfile = Depends(_require_application_tracker),
    repo: InMemoryRepository = Depends(get_repository),
) -> Response:
    _or_404(lambda: repo.delete_application(application_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/resumes", response_model=list[ResumeMetadataRead], tags=["resumes"])
@router.get(
    "/resumes/metadata", response_model=list[ResumeMetadataRead], tags=["resumes"]
)
def list_resume_metadata(
    tenant_id: str | None = None,
    repo: InMemoryRepository = Depends(get_repository),
) -> list[ResumeMetadataRead]:
    return repo.list_resumes(tenant_id=_tenant_scope(repo, tenant_id))


@router.post(
    "/resumes",
    response_model=ResumeMetadataRead,
    status_code=status.HTTP_201_CREATED,
    tags=["resumes"],
)
def create_resume_metadata(
    payload: ResumeMetadataCreate, repo: InMemoryRepository = Depends(get_repository)
) -> ResumeMetadataRead:
    _ensure_resume_capacity(repo)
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
    if not payload.resume_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Upload a PDF or DOCX CV from CV Studio before analysis.",
        )
    _ensure_resume_text_is_resume(payload.text)
    ai_analysis = await _resume_ai_or_502(payload)
    _record_ai_usage(repo, payload.text, ai_analysis)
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
    _ensure_resume_capacity(repo)
    try:
        text = extract_resume_text(file.filename or "resume", file.content_type, content)
    except ResumeExtractionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    _ensure_resume_text_is_resume(text)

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
    _record_ai_usage(repo, payload.text, ai_analysis)
    result = _or_404(lambda: repo.analyze_resume(payload, analysis=ai_analysis))
    operations_store.record_event(
        "cv_uploaded",
        user_id=user.id,
        tenant_id=user.tenant_id,
        metadata={
            "content_type": payload.content_type,
            "size_bytes": payload.size_bytes,
        },
    )
    return result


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
    _ensure_resume_text_is_resume(payload.text)
    ai_analysis = await _resume_ai_or_502(payload)
    _record_ai_usage(repo, payload.text, ai_analysis)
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
    return repo.get_analytics_overview(
        tenant_id=_tenant_scope(repo, tenant_id)
    )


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
        checkout = create_stripe_checkout(payload, tenant=tenant, user=user)
        operations_store.record_event(
            "upgrade_clicked",
            user_id=user.id,
            tenant_id=user.tenant_id,
            metadata={"plan": payload.plan.value},
        )
        return checkout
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

    event_type = _external_value(event, "type") or "unknown"
    event_id = _external_value(event, "id")
    tenant_id = result.get("tenant_id")
    if tenant_id and result.get("action") != "ignored":
        event_name = None
        if event_type == "checkout.session.completed" or event_type == "customer.subscription.created":
            event_name = "subscription_started"
        elif event_type in {"customer.subscription.deleted", "customer.subscription.paused"}:
            event_name = "subscription_cancelled"
        if event_name:
            operations_store.record_event(
                event_name,
                tenant_id=tenant_id,
                metadata={"stripe_event_type": event_type},
                event_key=f"stripe:{event_id}" if event_id else None,
            )
        if event_name == "subscription_started":
            profile = next(
                (
                    item
                    for item in repo.profiles.values()
                    if item.tenant_id == tenant_id
                ),
                None,
            )
            tenant = repo.tenants.get(tenant_id)
            if profile and tenant and tenant.stripe_subscription_id:
                queue_welcome_pro(
                    operations_store,
                    subscription_id=tenant.stripe_subscription_id,
                    user_id=profile.id,
                    tenant_id=tenant_id,
                    email=profile.email,
                    name=profile.name,
                )
    return {"received": True, **result}


def _or_404(callback):
    try:
        return callback()
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


def _external_value(value, key: str):
    if isinstance(value, dict):
        return value.get(key)
    return getattr(value, key, None)


def _validate_catalog_activation(
    payload: SourceCatalogCreate | SourceCatalogUpdate,
    current: SourceCatalogRead | None = None,
) -> None:
    updates = payload.model_dump(exclude_unset=True)
    is_active = updates.get("is_active", current.is_active if current else True)
    if not is_active:
        return

    verification_status = updates.get(
        "verification_status",
        current.verification_status if current else "verified",
    )
    permission_required = updates.get(
        "permission_required",
        current.permission_required if current else False,
    )
    permission_reference = updates.get(
        "permission_reference",
        current.permission_reference if current else None,
    )
    access_method = updates.get(
        "access_method",
        current.access_method if current else "public_feed",
    )
    adapter_id = updates.get(
        "adapter_id",
        current.adapter_id if current else "",
    )

    if verification_status not in {"verified", "requires_configuration"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This source must pass access, parser, and job-detail verification before activation.",
        )
    if permission_required and not str(permission_reference or "").strip():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Record the written permission or partner agreement reference before activating this source.",
        )
    if permission_required and access_method not in {
        "official_api",
        "partner_api",
        "partner_feed",
        "authorized_export",
        "licensed_feed",
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Restricted sources require an approved API, partner feed, licensed feed, or authorized export.",
        )
    if permission_required and adapter_id == "generic_career_page":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Implement and verify the approved source-specific connector before activation.",
        )


def _consume_free_scrape_credit(
    repo: InMemoryRepository,
    user: UserProfile,
    tenant_plan: str,
    credit_token: str | None,
) -> None:
    if (
        not _rewarded_ads_active()
        or tenant_plan != "starter"
        or "platform:admin" in user.permissions
        or user.email.lower() in _platform_admin_emails()
    ):
        return
    if not credit_token or not repo.consume_rewarded_ad_credit(
        credit_token,
        user.id,
        user.tenant_id,
    ):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Watch the short rewarded ad to unlock this free scrape.",
        )


def _rewarded_ads_active() -> bool:
    return settings.rewarded_ads_enabled and settings.rewarded_ads_live


def _ensure_source_in_current_workspace(
    repo: InMemoryRepository,
    user: UserProfile,
    source_id: str,
) -> SourceRead:
    source = _or_404(lambda: repo.get_source(source_id))
    is_platform_admin = "platform:admin" in user.permissions or user.email.lower() in _platform_admin_emails()
    if source.tenant_id != user.tenant_id and not is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"source '{source_id}' was not found",
        )
    return source


def _ensure_resume_capacity(repo: InMemoryRepository) -> None:
    if len(repo.list_resumes()) >= MAX_RESUMES_PER_TENANT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You can save up to {MAX_RESUMES_PER_TENANT} CVs. Delete one before uploading another.",
        )


def _ensure_resume_text_is_resume(text: str) -> None:
    if not looks_like_resume(text):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "This file does not look like a CV yet. Upload a resume containing contact details and sections such as "
                "education, skills, projects, experience, certifications, languages, or achievements."
            ),
        )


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


def _record_ai_usage(
    repo: InMemoryRepository,
    source_text: str,
    analysis,
) -> None:
    user = repo.get_me()
    input_tokens = getattr(analysis, "input_tokens", 0) or max(1, len(source_text) // 4)
    if hasattr(analysis, "model_dump"):
        output_text = str(analysis.model_dump(exclude_none=True))
    else:
        output_text = str(analysis)
    output_tokens = getattr(analysis, "output_tokens", 0) or max(1, len(output_text) // 4)
    estimated_cost = (
        input_tokens * settings.ai_input_cost_eur_per_million
        + output_tokens * settings.ai_output_cost_eur_per_million
    ) / 1_000_000
    operations_store.record_ai_usage(
        provider=getattr(analysis, "provider", "unknown"),
        model=getattr(analysis, "model", None),
        operation="resume_analysis",
        user_id=user.id,
        tenant_id=user.tenant_id,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        estimated_cost_eur=estimated_cost,
        succeeded=not bool(getattr(analysis, "provider_error", None)),
    )


def _copy_payload(payload, update: dict):
    if hasattr(payload, "model_copy"):
        return payload.model_copy(update=update)
    return payload.copy(update=update)
