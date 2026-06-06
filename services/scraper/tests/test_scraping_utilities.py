import asyncio
import unittest

from jobscraper_scraper.adapters import FakeDemoAdapter, JobSearchQuery, JobSourceAdapter
from jobscraper_scraper.compatibility import score_compatibility
from jobscraper_scraper.deduplication import job_fingerprint, normalize_url
from jobscraper_scraper.models import NormalizedJobListing, SourceType
from jobscraper_scraper.models import FetchMode, ScrapeRequest, SourceConfig
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner
from jobscraper_scraper.source_registry import adapter_for, registered_adapter_ids


class ScrapingUtilityTests(unittest.TestCase):
    def test_tracking_url_normalization(self) -> None:
        self.assertEqual(
            normalize_url("https://jobs.example.com/opening?utm_campaign=x&lever-source=y&keep=yes"),
            "https://jobs.example.com/opening?keep=yes",
        )

    def test_job_fingerprint_is_stable(self) -> None:
        first = job_fingerprint("Data Scientist", "Example AI", "Paris", "https://example.com/job?utm_source=x")
        second = job_fingerprint(" data scientist ", "Example AI", "Paris", "https://example.com/job")
        self.assertEqual(first, second)

    def test_adapter_registry_returns_common_adapters(self) -> None:
        ids = registered_adapter_ids()
        self.assertIn("greenhouse", ids)
        self.assertIn("lever", ids)
        self.assertIsInstance(adapter_for("greenhouse"), JobSourceAdapter)

    def test_fake_demo_adapter_streams_test_listing(self) -> None:
        async def collect() -> list[NormalizedJobListing]:
            adapter = FakeDemoAdapter()
            return [
                item
                async for item in adapter.search_jobs(
                    JobSearchQuery(country="France", city="Paris", keywords=["data engineer"])
                )
            ]

        listings = asyncio.run(collect())
        self.assertEqual(len(listings), 1)
        self.assertEqual(listings[0].company, "Demo Labs")

    def test_compatibility_score_reports_skill_overlap(self) -> None:
        job = NormalizedJobListing(
            fingerprint="x",
            source_type=SourceType.GREENHOUSE,
            source_url="https://example.com",
            title="Machine Learning Engineer",
            company="Example AI",
            location="Paris",
            description="Build Python services with SQL and machine learning pipelines.",
            apply_url="https://example.com/jobs/ml",
        )

        result = score_compatibility(
            job,
            skills=["Python", "SQL", "Spark"],
            target_titles=["Machine Learning Engineer"],
            locations=["Paris"],
        )

        self.assertGreaterEqual(result["score"], 70)
        self.assertIn("Python", result["matched_skills"])
        self.assertIn("Spark", result["missing_skills"])

    def test_greenhouse_public_api_results_are_normalized(self) -> None:
        class JsonPage:
            def json(self):
                return {
                    "jobs": [
                        {
                            "title": "Data Engineer",
                            "location": {"name": "Paris, France"},
                            "content": "<p>Build Python data services.</p>",
                            "absolute_url": "https://job-boards.greenhouse.io/example/jobs/123",
                        }
                    ]
                }

        source = SourceConfig(
            source_type=SourceType.GREENHOUSE,
            url="https://boards-api.greenhouse.io/v1/boards/example/jobs?content=true",
            fetch_mode=FetchMode.STATIC,
            metadata={"tags": ["keyword:data engineer", "city:Paris"]},
        )
        runner = ScraplingJobRunner()
        runner._fetch = lambda _: JsonPage()

        jobs = runner.scrape_preview(ScrapeRequest(source=source, limit=10))

        self.assertEqual(len(jobs), 1)
        self.assertEqual(jobs[0].title, "Data Engineer")
        self.assertEqual(jobs[0].location, "Paris, France")
        self.assertTrue(str(jobs[0].apply_url).startswith("https://job-boards.greenhouse.io/"))

    def test_api_feed_with_no_jobs_does_not_create_fake_listing(self) -> None:
        class JsonPage:
            def json(self):
                return {"jobs": []}

        source = SourceConfig(
            source_type=SourceType.ASHBY,
            url="https://api.ashbyhq.com/posting-api/job-board/example",
        )
        runner = ScraplingJobRunner()
        runner._fetch = lambda _: JsonPage()

        self.assertEqual(runner.scrape_preview(ScrapeRequest(source=source)), [])


if __name__ == "__main__":
    unittest.main()
