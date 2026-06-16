import unittest
import os
from unittest.mock import patch

from app.models import JobSourceDiscoveryRequest, LegalAcceptanceCreate, SourceCreate, SourceType, UserProfileUpdate
from app.repository import InMemoryRepository, NotFoundError, _normalize_url, reset_request_context, set_request_context
from app.scraper_client import _request_for_source
from app.source_discovery import discover_sources, source_create_from_choice


class JobSearchWorkflowTests(unittest.TestCase):
    def test_legal_acceptance_and_product_tour_are_saved_per_user(self) -> None:
        from app.api.v1.router import accept_legal_terms, get_legal_acceptance

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="legal-customer",
            email="legal@example.com",
            name="Legal Customer",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            before = get_legal_acceptance(repo)
            accepted = accept_legal_terms(
                LegalAcceptanceCreate(
                    accepted=True,
                    data_processing_acknowledged=True,
                ),
                repo,
            )
            repo.update_profile(
                UserProfileUpdate(
                    product_tour_completed_at=accepted.accepted_at,
                )
            )
            after = get_legal_acceptance(repo)
            updated_profile = repo.get_me()
        finally:
            reset_request_context(context)

        self.assertFalse(before.is_current)
        self.assertTrue(accepted.is_current)
        self.assertTrue(after.is_current)
        self.assertIsNotNone(updated_profile.product_tour_completed_at)

    def test_source_discovery_includes_location_aware_sources(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            city="Paris",
            keywords=["data scientist", "machine learning engineer"],
        )
        with patch.dict(
            os.environ,
            {
                "FRANCE_TRAVAIL_CLIENT_ID": "test-client",
                "FRANCE_TRAVAIL_CLIENT_SECRET": "test-secret",
            },
            clear=False,
        ):
            sources = discover_sources(request)
        source_ids = {source.id for source in sources}

        self.assertIn("france_travail", source_ids)
        self.assertIn("fr_mistral_lever", source_ids)
        self.assertIn("fr_qonto_lever", source_ids)
        self.assertIn("fr_alan_ashby", source_ids)
        self.assertIn("fr_360learning_lever", source_ids)
        self.assertNotIn("apec", source_ids)
        self.assertNotIn("welcome_to_the_jungle", source_ids)
        self.assertNotIn("greenhouse", source_ids)
        self.assertNotIn("lever", source_ids)
        self.assertTrue(any(source.recommended for source in sources))

    def test_source_create_keeps_search_context_tags(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="United States",
            city="San Francisco",
            region="California",
            keywords=["backend engineer"],
        )
        with patch.dict(
            os.environ,
            {
                "USAJOBS_API_KEY": "test-key",
                "USAJOBS_USER_AGENT": "test@example.com",
            },
            clear=False,
        ):
            choice = next(source for source in discover_sources(request) if source.id == "usajobs")
        payload = source_create_from_choice(choice, request)

        self.assertIn("adapter:usajobs", payload.tags)
        self.assertIn("connector:usajobs", payload.tags)
        self.assertIn("country:United States", payload.tags)
        self.assertIn("city:San Francisco", payload.tags)
        self.assertIn("keyword:backend engineer", payload.tags)

    def test_selectable_discovery_sources_use_real_public_links(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            city="Paris",
            keywords=["software engineer"],
        )

        selectable = [
            source
            for source in discover_sources(request)
            if source.availability_status.value in {"available", "requires_api_config_or_available"}
        ]

        self.assertTrue(selectable)
        self.assertTrue(all("example.com" not in str(source.url) for source in selectable))
        self.assertTrue(all(str(source.url).startswith("https://") for source in selectable))

    def test_unconfigured_api_sources_are_omitted(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            city="Paris",
            keywords=["security analyst"],
        )
        api_variables = {
            "FRANCE_TRAVAIL_CLIENT_ID": "",
            "FRANCE_TRAVAIL_CLIENT_SECRET": "",
            "USAJOBS_API_KEY": "",
            "USAJOBS_USER_AGENT": "",
            "ADZUNA_APP_ID": "",
            "ADZUNA_APP_KEY": "",
            "JOOBLE_API_KEY": "",
        }

        with patch.dict(os.environ, api_variables, clear=False):
            source_ids = {source.id for source in discover_sources(request)}

        self.assertNotIn("france_travail", source_ids)
        self.assertNotIn("adzuna", source_ids)
        self.assertNotIn("jooble", source_ids)
        self.assertIn("fr_mistral_lever", source_ids)
        self.assertIn("fr_alan_ashby", source_ids)

    def test_only_configured_api_source_is_returned(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            city="Paris",
            keywords=["security analyst"],
        )
        api_variables = {
            "FRANCE_TRAVAIL_CLIENT_ID": "",
            "FRANCE_TRAVAIL_CLIENT_SECRET": "",
            "USAJOBS_API_KEY": "",
            "USAJOBS_USER_AGENT": "",
            "ADZUNA_APP_ID": "test-app",
            "ADZUNA_APP_KEY": "test-key",
            "JOOBLE_API_KEY": "",
        }

        with patch.dict(os.environ, api_variables, clear=False):
            sources = discover_sources(request)

        api_source_ids = {source.id for source in sources if source.type == SourceType.api}
        self.assertEqual(api_source_ids, {"adzuna"})

    def test_france_company_connectors_keep_distinct_adapter_identity(self) -> None:
        request = JobSourceDiscoveryRequest(
            country="France",
            locations=["Paris, France", "Lyon, France"],
            keywords=["backend engineer"],
        )
        choices = {source.id: source for source in discover_sources(request)}
        mistral = source_create_from_choice(choices["fr_mistral_lever"], request)
        qonto = source_create_from_choice(choices["fr_qonto_lever"], request)

        self.assertIn("adapter:lever", mistral.tags)
        self.assertIn("connector:fr_mistral_lever", mistral.tags)
        self.assertIn("connector:fr_qonto_lever", qonto.tags)
        self.assertIn("city:Paris", mistral.tags)
        self.assertIn("city:Lyon", mistral.tags)
        self.assertNotEqual(str(mistral.url), str(qonto.url))

    def test_legacy_unsupported_france_sources_are_retired_without_deleting_jobs(self) -> None:
        repo = InMemoryRepository()
        source = repo.create_source(
            SourceCreate(
                name="APEC",
                type=SourceType.job_board,
                url="https://www.apec.fr/candidat/recherche-emploi.html",
                tags=["job-search", "adapter:apec", "country:France"],
            )
        )
        snapshot = repo.snapshot()

        restored = InMemoryRepository()
        restored.load_snapshot(snapshot)

        retired = restored.get_source(source.id)
        self.assertFalse(retired.is_active)
        self.assertIn("retired-unsupported", retired.tags)
        self.assertNotIn(source.id, {item.id for item in restored.list_sources()})

    def test_public_ats_json_connectors_use_static_scrapling_fetching(self) -> None:
        repo = InMemoryRepository()
        source = repo.create_source(
            SourceCreate(
                name="Mistral AI careers",
                type=SourceType.ats,
                url="https://api.lever.co/v0/postings/mistral?mode=json",
                tags=[
                    "job-search",
                    "connector:fr_mistral_lever",
                    "adapter:lever",
                    "country:France",
                ],
            )
        )

        request = _request_for_source(source, limit=25)

        self.assertEqual(request["source"]["source_type"], "lever")
        self.assertEqual(request["source"]["fetch_mode"], "static")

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

    def test_deleting_one_source_does_not_remove_other_sources_or_tenants(self) -> None:
        repo = InMemoryRepository()
        first_context = set_request_context("user_a", "tenant_a")
        try:
            first = repo.create_source(
                SourceCreate(name="First", type=SourceType.ats, url="https://first.example/jobs"),
                tenant_id="tenant_a",
            )
            second = repo.create_source(
                SourceCreate(name="Second", type=SourceType.ats, url="https://second.example/jobs"),
                tenant_id="tenant_a",
            )
        finally:
            reset_request_context(first_context)

        other_context = set_request_context("user_b", "tenant_b")
        try:
            other = repo.create_source(
                SourceCreate(name="Other tenant", type=SourceType.ats, url="https://other.example/jobs"),
                tenant_id="tenant_b",
            )
        finally:
            reset_request_context(other_context)

        first_context = set_request_context("user_a", "tenant_a")
        try:
            repo.delete_source(first.id)
            remaining = {source.id for source in repo.list_sources()}
        finally:
            reset_request_context(first_context)

        self.assertNotIn(first.id, repo.sources)
        self.assertIn(second.id, remaining)
        self.assertIn(other.id, repo.sources)

        other_context = set_request_context("user_b", "tenant_b")
        try:
            with self.assertRaises(NotFoundError):
                repo.delete_source(second.id)
        finally:
            reset_request_context(other_context)

    def test_activating_search_sources_does_not_disable_saved_sources(self) -> None:
        repo = InMemoryRepository()
        context = set_request_context("user_a", "tenant_a")
        try:
            previous = repo.create_source(
                SourceCreate(
                    name="Previous source",
                    type=SourceType.ats,
                    url="https://previous.example/jobs",
                    is_active=True,
                ),
                tenant_id="tenant_a",
            )
            newly_selected = repo.create_source(
                SourceCreate(
                    name="New source",
                    type=SourceType.ats,
                    url="https://new.example/jobs",
                    is_active=False,
                ),
                tenant_id="tenant_a",
            )

            repo.activate_sources("tenant_a", [newly_selected.id])
        finally:
            reset_request_context(context)

        self.assertTrue(repo.sources[previous.id].is_active)
        self.assertTrue(repo.sources[newly_selected.id].is_active)

    def test_source_delete_requires_authentication_when_auth_is_enforced(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = settings.auth_required
        settings.auth_required = True
        try:
            response = client.delete("/v1/sources/source_missing")
        finally:
            settings.auth_required = previous

        self.assertEqual(response.status_code, 401)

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
                    "selected_sources": ["fr_mistral_lever"],
                },
            )

        self.assertEqual(response.status_code, 202)
        run_id = response.json()["scrape_run_id"]
        listings_response = client.get(f"/v1/job-search/runs/{run_id}/listings")
        self.assertEqual(listings_response.status_code, 200)
        self.assertGreaterEqual(listings_response.json()["jobs_found"], 1)

    def test_saving_sources_does_not_require_rewarded_ad_credit(self) -> None:
        from app.api.v1.router import save_job_search_sources
        from app.config import settings
        from app.models import JobSourceSaveRequest

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="save-only-customer",
            email="save-only@example.com",
            name="Save Only Customer",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        previous = settings.rewarded_ads_enabled
        settings.rewarded_ads_enabled = True
        try:
            response = save_job_search_sources(
                JobSourceSaveRequest(
                    country="France",
                    city="Paris",
                    keywords=["backend engineer"],
                    selected_sources=["fr_mistral_lever"],
                ),
                repo,
            )
        finally:
            settings.rewarded_ads_enabled = previous
            reset_request_context(context)

        self.assertEqual(response.saved_count, 1)
        self.assertEqual(response.sources[0].tenant_id, profile.tenant_id)

    def test_saving_rejects_unavailable_source_when_ui_is_bypassed(self) -> None:
        from fastapi import HTTPException

        from app.api.v1.router import save_job_search_sources
        from app.models import JobSourceSaveRequest

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="unavailable-source-customer",
            email="unavailable-source@example.com",
            name="Unavailable Source Customer",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            with self.assertRaises(HTTPException) as caught:
                save_job_search_sources(
                    JobSourceSaveRequest(
                        country="France",
                        city="Paris",
                        keywords=["backend engineer"],
                        selected_sources=["workday"],
                    ),
                    repo,
                )
        finally:
            reset_request_context(context)

        self.assertEqual(caught.exception.status_code, 400)
        self.assertEqual(repo.list_sources(profile.tenant_id), [])

    def test_demo_auth_session_is_closed_in_production_clerk_mode(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = (
            settings.auth_required,
            settings.auth_provider,
            settings.environment,
        )
        settings.auth_required = True
        settings.auth_provider = "clerk"
        settings.environment = "production"
        try:
            response = client.post(
                "/v1/auth/session",
                json={"name": "Blocked Demo", "email": "blocked@example.com"},
            )
        finally:
            (
                settings.auth_required,
                settings.auth_provider,
                settings.environment,
            ) = previous

        self.assertEqual(response.status_code, 401)

    def test_existing_demo_token_is_rejected_in_production_clerk_mode(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = (
            settings.auth_required,
            settings.auth_provider,
            settings.environment,
        )
        settings.auth_required = True
        settings.auth_provider = "demo"
        settings.environment = "development"
        session = client.post(
            "/v1/auth/session",
            json={"name": "Old Demo", "email": "old-demo@example.com"},
        )
        token = session.json()["access_token"]

        settings.auth_provider = "clerk"
        settings.environment = "production"
        try:
            response = client.get(
                "/v1/profile",
                headers={"Authorization": f"Bearer {token}"},
            )
        finally:
            (
                settings.auth_required,
                settings.auth_provider,
                settings.environment,
            ) = previous

        self.assertEqual(response.status_code, 401)

    def test_platform_owner_can_switch_own_testing_plan_without_stripe(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = (
            settings.auth_required,
            settings.auth_provider,
            settings.environment,
            settings.platform_owner_email,
        )
        settings.auth_required = True
        settings.auth_provider = "demo"
        settings.environment = "development"
        settings.platform_owner_email = "ibrsaou@gmail.com"
        try:
            session = client.post(
                "/v1/auth/session",
                json={"name": "JobScraper Owner", "email": "ibrsaou@gmail.com"},
            )
            token = session.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            upgraded = client.patch(
                "/v1/admin/testing-plan",
                json={"plan": "growth"},
                headers=headers,
            )
            restored = client.patch(
                "/v1/admin/testing-plan",
                json={"plan": "starter"},
                headers=headers,
            )
        finally:
            (
                settings.auth_required,
                settings.auth_provider,
                settings.environment,
                settings.platform_owner_email,
            ) = previous

        self.assertEqual(upgraded.status_code, 200)
        self.assertEqual(upgraded.json()["plan"], "growth")
        self.assertIsNone(upgraded.json()["stripe_subscription_id"])
        self.assertEqual(restored.status_code, 200)
        self.assertEqual(restored.json()["plan"], "starter")

    def test_non_owner_cannot_use_testing_plan_switch(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = (
            settings.auth_required,
            settings.auth_provider,
            settings.environment,
            settings.platform_owner_email,
        )
        settings.auth_required = True
        settings.auth_provider = "demo"
        settings.environment = "development"
        settings.platform_owner_email = "ibrsaou@gmail.com"
        try:
            session = client.post(
                "/v1/auth/session",
                json={"name": "Regular Customer", "email": "customer@example.com"},
            )
            response = client.patch(
                "/v1/admin/testing-plan",
                json={"plan": "growth"},
                headers={"Authorization": f"Bearer {session.json()['access_token']}"},
            )
        finally:
            (
                settings.auth_required,
                settings.auth_provider,
                settings.environment,
                settings.platform_owner_email,
            ) = previous

        self.assertEqual(response.status_code, 403)

    def test_customer_cannot_self_upgrade_through_tenant_update(self) -> None:
        from app.config import settings

        client = self._test_client()
        previous = (
            settings.auth_required,
            settings.auth_provider,
            settings.environment,
        )
        settings.auth_required = True
        settings.auth_provider = "demo"
        settings.environment = "development"
        try:
            session = client.post(
                "/v1/auth/session",
                json={"name": "Plan Bypass Test", "email": "plan-bypass@example.com"},
            )
            token = session.json()["access_token"]
            user = session.json()["user"]
            response = client.patch(
                f"/v1/tenants/{user['tenant_id']}",
                json={"plan": "growth"},
                headers={"Authorization": f"Bearer {token}"},
            )
        finally:
            (
                settings.auth_required,
                settings.auth_provider,
                settings.environment,
            ) = previous

        self.assertEqual(response.status_code, 422)

    def test_rewarded_ads_do_not_gate_scraping_until_live_switch_is_enabled(self) -> None:
        from fastapi import HTTPException

        from app.api.v1.router import _consume_free_scrape_credit
        from app.config import settings

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="ads-live-switch-customer",
            email="ads-live-switch@example.com",
            name="Ads Live Switch Customer",
        )
        previous = (settings.rewarded_ads_enabled, settings.rewarded_ads_live)
        settings.rewarded_ads_enabled = True
        settings.rewarded_ads_live = False
        try:
            _consume_free_scrape_credit(repo, profile, "starter", None)
            settings.rewarded_ads_live = True
            with self.assertRaises(HTTPException) as caught:
                _consume_free_scrape_credit(repo, profile, "starter", None)
        finally:
            settings.rewarded_ads_enabled, settings.rewarded_ads_live = previous

        self.assertEqual(caught.exception.status_code, 402)

    def test_start_route_rejects_new_source_when_saved_limit_is_full(self) -> None:
        from fastapi import BackgroundTasks, HTTPException

        from app.api.v1.router import start_job_search
        from app.models import JobSearchStartRequest
        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="source-limit-customer",
            email="source-limit@example.com",
            name="Source Limit Customer",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            for index in range(3):
                repo.create_source(
                    SourceCreate(
                        name=f"Saved source {index + 1}",
                        type=SourceType.ats,
                        url=f"https://saved-{index + 1}.example/jobs",
                    ),
                    tenant_id=profile.tenant_id,
                )
            existing_ids = {source.id for source in repo.list_sources(profile.tenant_id)}

            with self.assertRaises(HTTPException) as caught:
                start_job_search(
                    JobSearchStartRequest(
                        country="France",
                        city="Paris",
                        keywords=["backend engineer"],
                        selected_sources=["fr_mistral_lever"],
                    ),
                    BackgroundTasks(),
                    repo,
                )
        finally:
            reset_request_context(context)

        customer_sources = {
            source.id
            for source in repo.sources.values()
            if source.tenant_id == profile.tenant_id
        }
        self.assertEqual(caught.exception.status_code, 409)
        self.assertEqual(customer_sources, existing_ids)
        self.assertTrue(
            all(
                source.is_active
                for source in repo.sources.values()
                if source.tenant_id == profile.tenant_id
            )
        )

    def _test_client(self):
        try:
            from fastapi.testclient import TestClient
            from app.config import settings

            settings.state_database_url = None
            settings.state_file_path = None
            from app.main import create_app
        except ModuleNotFoundError as error:
            self.skipTest(f"FastAPI route tests need service dependencies installed: {error.name}")
        return TestClient(create_app())


if __name__ == "__main__":
    unittest.main()
