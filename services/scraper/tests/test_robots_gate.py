import unittest
from unittest.mock import patch

from jobscraper_scraper import robots
from jobscraper_scraper.robots import (
    MAX_CRAWL_DELAY_SECONDS,
    RobotsDisallowedError,
    robots_decision,
)
from jobscraper_scraper.models import FetchMode, SourceConfig, SourceType
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner


DISALLOW_JOBS = "User-agent: *\nDisallow: /jobs\n"
ALLOW_ALL = "User-agent: *\nDisallow:\n"
CRAWL_DELAY_60 = "User-agent: *\nCrawl-delay: 60\nDisallow:\n"


class RobotsGateTests(unittest.TestCase):
    def setUp(self) -> None:
        # The coordinator caches per host, so every test needs its own host or
        # it reads the previous test's robots file.
        patcher = patch.object(robots.provider_coordinator, "get_text", return_value=None)
        self.addCleanup(patcher.stop)
        patcher.start()
        setter = patch.object(robots.provider_coordinator, "set_text")
        self.addCleanup(setter.stop)
        setter.start()

    def test_explicit_disallow_blocks(self) -> None:
        with patch.object(robots, "_fetch_robots_text", return_value=DISALLOW_JOBS):
            decision = robots_decision("https://blocked.example/jobs/list")
        self.assertFalse(decision.allowed)

    def test_a_missing_robots_file_permits(self) -> None:
        """The user's rule: no robots.txt means go ahead."""
        with patch.object(robots, "_fetch_robots_text", return_value=robots._NO_ROBOTS):
            decision = robots_decision("https://norobots.example/jobs")
        self.assertTrue(decision.allowed)
        self.assertEqual(decision.reason, "no robots.txt")

    def test_a_robots_file_that_does_not_mention_us_permits(self) -> None:
        with patch.object(robots, "_fetch_robots_text", return_value=ALLOW_ALL):
            decision = robots_decision("https://open.example/careers")
        self.assertTrue(decision.allowed)

    def test_unparseable_robots_permits_rather_than_blocking(self) -> None:
        with patch.object(robots, "_fetch_robots_text", return_value="\x00\x01 not robots"):
            decision = robots_decision("https://junk.example/jobs")
        self.assertTrue(decision.allowed)

    def test_crawl_delay_is_honoured_but_capped(self) -> None:
        """A 60s delay across hundreds of sources would make a run take hours."""
        with patch.object(robots, "_fetch_robots_text", return_value=CRAWL_DELAY_60):
            decision = robots_decision("https://slow.example/jobs")
        self.assertTrue(decision.allowed)
        self.assertEqual(decision.crawl_delay, MAX_CRAWL_DELAY_SECONDS)

    def test_a_cached_robots_file_is_not_refetched(self) -> None:
        with patch.object(robots.provider_coordinator, "get_text", return_value=DISALLOW_JOBS):
            with patch.object(robots, "_fetch_robots_text") as fetch:
                decision = robots_decision("https://cached.example/jobs")
        self.assertFalse(decision.allowed)
        fetch.assert_not_called()

    def test_the_html_fetch_path_refuses_a_disallowed_source(self) -> None:
        source = SourceConfig(
            source_type=SourceType.COMPANY_CAREER_PAGE,
            url="https://blocked.example/jobs",
            fetch_mode=FetchMode.STATIC,
        )
        runner = ScraplingJobRunner()
        with patch.object(robots, "_fetch_robots_text", return_value=DISALLOW_JOBS):
            with patch(
                "jobscraper_scraper.scrapling_runner.LayeredScraplingFetcher"
            ) as fetcher:
                with self.assertRaises(RobotsDisallowedError):
                    runner._fetch(source)
        # The point of the gate: we never reached out to the site at all.
        fetcher.assert_not_called()


if __name__ == "__main__":
    unittest.main()
