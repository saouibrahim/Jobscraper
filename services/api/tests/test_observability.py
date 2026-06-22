import unittest
from unittest.mock import patch

from app.observability import FILTERED, _scrub, init_sentry


class ObservabilityPrivacyTests(unittest.TestCase):
    def test_sensitive_job_search_data_is_filtered(self) -> None:
        event = {
            "request": {
                "headers": {
                    "authorization": "Bearer private-token",
                    "user-agent": "test",
                },
                "data": {
                    "cv_text": "private resume",
                    "target_titles": ["Security Analyst"],
                },
                "url": "https://example.test/path?token=secret&keep=yes",
            }
        }

        scrubbed = _scrub(event)

        self.assertEqual(
            scrubbed["request"]["headers"]["authorization"],
            FILTERED,
        )
        self.assertEqual(scrubbed["request"]["data"]["cv_text"], FILTERED)
        self.assertIn("token=%5BFiltered%5D", scrubbed["request"]["url"])
        self.assertIn("keep=yes", scrubbed["request"]["url"])

    def test_sentry_initializes_without_default_pii_or_request_bodies(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "SENTRY_DSN": "https://public@example.ingest.sentry.io/1",
                "SENTRY_TRACES_SAMPLE_RATE": "0.1",
            },
        ), patch("sentry_sdk.init") as sentry_init, patch("sentry_sdk.set_tag"):
            self.assertTrue(init_sentry())

        options = sentry_init.call_args.kwargs
        self.assertFalse(options["send_default_pii"])
        self.assertFalse(options["include_local_variables"])
        self.assertEqual(options["max_request_body_size"], "never")
        self.assertEqual(options["traces_sample_rate"], 0.1)
