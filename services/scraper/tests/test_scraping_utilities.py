import asyncio
import unittest

from jobscraper_scraper.adapters import FakeDemoAdapter, JobSearchQuery, JobSourceAdapter
from jobscraper_scraper.compatibility import score_compatibility
from jobscraper_scraper.deduplication import job_fingerprint, normalize_url
from jobscraper_scraper.models import NormalizedJobListing, SourceType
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


if __name__ == "__main__":
    unittest.main()
