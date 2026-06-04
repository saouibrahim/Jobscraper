import unittest
from unittest.mock import patch

from app.models import JobSourceDiscoveryRequest, SourceCreate, SourceType
from app.repository import InMemoryRepository, _normalize_url, reset_request_context, set_request_context
from app.source_discovery import discover_sources, source_create_from_choice


class JobSearchWorkflowTests(unittest.TestCase):
    def test_source_discovery_includes_location_aware_sources(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            city="Paris",
            keywords=["data scientist", "machine learning engineer"],
        )
        sources = discover_sources(request)
        source_ids = {source.id for source in sources}

        self.assertIn("greenhouse", source_ids)
        self.assertIn("lever", source_ids)
        self.assertIn("france_travail", source_ids)
        self.assertTrue(any(source.recommended for source in sources))

    def test_source_create_keeps_search_context_tags(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="United States",
            city="San Francisco",
            region="California",
            keywords=["backend engineer"],
        )
        choice = next(source for source in discover_sources(request) if source.id == "greenhouse")
        payload = source_create_from_choice(choice, request)

        self.assertIn("adapter:greenhouse", payload.tags)
        self.assertIn("country:United States", payload.tags)
        self.assertIn("city:San Francisco", payload.tags)
        self.assertIn("keyword:backend engineer", payload.tags)

    def test_url_normalization_removes_tracking_params(self) -> None:
        self.assertEqual(
            _normalize_url("https://example.com/jobs/123?utm_source=board&gh_src=abc&foo=bar#apply"),
            "https://example.com/jobs/123?foo=bar",
        )

    def test_ingest_deduplicates_by_normalized_url(self) -> None:
        repo = InMemoryRepository()
        tokens = set_request_context("user_test", "tenant_test")
        try:
            source = repo.create_source(
                SourceCreate(
                    name="Test careers",
                    type=SourceType.company_site,
                    url="https://example.com/careers",
                    tags=["test"],
                ),
                tenant_id="tenant_test",
            )
            jobs = repo.ingest_scraped_jobs_detailed(
                source.id,
                [
                    {
                        "title": "Backend Engineer",
                        "company": "Example",
                        "location": "Paris",
                        "apply_url": "https://example.com/jobs/1?utm_source=a",
                    },
                    {
                        "title": "Backend Engineer",
                        "company": "Example",
                        "location": "Paris",
                        "apply_url": "https://example.com/jobs/1?utm_medium=b",
                    },
                ],
            )
        finally:
            reset_request_context(tokens)

        self.assertEqual(len(jobs), 1)
        self.assertEqual(len([job for job in repo.jobs.values() if job.tenant_id == "tenant_test"]), 1)

    def test_discover_sources_route(self) -> None:
        client = self._test_client()
        response = client.post(
            "/v1/job-search/discover-sources",
            json={"country": "France", "city": "Paris", "keywords": ["data scientist"]},
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("sources", response.json())

    def test_start_route_creates_progressive_run(self) -> None:
        async def fake_scrape_source(source, limit=25):
            return {
                "status": "succeeded",
                "normalized": [
                    {
                        "title": "Data Scientist",
                        "company": "Example AI",
                        "location": "Paris",
                        "description": "Build Python and SQL models.",
                        "apply_url": "https://example.com/jobs/data-scientist",
                    }
                ],
            }

        client = self._test_client()
        with patch("app.api.v1.router.run_scrape_source", fake_scrape_source):
            response = client.post(
                "/v1/job-search/start",
                json={
                    "country": "France",
                    "city": "Paris",
                    "keywords": ["data scientist"],
                    "selected_sources": ["greenhouse"],
                },
            )

        self.assertEqual(response.status_code, 202)
        run_id = response.json()["scrape_run_id"]
        listings_response = client.get(f"/v1/job-search/runs/{run_id}/listings")
        self.assertEqual(listings_response.status_code, 200)
        self.assertGreaterEqual(listings_response.json()["jobs_found"], 1)

    def _test_client(self):
        try:
            from fastapi.testclient import TestClient
            from app.main import create_app
        except ModuleNotFoundError as error:
            self.skipTest(f"FastAPI route tests need service dependencies installed: {error.name}")
        return TestClient(create_app())


if __name__ == "__main__":
    unittest.main()
