from enum import StrEnum
from typing import Any

from pydantic import AnyHttpUrl, BaseModel, Field


class SourceType(StrEnum):
    GREENHOUSE = "greenhouse"
    LEVER = "lever"
    ASHBY = "ashby"
    SMARTRECRUITERS = "smartrecruiters"
    TEAMTAILOR = "teamtailor"
    FRANCE_TRAVAIL = "france_travail"
    USAJOBS = "usajobs"
    ADZUNA = "adzuna"
    REED = "reed"
    JOOBLE = "jooble"
    ARBEITNOW = "arbeitnow"
    REMOTIVE = "remotive"
    REMOTEOK = "remoteok"
    JOBICY = "jobicy"
    ARBEITSAGENTUR = "arbeitsagentur"
    CAREERJET = "careerjet"
    LINKEDIN = "linkedin"
    INDEED = "indeed"
    JOBTEASER = "jobteaser"
    WELCOME_TO_THE_JUNGLE = "welcome_to_the_jungle"
    GLASSDOOR = "glassdoor"
    MONSTER = "monster"
    COMPANY_CAREER_PAGE = "company_career_page"
    CUSTOM = "custom"


class FetchMode(StrEnum):
    STATIC = "static"
    DYNAMIC = "dynamic"
    STEALTH = "stealth"


class ScrapeRunStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    PARTIAL = "partial"
    FAILED = "failed"
    PAUSED = "paused"


class SourceConfig(BaseModel):
    source_type: SourceType
    url: AnyHttpUrl
    fetch_mode: FetchMode = FetchMode.STATIC
    listing_selector: str | None = None
    title_selector: str | None = None
    company_selector: str | None = None
    location_selector: str | None = None
    description_selector: str | None = None
    link_selector: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class SourcePolicy(BaseModel):
    allowed: bool = True
    access_type: str = "public"
    rate_limit_per_hour: int = Field(default=60, ge=1, le=10000)
    requires_admin_ack: bool = False
    admin_acknowledged: bool = False
    notes: str | None = None


# The API asks for its largest per-plan fetch budget here, so this ceiling has
# to clear it. It is the second half of the same mismatch: the API's own
# ScrapeRunCreate capped at 100 while Pro's budget is 120, and fixing only that
# moved the rejection one hop downstream, to a 422 from this endpoint on every
# source of every paid run. Kept in step with SOURCE_FETCH_LIMIT_CEILING in
# services/api/app/models.py.
SCRAPE_REQUEST_LIMIT_CEILING = 200


class ScrapeRequest(BaseModel):
    source: SourceConfig
    limit: int = Field(default=25, ge=1, le=SCRAPE_REQUEST_LIMIT_CEILING)
    policy: SourcePolicy = Field(default_factory=SourcePolicy)
    requested_by: str | None = None
    tenant_id: str | None = None


class RawJobListing(BaseModel):
    source_type: SourceType
    source_url: str
    title: str | None = None
    company: str | None = None
    location: str | None = None
    description: str | None = None
    apply_url: str | None = None
    employment_type: str | None = None
    raw: dict[str, Any] = Field(default_factory=dict)


class NormalizedJobListing(BaseModel):
    fingerprint: str
    source_type: SourceType
    source_url: str
    title: str
    company: str | None = None
    location: str | None = None
    description: str | None = None
    apply_url: str | None = None
    employment_type: str = "unspecified"


class ScrapePreviewResponse(BaseModel):
    raw: list[RawJobListing]
    normalized: list[NormalizedJobListing]
    # What the source returned before the relevance filter ran. `len(raw)` is
    # what survived it. Defaulted so an older caller reading this response
    # cannot break on the new field.
    fetched_count: int = 0


class ScrapeRun(BaseModel):
    id: str
    status: ScrapeRunStatus
    source: SourceConfig
    requested_by: str | None = None
    tenant_id: str | None = None
    # What the source returned, before the relevance filter ran. `raw_count` is
    # what survived it, so `fetched_count > raw_count` means the filter did the
    # discarding — not the source. Telling those two apart is the whole point.
    fetched_count: int = 0
    raw_count: int = 0
    normalized_count: int = 0
    error: str | None = None
    raw: list[RawJobListing] = Field(default_factory=list)
    normalized: list[NormalizedJobListing] = Field(default_factory=list)


class ScrapeRunList(BaseModel):
    runs: list[ScrapeRun]
