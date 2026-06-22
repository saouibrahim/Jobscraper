import unittest
from unittest.mock import patch

from jobscraper_scraper.observability import FILTERED, _scrub, init_sentry


class ScraperObservabilityPrivacyTests(unittest.TestCase):
    def test_provider_credentials_are_removed_from_urls(self) -> None:
        event = {
            "url": (
                "https://api.adzuna.com/v1/api/jobs/fr/search/1"
                "?app_id=private-id&app_key=private-key&what=security"
            )
        }

        scrubbed = _scrub(event)

        self.assertIn("app_id=%5BFiltered%5D", scrubbed["url"])
        self.assertIn("app_key=%5BFiltered%5D", scrubbed["url"])
        self.assertIn("what=security", scrubbed["url"])
        self.assertNotIn("private-key", scrubbed["url"])
        self.assertNotEqual(scrubbed["url"], FILTERED)

    def test_scraper_uses_lower_trace_sampling_and_no_request_bodies(self) -> None:
        with patch.dict(
            "os.environ",
            {"SENTRY_DSN": "https://public@example.ingest.sentry.io/2"},
        ), patch("sentry_sdk.init") as sentry_init, patch("sentry_sdk.set_tag"):
            self.assertTrue(init_sentry())

        options = sentry_init.call_args.kwargs
        self.assertEqual(options["traces_sample_rate"], 0.05)
        self.assertEqual(options["max_request_body_size"], "never")
        self.assertFalse(options["send_default_pii"])
