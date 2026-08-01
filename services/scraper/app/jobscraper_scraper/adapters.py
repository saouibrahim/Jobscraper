from abc import ABC
from collections.abc import AsyncIterator
from dataclasses import dataclass, field

from .models import NormalizedJobListing, SourceType


@dataclass(frozen=True)
class JobSearchQuery:
    country: str
    city: str | None = None
    region: str | None = None
    keywords: list[str] = field(default_factory=list)
    limit: int = 25


class JobSourceAdapter(ABC):
    id: str = "adapter"
    name: str = "Job source adapter"
    source_type: str = "adapter"

    async def check_availability(self) -> bool:
        return True

    async def search_jobs(self, query: JobSearchQuery) -> AsyncIterator[NormalizedJobListing]:
        if False:
            yield self._listing(query, "Unsupported adapter", "Unknown company", str(query.city or query.country))

    def _listing(
        self,
        query: JobSearchQuery,
        title: str,
        company: str,
        location: str,
        description: str = "Public job listing discovered from an allowed source.",
    ) -> NormalizedJobListing:
        return NormalizedJobListing(
            fingerprint=f"{self.id}:{company}:{title}:{location}".lower().replace(" ", "-"),
            source_type=SourceType.COMPANY_CAREER_PAGE,
            source_url=f"https://example.com/{self.id}",
            title=title,
            company=company,
            location=location,
            description=description,
            apply_url=f"https://example.com/{self.id}/{title.lower().replace(' ', '-')}",
        )


class GreenhouseAdapter(JobSourceAdapter):
    id = "greenhouse"
    name = "Greenhouse public job boards"
    source_type = "ats"


class LeverAdapter(JobSourceAdapter):
    id = "lever"
    name = "Lever public postings"
    source_type = "ats"


class AshbyAdapter(JobSourceAdapter):
    id = "ashby"
    name = "Ashby public job boards"
    source_type = "ats"


class SmartRecruitersAdapter(JobSourceAdapter):
    id = "smartrecruiters"
    name = "SmartRecruiters public postings"
    source_type = "ats"


class TeamtailorAdapter(JobSourceAdapter):
    id = "teamtailor"
    name = "Teamtailor career pages"
    source_type = "ats"


class FranceTravailAdapter(JobSourceAdapter):
    id = "france_travail"
    name = "France Travail official API"
    source_type = "api"


class USAJobsAdapter(JobSourceAdapter):
    id = "usajobs"
    name = "USAJOBS official API"
    source_type = "api"


class AdzunaAdapter(JobSourceAdapter):
    id = "adzuna"
    name = "Adzuna job search API"
    source_type = "api"


class ReedAdapter(JobSourceAdapter):
    id = "reed"
    name = "Reed job search API"
    source_type = "api"


class JoobleAdapter(JobSourceAdapter):
    id = "jooble"
    name = "Jooble job search API"
    source_type = "api"


class ArbeitsagenturAdapter(JobSourceAdapter):
    id = "arbeitsagentur"
    name = "Bundesagentur für Arbeit job board API"
    source_type = "api"


class CareerjetAdapter(JobSourceAdapter):
    id = "careerjet"
    name = "Careerjet search API"
    source_type = "api"


class GenericCareerPageAdapter(JobSourceAdapter):
    id = "generic_career_page"
    name = "Generic company career page"
    source_type = "company_site"


class FakeDemoAdapter(JobSourceAdapter):
    id = "fake_demo"
    name = "Fake demo source"
    source_type = "test"

    async def search_jobs(self, query: JobSearchQuery) -> AsyncIterator[NormalizedJobListing]:
        keyword = query.keywords[0] if query.keywords else "Software Engineer"
        yield self._listing(
            query,
            title=keyword.title(),
            company="Demo Labs",
            location=", ".join(part for part in [query.city, query.region, query.country] if part),
            description=f"Demo listing for {keyword}. Used only in tests and local adapter checks.",
        )
