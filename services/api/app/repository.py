from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
from threading import RLock
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from uuid import uuid4, uuid5, NAMESPACE_URL

from app.config import settings
from app.models import (
    AIScoreRead,
    AIScoreRequest,
    AnalyticsOverview,
    ApplicationCreate,
    ApplicationRead,
    ApplicationStage,
    ApplicationUpdate,
    AuthSessionCreate,
    AuthSessionRead,
    BookmarkCreate,
    BookmarkRead,
    JobCreate,
    JobRead,
    JobSearchRunRead,
    JobSearchRunStatus,
    JobSearchPreferences,
    JobSearchPreferencesUpdate,
    JobStatus,
    KanbanBoard,
    KanbanColumn,
    LegalAcceptanceRead,
    ResumeAnalysisRead,
    ResumeAnalyzeRequest,
    ResumeAnalyzeResponse,
    ResumeMetadataCreate,
    ResumeMetadataRead,
    ResumeMetadataUpdate,
    RewardedAdSessionRecord,
    RewardedAdSessionStatus,
    SavedSearchCreate,
    SavedSearchRead,
    SavedSearchUpdate,
    ScrapeRunCreate,
    ScrapeRunRead,
    ScrapeRunStatus,
    SourceCreate,
    SourceCatalogCreate,
    SourceCatalogRead,
    SourceCatalogUpdate,
    SourceRead,
    SourceType,
    SourceUpdate,
    TenantCreate,
    TenantPlan,
    TenantRead,
    TenantStatus,
    TenantUpdate,
    UserProfile,
    UserProfileUpdate,
)
from app.source_catalog import default_source_catalog


DEMO_TENANT_ID = "tenant_demo"
DEMO_USER_ID = "user_demo"
RETIRED_SOURCE_TAG = "retired-unsupported"
RETIRED_JOB_SEARCH_ADAPTERS = {
    "adapter:apec",
    "adapter:welcome_to_the_jungle",
    "adapter:wellfound",
}
_current_user_id: ContextVar[str] = ContextVar("current_user_id", default=DEMO_USER_ID)
_current_tenant_id: ContextVar[str] = ContextVar("current_tenant_id", default=DEMO_TENANT_ID)


class NotFoundError(Exception):
    def __init__(self, resource: str, resource_id: str) -> None:
        self.resource = resource
        self.resource_id = resource_id
        super().__init__(f"{resource} '{resource_id}' was not found")


class InMemoryRepository:
    """Small thread-safe repository for the MVP until persistence lands.

    NOTE: this repository is process-local. Without a configured state store,
    scrape runs and job search runs are not durable across worker restarts.
    """

    def __init__(self) -> None:
        self._lock = RLock()
        self.tenants: dict[str, TenantRead] = {}
        self.sources: dict[str, SourceRead] = {}
        self.source_catalog: dict[str, SourceCatalogRead] = {
            source.id: source for source in default_source_catalog()
        }
        self.scrape_runs: dict[str, ScrapeRunRead] = {}
        self.job_search_runs: dict[str, JobSearchRunRead] = {}
        self.job_search_run_items: dict[str, set[str]] = {}
        self.jobs: dict[str, JobRead] = {}
        self.bookmarks: dict[str, BookmarkRead] = {}
        self.saved_searches: dict[str, SavedSearchRead] = {}
        self.applications: dict[str, ApplicationRead] = {}
        self.resumes: dict[str, ResumeMetadataRead] = {}
        self.rewarded_ad_sessions: dict[str, RewardedAdSessionRecord] = {}
        self.profiles: dict[str, UserProfile] = {}
        self.preferences_by_user: dict[str, JobSearchPreferences] = {}
        self.demo_sessions: dict[str, str] = {}
        self.default_tenant_id = DEMO_TENANT_ID
        self.profile = _with_platform_permissions(
            UserProfile(
                id=DEMO_USER_ID,
                tenant_id=self.default_tenant_id,
                name="Demo Recruiter",
                email="demo@jobscraper.local",
                role="owner",
                permissions=[
                    "tenants:read",
                    "sources:write",
                    "jobs:read",
                    "applications:write",
                    "billing:manage",
                    "ai:manage",
                ],
                location="Remote",
                current_title="Job seeker",
                languages=["English"],
            )
        )
        self.profiles[self.profile.id] = self.profile
        self.preferences = JobSearchPreferences(
            tenant_id=self.default_tenant_id,
            user_id=self.profile.id,
            target_titles=["Backend Engineer", "Platform Engineer"],
            target_locations=["Remote", "Paris", "New York"],
            remote_preference="remote",
            seniority="mid_senior",
            employment_types=["any"],
            salary_min=100000,
            salary_currency="USD",
            industries=["SaaS", "AI", "Developer tools"],
            skills=["Python", "FastAPI", "TypeScript", "SQL"],
            excluded_keywords=["unpaid", "commission only"],
            visa_sponsorship_required=False,
            updated_at=_now(),
        )
        self.preferences_by_user[self.profile.id] = self.preferences
        self._seed()

    def snapshot(self) -> dict:
        with self._lock:
            return {
                "tenants": _dump_collection(self.tenants),
                "sources": _dump_collection(self.sources),
                "source_catalog": _dump_collection(self.source_catalog),
                "scrape_runs": _dump_collection(self.scrape_runs),
                "job_search_runs": _dump_collection(self.job_search_runs),
                "job_search_run_items": {
                    run_id: sorted(job_ids)
                    for run_id, job_ids in self.job_search_run_items.items()
                },
                "jobs": _dump_collection(self.jobs),
                "bookmarks": _dump_collection(self.bookmarks),
                "saved_searches": _dump_collection(self.saved_searches),
                "applications": _dump_collection(self.applications),
                "resumes": _dump_collection(self.resumes),
                "rewarded_ad_sessions": _dump_collection(self.rewarded_ad_sessions),
                "profiles": _dump_collection(self.profiles),
                "preferences_by_user": _dump_collection(self.preferences_by_user),
            }

    def load_snapshot(self, payload: dict | None) -> None:
        if not payload:
            return
        with self._lock:
            self.tenants = _load_collection(payload.get("tenants"), TenantRead)
            self.sources = _load_collection(payload.get("sources"), SourceRead)
            loaded_catalog = _load_collection(
                payload.get("source_catalog"),
                SourceCatalogRead,
            )
            default_catalog = {
                source.id: source for source in default_source_catalog()
            }
            for source_id, loaded_source in loaded_catalog.items():
                default_source = default_catalog.get(source_id)
                if default_source is None:
                    default_catalog[source_id] = loaded_source
                    continue
                metadata_defaults = {
                    "authorization_url": loaded_source.authorization_url or default_source.authorization_url,
                    "documentation_url": loaded_source.documentation_url or default_source.documentation_url,
                    "terms_url": loaded_source.terms_url or default_source.terms_url,
                    "setup_steps": loaded_source.setup_steps or default_source.setup_steps,
                }
                # Catalog candidates take their activation from the code, not
                # from what was stored. These are the bulk market sites, and
                # whether they may run is a product decision that ships with a
                # release — robots.txt then decides consent per site at fetch
                # time. Without this the stored row wins and the decision never
                # reaches production: activating all 320 in the catalog changed
                # nothing, because every persisted row still said is_active
                # false and the defaults only ever seed a fresh database.
                #
                # Scoped to catalog-candidate entries so that the hand-managed
                # sources, which an operator may legitimately have switched off
                # through /v1/admin/source-catalog, keep whatever they were set
                # to.
                if "catalog-candidate" in (default_source.tags or []):
                    metadata_defaults["is_active"] = default_source.is_active
                default_catalog[source_id] = _copy_model(
                    loaded_source,
                    update=metadata_defaults,
                )
            self.source_catalog = default_catalog
            self.scrape_runs = _load_collection(payload.get("scrape_runs"), ScrapeRunRead)
            self.job_search_runs = _load_collection(payload.get("job_search_runs"), JobSearchRunRead)
            self.job_search_run_items = {
                run_id: set(job_ids)
                for run_id, job_ids in (payload.get("job_search_run_items") or {}).items()
            }
            self.jobs = _load_collection(payload.get("jobs"), JobRead)
            self.bookmarks = _load_collection(payload.get("bookmarks"), BookmarkRead)
            self.saved_searches = _load_collection(payload.get("saved_searches"), SavedSearchRead)
            self.applications = _load_collection(payload.get("applications"), ApplicationRead)
            self.resumes = _load_collection(payload.get("resumes"), ResumeMetadataRead)
            self.rewarded_ad_sessions = _load_collection(
                payload.get("rewarded_ad_sessions"),
                RewardedAdSessionRecord,
            )
            self.profiles = _load_collection(payload.get("profiles"), UserProfile)
            self.preferences_by_user = _load_collection(payload.get("preferences_by_user"), JobSearchPreferences)
            self.profile = self.profiles.get(DEMO_USER_ID, self.profile)
            self.preferences = self.preferences_by_user.get(DEMO_USER_ID, self.preferences)
            self._retire_unsupported_job_search_sources()

    def get_me(self) -> UserProfile:
        profile = self.profiles.get(_current_user_id.get(), self.profile)
        return _with_platform_permissions(profile)

    def create_auth_session(self, payload: AuthSessionCreate) -> AuthSessionRead:
        profile = self.ensure_identity_user(
            subject=f"demo:{payload.email.lower()}",
            email=payload.email,
            name=payload.name,
        )
        token = f"demo_{uuid4().hex}"
        with self._lock:
            self.demo_sessions[token] = profile.id
        return AuthSessionRead(
            access_token=token,
            user=profile,
            message="Demo session created. Configure Clerk keys to switch to production OAuth.",
        )

    def user_id_for_demo_session(self, token: str) -> str | None:
        return self.demo_sessions.get(token)

    def identity_user_exists(self, subject: str) -> bool:
        return _stable_id("user", subject) in self.profiles

    def ensure_identity_user(self, subject: str, email: str, name: str) -> UserProfile:
        user_id = _stable_id("user", subject)
        tenant_id = _stable_id("tenant", subject)
        now = _now()
        with self._lock:
            if tenant_id not in self.tenants:
                self.tenants[tenant_id] = TenantRead(
                    id=tenant_id,
                    name=f"{name or 'My'} job search",
                    plan=TenantPlan.starter,
                    status=TenantStatus.trialing,
                    created_at=now,
                    updated_at=now,
                )
            if user_id not in self.profiles:
                self.profiles[user_id] = _with_platform_permissions(
                    UserProfile(
                        id=user_id,
                        tenant_id=tenant_id,
                        name=name or "JobScraper user",
                        email=email,
                        role="owner",
                        permissions=[
                            "sources:write",
                            "jobs:read",
                            "applications:write",
                            "billing:manage",
                            "ai:use",
                        ],
                        languages=[],
                    )
                )
            else:
                self.profiles[user_id] = _with_platform_permissions(
                    _copy_model(
                        self.profiles[user_id],
                        update={"name": name or self.profiles[user_id].name, "email": email},
                    )
                )
            if user_id not in self.preferences_by_user:
                self.preferences_by_user[user_id] = JobSearchPreferences(
                    tenant_id=tenant_id,
                    user_id=user_id,
                    target_titles=[],
                    target_locations=[],
                    remote_preference="hybrid_or_remote",
                    seniority="mid_senior",
                    employment_types=["any"],
                    salary_min=None,
                    salary_currency="USD",
                    industries=[],
                    skills=[],
                    excluded_keywords=[],
                    visa_sponsorship_required=False,
                    updated_at=now,
                )
            return self.profiles[user_id]

    def update_profile(self, payload: UserProfileUpdate) -> UserProfile:
        with self._lock:
            user_id = _current_user_id.get()
            profile = self.profiles.get(user_id, self.profile)
            updated = _with_platform_permissions(
                _copy_model(profile, update=_model_updates(payload))
            )
            self.profiles[updated.id] = updated
            if updated.id == self.profile.id:
                self.profile = updated
            return updated

    def get_legal_acceptance(
        self,
        terms_version: str,
        privacy_version: str,
    ) -> LegalAcceptanceRead:
        profile = self.get_me()
        return LegalAcceptanceRead(
            terms_version=terms_version,
            privacy_version=privacy_version,
            accepted_at=profile.legal_accepted_at,
            is_current=bool(
                profile.legal_accepted_at
                and profile.terms_version == terms_version
                and profile.privacy_version == privacy_version
            ),
        )

    def accept_legal_terms(
        self,
        terms_version: str,
        privacy_version: str,
    ) -> LegalAcceptanceRead:
        with self._lock:
            user_id = _current_user_id.get()
            profile = self.profiles.get(user_id, self.profile)
            accepted_at = _now()
            updated = _copy_model(
                profile,
                update={
                    "terms_version": terms_version,
                    "privacy_version": privacy_version,
                    "legal_accepted_at": accepted_at,
                },
            )
            self.profiles[user_id] = updated
            if user_id == self.profile.id:
                self.profile = updated
            return LegalAcceptanceRead(
                terms_version=terms_version,
                privacy_version=privacy_version,
                accepted_at=accepted_at,
                is_current=True,
            )

    def get_preferences(self) -> JobSearchPreferences:
        user_id = _current_user_id.get()
        return self.preferences_by_user.get(user_id, self.preferences)

    def update_preferences(
        self, payload: JobSearchPreferencesUpdate
    ) -> JobSearchPreferences:
        updates = _model_updates(payload)
        if "salary_currency" in updates and updates["salary_currency"]:
            updates["salary_currency"] = updates["salary_currency"].upper()
        with self._lock:
            user_id = _current_user_id.get()
            preferences = self.preferences_by_user.get(user_id, self.preferences)
            updated = _copy_model(
                preferences,
                update={**updates, "updated_at": _now()}
            )
            self.preferences_by_user[user_id] = updated
            if user_id == self.profile.id:
                self.preferences = updated
            return updated

    def delete_current_account(self) -> None:
        user_id = _current_user_id.get()
        tenant_id = _current_tenant_id.get()
        with self._lock:
            self.sources = {
                item_id: item
                for item_id, item in self.sources.items()
                if item.tenant_id != tenant_id
            }
            self.scrape_runs = {
                item_id: item
                for item_id, item in self.scrape_runs.items()
                if item.tenant_id != tenant_id
            }
            self.job_search_runs = {
                item_id: item
                for item_id, item in self.job_search_runs.items()
                if item.tenant_id != tenant_id
            }
            self.job_search_run_items = {
                run_id: job_ids
                for run_id, job_ids in self.job_search_run_items.items()
                if run_id in self.job_search_runs
            }
            self.jobs = {
                item_id: item
                for item_id, item in self.jobs.items()
                if item.tenant_id != tenant_id
            }
            self.bookmarks = {
                item_id: item
                for item_id, item in self.bookmarks.items()
                if item.tenant_id != tenant_id
            }
            self.saved_searches = {
                item_id: item
                for item_id, item in self.saved_searches.items()
                if item.tenant_id != tenant_id
            }
            self.applications = {
                item_id: item
                for item_id, item in self.applications.items()
                if item.tenant_id != tenant_id
            }
            self.resumes = {
                item_id: item
                for item_id, item in self.resumes.items()
                if item.tenant_id != tenant_id
            }
            self.tenants.pop(tenant_id, None)
            self.profiles.pop(user_id, None)
            self.preferences_by_user.pop(user_id, None)
            self.demo_sessions = {
                token: session_user_id
                for token, session_user_id in self.demo_sessions.items()
                if session_user_id != user_id
            }

    def list_tenants(self) -> list[TenantRead]:
        with self._lock:
            return list(self.tenants.values())

    def create_tenant(self, payload: TenantCreate) -> TenantRead:
        now = _now()
        tenant = TenantRead(
            id=_new_id("tenant"),
            name=payload.name,
            plan=payload.plan,
            status=TenantStatus.trialing,
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self.tenants[tenant.id] = tenant
        return tenant

    def get_tenant(self, tenant_id: str) -> TenantRead:
        return self._get(self.tenants, "tenant", tenant_id)

    def update_tenant(self, tenant_id: str, payload: TenantUpdate) -> TenantRead:
        with self._lock:
            tenant = self.get_tenant(tenant_id)
            updated = _copy_model(
                tenant,
                update={**_model_updates(payload), "updated_at": _now()}
            )
            self.tenants[tenant_id] = updated
            return updated

    def find_tenant_by_stripe_customer(self, stripe_customer_id: str) -> TenantRead | None:
        with self._lock:
            return next(
                (
                    tenant
                    for tenant in self.tenants.values()
                    if tenant.stripe_customer_id == stripe_customer_id
                ),
                None,
            )

    def find_tenant_by_stripe_subscription(self, stripe_subscription_id: str) -> TenantRead | None:
        with self._lock:
            return next(
                (
                    tenant
                    for tenant in self.tenants.values()
                    if tenant.stripe_subscription_id == stripe_subscription_id
                ),
                None,
            )

    def update_tenant_billing(
        self,
        tenant_id: str,
        *,
        plan: TenantPlan | None = None,
        status: TenantStatus | None = None,
        stripe_customer_id: str | None = None,
        stripe_subscription_id: str | None = None,
        current_period_end: datetime | None = None,
    ) -> TenantRead:
        with self._lock:
            tenant = self.get_tenant(tenant_id)
            updates = {"updated_at": _now()}
            if plan is not None:
                updates["plan"] = plan
            if status is not None:
                updates["status"] = status
            if stripe_customer_id is not None:
                updates["stripe_customer_id"] = stripe_customer_id
            if stripe_subscription_id is not None:
                updates["stripe_subscription_id"] = stripe_subscription_id
            if current_period_end is not None:
                updates["current_period_end"] = current_period_end
            updated = _copy_model(tenant, update=updates)
            self.tenants[tenant_id] = updated
            return updated

    def list_sources(self, tenant_id: str | None = None) -> list[SourceRead]:
        return [
            source
            for source in self._list_for_tenant(self.sources, tenant_id)
            if RETIRED_SOURCE_TAG not in source.tags
        ]

    def list_catalog_sources(self) -> list[SourceCatalogRead]:
        return sorted(
            self.source_catalog.values(),
            key=lambda source: (source.priority, source.name.lower()),
        )

    def get_catalog_source(self, source_id: str) -> SourceCatalogRead:
        return self._get(self.source_catalog, "catalog source", source_id)

    def create_catalog_source(self, payload: SourceCatalogCreate) -> SourceCatalogRead:
        now = _now()
        source = SourceCatalogRead(
            id=_new_id("catalog_source"),
            **payload.model_dump(),
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self.source_catalog[source.id] = source
        return source

    def update_catalog_source(
        self,
        source_id: str,
        payload: SourceCatalogUpdate,
    ) -> SourceCatalogRead:
        with self._lock:
            source = self._get(self.source_catalog, "catalog source", source_id)
            updated = _copy_model(
                source,
                update={**_model_updates(payload), "updated_at": _now()},
            )
            self.source_catalog[source_id] = updated
            return updated

    def delete_catalog_source(self, source_id: str) -> None:
        with self._lock:
            self._get(self.source_catalog, "catalog source", source_id)
            del self.source_catalog[source_id]

    def list_due_sources(self, max_sources: int = 25) -> list[SourceRead]:
        now = _now()
        with self._lock:
            due_sources = [
                source
                for source in self.sources.values()
                if source.is_active
                and self.tenants.get(source.tenant_id) is not None
                and self.tenants[source.tenant_id].plan in {TenantPlan.growth, TenantPlan.scale}
                and (
                    source.last_run_at is None
                    or now - source.last_run_at >= timedelta(minutes=source.cadence_minutes)
                )
            ]
        return sorted(
            due_sources,
            key=lambda source: source.last_run_at or source.created_at,
        )[:max_sources]

    def create_rewarded_ad_session(
        self,
        user_id: str,
        tenant_id: str,
        ttl_minutes: int,
    ) -> RewardedAdSessionRecord:
        now = _now()
        session = RewardedAdSessionRecord(
            id=_new_id("reward"),
            user_id=user_id,
            tenant_id=tenant_id,
            status=RewardedAdSessionStatus.pending,
            created_at=now,
            expires_at=now + timedelta(minutes=max(1, ttl_minutes)),
        )
        with self._lock:
            self.rewarded_ad_sessions = {
                session_id: item
                for session_id, item in self.rewarded_ad_sessions.items()
                if item.expires_at > now - timedelta(days=1)
            }
            self.rewarded_ad_sessions[session.id] = session
        return session

    def has_recent_no_fill_credit(self, user_id: str, tenant_id: str) -> bool:
        cutoff = _now() - timedelta(days=1)
        with self._lock:
            return any(
                item.user_id == user_id
                and item.tenant_id == tenant_id
                and item.outcome == "no_fill"
                and item.created_at >= cutoff
                for item in self.rewarded_ad_sessions.values()
            )

    def count_recent_rewarded_credits(self, user_id: str, tenant_id: str) -> int:
        cutoff = _now() - timedelta(days=1)
        with self._lock:
            return sum(
                1
                for item in self.rewarded_ad_sessions.values()
                if item.user_id == user_id
                and item.tenant_id == tenant_id
                and item.granted_at is not None
                and item.granted_at >= cutoff
            )

    def grant_rewarded_ad_credit(
        self,
        session_id: str,
        user_id: str,
        tenant_id: str,
        outcome: str,
    ) -> RewardedAdSessionRecord:
        with self._lock:
            session = self._get(self.rewarded_ad_sessions, "rewarded ad session", session_id)
            now = _now()
            if session.user_id != user_id or session.tenant_id != tenant_id:
                raise NotFoundError("rewarded ad session", session_id)
            if session.expires_at <= now:
                expired = _copy_model(
                    session,
                    update={"status": RewardedAdSessionStatus.expired},
                )
                self.rewarded_ad_sessions[session_id] = expired
                return expired
            if session.status == RewardedAdSessionStatus.granted:
                return session
            if session.status != RewardedAdSessionStatus.pending:
                return session

            granted = _copy_model(
                session,
                update={
                    "status": RewardedAdSessionStatus.granted,
                    "credit_token": f"scrape_credit_{uuid4().hex}",
                    "outcome": outcome,
                    "granted_at": now,
                },
            )
            self.rewarded_ad_sessions[session_id] = granted
            return granted

    def get_rewarded_ad_session(
        self,
        session_id: str,
    ) -> RewardedAdSessionRecord:
        session = self._get(
            self.rewarded_ad_sessions,
            "rewarded ad session",
            session_id,
        )
        if (
            session.user_id != _current_user_id.get()
            or session.tenant_id != _current_tenant_id.get()
        ):
            raise NotFoundError("rewarded ad session", session_id)
        return session

    def consume_rewarded_ad_credit(
        self,
        credit_token: str,
        user_id: str,
        tenant_id: str,
    ) -> bool:
        with self._lock:
            now = _now()
            session = next(
                (
                    item
                    for item in self.rewarded_ad_sessions.values()
                    if item.credit_token == credit_token
                    and item.user_id == user_id
                    and item.tenant_id == tenant_id
                ),
                None,
            )
            if (
                session is None
                or session.status != RewardedAdSessionStatus.granted
                or session.expires_at <= now
            ):
                return False
            self.rewarded_ad_sessions[session.id] = _copy_model(
                session,
                update={
                    "status": RewardedAdSessionStatus.consumed,
                    "consumed_at": now,
                },
            )
            return True

    def create_source(
        self, payload: SourceCreate, tenant_id: str | None = None
    ) -> SourceRead:
        now = _now()
        source = SourceRead(
            id=_new_id("source"),
            tenant_id=tenant_id or _current_tenant_id.get(),
            name=payload.name,
            type=payload.type,
            url=payload.url,
            is_active=payload.is_active,
            cadence_minutes=payload.cadence_minutes,
            tags=payload.tags,
            total_jobs_discovered=0,
            last_run_at=None,
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self.sources[source.id] = source
        return source

    def create_or_get_source(
        self, payload: SourceCreate, tenant_id: str | None = None
    ) -> SourceRead:
        target_tenant = tenant_id or _current_tenant_id.get()
        existing = self.find_source(payload, tenant_id=target_tenant)
        if existing is not None:
            return existing
        return self.create_source(payload, tenant_id=target_tenant)

    def find_source(
        self, payload: SourceCreate, tenant_id: str | None = None
    ) -> SourceRead | None:
        target_tenant = tenant_id or _current_tenant_id.get()
        connector_tag = next((tag for tag in payload.tags if tag.startswith("connector:")), None)
        adapter_tag = next((tag for tag in payload.tags if tag.startswith("adapter:")), None)
        country_tag = next((tag for tag in payload.tags if tag.startswith("country:")), None)
        city_tag = next((tag for tag in payload.tags if tag.startswith("city:")), None)
        with self._lock:
            for source in self.sources.values():
                if source.tenant_id != target_tenant:
                    continue
                source_tags = set(source.tags)
                if RETIRED_SOURCE_TAG in source_tags:
                    continue
                if connector_tag and connector_tag in source_tags and country_tag in source_tags:
                    return source
                if (
                    not connector_tag
                    and adapter_tag
                    and adapter_tag in source_tags
                    and country_tag in source_tags
                    and (city_tag is None or city_tag in source_tags)
                    and _normalize_url(str(source.url)) == _normalize_url(str(payload.url))
                ):
                    return source
                if (
                    _normalize_url(str(source.url)) == _normalize_url(str(payload.url))
                    and source.name == payload.name
                ):
                    return source
        return None

    def _retire_unsupported_job_search_sources(self) -> None:
        now = _now()
        for source_id, source in list(self.sources.items()):
            tags = set(source.tags)
            if (
                "job-search" not in tags
                or RETIRED_SOURCE_TAG in tags
                or not tags.intersection(RETIRED_JOB_SEARCH_ADAPTERS)
            ):
                continue
            self.sources[source_id] = _copy_model(
                source,
                update={
                    "is_active": False,
                    "tags": [*source.tags, RETIRED_SOURCE_TAG],
                    "updated_at": now,
                },
            )

    def activate_sources(self, tenant_id: str, source_ids: list[str]) -> None:
        active = set(source_ids)
        with self._lock:
            for source_id in active:
                source = self.sources.get(source_id)
                if source is None or source.tenant_id != tenant_id or source.is_active:
                    continue
                self.sources[source_id] = _copy_model(
                    source,
                    update={"is_active": True, "updated_at": _now()},
                )

    def set_active_job_search_sources(self, tenant_id: str, active_source_ids: list[str]) -> None:
        active = set(active_source_ids)
        with self._lock:
            for source_id, source in list(self.sources.items()):
                if source.tenant_id != tenant_id:
                    continue
                should_be_active = (
                    "catalog-managed" in source.tags
                    and source_id in active
                )
                if source.is_active != should_be_active:
                    self.sources[source_id] = _copy_model(
                        source,
                        update={"is_active": should_be_active, "updated_at": _now()},
                    )

    def get_source(self, source_id: str) -> SourceRead:
        return self._get(self.sources, "source", source_id)

    def update_source(self, source_id: str, payload: SourceUpdate) -> SourceRead:
        with self._lock:
            source = self.get_source(source_id)
            if source.tenant_id != _current_tenant_id.get():
                raise NotFoundError("source", source_id)
            updated = _copy_model(
                source,
                update={**_model_updates(payload), "updated_at": _now()}
            )
            self.sources[source_id] = updated
            return updated

    def delete_source(self, source_id: str) -> None:
        with self._lock:
            source = self.get_source(source_id)
            if source.tenant_id != _current_tenant_id.get():
                raise NotFoundError("source", source_id)

            del self.sources[source_id]
            self.scrape_runs = {
                run_id: run
                for run_id, run in self.scrape_runs.items()
                if run.source_id != source_id
            }
            for job_id, job in list(self.jobs.items()):
                if job.source_id == source_id:
                    tags = list(dict.fromkeys([*job.tags, "source-deleted"]))
                    self.jobs[job_id] = _copy_model(
                        job,
                        update={"source_id": None, "tags": tags, "discovered_at": job.discovered_at},
                    )
            for run_id, run in list(self.job_search_runs.items()):
                if source_id in run.source_ids:
                    self.job_search_runs[run_id] = _copy_model(
                        run,
                        update={"source_ids": [item for item in run.source_ids if item != source_id]},
                    )

    def list_scrape_runs(self, tenant_id: str | None = None) -> list[ScrapeRunRead]:
        return self._list_for_tenant(self.scrape_runs, tenant_id)

    def create_job_search_run(
        self,
        *,
        country: str,
        city: str | None,
        region: str | None,
        locations: list[str],
        keywords: list[str],
        selected_sources: list[str],
        source_ids: list[str],
    ) -> JobSearchRunRead:
        now = _now()
        run = JobSearchRunRead(
            id=_new_id("job_search_run"),
            tenant_id=_current_tenant_id.get(),
            user_id=_current_user_id.get(),
            country=country,
            city=city,
            region=region,
            locations=locations,
            keywords=keywords,
            selected_sources=selected_sources,
            source_ids=source_ids,
            status=JobSearchRunStatus.running,
            jobs_found=0,
            current_source=None,
            started_at=now,
            finished_at=None,
        )
        with self._lock:
            self.job_search_runs[run.id] = run
            self.job_search_run_items[run.id] = set()
        return run

    def get_job_search_run(self, run_id: str) -> JobSearchRunRead:
        return self._get(self.job_search_runs, "job search run", run_id)

    def mark_job_search_source_running(self, run_id: str, source_name: str) -> JobSearchRunRead:
        with self._lock:
            run = self.get_job_search_run(run_id)
            updated = _copy_model(
                run,
                update={"status": JobSearchRunStatus.running, "current_source": source_name},
            )
            self.job_search_runs[run_id] = updated
            return updated

    def record_job_search_jobs(self, run_id: str, jobs: list[JobRead]) -> JobSearchRunRead:
        with self._lock:
            run = self.get_job_search_run(run_id)
            self.job_search_run_items.setdefault(run_id, set()).update(job.id for job in jobs)
            updated = _copy_model(
                run,
                update={"jobs_found": len(self.job_search_run_items[run_id])},
            )
            self.job_search_runs[run_id] = updated
            return updated

    def record_job_search_fetched(self, run_id: str, fetched: int) -> JobSearchRunRead:
        """Accumulate the pre-filter count across the sources of one run."""
        with self._lock:
            run = self.get_job_search_run(run_id)
            updated = _copy_model(
                run, update={"jobs_fetched": run.jobs_fetched + max(0, int(fetched))}
            )
            self.job_search_runs[run_id] = updated
            return updated

    def complete_job_search_run(self, run_id: str, errors: list[str] | None = None) -> JobSearchRunRead:
        with self._lock:
            run = self.get_job_search_run(run_id)
            status = JobSearchRunStatus.completed_with_errors if errors else JobSearchRunStatus.completed
            if not self.job_search_run_items.get(run_id) and errors:
                status = JobSearchRunStatus.failed
            updated = _copy_model(
                run,
                update={
                    "status": status,
                    "current_source": None,
                    "error_message": "; ".join(errors or []) or None,
                    "finished_at": _now(),
                    "jobs_found": len(self.job_search_run_items.get(run_id, set())),
                },
            )
            self.job_search_runs[run_id] = updated
            return updated

    def list_job_search_run_jobs(self, run_id: str) -> list[JobRead]:
        run = self.get_job_search_run(run_id)
        job_ids = self.job_search_run_items.get(run_id, set())
        jobs = [
            self.jobs[job_id]
            for job_id in job_ids
            if job_id in self.jobs and self.jobs[job_id].tenant_id == run.tenant_id
        ]
        return sorted(jobs, key=lambda job: job.discovered_at, reverse=True)

    def create_scrape_run(self, payload: ScrapeRunCreate) -> ScrapeRunRead:
        source = self.get_source(payload.source_id)
        now = _now()
        run = ScrapeRunRead(
            id=_new_id("run"),
            tenant_id=source.tenant_id,
            source_id=source.id,
            status=ScrapeRunStatus.running,
            jobs_discovered=0,
            started_at=now,
            finished_at=None,
        )
        with self._lock:
            self.scrape_runs[run.id] = run
            self.sources[source.id] = _copy_model(
                source,
                update={"last_run_at": now, "updated_at": now}
            )
        return run

    def complete_scrape_run(
        self,
        run_id: str,
        *,
        jobs_discovered: int,
        status: ScrapeRunStatus = ScrapeRunStatus.succeeded,
        error: str | None = None,
    ) -> ScrapeRunRead:
        with self._lock:
            run = self._get(self.scrape_runs, "scrape run", run_id)
            completed = _copy_model(
                run,
                update={
                    "status": status,
                    "jobs_discovered": jobs_discovered,
                    "error": error,
                    "finished_at": _now(),
                },
            )
            self.scrape_runs[run_id] = completed
            return completed

    def ingest_scraped_jobs(self, source_id: str, jobs: list[dict]) -> int:
        return len(self.ingest_scraped_jobs_detailed(source_id, jobs))

    def ingest_scraped_jobs_detailed(self, source_id: str, jobs: list[dict]) -> list[JobRead]:
        source = self.get_source(source_id)
        ingested: list[JobRead] = []
        seen_job_ids: set[str] = set()

        for item in jobs:
            title = _clean_text(item.get("title")) or "Untitled role"
            company = _clean_text(item.get("company")) or "Unknown company"
            location = _clean_text(item.get("location")) or "Remote"
            description = _clean_text(item.get("description")) or ""
            employment_type = _normalize_employment_type(
                item.get("employment_type"),
                title,
                description,
            )
            url = _clean_text(item.get("apply_url")) or _clean_text(item.get("source_url")) or str(source.url)

            existing = self._find_existing_job(source.tenant_id, url, title, company, location)
            if existing:
                if existing.id not in seen_job_ids:
                    ingested.append(existing)
                    seen_job_ids.add(existing.id)
                continue

            job = self.create_job(
                JobCreate(
                    source_id=source.id,
                    title=title[:180],
                    company=company[:180],
                    location=location[:180],
                    remote=_looks_remote(location, description),
                    employment_type=employment_type,
                    url=url,
                    description=description,
                    tags=_job_tags(source, item),
                ),
                tenant_id=source.tenant_id,
            )
            ingested.append(job)
            seen_job_ids.add(job.id)

        return self.score_jobs_for_current_profile(ingested)

    def _find_existing_job(
        self,
        tenant_id: str,
        url: str,
        title: str,
        company: str,
        location: str,
    ) -> JobRead | None:
        normalized_url = _normalize_url(url)
        fingerprint = _job_identity(title, company, location)
        with self._lock:
            for job in self.jobs.values():
                if job.tenant_id != tenant_id:
                    continue
                if _normalize_url(str(job.url)) == normalized_url:
                    return job
                # Identity matching is deliberately not scoped to one source.
                # Aggregators republish the same posting under their own URL, so
                # the same role reaches us from several sources with the same
                # title, company and location but different links — the URL
                # check above cannot collapse those. The tradeoff is that two
                # genuinely distinct openings with an identical title at the
                # same company and city merge into one; for a job seeker that
                # reads as one listing to click, which is the better failure.
                if _job_identity(job.title, job.company, job.location) == fingerprint:
                    return job
        return None

    def get_scrape_run(self, run_id: str) -> ScrapeRunRead:
        return self._get_for_current_tenant(self.scrape_runs, "scrape run", run_id)

    def list_jobs(
        self,
        tenant_id: str | None = None,
        query: str | None = None,
        source_id: str | None = None,
        remote: bool | None = None,
    ) -> list[JobRead]:
        jobs = self._list_for_tenant(self.jobs, tenant_id)
        if source_id is not None:
            jobs = [job for job in jobs if job.source_id == source_id]
        if remote is not None:
            jobs = [job for job in jobs if job.remote is remote]
        if query:
            normalized = query.lower()
            jobs = [
                job
                for job in jobs
                if normalized in " ".join([job.title, job.company, job.description]).lower()
            ]
        return sorted(jobs, key=lambda job: job.discovered_at, reverse=True)

    def create_job(self, payload: JobCreate, tenant_id: str | None = None) -> JobRead:
        if payload.source_id:
            source = self.get_source(payload.source_id)
            tenant_id = source.tenant_id
        now = _now()
        job = JobRead(
            id=_new_id("job"),
            tenant_id=tenant_id or _current_tenant_id.get(),
            source_id=payload.source_id,
            title=payload.title,
            company=payload.company,
            location=payload.location,
            remote=payload.remote,
            employment_type=payload.employment_type,
            url=payload.url,
            description=payload.description,
            salary_min=payload.salary_min,
            salary_max=payload.salary_max,
            currency=payload.currency.upper(),
            tags=payload.tags,
            posted_at=payload.posted_at,
            discovered_at=now,
            status=JobStatus.active,
        )
        with self._lock:
            self.jobs[job.id] = job
            if job.source_id:
                source = self.get_source(job.source_id)
                self.sources[job.source_id] = _copy_model(
                    source,
                    update={
                        "total_jobs_discovered": source.total_jobs_discovered + 1,
                        "updated_at": now,
                    }
                )
        return job

    def get_job(self, job_id: str) -> JobRead:
        return self._get_for_current_tenant(self.jobs, "job", job_id)

    def list_bookmarks(self, tenant_id: str | None = None) -> list[BookmarkRead]:
        return self._list_for_tenant(self.bookmarks, tenant_id)

    def create_bookmark(self, payload: BookmarkCreate) -> BookmarkRead:
        job = self.get_job(payload.job_id)
        with self._lock:
            for bookmark in self.bookmarks.values():
                if bookmark.tenant_id == job.tenant_id and bookmark.job_id == job.id:
                    return bookmark

            bookmark = BookmarkRead(
                id=_new_id("bookmark"),
                tenant_id=job.tenant_id,
                job_id=job.id,
                notes=payload.notes,
                created_at=_now(),
            )
            self.bookmarks[bookmark.id] = bookmark
            return bookmark

    def delete_bookmark(self, bookmark_id: str) -> None:
        with self._lock:
            self._get_for_current_tenant(self.bookmarks, "bookmark", bookmark_id)
            del self.bookmarks[bookmark_id]

    def list_saved_searches(
        self, tenant_id: str | None = None
    ) -> list[SavedSearchRead]:
        return self._list_for_tenant(self.saved_searches, tenant_id)

    def create_saved_search(self, payload: SavedSearchCreate) -> SavedSearchRead:
        now = _now()
        saved_search = SavedSearchRead(
            id=_new_id("search"),
            tenant_id=_current_tenant_id.get(),
            name=payload.name,
            query=payload.query,
            filters=payload.filters,
            alert_enabled=payload.alert_enabled,
            alert_frequency=payload.alert_frequency,
            matched_jobs=self._count_matching_jobs(payload.query),
            last_run_at=now,
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self.saved_searches[saved_search.id] = saved_search
        return saved_search

    def get_saved_search(self, search_id: str) -> SavedSearchRead:
        return self._get_for_current_tenant(
            self.saved_searches,
            "saved search",
            search_id,
        )

    def update_saved_search(
        self, search_id: str, payload: SavedSearchUpdate
    ) -> SavedSearchRead:
        with self._lock:
            saved_search = self.get_saved_search(search_id)
            updates = _model_updates(payload)
            query = updates.get("query", saved_search.query)
            updated = _copy_model(
                saved_search,
                update={
                    **updates,
                    "matched_jobs": self._count_matching_jobs(query),
                    "last_run_at": _now(),
                    "updated_at": _now(),
                }
            )
            self.saved_searches[search_id] = updated
            return updated

    def delete_saved_search(self, search_id: str) -> None:
        with self._lock:
            self._get_for_current_tenant(
                self.saved_searches,
                "saved search",
                search_id,
            )
            del self.saved_searches[search_id]

    def list_applications(
        self, tenant_id: str | None = None, stage: ApplicationStage | None = None
    ) -> list[ApplicationRead]:
        applications = self._list_for_tenant(self.applications, tenant_id)
        if stage:
            applications = [app for app in applications if app.stage == stage]
        return sorted(applications, key=lambda app: app.updated_at, reverse=True)

    def create_application(self, payload: ApplicationCreate) -> ApplicationRead:
        job = self.get_job(payload.job_id)
        if payload.resume_id:
            self.get_resume(payload.resume_id)
        now = _now()
        with self._lock:
            for existing in self.applications.values():
                if existing.tenant_id == job.tenant_id and existing.job_id == job.id:
                    updated = _copy_model(
                        existing,
                        update={
                            "stage": payload.stage,
                            "notes": payload.notes if payload.notes is not None else existing.notes,
                            "resume_id": payload.resume_id or existing.resume_id,
                            "applied_at": payload.applied_at
                            or existing.applied_at
                            or (now if payload.stage == ApplicationStage.applied else None),
                            "updated_at": now,
                        },
                    )
                    self.applications[existing.id] = updated
                    return updated

            application = ApplicationRead(
                id=_new_id("application"),
                tenant_id=job.tenant_id,
                job_id=job.id,
                stage=payload.stage,
                notes=payload.notes,
                resume_id=payload.resume_id,
                applied_at=payload.applied_at or (now if payload.stage == ApplicationStage.applied else None),
                created_at=now,
                updated_at=now,
            )
            self.applications[application.id] = application
        return application

    def get_application(self, application_id: str) -> ApplicationRead:
        return self._get_for_current_tenant(
            self.applications,
            "application",
            application_id,
        )

    def update_application(
        self, application_id: str, payload: ApplicationUpdate
    ) -> ApplicationRead:
        if payload.resume_id:
            self.get_resume(payload.resume_id)
        with self._lock:
            application = self.get_application(application_id)
            updates = _model_updates(payload)
            if (
                updates.get("stage") == ApplicationStage.applied
                and updates.get("applied_at") is None
                and application.applied_at is None
            ):
                updates["applied_at"] = _now()
            updated = _copy_model(
                application,
                update={**updates, "updated_at": _now()}
            )
            self.applications[application_id] = updated
            return updated

    def delete_application(self, application_id: str) -> None:
        with self._lock:
            self._get_for_current_tenant(
                self.applications,
                "application",
                application_id,
            )
            del self.applications[application_id]

    def get_kanban_board(self, tenant_id: str | None = None) -> KanbanBoard:
        tenant = tenant_id or _current_tenant_id.get()
        applications = self.list_applications(tenant_id=tenant)
        columns = [
            KanbanColumn(
                stage=stage,
                count=sum(1 for app in applications if app.stage == stage),
                applications=[app for app in applications if app.stage == stage],
            )
            for stage in ApplicationStage
        ]
        return KanbanBoard(tenant_id=tenant, columns=columns)

    def list_resumes(self, tenant_id: str | None = None) -> list[ResumeMetadataRead]:
        return self._list_for_tenant(self.resumes, tenant_id)

    def create_resume(self, payload: ResumeMetadataCreate) -> ResumeMetadataRead:
        now = _now()
        resume = ResumeMetadataRead(
            id=_new_id("resume"),
            tenant_id=_current_tenant_id.get(),
            label=payload.label,
            file_name=payload.file_name,
            content_type=payload.content_type,
            size_bytes=payload.size_bytes,
            is_default=payload.is_default,
            object_key=payload.object_key,
            extracted_text=payload.extracted_text,
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            if resume.is_default:
                self._clear_default_resumes(resume.tenant_id)
            self.resumes[resume.id] = resume
        return resume

    def get_resume(self, resume_id: str) -> ResumeMetadataRead:
        return self._get_for_current_tenant(self.resumes, "resume", resume_id)

    def update_resume(
        self, resume_id: str, payload: ResumeMetadataUpdate
    ) -> ResumeMetadataRead:
        with self._lock:
            resume = self.get_resume(resume_id)
            if resume.tenant_id != _current_tenant_id.get():
                raise NotFoundError("resume", resume_id)
            updates = _model_updates(payload)
            if updates.get("is_default"):
                self._clear_default_resumes(resume.tenant_id)
            updated = _copy_model(resume, update={**updates, "updated_at": _now()})
            self.resumes[resume_id] = updated
            return updated

    def delete_resume(self, resume_id: str) -> None:
        with self._lock:
            resume = self.get_resume(resume_id)
            if resume.tenant_id != _current_tenant_id.get():
                raise NotFoundError("resume", resume_id)
            was_default = resume.is_default
            del self.resumes[resume_id]

            for application_id, application in list(self.applications.items()):
                if application.resume_id == resume_id:
                    self.applications[application_id] = _copy_model(
                        application,
                        update={"resume_id": None, "updated_at": _now()},
                    )

            if was_default:
                remaining = sorted(
                    [
                        item
                        for item in self.resumes.values()
                        if item.tenant_id == resume.tenant_id
                    ],
                    key=lambda item: item.updated_at,
                    reverse=True,
                )
                if remaining:
                    replacement = remaining[0]
                    self.resumes[replacement.id] = _copy_model(
                        replacement,
                        update={"is_default": True, "updated_at": _now()},
                    )

    def analyze_resume(
        self,
        payload: ResumeAnalyzeRequest,
        analysis: ResumeAnalysisRead | None = None,
    ) -> ResumeAnalyzeResponse:
        if payload.resume_id:
            resume = self.get_resume(payload.resume_id)
            if resume.tenant_id != _current_tenant_id.get():
                raise NotFoundError("resume", payload.resume_id)
            updates = {
                "label": payload.label,
                "file_name": payload.file_name,
                "content_type": payload.content_type,
                "size_bytes": payload.size_bytes,
                "is_default": payload.is_default,
                "extracted_text": payload.text,
                "updated_at": _now(),
            }
            if payload.object_key is not None:
                updates["object_key"] = payload.object_key
            resume = _copy_model(resume, update=updates)
            if payload.is_default:
                self._clear_default_resumes(resume.tenant_id)
            self.resumes[resume.id] = resume
        else:
            resume = self.create_resume(
                ResumeMetadataCreate(
                    label=payload.label,
                    file_name=payload.file_name,
                    content_type=payload.content_type,
                    size_bytes=payload.size_bytes,
                    is_default=payload.is_default,
                    object_key=payload.object_key,
                    extracted_text=payload.text,
                )
            )

        if analysis is None:
            raise RuntimeError("AI resume analysis is required before saving a CV analysis.")

        final_analysis = analysis
        resume = _copy_model(
            resume,
            update={"analysis": final_analysis, "updated_at": _now()}
        )
        self.resumes[resume.id] = resume
        self._apply_resume_analysis_to_profile(final_analysis)
        return ResumeAnalyzeResponse(resume=resume, analysis=final_analysis)

    def _apply_resume_analysis_to_profile(self, analysis: ResumeAnalysisRead) -> None:
        user_id = _current_user_id.get()
        tenant_id = _current_tenant_id.get()
        now = _now()
        with self._lock:
            preferences = self.preferences_by_user.get(user_id)
            if preferences:
                updates = {"updated_at": now}
                if not preferences.target_titles and analysis.target_titles:
                    updates["target_titles"] = analysis.target_titles[:6]
                if not preferences.skills and analysis.skills:
                    updates["skills"] = analysis.skills[:24]
                if preferences.seniority in {"", "mid_senior", None} and analysis.seniority:
                    updates["seniority"] = analysis.seniority
                if len(updates) > 1:
                    self.preferences_by_user[user_id] = _copy_model(preferences, update=updates)

            profile = self.profiles.get(user_id)
            if profile:
                profile_updates = {}
                if not profile.current_title and analysis.target_titles:
                    profile_updates["current_title"] = analysis.target_titles[0]
                if profile.years_experience is None and analysis.years_experience is not None:
                    profile_updates["years_experience"] = analysis.years_experience
                if profile_updates:
                    self.profiles[user_id] = _with_platform_permissions(
                        _copy_model(profile, update=profile_updates)
                    )

            if user_id == self.profile.id and user_id in self.preferences_by_user:
                self.preferences = self.preferences_by_user[user_id]
            if tenant_id == self.default_tenant_id and user_id in self.profiles:
                self.profile = self.profiles[user_id]

    def score_job(self, payload: AIScoreRequest) -> AIScoreRead:
        job_text = " ".join(
            part
            for part in [payload.job_title or "", payload.job_description or ""]
            if part
        )
        if payload.job_id:
            job = self.get_job(payload.job_id)
            job_text = " ".join([job.title, job.company, job.description])
        if payload.resume_id:
            self.get_resume(payload.resume_id)

        job_keywords = _keywords(job_text)
        resume_keywords = _keywords(payload.resume_text or "")
        if not resume_keywords:
            resume_keywords = {"fastapi", "python", "automation", "analytics", "sales"}

        matched = sorted(job_keywords & resume_keywords)[:8]
        missing = sorted(job_keywords - resume_keywords)[:8]
        coverage = len(matched) / max(len(job_keywords), 1)
        score = round(min(0.98, max(0.35, 0.52 + coverage * 0.42)), 2)
        verdict = "strong" if score >= 0.75 else "promising" if score >= 0.6 else "needs_review"
        return AIScoreRead(
            score=score,
            verdict=verdict,
            matched_keywords=matched,
            missing_keywords=missing,
            explanation="Keyword overlap score based on the resume text and job description.",
        )

    def score_jobs_for_current_profile(
        self,
        jobs: list[JobRead],
        cv_profile_id: str | None = None,
    ) -> list[JobRead]:
        resume = self._default_resume(cv_profile_id)
        preferences = self.get_preferences()
        profile = self.get_me()
        scored_jobs: list[JobRead] = []
        with self._lock:
            for job in jobs:
                score = _compatibility_score(job, resume, preferences, profile)
                if score is None:
                    scored_jobs.append(job)
                    continue
                updated = _copy_model(job, update={"ai_score": score})
                self.jobs[job.id] = updated
                scored_jobs.append(updated)
        return scored_jobs

    def _default_resume(self, cv_profile_id: str | None = None) -> ResumeMetadataRead | None:
        tenant_id = _current_tenant_id.get()
        if cv_profile_id:
            resume = self.resumes.get(cv_profile_id)
            if resume and resume.tenant_id == tenant_id:
                return resume
        resumes = [resume for resume in self.resumes.values() if resume.tenant_id == tenant_id]
        return (
            next((resume for resume in resumes if resume.is_default and resume.analysis), None)
            or next((resume for resume in resumes if resume.analysis), None)
            or next((resume for resume in resumes if resume.is_default), None)
            or (resumes[0] if resumes else None)
        )

    def get_analytics_overview(self, tenant_id: str | None = None) -> AnalyticsOverview:
        tenant = tenant_id or _current_tenant_id.get()
        jobs = self._list_for_tenant(self.jobs, tenant)
        sources = self._list_for_tenant(self.sources, tenant)
        runs = self._list_for_tenant(self.scrape_runs, tenant)
        bookmarks = self._list_for_tenant(self.bookmarks, tenant)
        saved_searches = self._list_for_tenant(self.saved_searches, tenant)
        applications = self._list_for_tenant(self.applications, tenant)
        week_ago = _now() - timedelta(days=7)
        applications_by_stage = {
            stage: sum(1 for app in applications if app.stage == stage)
            for stage in ApplicationStage
        }
        return AnalyticsOverview(
            tenant_id=tenant,
            total_jobs=len(jobs),
            total_sources=len(sources),
            total_scrape_runs=len(runs),
            total_bookmarks=len(bookmarks),
            total_saved_searches=len(saved_searches),
            total_applications=len(applications),
            jobs_discovered_7d=sum(1 for job in jobs if job.discovered_at >= week_ago),
            saved_search_alerts=sum(1 for item in saved_searches if item.alert_enabled),
            applications_by_stage=applications_by_stage,
        )

    def _seed(self) -> None:
        now = _now()
        tenant = TenantRead(
            id=self.default_tenant_id,
            name="Demo Workspace",
            plan="starter",
            status="trialing",
            created_at=now - timedelta(days=5),
            updated_at=now,
        )
        self.tenants[tenant.id] = tenant

        source = self.create_source(
            SourceCreate(
                name="Remote OK",
                type="job_board",
                url="https://remoteok.com",
                tags=["remote", "tech"],
            ),
            tenant_id=tenant.id,
        )
        run = ScrapeRunRead(
            id=_new_id("run"),
            tenant_id=tenant.id,
            source_id=source.id,
            status=ScrapeRunStatus.succeeded,
            jobs_discovered=2,
            started_at=now - timedelta(hours=2),
            finished_at=now - timedelta(hours=1, minutes=56),
        )
        self.scrape_runs[run.id] = run

        first_job = self.create_job(
            JobCreate(
                source_id=source.id,
                title="Backend Platform Engineer",
                company="Acme Talent",
                location="Remote - US",
                remote=True,
                url="https://example.com/jobs/backend-platform-engineer",
                description="Build FastAPI services, data pipelines, and analytics for hiring teams.",
                salary_min=140000,
                salary_max=180000,
                tags=["python", "fastapi", "platform"],
                posted_at=now - timedelta(days=1),
            )
        )
        second_job = self.create_job(
            JobCreate(
                source_id=source.id,
                title="Revenue Operations Analyst",
                company="Northstar CRM",
                location="New York, NY",
                remote=False,
                url="https://example.com/jobs/revops-analyst",
                description="Own CRM reporting, sales analytics, and workflow automation.",
                salary_min=95000,
                salary_max=125000,
                tags=["analytics", "crm", "automation"],
                posted_at=now - timedelta(days=2),
            )
        )
        resume = self.create_resume(
            ResumeMetadataCreate(
                label="Default backend resume",
                file_name="backend-resume.pdf",
                size_bytes=182_044,
                is_default=True,
                extracted_text="Python FastAPI SQL automation analytics platform engineer",
            )
        )
        self.create_bookmark(BookmarkCreate(job_id=first_job.id, notes="High fit"))
        self.create_saved_search(
            SavedSearchCreate(
                name="FastAPI backend roles",
                query="FastAPI",
                filters={"remote": True, "salary_min": 120000},
                alert_enabled=True,
            )
        )
        self.create_application(
            ApplicationCreate(
                job_id=first_job.id,
                stage=ApplicationStage.applied,
                resume_id=resume.id,
                applied_at=now - timedelta(hours=8),
                notes="Submitted through company careers page.",
            )
        )
        self.create_application(
            ApplicationCreate(
                job_id=second_job.id,
                stage=ApplicationStage.interview,
                resume_id=resume.id,
                applied_at=now - timedelta(days=1, hours=4),
                notes="Recruiter screen completed. Preparing for panel interview.",
            )
        )
        self.sources[source.id] = _copy_model(
            self.sources[source.id],
            update={
                "last_run_at": run.finished_at,
                "total_jobs_discovered": run.jobs_discovered,
                "updated_at": now,
            }
        )

    def _clear_default_resumes(self, tenant_id: str) -> None:
        for resume_id, resume in list(self.resumes.items()):
            if resume.tenant_id == tenant_id and resume.is_default:
                self.resumes[resume_id] = _copy_model(
                    resume,
                    update={"is_default": False, "updated_at": _now()}
                )

    def _count_matching_jobs(self, query: str) -> int:
        if not query:
            return len(self.jobs)
        normalized = query.lower()
        return sum(
            1
            for job in self.jobs.values()
            if normalized in " ".join([job.title, job.company, job.description]).lower()
        )

    def _get(self, collection: dict[str, object], resource: str, resource_id: str):
        try:
            return collection[resource_id]
        except KeyError as exc:
            raise NotFoundError(resource, resource_id) from exc

    def _get_for_current_tenant(
        self,
        collection: dict[str, object],
        resource: str,
        resource_id: str,
    ):
        item = self._get(collection, resource, resource_id)
        if getattr(item, "tenant_id", None) != _current_tenant_id.get():
            raise NotFoundError(resource, resource_id)
        return item

    def _list_for_tenant(self, collection: dict[str, object], tenant_id: str | None):
        items = list(collection.values())
        tenant = tenant_id or _current_tenant_id.get()
        return [item for item in items if getattr(item, "tenant_id", None) == tenant]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def set_request_context(user_id: str, tenant_id: str):
    user_token = _current_user_id.set(user_id)
    tenant_token = _current_tenant_id.set(tenant_id)
    return user_token, tenant_token


def reset_request_context(tokens) -> None:
    user_token, tenant_token = tokens
    _current_user_id.reset(user_token)
    _current_tenant_id.reset(tenant_token)


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


def _stable_id(prefix: str, value: str) -> str:
    digest = uuid5(NAMESPACE_URL, value.strip().lower()).hex[:12]
    return f"{prefix}_{digest}"


def _model_updates(model: object) -> dict:
    if hasattr(model, "model_dump"):
        return model.model_dump(exclude_unset=True)  # type: ignore[attr-defined]
    return model.dict(exclude_unset=True)  # type: ignore[attr-defined]


def _copy_model(model: object, update: dict):
    if hasattr(model, "model_copy"):
        return model.model_copy(update=update)  # type: ignore[attr-defined]
    return model.copy(update=update)  # type: ignore[attr-defined]


def _dump_collection(collection: dict[str, object]) -> dict[str, dict]:
    dumped: dict[str, dict] = {}
    for key, value in collection.items():
        if hasattr(value, "model_dump"):
            dumped[key] = value.model_dump(mode="json")  # type: ignore[attr-defined]
        else:
            dumped[key] = value.dict()  # type: ignore[attr-defined]
    return dumped


def _load_collection(payload: dict | None, model_cls) -> dict:
    if not payload:
        return {}
    return {key: model_cls.model_validate(value) for key, value in payload.items()}


def _platform_admin_emails() -> set[str]:
    emails = {
        email.strip().lower()
        for email in settings.platform_admin_emails.split(",")
        if email.strip()
    }
    if settings.platform_owner_email.strip():
        emails.add(settings.platform_owner_email.strip().lower())
    return emails


def _with_platform_permissions(profile: UserProfile) -> UserProfile:
    permissions = [item for item in profile.permissions if item != "platform:admin"]
    if profile.email.lower() in _platform_admin_emails():
        permissions.append("platform:admin")
    return _copy_model(profile, update={"permissions": permissions})


def _clean_text(value: object) -> str | None:
    if value is None:
        return None
    cleaned = " ".join(str(value).split())
    return cleaned or None


TRACKING_QUERY_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "ref",
    "source",
    "gh_src",
    "lever-source",
}


def _normalize_url(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        return ""
    try:
        parts = urlsplit(stripped)
    except ValueError:
        return stripped.lower().rstrip("/")
    query = urlencode(
        [
            (key, param_value)
            for key, param_value in parse_qsl(parts.query, keep_blank_values=True)
            if key.lower() not in TRACKING_QUERY_PARAMS
        ],
        doseq=True,
    )
    normalized = urlunsplit(
        (
            parts.scheme.lower(),
            parts.netloc.lower(),
            parts.path.rstrip("/"),
            query,
            "",
        )
    )
    return normalized.lower().rstrip("/")


def _job_identity(title: str, company: str, location: str) -> str:
    return "|".join(
        [
            _clean_text(title.lower()) or "",
            _clean_text(company.lower()) or "",
            _clean_text(location.lower()) or "",
        ]
    )


def _looks_remote(location: str, description: str) -> bool:
    text = f"{location} {description}".lower()
    return any(token in text for token in ["remote", "work from home", "anywhere", "hybrid"])


def _job_tags(source: SourceRead, item: dict) -> list[str]:
    tags = [tag for tag in source.tags if tag]
    source_type = _clean_text(item.get("source_type"))
    if source_type:
        tags.append(source_type.replace("_", " "))
    employment_type = _normalize_employment_type(
        item.get("employment_type"),
        item.get("title"),
        item.get("description"),
    )
    if employment_type != "unspecified":
        tags.append(f"employment-type:{employment_type}")
    return list(dict.fromkeys(tags))[:10]


EMPLOYMENT_TYPE_MARKERS = (
    ("apprenticeship", ("alternance", "apprentissage", "apprenti", "apprentice", "apprenticeship", "work study")),
    ("internship", ("stage", "stagiaire", "internship", "intern")),
    ("freelance", ("freelance", "indépendant", "independant", "self employed")),
    ("fixed_term", ("cdd", "fixed term", "durée déterminée", "duree determinee")),
    ("temporary", ("intérim", "interim", "temporary", "temp contract")),
    ("permanent", ("cdi", "permanent", "durée indéterminée", "duree indeterminee")),
    ("part_time", ("temps partiel", "part time")),
    ("full_time", ("temps plein", "full time")),
    ("contract", ("contractor", "contract", "mission")),
    ("volunteer", ("bénévole", "benevole", "bénévolat", "benevolat", "volunteer")),
)


def _normalize_employment_type(
    explicit_value: object,
    title: object,
    description: object,
) -> str:
    searchable = " ".join(
        str(value)
        for value in (explicit_value, title, description)
        if value
    ).casefold()
    normalized = (
        searchable.replace("-", " ")
        .replace("/", " ")
        .replace("’", "'")
    )
    for employment_type, markers in EMPLOYMENT_TYPE_MARKERS:
        if any(_contains_term(normalized, marker) for marker in markers):
            return employment_type
    return "unspecified"


def _contains_term(text: str, marker: str) -> bool:
    import re

    return bool(re.search(rf"(?<!\w){re.escape(marker)}(?!\w)", text))


def _keywords(text: str) -> set[str]:
    tokens = set()
    for raw_token in text.lower().replace("/", " ").replace("-", " ").split():
        token = "".join(character for character in raw_token if character.isalnum())
        if len(token) >= 4:
            tokens.add(token)
    return tokens


def _compatibility_score(
    job: JobRead,
    resume: ResumeMetadataRead | None,
    preferences: JobSearchPreferences,
    profile: UserProfile,
) -> float | None:
    has_resume = bool(resume and (resume.extracted_text or resume.analysis))
    has_preferences = bool(
        preferences.skills
        or preferences.target_titles
        or preferences.target_locations
        or preferences.industries
        or profile.current_title
        or profile.location
    )
    if not has_resume and not has_preferences:
        return None

    analysis = resume.analysis if resume else None
    job_text = " ".join([job.title, job.company, job.location, job.description, " ".join(job.tags)]).lower()
    job_keywords = _keywords(job_text)
    resume_text = " ".join(
        [
            resume.extracted_text if resume else "",
            analysis.summary if analysis else "",
            " ".join(analysis.strengths if analysis else []),
        ]
    )
    resume_keywords = _keywords(resume_text)

    skill_terms = _unique_terms([*(analysis.skills if analysis else []), *preferences.skills])
    title_terms = _unique_terms(
        [
            *(analysis.target_titles if analysis else []),
            *preferences.target_titles,
            profile.current_title or "",
        ]
    )
    location_terms = _unique_terms([*preferences.target_locations, profile.location or ""])
    language_terms = _unique_terms(profile.languages)
    industry_terms = _unique_terms(preferences.industries)

    skill_score = _coverage_score(skill_terms, job_text, job_keywords)
    if not skill_terms and resume_keywords:
        skill_score = min(1.0, len(job_keywords & resume_keywords) / max(8, min(len(resume_keywords), 24)))

    title_score = _coverage_score(title_terms, job_text, job_keywords)
    seniority_score = _seniority_score(job_text, preferences.seniority, analysis.seniority if analysis else None)
    location_score = _location_score(job, preferences.remote_preference, location_terms)
    language_score = _coverage_score(language_terms, job_text, job_keywords) if language_terms else 0.7
    industry_score = _coverage_score(industry_terms, job_text, job_keywords) if industry_terms else 0.5
    contract_score = _contract_score(job_text)

    weighted = (
        skill_score * 0.40
        + title_score * 0.20
        + seniority_score * 0.15
        + location_score * 0.10
        + language_score * 0.05
        + industry_score * 0.05
        + contract_score * 0.05
    )
    return round(max(0.15, min(0.98, weighted)), 2)


def _coverage_score(terms: list[str], text: str, keywords: set[str]) -> float:
    if not terms:
        return 0.0
    hits = sum(1 for term in terms if _contains_phrase(text, keywords, term))
    return min(1.0, hits / max(1, min(len(terms), 8)))


def _contains_phrase(text: str, keywords: set[str], phrase: str) -> bool:
    normalized = " ".join(phrase.lower().replace("/", " ").replace("-", " ").split())
    if not normalized:
        return False
    if normalized in text:
        return True
    tokens = _keywords(normalized)
    return bool(tokens) and tokens.issubset(keywords)


def _unique_terms(values: list[str]) -> list[str]:
    seen = set()
    terms = []
    for value in values:
        cleaned = _clean_text(value)
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            terms.append(cleaned)
    return terms


def _seniority_score(job_text: str, preferred: str | None, resume_seniority: str | None) -> float:
    seniority = " ".join([preferred or "", resume_seniority or ""]).lower()
    if not seniority.strip():
        return 0.6
    senior_tokens = {"senior", "staff", "principal", "lead", "manager", "head"}
    junior_tokens = {"junior", "graduate", "entry", "intern", "trainee"}
    if any(token in seniority for token in senior_tokens):
        return 1.0 if any(token in job_text for token in senior_tokens) else 0.65
    if any(token in seniority for token in junior_tokens):
        return 1.0 if any(token in job_text for token in junior_tokens) else 0.55
    if not any(token in job_text for token in senior_tokens | junior_tokens):
        return 0.85
    return 0.7


def _location_score(job: JobRead, remote_preference: str, location_terms: list[str]) -> float:
    preference = remote_preference.lower()
    job_location = job.location.lower()
    if job.remote and "remote" in preference:
        return 1.0
    if location_terms and any(term.lower() in job_location for term in location_terms):
        return 1.0
    if job.remote and preference in {"hybrid_or_remote", "remote"}:
        return 0.9
    if any(token in job_location for token in ["remote", "hybrid"]):
        return 0.75
    return 0.45


def _contract_score(job_text: str) -> float:
    if any(token in job_text for token in ["full time", "full-time", "permanent", "cdi"]):
        return 1.0
    if any(token in job_text for token in ["contract", "freelance", "internship", "intern"]):
        return 0.7
    return 0.55


def _analyze_resume_text(text: str) -> ResumeAnalysisRead:
    keywords = _keywords(text)
    skill_vocabulary = {
        "python",
        "typescript",
        "react",
        "fastapi",
        "sql",
        "postgresql",
        "aws",
        "docker",
        "kubernetes",
        "analytics",
        "automation",
        "scraping",
        "crm",
        "salesforce",
        "leadership",
        "machinelearning",
        "ai",
    }
    skills = sorted(skill for skill in skill_vocabulary if skill in keywords)
    seniority = "senior" if {"lead", "senior", "architect", "principal"} & keywords else "mid"
    target_titles = []
    if {"python", "fastapi", "postgresql", "docker"} & keywords:
        target_titles.append("Backend Engineer")
    if {"react", "typescript"} & keywords:
        target_titles.append("Frontend Engineer")
    if {"analytics", "crm", "salesforce"} & keywords:
        target_titles.append("Revenue Operations Analyst")
    if {"scraping", "automation", "ai"} & keywords:
        target_titles.append("Automation Engineer")

    return ResumeAnalysisRead(
        summary=text[:500],
        overall_score=64,
        scorecard=[
            {
                "dimension": "Impact and metrics",
                "score": 58,
                "rationale": "Local analyzer found limited evidence of quantified achievements.",
            },
            {
                "dimension": "ATS keyword coverage",
                "score": min(100, 50 + len(skills) * 5),
                "rationale": f"Detected {len(skills)} searchable skills in the CV text.",
            },
            {
                "dimension": "Role clarity",
                "score": 68 if target_titles else 52,
                "rationale": "Target role signals are inferred from explicit CV keywords.",
            },
        ],
        suggestions=[
            {
                "title": "Add measurable achievements",
                "impact": "high",
                "why": "Metrics help recruiters quickly understand scope and impact.",
                "example_rewrite": "Improved workflow speed by 25% by automating weekly reporting.",
                "copy_prompt": "Rewrite my CV bullets with measurable outcomes without inventing facts.",
            },
            {
                "title": "Mirror target job keywords",
                "impact": "medium",
                "why": "Clear role keywords improve filtering and matching quality.",
                "example_rewrite": None,
                "copy_prompt": "Suggest honest ATS keywords to add based on my target roles and current CV.",
            },
        ],
        skills=skills,
        seniority=seniority,
        years_experience=None,
        target_titles=target_titles or ["Generalist Operator"],
        strengths=[
            "Clear technical keyword coverage",
            "Good fit for roles matching the extracted skills",
        ],
        gaps=[
            "Add measurable impact metrics",
            "Add target role keywords if they are missing from the CV",
        ],
        recommended_searches=[
            f"{title} remote" for title in (target_titles or ["job search"])
        ],
        provider="local",
        model=None,
        analyzed_at=_now(),
    )
