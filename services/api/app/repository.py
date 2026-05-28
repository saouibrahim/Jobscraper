from datetime import datetime, timedelta, timezone
from threading import RLock
from uuid import uuid4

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
    BillingCheckoutRead,
    BillingCheckoutRequest,
    BookmarkCreate,
    BookmarkRead,
    JobCreate,
    JobRead,
    JobSearchPreferences,
    JobSearchPreferencesUpdate,
    JobStatus,
    KanbanBoard,
    KanbanColumn,
    ResumeAnalysisRead,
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
    SourceRead,
    SourceUpdate,
    TenantCreate,
    TenantRead,
    TenantStatus,
    TenantUpdate,
    UserProfile,
    UserProfileUpdate,
)


class NotFoundError(Exception):
    def __init__(self, resource: str, resource_id: str) -> None:
        self.resource = resource
        self.resource_id = resource_id
        super().__init__(f"{resource} '{resource_id}' was not found")


class InMemoryRepository:
    """Small thread-safe repository for the MVP until persistence lands."""

    def __init__(self) -> None:
        self._lock = RLock()
        self.tenants: dict[str, TenantRead] = {}
        self.sources: dict[str, SourceRead] = {}
        self.scrape_runs: dict[str, ScrapeRunRead] = {}
        self.jobs: dict[str, JobRead] = {}
        self.bookmarks: dict[str, BookmarkRead] = {}
        self.saved_searches: dict[str, SavedSearchRead] = {}
        self.applications: dict[str, ApplicationRead] = {}
        self.resumes: dict[str, ResumeMetadataRead] = {}
        self.default_tenant_id = "tenant_demo"
        self.profile = UserProfile(
            id="user_demo",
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
        self.preferences = JobSearchPreferences(
            tenant_id=self.default_tenant_id,
            user_id=self.profile.id,
            target_titles=["Backend Engineer", "Platform Engineer"],
            target_locations=["Remote", "Paris", "New York"],
            remote_preference="remote",
            seniority="mid_senior",
            salary_min=100000,
            salary_currency="USD",
            industries=["SaaS", "AI", "Developer tools"],
            skills=["Python", "FastAPI", "TypeScript", "SQL"],
            excluded_keywords=["unpaid", "commission only"],
            visa_sponsorship_required=False,
            updated_at=_now(),
        )
        self._seed()

    def get_me(self) -> UserProfile:
        return self.profile

    def create_auth_session(self, payload: AuthSessionCreate) -> AuthSessionRead:
        profile = self.update_profile(
            UserProfileUpdate(name=payload.name, email=payload.email)
        )
        return AuthSessionRead(
            access_token=f"demo_{uuid4().hex}",
            user=profile,
            message="Demo session created. Replace this with Clerk/Auth0 JWT validation before production.",
        )

    def update_profile(self, payload: UserProfileUpdate) -> UserProfile:
        with self._lock:
            self.profile = _copy_model(
                self.profile, update=_model_updates(payload)
            )
            return self.profile

    def get_preferences(self) -> JobSearchPreferences:
        return self.preferences

    def update_preferences(
        self, payload: JobSearchPreferencesUpdate
    ) -> JobSearchPreferences:
        updates = _model_updates(payload)
        if "salary_currency" in updates and updates["salary_currency"]:
            updates["salary_currency"] = updates["salary_currency"].upper()
        with self._lock:
            self.preferences = _copy_model(
                self.preferences,
                update={**updates, "updated_at": _now()}
            )
            return self.preferences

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

    def list_sources(self, tenant_id: str | None = None) -> list[SourceRead]:
        return self._list_for_tenant(self.sources, tenant_id)

    def create_source(
        self, payload: SourceCreate, tenant_id: str | None = None
    ) -> SourceRead:
        now = _now()
        source = SourceRead(
            id=_new_id("source"),
            tenant_id=tenant_id or self.default_tenant_id,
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

    def get_source(self, source_id: str) -> SourceRead:
        return self._get(self.sources, "source", source_id)

    def update_source(self, source_id: str, payload: SourceUpdate) -> SourceRead:
        with self._lock:
            source = self.get_source(source_id)
            updated = _copy_model(
                source,
                update={**_model_updates(payload), "updated_at": _now()}
            )
            self.sources[source_id] = updated
            return updated

    def list_scrape_runs(self, tenant_id: str | None = None) -> list[ScrapeRunRead]:
        return self._list_for_tenant(self.scrape_runs, tenant_id)

    def create_scrape_run(self, payload: ScrapeRunCreate) -> ScrapeRunRead:
        source = self.get_source(payload.source_id)
        now = _now()
        run = ScrapeRunRead(
            id=_new_id("run"),
            tenant_id=source.tenant_id,
            source_id=source.id,
            status=ScrapeRunStatus.queued,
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

    def get_scrape_run(self, run_id: str) -> ScrapeRunRead:
        return self._get(self.scrape_runs, "scrape run", run_id)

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
            tenant_id=tenant_id or self.default_tenant_id,
            source_id=payload.source_id,
            title=payload.title,
            company=payload.company,
            location=payload.location,
            remote=payload.remote,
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
        return self._get(self.jobs, "job", job_id)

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
            self._get(self.bookmarks, "bookmark", bookmark_id)
            del self.bookmarks[bookmark_id]

    def list_saved_searches(
        self, tenant_id: str | None = None
    ) -> list[SavedSearchRead]:
        return self._list_for_tenant(self.saved_searches, tenant_id)

    def create_saved_search(self, payload: SavedSearchCreate) -> SavedSearchRead:
        now = _now()
        saved_search = SavedSearchRead(
            id=_new_id("search"),
            tenant_id=self.default_tenant_id,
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
        return self._get(self.saved_searches, "saved search", search_id)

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
            self._get(self.saved_searches, "saved search", search_id)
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
        application = ApplicationRead(
            id=_new_id("application"),
            tenant_id=job.tenant_id,
            job_id=job.id,
            stage=payload.stage,
            notes=payload.notes,
            resume_id=payload.resume_id,
            applied_at=payload.applied_at,
            created_at=now,
            updated_at=now,
        )
        with self._lock:
            self.applications[application.id] = application
        return application

    def get_application(self, application_id: str) -> ApplicationRead:
        return self._get(self.applications, "application", application_id)

    def update_application(
        self, application_id: str, payload: ApplicationUpdate
    ) -> ApplicationRead:
        if payload.resume_id:
            self.get_resume(payload.resume_id)
        with self._lock:
            application = self.get_application(application_id)
            updated = _copy_model(
                application,
                update={**_model_updates(payload), "updated_at": _now()}
            )
            self.applications[application_id] = updated
            return updated

    def get_kanban_board(self, tenant_id: str | None = None) -> KanbanBoard:
        tenant = tenant_id or self.default_tenant_id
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
            tenant_id=self.default_tenant_id,
            label=payload.label,
            file_name=payload.file_name,
            content_type=payload.content_type,
            size_bytes=payload.size_bytes,
            is_default=payload.is_default,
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
        return self._get(self.resumes, "resume", resume_id)

    def update_resume(
        self, resume_id: str, payload: ResumeMetadataUpdate
    ) -> ResumeMetadataRead:
        with self._lock:
            resume = self.get_resume(resume_id)
            updates = _model_updates(payload)
            if updates.get("is_default"):
                self._clear_default_resumes(resume.tenant_id)
            updated = _copy_model(resume, update={**updates, "updated_at": _now()})
            self.resumes[resume_id] = updated
            return updated

    def analyze_resume(
        self,
        payload: ResumeAnalyzeRequest,
        analysis: ResumeAnalysisRead | None = None,
    ) -> ResumeAnalyzeResponse:
        if payload.resume_id:
            resume = self.get_resume(payload.resume_id)
            resume = _copy_model(
                resume,
                update={
                    "label": payload.label,
                    "file_name": payload.file_name,
                    "content_type": payload.content_type,
                    "size_bytes": payload.size_bytes,
                    "is_default": payload.is_default,
                    "extracted_text": payload.text,
                    "updated_at": _now(),
                }
            )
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
                    extracted_text=payload.text,
                )
            )

        final_analysis = analysis or _analyze_resume_text(payload.text)
        resume = _copy_model(
            resume,
            update={"analysis": final_analysis, "updated_at": _now()}
        )
        self.resumes[resume.id] = resume
        return ResumeAnalyzeResponse(resume=resume, analysis=final_analysis)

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
            explanation="Stubbed deterministic keyword overlap score for MVP demos.",
        )

    def get_analytics_overview(self, tenant_id: str | None = None) -> AnalyticsOverview:
        tenant = tenant_id or self.default_tenant_id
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

    def create_billing_checkout(
        self, payload: BillingCheckoutRequest
    ) -> BillingCheckoutRead:
        return BillingCheckoutRead(
            provider="stub",
            plan=payload.plan,
            checkout_url=f"https://billing.jobscraper.local/checkout/{uuid4().hex}",
            expires_at=_now() + timedelta(minutes=30),
            message=f"Checkout stub created for {payload.seats} seat(s).",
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

    def _list_for_tenant(self, collection: dict[str, object], tenant_id: str | None):
        items = list(collection.values())
        if tenant_id is None:
            return items
        return [item for item in items if getattr(item, "tenant_id", None) == tenant_id]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


def _model_updates(model: object) -> dict:
    if hasattr(model, "model_dump"):
        return model.model_dump(exclude_unset=True)  # type: ignore[attr-defined]
    return model.dict(exclude_unset=True)  # type: ignore[attr-defined]


def _copy_model(model: object, update: dict):
    if hasattr(model, "model_copy"):
        return model.model_copy(update=update)  # type: ignore[attr-defined]
    return model.copy(update=update)  # type: ignore[attr-defined]


def _keywords(text: str) -> set[str]:
    tokens = set()
    for raw_token in text.lower().replace("/", " ").replace("-", " ").split():
        token = "".join(character for character in raw_token if character.isalnum())
        if len(token) >= 4:
            tokens.add(token)
    return tokens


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
