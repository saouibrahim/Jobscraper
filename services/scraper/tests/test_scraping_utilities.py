import asyncio
import json
import os
import unittest
from urllib.error import HTTPError
from unittest.mock import patch

from jobscraper_scraper.adapters import FakeDemoAdapter, JobSearchQuery, JobSourceAdapter
from jobscraper_scraper.compatibility import score_compatibility
from jobscraper_scraper.deduplication import job_fingerprint, normalize_url
from jobscraper_scraper.models import NormalizedJobListing, SourceType
from jobscraper_scraper.models import (
    SCRAPE_REQUEST_LIMIT_CEILING,
    FetchMode,
    ScrapeRequest,
    SourceConfig,
)
from jobscraper_scraper.normalization import normalize_employment_type, normalize_job
from jobscraper_scraper.provider_coordination import ProviderCoordinator
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner, _request_json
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
        self.assertIn("france_travail", ids)
        self.assertIn("usajobs", ids)
        self.assertIn("adzuna", ids)
        self.assertIn("reed", ids)
        self.assertIn("jooble", ids)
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

    def test_french_and_english_job_types_are_normalized(self) -> None:
        cases = {
            "Alternance cybersécurité": "apprenticeship",
            "Apprenti développeur": "apprenticeship",
            "Stage analyste SOC": "internship",
            "Security internship": "internship",
            "Développeur CDI": "permanent",
            "Data analyst CDD": "fixed_term",
            "Part-time support engineer": "part_time",
        }

        for title, expected in cases.items():
            with self.subTest(title=title):
                self.assertEqual(
                    normalize_employment_type(None, title, None),
                    expected,
                )
        self.assertEqual(
            normalize_employment_type(None, "Stage Manager", None),
            "unspecified",
        )

    def test_api_searches_keep_target_roles_separate_and_localize_work_type(self) -> None:
        source = SourceConfig(
            source_type=SourceType.ADZUNA,
            url="https://api.adzuna.com/",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "keyword:Penetration Tester",
                    "country:France",
                    "employment-type:apprenticeship",
                ]
            },
        )

        self.assertEqual(
            ScraplingJobRunner()._api_search_queries(source),
            [
                "Security Analyst alternance",
                "Penetration Tester alternance",
            ],
        )

    def test_normalized_listing_exposes_employment_type(self) -> None:
        job = normalize_job(
            ScraplingJobRunner()._raw_api_job(
                SourceConfig(
                    source_type=SourceType.FRANCE_TRAVAIL,
                    url="https://api.francetravail.io/",
                ),
                title="Alternance - Analyste cybersécurité",
                company="Secure France",
                location="Paris, France",
                description="Contrat d'apprentissage.",
                apply_url="https://example.com/jobs/alternance",
                raw={},
            )
        )

        self.assertEqual(job.employment_type, "apprenticeship")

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

    def test_location_match_alone_does_not_admit_irrelevant_role(self) -> None:
        source = SourceConfig(
            source_type=SourceType.LEVER,
            url="https://api.lever.co/v0/postings/example?mode=json",
            metadata={
                "tags": [
                    "keyword:Cybersecurity Intern",
                    "keyword:Penetration Tester",
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                    "remote-allowed",
                ]
            },
        )
        runner = ScraplingJobRunner()
        jobs = [
            runner._raw_api_job(
                source,
                title="Technical Consultant",
                company="Example",
                location="Paris, France",
                description="Help customers with business software.",
                apply_url="https://example.com/consultant",
                raw={},
            ),
            runner._raw_api_job(
                source,
                title="Cybersecurity Intern",
                company="Example",
                location="Paris, France",
                description="Support security testing and incident response.",
                apply_url="https://example.com/security",
                raw={},
            ),
        ]

        _fetched, filtered = runner._filter_jobs(jobs, source)

        self.assertEqual([job.title for job in filtered], ["Cybersecurity Intern"])

    def test_developer_search_matches_engineer_titles(self):
        """A seeker's vocabulary must not decide whether they see results.

        Measured before this: across the same 181 live listings, "developer"
        kept 1 and "engineer" kept 31 — boards title roles "Software Engineer",
        so a developer search saw almost nothing. Family matching scores below
        every literal tier, so a real match still outranks a near one.
        """
        source = SourceConfig(
            source_type=SourceType.LEVER,
            url="https://api.lever.co/v0/postings/example?mode=json",
            metadata={"tags": ["keyword:developer"]},
        )
        runner = ScraplingJobRunner()
        engineer = runner._raw_api_job(
            source,
            title="Senior Software Engineer",
            company="Example",
            location="Remote",
            description="",
            apply_url="https://example.com/eng",
            raw={},
        )
        unrelated = runner._raw_api_job(
            source,
            title="Pastry Chef",
            company="Example",
            location="Remote",
            description="",
            apply_url="https://example.com/chef",
            raw={},
        )

        _fetched, kept = runner._filter_jobs([engineer, unrelated], source)

        self.assertEqual([job.title for job in kept], ["Senior Software Engineer"])

    def test_literal_title_match_outranks_a_family_match(self):
        """Family matching widens the net without reordering it."""
        source = SourceConfig(
            source_type=SourceType.LEVER,
            url="https://api.lever.co/v0/postings/example?mode=json",
            metadata={"tags": ["keyword:developer"]},
        )
        runner = ScraplingJobRunner()
        literal = runner._role_match_score("developer", "backend developer", "")
        family = runner._role_match_score("developer", "backend engineer", "")

        self.assertGreater(literal, family)
        self.assertGreater(family, 0)

    def test_filter_reports_what_was_fetched_not_just_what_survived(self):
        """A discarded listing must still be counted as fetched.

        Before this, `_filter_jobs` returned only the survivors, so a run that
        fetched 400 and kept 3 reported "3 found" — indistinguishable from a
        source that returned nothing. The user reads that as broken.
        """
        source = SourceConfig(
            source_type=SourceType.LEVER,
            url="https://api.lever.co/v0/postings/example?mode=json",
            metadata={"tags": ["keyword:Security Analyst", "city:Paris", "country:France"]},
        )
        runner = ScraplingJobRunner()
        jobs = [
            runner._raw_api_job(
                source,
                title=title,
                company="Example",
                location="Paris, France",
                description="",
                apply_url="https://example.com/role",
                raw={},
            )
            for title in ("Security Analyst", "Pastry Chef", "Dog Walker")
        ]

        fetched, kept = runner._filter_jobs(jobs, source)

        self.assertEqual(fetched, 3)
        self.assertEqual([job.title for job in kept], ["Security Analyst"])
        self.assertGreater(fetched, len(kept))

    def test_description_mention_does_not_override_unrelated_title(self) -> None:
        source = SourceConfig(
            source_type=SourceType.COMPANY_CAREER_PAGE,
            url="https://example.com/jobs",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                ]
            },
        )
        runner = ScraplingJobRunner()
        jobs = [
            runner._raw_api_job(
                source,
                title="Account Executive",
                company="Example",
                location="Paris, France",
                description="You will sell software to security analysts.",
                apply_url="https://example.com/jobs/account-executive",
                raw={},
            )
        ]

        self.assertEqual(runner._filter_jobs(jobs, source), (len(jobs), []))

    def test_jooble_api_results_are_normalized_and_filtered(self) -> None:
        source = SourceConfig(
            source_type=SourceType.JOOBLE,
            url="https://jooble.org/api/about",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Bangalore",
                    "country:India",
                ]
            },
        )
        payload = {
            "jobs": [
                {
                    "title": "Security Analyst",
                    "company": "Example Security",
                    "location": "Bangalore, India",
                    "snippet": "Monitor incidents and investigate threats.",
                    "link": "https://in.jooble.org/jdp/123",
                },
                {
                    "title": "Sales Manager",
                    "company": "Example Sales",
                    "location": "Bangalore, India",
                    "snippet": "Lead the sales team.",
                    "link": "https://in.jooble.org/jdp/456",
                },
            ]
        }

        with patch.dict("os.environ", {"JOOBLE_API_KEY": "test-key"}), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value=payload,
        ):
            jobs = ScraplingJobRunner().scrape_preview(ScrapeRequest(source=source))

        self.assertEqual([job.title for job in jobs], ["Security Analyst"])
        self.assertEqual(jobs[0].apply_url, "https://in.jooble.org/jdp/123")

    def test_arbeitsagentur_results_are_normalized_without_credentials(self) -> None:
        source = SourceConfig(
            source_type=SourceType.ARBEITSAGENTUR,
            url="https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs",
            metadata={"tags": ["keyword:Developer", "city:Berlin", "country:Germany"]},
        )
        payload = {
            "stellenangebote": [
                {
                    "titel": "Developer",
                    "beruf": "Web Developer",
                    "arbeitgeber": "Example GmbH",
                    "arbeitsort": {"ort": "Berlin", "region": "Berlin", "land": "Deutschland"},
                    "externeUrl": "https://jobs.example.de/developer",
                    "refnr": "10000-abcdefghij-S",
                },
                {
                    "titel": "Developer",
                    "beruf": "Web Developer",
                    "arbeitgeber": "Referenced GmbH",
                    "arbeitsort": {"ort": "Berlin", "land": "Deutschland"},
                    "refnr": "10000-klmnopqrst-S",
                },
            ]
        }

        with patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value=payload,
        ):
            jobs = ScraplingJobRunner().scrape_preview(ScrapeRequest(source=source))

        self.assertEqual(len(jobs), 2)
        self.assertEqual(jobs[0].apply_url, "https://jobs.example.de/developer")
        # No externeUrl, so the detail page is rebuilt from the reference number.
        self.assertEqual(
            jobs[1].apply_url,
            "https://www.arbeitsagentur.de/jobsuche/jobdetail/10000-klmnopqrst-S",
        )

    def test_careerjet_returns_nothing_until_a_caller_ip_is_configured(self) -> None:
        source = SourceConfig(
            source_type=SourceType.CAREERJET,
            url="https://www.careerjet.com/partners/api/",
            metadata={"tags": ["keyword:Developer", "city:Paris", "country:France"]},
        )
        payload = {
            "jobs": [
                {
                    "title": "Developer",
                    "company": "Example SARL",
                    "locations": "Paris",
                    "description": "Build things.",
                    "url": "https://www.careerjet.fr/jobad/1",
                }
            ]
        }

        with patch.dict(
            "os.environ",
            {"CAREERJET_AFFID": "test-affid", "CAREERJET_USER_IP": ""},
        ), patch("jobscraper_scraper.scrapling_runner._request_json", return_value=payload):
            without_ip = ScraplingJobRunner().scrape_preview(ScrapeRequest(source=source))

        self.assertEqual(without_ip, [])

        with patch.dict(
            "os.environ",
            {"CAREERJET_AFFID": "test-affid", "CAREERJET_USER_IP": "203.0.113.10"},
        ), patch("jobscraper_scraper.scrapling_runner._request_json", return_value=payload):
            with_ip = ScraplingJobRunner().scrape_preview(ScrapeRequest(source=source))

        self.assertEqual([job.title for job in with_ip], ["Developer"])
        self.assertEqual(with_ip[0].apply_url, "https://www.careerjet.fr/jobad/1")

    def test_reed_api_results_are_normalized_and_filtered(self) -> None:
        source = SourceConfig(
            source_type=SourceType.REED,
            url="https://www.reed.co.uk/api/1.0/search",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:London",
                    "country:United Kingdom",
                    "employment-type:internship",
                ]
            },
        )
        payload = {
            "results": [
                {
                    "jobTitle": "Security Analyst Internship",
                    "employerName": "Secure UK",
                    "locationName": "London",
                    "jobDescription": "Investigate security alerts.",
                    "jobUrl": "https://www.reed.co.uk/jobs/security-analyst-internship/123",
                    "contractType": "Temporary",
                    "jobType": "Full Time",
                },
                {
                    "jobTitle": "Senior Security Analyst",
                    "employerName": "Secure UK",
                    "locationName": "London",
                    "jobDescription": "Lead incident response.",
                    "jobUrl": "https://www.reed.co.uk/jobs/senior-security-analyst/456",
                    "contractType": "Permanent",
                    "jobType": "Full Time",
                },
            ]
        }

        with patch.dict("os.environ", {"REED_API_KEY": "test-key"}), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value=payload,
        ):
            jobs = ScraplingJobRunner().scrape_preview(
                ScrapeRequest(source=source, limit=10)
            )

        self.assertEqual([job.title for job in jobs], ["Security Analyst Internship"])
        self.assertEqual(
            jobs[0].apply_url,
            "https://www.reed.co.uk/jobs/security-analyst-internship/123",
        )

    def test_adzuna_contract_fields_drive_job_type_filtering(self) -> None:
        source = SourceConfig(
            source_type=SourceType.ADZUNA,
            url="https://api.adzuna.com/",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                    "employment-type:internship",
                ]
            },
        )
        payload = {
            "results": [
                {
                    "title": "Security Analyst",
                    "company": {"display_name": "Secure France"},
                    "location": {"display_name": "Paris, France"},
                    "description": "Participate in incident response.",
                    "redirect_url": "https://www.adzuna.fr/details/123",
                    "contract_type": "stage",
                    "contract_time": "full_time",
                },
                {
                    "title": "Security Analyst",
                    "company": {"display_name": "Secure France"},
                    "location": {"display_name": "Paris, France"},
                    "description": "Lead incident response.",
                    "redirect_url": "https://www.adzuna.fr/details/456",
                    "contract_type": "permanent",
                    "contract_time": "full_time",
                },
            ]
        }

        with patch.dict(
            "os.environ",
            {"ADZUNA_APP_ID": "test-id", "ADZUNA_APP_KEY": "test-key"},
        ), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value=payload,
        ):
            jobs = ScraplingJobRunner().scrape_preview(
                ScrapeRequest(source=source, limit=10)
            )

        self.assertEqual([job.apply_url for job in jobs], ["https://www.adzuna.fr/details/123"])
        self.assertEqual(normalize_job(jobs[0]).employment_type, "internship")

    def test_france_travail_uses_supported_city_code_and_contract_fields(self) -> None:
        source = SourceConfig(
            source_type=SourceType.FRANCE_TRAVAIL,
            url="https://api.francetravail.io/",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                    "employment-type:apprenticeship",
                ]
            },
        )
        payloads = [
            {"access_token": "token"},
            {
                "resultats": [
                    {
                        "id": "123",
                        "intitule": "Security Analyst",
                        "entreprise": {"nom": "Secure France"},
                        "lieuTravail": {"libelle": "Paris 01, France"},
                        "description": "Participer à la réponse aux incidents.",
                        "typeContrat": "Alternance",
                        "natureContrat": "Contrat d'apprentissage",
                    }
                ]
            },
        ]

        with patch.dict(
            "os.environ",
            {
                "FRANCE_TRAVAIL_CLIENT_ID": "client",
                "FRANCE_TRAVAIL_CLIENT_SECRET": "secret",
            },
        ), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            side_effect=payloads,
        ) as request_json:
            jobs = ScraplingJobRunner(
                coordinator=ProviderCoordinator(redis_url="")
            ).scrape_preview(
                ScrapeRequest(source=source, limit=10)
            )

        search_url = request_json.call_args_list[1].args[0]
        self.assertIn("commune=75056", search_url)
        self.assertEqual(normalize_job(jobs[0]).employment_type, "apprenticeship")

    def test_france_travail_reuses_token_and_identical_search_response(self) -> None:
        source = SourceConfig(
            source_type=SourceType.FRANCE_TRAVAIL,
            url="https://api.francetravail.io/",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                ]
            },
        )
        coordinator = ProviderCoordinator(redis_url="")
        runner = ScraplingJobRunner(coordinator=coordinator)
        payloads = [
            {"access_token": "shared-token", "expires_in": 1200},
            {
                "resultats": [
                    {
                        "id": "cached-job",
                        "intitule": "Security Analyst",
                        "entreprise": {"nom": "Secure France"},
                        "lieuTravail": {"libelle": "Paris, France"},
                        "description": "Investigate security incidents.",
                    }
                ]
            },
        ]

        with patch.dict(
            "os.environ",
            {
                "FRANCE_TRAVAIL_CLIENT_ID": "cache-client",
                "FRANCE_TRAVAIL_CLIENT_SECRET": "cache-secret",
                "FRANCE_TRAVAIL_CACHE_TTL_SECONDS": "120",
            },
        ), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            side_effect=payloads,
        ) as request_json:
            first = runner.scrape_preview(ScrapeRequest(source=source, limit=10))
            second = runner.scrape_preview(ScrapeRequest(source=source, limit=10))

        self.assertEqual(len(first), 1)
        self.assertEqual(len(second), 1)
        self.assertEqual(request_json.call_count, 2)

    def test_france_travail_production_mode_uses_conservative_local_fallback_without_redis(self) -> None:
        coordinator = ProviderCoordinator(redis_url="")
        runner = ScraplingJobRunner(coordinator=coordinator)

        with patch.dict(
            "os.environ",
            {
                "ENVIRONMENT": "production",
                "FRANCE_TRAVAIL_REQUIRE_REDIS": "true",
                "FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND": "1",
            },
        ), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value={"resultats": []},
        ) as request_json:
            payload = runner._france_travail_json(
                "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search"
            )

        self.assertEqual(payload, {"resultats": []})
        request_json.assert_called_once()

    def test_request_json_returns_empty_payload_for_204(self) -> None:
        class FakeResponse:
            status = 204
            def read(self) -> bytes:
                return b""
            def __enter__(self):
                return self
            def __exit__(self, exc_type, exc, tb):
                return False

        with patch("jobscraper_scraper.scrapling_runner.urlopen", return_value=FakeResponse()):
            payload = _request_json("https://api.francetravail.io/test")

        self.assertEqual(payload, {})

    def test_request_json_parses_valid_json(self) -> None:
        class FakeResponse:
            status = 200
            def read(self) -> bytes:
                return b'{"resultats": [{"id": "job_1"}]}'
            def __enter__(self):
                return self
            def __exit__(self, exc_type, exc, tb):
                return False

        with patch("jobscraper_scraper.scrapling_runner.urlopen", return_value=FakeResponse()):
            payload = _request_json("https://api.example.com/test")

        self.assertEqual(payload, {"resultats": [{"id": "job_1"}]})

    def test_request_json_raises_for_invalid_non_empty_json(self) -> None:
        class FakeResponse:
            status = 200
            def read(self) -> bytes:
                return b'not-json'
            def __enter__(self):
                return self
            def __exit__(self, exc_type, exc, tb):
                return False

        with patch("jobscraper_scraper.scrapling_runner.urlopen", return_value=FakeResponse()):
            with self.assertRaises(json.JSONDecodeError):
                _request_json("https://api.example.com/test")

    def test_request_json_raises_for_empty_non_2xx_body(self) -> None:
        class FakeResponse:
            status = 404
            def read(self) -> bytes:
                return b""
            def __enter__(self):
                return self
            def __exit__(self, exc_type, exc, tb):
                return False

        with patch("jobscraper_scraper.scrapling_runner.urlopen", return_value=FakeResponse()):
            with self.assertRaises(RuntimeError) as context:
                _request_json("https://api.francetravail.io/test")

        self.assertIn("Empty response body", str(context.exception))

    def test_request_json_propagates_http_error(self) -> None:
        error = HTTPError(
            "https://api.example.com/test",
            401,
            "Unauthorized",
            hdrs=None,
            fp=None,
        )

        with patch("jobscraper_scraper.scrapling_runner.urlopen", side_effect=error):
            with self.assertRaises(HTTPError):
                _request_json("https://api.example.com/test")

    def test_france_travail_search_empty_results_for_204(self) -> None:
        coordinator = ProviderCoordinator(redis_url="")
        runner = ScraplingJobRunner(coordinator=coordinator)
        source = SourceConfig(source_type=SourceType.FRANCE_TRAVAIL, url="https://api.francetravail.io/")

        with patch.dict(
            "os.environ",
            {
                "FRANCE_TRAVAIL_CLIENT_ID": "client",
                "FRANCE_TRAVAIL_CLIENT_SECRET": "secret",
            },
        ), patch.object(
            ScraplingJobRunner,
            "_france_travail_token",
            return_value="token",
        ), patch(
            "jobscraper_scraper.scrapling_runner._request_json",
            return_value={},
        ):
            jobs = runner._france_travail_jobs(source, limit=10)

        self.assertEqual(jobs, [])

    def test_public_no_key_job_apis_are_normalized(self) -> None:
        cases = [
            (
                SourceType.ARBEITNOW,
                {"data": [{"title": "Security Analyst", "company_name": "SecureCo", "location": "Berlin", "description": "Monitor threats.", "url": "https://www.arbeitnow.com/jobs/security"}]},
                "https://www.arbeitnow.com/api/job-board-api",
            ),
            (
                SourceType.REMOTIVE,
                {"jobs": [{"title": "Security Analyst", "company_name": "RemoteCo", "candidate_required_location": "Worldwide", "description": "Monitor threats.", "url": "https://remotive.com/remote-jobs/security"}]},
                "https://remotive.com/api/remote-jobs",
            ),
            (
                SourceType.REMOTEOK,
                [{"legal": "notice"}, {"position": "Security Analyst", "company": "Remote OK Co", "location": "Worldwide", "description": "Monitor threats.", "apply_url": "https://remoteok.com/remote-jobs/security"}],
                "https://remoteok.com/api",
            ),
            (
                SourceType.JOBICY,
                {"jobs": [{"jobTitle": "Security Analyst", "companyName": "Jobicy Co", "jobGeo": "Worldwide", "jobDescription": "Monitor threats.", "url": "https://jobicy.com/jobs/security"}]},
                "https://jobicy.com/api/v2/remote-jobs",
            ),
        ]

        for source_type, payload, url in cases:
            with self.subTest(source_type=source_type):
                source = SourceConfig(source_type=source_type, url=url)
                with patch(
                    "jobscraper_scraper.scrapling_runner._request_json",
                    return_value=payload,
                ):
                    jobs = ScraplingJobRunner().scrape_preview(
                        ScrapeRequest(source=source, limit=10)
                    )

                self.assertEqual(len(jobs), 1)
                self.assertEqual(jobs[0].title, "Security Analyst")
                self.assertTrue(str(jobs[0].apply_url).startswith("https://"))

    def test_city_filter_allows_explicit_remote_role(self) -> None:
        source = SourceConfig(
            source_type=SourceType.ASHBY,
            url="https://api.ashbyhq.com/posting-api/job-board/example",
            metadata={
                "tags": [
                    "keyword:Security Analyst",
                    "city:Paris",
                    "country:France",
                    "remote-allowed",
                ]
            },
        )
        runner = ScraplingJobRunner()
        jobs = [
            runner._raw_api_job(
                source,
                title="Security Analyst",
                company="Example",
                location="Remote - Europe",
                description="Monitor and respond to security incidents.",
                apply_url="https://example.com/remote-security",
                raw={},
            )
        ]

        self.assertEqual(len(runner._filter_jobs(jobs, source)[1]), 1)

    def test_global_profile_matrix_keeps_only_relevant_local_roles(self) -> None:
        profiles = [
            {
                "name": "France cybersecurity",
                "country": "France",
                "city": "Paris",
                "keywords": ["Cybersecurity Analyst", "Penetration Tester"],
                "accepted": ("Security Analyst", "Paris, France"),
                "irrelevant": ("Account Executive", "Paris, France"),
                "wrong_location": ("Security Analyst", "Lyon, France"),
            },
            {
                "name": "Germany backend",
                "country": "Germany",
                "city": "Munich",
                "keywords": ["Backend Engineer"],
                "accepted": ("Backend Software Engineer", "München, Germany"),
                "irrelevant": ("Product Designer", "München, Germany"),
                "wrong_location": ("Backend Engineer", "Berlin, Germany"),
            },
            {
                "name": "United States data",
                "country": "United States",
                "city": "San Francisco",
                "keywords": ["Data Scientist"],
                "accepted": ("Senior Data Scientist", "San Francisco, CA"),
                "irrelevant": ("Sales Director", "San Francisco, CA"),
                "wrong_location": ("Data Scientist", "Austin, TX"),
            },
            {
                "name": "India security",
                "country": "India",
                "city": "Bangalore",
                "keywords": ["Security Analyst"],
                "accepted": ("Cybersecurity Analyst", "Bengaluru, India"),
                "irrelevant": ("Technical Recruiter", "Bengaluru, India"),
                "wrong_location": ("Security Analyst", "Mumbai, India"),
            },
            {
                "name": "Singapore machine learning",
                "country": "Singapore",
                "city": "Singapore",
                "keywords": ["Machine Learning Engineer"],
                "accepted": ("ML Engineer", "Singapore"),
                "irrelevant": ("Finance Analyst", "Singapore"),
                "wrong_location": ("Machine Learning Engineer", "Tokyo, Japan"),
            },
            {
                "name": "UAE cybersecurity",
                "country": "United Arab Emirates",
                "city": "Dubai",
                "keywords": ["Cybersecurity Engineer"],
                "accepted": ("Security Engineer", "Dubai, UAE"),
                "irrelevant": ("Civil Engineer", "Dubai, UAE"),
                "wrong_location": ("Security Engineer", "Abu Dhabi, UAE"),
            },
            {
                "name": "Japan data",
                "country": "Japan",
                "city": "Tokyo",
                "keywords": ["Data Analyst"],
                "accepted": ("Data Analyst", "Tokyo, Japan"),
                "irrelevant": ("Business Development Manager", "Tokyo, Japan"),
                "wrong_location": ("Data Analyst", "Osaka, Japan"),
            },
        ]

        runner = ScraplingJobRunner()
        for profile in profiles:
            with self.subTest(profile=profile["name"]):
                source = SourceConfig(
                    source_type=SourceType.ADZUNA,
                    url="https://api.adzuna.com/",
                    metadata={
                        "tags": [
                            *(f"keyword:{keyword}" for keyword in profile["keywords"]),
                            f"city:{profile['city']}",
                            f"country:{profile['country']}",
                        ]
                    },
                )
                jobs = [
                    runner._raw_api_job(
                        source,
                        title=title,
                        company="Relevant Employer",
                        location=location,
                        description=f"{title} role for the local team.",
                        apply_url=f"https://jobs.example.com/{index}",
                        raw={},
                    )
                    for index, (title, location) in enumerate(
                        [
                            profile["accepted"],
                            profile["irrelevant"],
                            profile["wrong_location"],
                        ],
                        start=1,
                    )
                ]

                _fetched, filtered = runner._filter_jobs(jobs, source)

                self.assertEqual(
                    [job.title for job in filtered],
                    [profile["accepted"][0]],
                )

    def test_remote_profile_matrix_understands_common_remote_terms(self) -> None:
        runner = ScraplingJobRunner()
        remote_descriptions = [
            ("France", "Télétravail possible depuis la France."),
            ("Spain", "Puesto remoto dentro de España."),
            ("Germany", "Homeoffice innerhalb Deutschlands."),
            ("United Arab Emirates", "العمل عن بعد متاح داخل الإمارات."),
            ("India", "भारत में दूरस्थ कार्य उपलब्ध है।"),
        ]

        for country, description in remote_descriptions:
            with self.subTest(country=country):
                source = SourceConfig(
                    source_type=SourceType.COMPANY_CAREER_PAGE,
                    url="https://jobs.example.com/",
                    metadata={
                        "tags": [
                            "keyword:Security Analyst",
                            f"country:{country}",
                            "city:Target City",
                            "remote-allowed",
                        ]
                    },
                )
                job = runner._raw_api_job(
                    source,
                    title="Security Analyst",
                    company="Remote Employer",
                    location="Remote",
                    description=description,
                    apply_url="https://jobs.example.com/security",
                    raw={},
                )

        self.assertEqual(len(runner._filter_jobs([job], source)[1]), 1)

    def test_remote_role_explicitly_tied_to_another_country_is_rejected(self) -> None:
        source = SourceConfig(
            source_type=SourceType.LEVER,
            url="https://api.lever.co/v0/postings/example?mode=json",
            metadata={
                "tags": [
                    "keyword:Software Engineer",
                    "city:Paris",
                    "country:France",
                    "remote-allowed",
                ]
            },
        )
        runner = ScraplingJobRunner()
        jobs = [
            runner._raw_api_job(
                source,
                title="Software Engineer",
                company="Example",
                location="Spain, Remote",
                description="Remote work is available within Spain.",
                apply_url="https://example.com/spain-remote",
                raw={},
            ),
            runner._raw_api_job(
                source,
                title="Software Engineer",
                company="Example",
                location="Remote - Europe",
                description="Work remotely from Europe.",
                apply_url="https://example.com/europe-remote",
                raw={},
            ),
        ]

        _fetched, filtered = runner._filter_jobs(jobs, source)

        self.assertEqual([job.apply_url for job in filtered], ["https://example.com/europe-remote"])

    def test_scrape_request_accepts_the_largest_api_fetch_budget(self) -> None:
        """/scrape/runs must accept the budget the API is willing to ask for.

        The API's per-plan budgets (SOURCE_FETCH_LIMITS in
        services/api/app/models.py's sibling router) top out at 120 for growth
        and scale. This model capped at 100, so every source of every paid run
        came back 422 and the whole run failed with nothing fetched. Duplicated
        as a literal rather than imported because the two services do not share
        a package; keep it in step with SOURCE_FETCH_LIMIT_CEILING.
        """
        largest_api_plan_budget = 120

        request = ScrapeRequest(
            source=SourceConfig(
                source_type=SourceType.FRANCE_TRAVAIL,
                url="https://example.com/jobs",
            ),
            limit=largest_api_plan_budget,
        )

        self.assertEqual(request.limit, largest_api_plan_budget)
        self.assertGreaterEqual(SCRAPE_REQUEST_LIMIT_CEILING, largest_api_plan_budget)


class LiveJobSourceSmokeTests(unittest.TestCase):
    @unittest.skipUnless(
        os.getenv("RUN_LIVE_JOB_SOURCE_TESTS") == "1",
        "Set RUN_LIVE_JOB_SOURCE_TESTS=1 to call configured public job APIs.",
    )
    def test_adzuna_returns_real_apply_links_for_a_supported_market(self) -> None:
        if not os.getenv("ADZUNA_APP_ID") or not os.getenv("ADZUNA_APP_KEY"):
            self.skipTest("ADZUNA_APP_ID and ADZUNA_APP_KEY are required.")

        source = SourceConfig(
            source_type=SourceType.ADZUNA,
            url="https://api.adzuna.com/",
            metadata={
                "tags": [
                    "keyword:Data Scientist",
                    "city:Paris",
                    "country:France",
                    "remote-allowed",
                ]
            },
        )

        jobs = ScraplingJobRunner().scrape_preview(
            ScrapeRequest(source=source, limit=10)
        )

        self.assertTrue(jobs, "Adzuna returned no relevant Paris data-science jobs.")
        self.assertTrue(
            all(job.apply_url and job.apply_url.startswith("http") for job in jobs),
            "Every live result must include a real external apply URL.",
        )


if __name__ == "__main__":
    unittest.main()
