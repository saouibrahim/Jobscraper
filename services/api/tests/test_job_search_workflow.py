import os
import asyncio
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from app.models import (
    JobCreate,
    JobSearchRunStatus,
    JobSearchStartRequest,
    JobSearchPreferencesUpdate,
    LegalAcceptanceCreate,
    ScrapeRunCreate,
    ScrapeRunStatus,
    SourceCreate,
    SourceRead,
    TenantPlan,
    SourceType,
    UserProfileUpdate,
)
from app.repository import InMemoryRepository, NotFoundError, _normalize_url, reset_request_context, set_request_context
from app.scraper_client import _request_for_source
from app.source_catalog import default_source_catalog, matching_catalog_sources, source_create_from_catalog
from app.market_source_inventory import LOCAL_MARKET_SITES, iter_market_source_candidates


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

    def test_catalog_matches_france_preferences_automatically(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Security Analyst"],
                "target_locations": ["Paris, France"],
            }
        )
        api_variables = {
            "FRANCE_TRAVAIL_CLIENT_ID": "",
            "FRANCE_TRAVAIL_CLIENT_SECRET": "",
            "ADZUNA_APP_ID": "",
            "ADZUNA_APP_KEY": "",
        }

        with patch.dict(os.environ, api_variables, clear=False):
            source_ids = {
                source.id
                for source in matching_catalog_sources(
                    repo.list_catalog_sources(),
                    preferences,
                )
            }

        self.assertNotIn("france_travail", source_ids)
        self.assertNotIn("adzuna_france", source_ids)
        self.assertIn("fr_mistral_lever", source_ids)
        self.assertIn("fr_qonto_lever", source_ids)
        self.assertIn("fr_alan_ashby", source_ids)
        self.assertIn("fr_360learning_lever", source_ids)

    def test_configured_france_apis_join_automatic_coverage(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Data Scientist"],
                "target_locations": ["France"],
            }
        )
        api_variables = {
            "FRANCE_TRAVAIL_CLIENT_ID": "test-client",
            "FRANCE_TRAVAIL_CLIENT_SECRET": "test-secret",
            "ADZUNA_APP_ID": "test-app",
            "ADZUNA_APP_KEY": "test-key",
        }

        with patch.dict(os.environ, api_variables, clear=False):
            sources = matching_catalog_sources(
                repo.list_catalog_sources(),
                preferences,
            )

        api_source_ids = {source.id for source in sources if source.type == SourceType.api}
        self.assertTrue({"france_travail", "adzuna_france"}.issubset(api_source_ids))

    def test_configured_reed_api_joins_united_kingdom_coverage(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Security Analyst"],
                "target_locations": ["London, United Kingdom"],
            }
        )

        with patch.dict(os.environ, {"REED_API_KEY": "test-key"}, clear=False):
            source_ids = {
                source.id
                for source in matching_catalog_sources(
                    repo.list_catalog_sources(),
                    preferences,
                )
            }

        self.assertIn("reed_uk", source_ids)

    def test_city_tagged_company_source_is_not_used_for_another_city(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Security Analyst"],
                "target_locations": ["Lyon, France"],
            }
        )

        with patch.dict(os.environ, {"ADZUNA_APP_ID": "id", "ADZUNA_APP_KEY": "key"}, clear=False):
            source_ids = {
                source.id
                for source in matching_catalog_sources(repo.list_catalog_sources(), preferences)
            }

        self.assertIn("adzuna_france", source_ids)
        self.assertNotIn("fr_mistral_lever", source_ids)
        self.assertNotIn("fr_qonto_lever", source_ids)
        self.assertNotIn("fr_alan_ashby", source_ids)
        self.assertNotIn("fr_360learning_lever", source_ids)

    def test_catalog_source_materialization_keeps_preference_tags(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Backend Engineer"],
                "target_locations": ["Paris, France", "Lyon, France"],
                "remote_preference": "hybrid_or_remote",
                "employment_types": ["internship", "apprenticeship"],
            }
        )
        catalog = {source.id: source for source in repo.list_catalog_sources()}
        mistral = source_create_from_catalog(catalog["fr_mistral_lever"], preferences)
        qonto = source_create_from_catalog(catalog["fr_qonto_lever"], preferences)

        self.assertIn("adapter:lever", mistral.tags)
        self.assertIn("connector:fr_mistral_lever", mistral.tags)
        self.assertIn("connector:fr_qonto_lever", qonto.tags)
        self.assertIn("city:paris", mistral.tags)
        self.assertNotIn("city:lyon", mistral.tags)
        self.assertIn("keyword:Backend Engineer", mistral.tags)
        self.assertIn("remote-allowed", mistral.tags)
        self.assertIn("employment-type:internship", mistral.tags)
        self.assertIn("employment-type:apprenticeship", mistral.tags)
        self.assertNotEqual(str(mistral.url), str(qonto.url))

    def test_catalog_source_does_not_inherit_uncovered_country_tags(self) -> None:
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Security Analyst"],
                "target_locations": ["Paris, France", "Berlin, Germany"],
            }
        )
        catalog = {source.id: source for source in repo.list_catalog_sources()}

        source = source_create_from_catalog(catalog["fr_mistral_lever"], preferences)

        self.assertIn("country:france", source.tags)
        self.assertIn("city:paris", source.tags)
        self.assertNotIn("country:germany", source.tags)
        self.assertNotIn("city:berlin", source.tags)

    def test_source_catalog_is_persisted_in_repository_state(self) -> None:
        repo = InMemoryRepository()
        snapshot = repo.snapshot()
        restored = InMemoryRepository()
        restored.load_snapshot(snapshot)

        self.assertEqual(
            {source.id for source in restored.list_catalog_sources()},
            {source.id for source in repo.list_catalog_sources()},
        )

    def test_market_inventory_contains_ten_candidates_per_supported_country(self) -> None:
        candidates = list(iter_market_source_candidates())
        counts = {
            country: sum(
                candidate["country"] == country
                for candidate in candidates
            )
            for country in LOCAL_MARKET_SITES
        }

        self.assertEqual(len(LOCAL_MARKET_SITES), 32)
        self.assertEqual(set(counts.values()), {10})
        self.assertEqual(len(candidates), 320)

    def test_market_candidates_now_enter_searches_and_are_gated_at_fetch_time(self) -> None:
        """The inverse of what this asserted before, deliberately.

        Unverified market candidates used to be excluded from selection, because
        nothing checked whether a site consented to being crawled and
        "unverified" was standing in for that. robots.txt enforcement now answers
        the question directly, per site, at fetch time
        (services/scraper/app/jobscraper_scraper/robots.py), so selection is
        about relevance and consent is asked of the site itself.

        Note what this does NOT assert: that every matched source will be
        scraped. LinkedIn is selected here and its robots.txt disallows the jobs
        path, so the gate skips it. Being selected is permission to *ask*.
        """
        repo = InMemoryRepository()
        preferences = repo.preferences.model_copy(
            update={
                "target_titles": ["Security Analyst"],
                "target_locations": ["Tokyo, Japan"],
                "remote_preference": "any",
            }
        )

        matched = matching_catalog_sources(repo.list_catalog_sources(), preferences)

        self.assertTrue(matched)
        self.assertTrue(all(source.is_active for source in matched))
        self.assertTrue(
            any("catalog-candidate" in source.tags for source in matched),
            "market candidates should now be reachable by a customer search",
        )

    def test_linkedin_catalog_entry_requires_permission_and_specific_connector(self) -> None:
        client = self._test_client()
        catalog = client.get("/v1/admin/source-catalog").json()
        linkedin = next(
            source
            for source in catalog
            if source["name"] == "LinkedIn Jobs"
        )

        without_permission = client.patch(
            f"/v1/admin/source-catalog/{linkedin['id']}",
            json={
                "is_active": True,
                "verification_status": "verified",
            },
        )
        without_connector = client.patch(
            f"/v1/admin/source-catalog/{linkedin['id']}",
            json={
                "is_active": True,
                "verification_status": "verified",
                "permission_reference": "LinkedIn agreement example",
                "access_method": "partner_feed",
            },
        )

        self.assertEqual(without_permission.status_code, 409)
        self.assertEqual(without_connector.status_code, 409)

    def test_restricted_catalog_entries_include_owner_authorization_guidance(self) -> None:
        repo = InMemoryRepository()
        restricted = {
            source.name: source
            for source in repo.list_catalog_sources()
            if source.permission_required
        }

        self.assertEqual(set(restricted), {"LinkedIn Jobs", "Indeed", "Glassdoor Jobs"})
        for source in restricted.values():
            self.assertIsNotNone(source.authorization_url)
            self.assertIsNotNone(source.documentation_url)
            self.assertIsNotNone(source.terms_url)
            self.assertGreaterEqual(len(source.setup_steps), 6)
        # is_active is no longer asserted false here. These three stayed switched
        # off as a stand-in for a consent check; robots.txt now performs that
        # check per fetch, and LinkedIn's disallows the jobs path, so it is
        # refused where it matters rather than hidden from selection. The
        # authorization metadata above still has to be present, because it is
        # what an operator needs in order to obtain real access.

    def test_a_stored_catalog_does_not_pin_candidates_to_their_old_activation(self) -> None:
        """Activating the catalog in code has to reach an existing database.

        The catalog is persisted, and on load the stored row won every field.
        So switching the 320 market candidates on changed nothing in
        production: every stored row still said is_active false, and the
        defaults only ever seed a fresh database. The run kept selecting 21
        sources and the deploy looked like a no-op.
        """
        repo = InMemoryRepository()
        snapshot = repo.snapshot()
        candidate_id = next(
            source.id
            for source in repo.list_catalog_sources()
            if "catalog-candidate" in source.tags
        )
        # Simulate the production rows, written before the activation shipped.
        snapshot["source_catalog"][candidate_id]["is_active"] = False

        restored = InMemoryRepository()
        restored.load_snapshot(snapshot)

        self.assertTrue(restored.get_catalog_source(candidate_id).is_active)

    def test_existing_catalog_snapshot_receives_new_authorization_metadata(self) -> None:
        repo = InMemoryRepository()
        snapshot = repo.snapshot()
        linkedin_id = next(
            source.id
            for source in repo.list_catalog_sources()
            if source.name == "LinkedIn Jobs"
        )
        snapshot["source_catalog"][linkedin_id].pop("authorization_url", None)
        snapshot["source_catalog"][linkedin_id].pop("documentation_url", None)
        snapshot["source_catalog"][linkedin_id].pop("terms_url", None)
        snapshot["source_catalog"][linkedin_id].pop("setup_steps", None)

        restored = InMemoryRepository()
        restored.load_snapshot(snapshot)
        linkedin = restored.get_catalog_source(linkedin_id)

        self.assertIsNotNone(linkedin.authorization_url)
        self.assertIsNotNone(linkedin.documentation_url)
        self.assertIsNotNone(linkedin.terms_url)
        self.assertGreaterEqual(len(linkedin.setup_steps), 6)

    def test_every_supported_country_has_executable_onsite_coverage(self) -> None:
        repo = InMemoryRepository()
        catalog = repo.list_catalog_sources()

        for country in LOCAL_MARKET_SITES:
            with self.subTest(country=country):
                preferences = repo.preferences.model_copy(
                    update={
                        "target_titles": ["Software Engineer"],
                        "target_locations": [country],
                        "remote_preference": "onsite",
                    }
                )
                matched = matching_catalog_sources(catalog, preferences)

                # The coverage floor is the point of this test and still holds.
                # The catalog-candidate exclusion that used to sit here was the
                # old verification gate; robots.txt replaced it at fetch time.
                self.assertGreaterEqual(len(matched), 10)
                self.assertTrue(all(source.is_active for source in matched))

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

    def test_same_role_from_two_sources_is_ingested_once(self) -> None:
        """Aggregators republish a posting under their own link, so the same job
        arrives from several sources with different URLs. The URL check cannot
        collapse those; identity matching has to reach across sources."""
        repo = InMemoryRepository()
        tokens = set_request_context("user_test", "tenant_test")
        try:
            board = repo.create_source(
                SourceCreate(
                    name="Company board",
                    type=SourceType.company_site,
                    url="https://example.com/careers",
                    tags=["test"],
                ),
                tenant_id="tenant_test",
            )
            aggregator = repo.create_source(
                SourceCreate(
                    name="Aggregator",
                    type=SourceType.job_board,
                    url="https://aggregator.example/jobs",
                    tags=["test"],
                ),
                tenant_id="tenant_test",
            )
            listing = {
                "title": "Backend Engineer",
                "company": "Example",
                "location": "Paris",
            }
            repo.ingest_scraped_jobs_detailed(
                board.id,
                [{**listing, "apply_url": "https://example.com/jobs/1"}],
            )
            second = repo.ingest_scraped_jobs_detailed(
                aggregator.id,
                [{**listing, "apply_url": "https://aggregator.example/listing/9f3a"}],
            )
        finally:
            reset_request_context(tokens)

        self.assertEqual(len(second), 1)
        tenant_jobs = [job for job in repo.jobs.values() if job.tenant_id == "tenant_test"]
        self.assertEqual(len(tenant_jobs), 1)
        self.assertEqual(str(tenant_jobs[0].url), "https://example.com/jobs/1")

    def test_every_catalog_adapter_maps_to_its_own_scraper_source_type(self) -> None:
        """An adapter missing from PUBLIC_FEED_ADAPTERS degrades to "custom",
        which sends the source down the HTML path instead of its API one. That
        fails silently — the scrape returns nothing rather than erroring — and
        unit tests that build a SourceConfig directly never see it."""
        from app.scraper_client import _scraper_source_type

        api_adapters = {
            source.adapter_id
            for source in default_source_catalog()
            if source.is_active and source.type == SourceType.api
        }
        self.assertTrue(api_adapters)

        for adapter_id in sorted(api_adapters):
            with self.subTest(adapter=adapter_id):
                source = SourceRead(
                    id=f"src_{adapter_id}",
                    tenant_id="tenant_test",
                    name=adapter_id,
                    type=SourceType.api,
                    url="https://example.com/api",
                    tags=[f"adapter:{adapter_id}"],
                    cadence_minutes=1440,
                    is_active=True,
                    total_jobs_discovered=0,
                    last_run_at=None,
                    created_at=datetime.now(timezone.utc),
                    updated_at=datetime.now(timezone.utc),
                )
                self.assertEqual(_scraper_source_type(source), adapter_id)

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

    def test_customer_source_discovery_route_was_removed(self) -> None:
        client = self._test_client()
        response = client.post(
            "/v1/job-search/discover-sources",
            json={"country": "France", "city": "Paris", "keywords": ["data scientist"]},
        )

        self.assertEqual(response.status_code, 404)

    def test_customer_cannot_manage_catalog_or_run_internal_source_endpoint(self) -> None:
        client = self._test_client()
        session = client.post(
            "/v1/auth/session",
            json={"name": "Catalog Customer", "email": "catalog-customer@example.com"},
        )
        headers = {"Authorization": f"Bearer {session.json()['access_token']}"}

        catalog_response = client.get("/v1/admin/source-catalog", headers=headers)
        scrape_response = client.post(
            "/v1/scrape-runs",
            json={"source_id": "source_internal", "limit": 10},
            headers=headers,
        )

        self.assertEqual(catalog_response.status_code, 403)
        self.assertEqual(scrape_response.status_code, 403)

    def test_application_tracker_is_pro_only_and_supports_delete(self) -> None:
        client = self._test_client()
        from app.dependencies import repository

        session = client.post(
            "/v1/auth/session",
            json={"name": "Tracker Customer", "email": "tracker-customer@example.com"},
        )
        profile = session.json()["user"]
        headers = {"Authorization": f"Bearer {session.json()['access_token']}"}

        starter_response = client.get("/v1/applications/kanban", headers=headers)
        self.assertEqual(starter_response.status_code, 403)

        repository.update_tenant_billing(profile["tenant_id"], plan=TenantPlan.growth)
        context = set_request_context(profile["id"], profile["tenant_id"])
        try:
            job = repository.create_job(
                JobCreate(
                    title="Security Analyst",
                    company="Secure Co",
                    location="Paris, France",
                    url="https://example.com/jobs/security-analyst",
                ),
                tenant_id=profile["tenant_id"],
            )
        finally:
            reset_request_context(context)

        created = client.post(
            "/v1/applications",
            json={"job_id": job.id, "stage": "wishlist"},
            headers=headers,
        )
        self.assertEqual(created.status_code, 201)
        application_id = created.json()["id"]

        deleted = client.delete(f"/v1/applications/{application_id}", headers=headers)
        self.assertEqual(deleted.status_code, 204)
        after_delete = client.get("/v1/applications/kanban", headers=headers)
        self.assertEqual(after_delete.status_code, 200)
        self.assertFalse(
            any(
                application["id"] == application_id
                for column in after_delete.json()["columns"]
                for application in column["applications"]
            )
        )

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
                json={},
            )

        self.assertEqual(response.status_code, 202)
        self.assertGreaterEqual(response.json()["coverage_count"], 4)
        run_id = response.json()["scrape_run_id"]
        listings_response = client.get(f"/v1/job-search/runs/{run_id}/listings")
        self.assertEqual(listings_response.status_code, 200)
        self.assertGreaterEqual(listings_response.json()["jobs_found"], 1)

    def test_job_search_source_exception_records_source_type_without_crashing(self) -> None:
        from app.api.v1 import router as api_router

        async def failing_scrape_source(source, limit=25):
            raise RuntimeError("source failed")

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="search-failure",
            email="search-failure@example.com",
            name="Search Failure",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            source = repo.create_source(
                SourceCreate(
                    name="Failure careers",
                    type=SourceType.ats,
                    url="https://failure.example/jobs",
                )
            )
            run = repo.create_job_search_run(
                country="France",
                city="Paris",
                region=None,
                locations=["Paris, France"],
                keywords=["Security Analyst"],
                selected_sources=[source.id],
                source_ids=[source.id],
            )
            with patch.object(api_router, "run_scrape_source", failing_scrape_source), patch.object(
                api_router, "persist_repository_state"
            ), patch.object(api_router.operations_store, "record_event"), patch.object(
                api_router, "queue_first_scrape_completed"
            ), patch.object(
                api_router, "capture_exception"
            ) as capture_exception:
                asyncio.run(
                    api_router._execute_job_search_run(
                        repo,
                        run.id,
                        JobSearchStartRequest(),
                        profile.id,
                        profile.tenant_id,
                    )
                )
            completed = repo.get_job_search_run(run.id)
        finally:
            reset_request_context(context)

        self.assertEqual(completed.status, JobSearchRunStatus.failed)
        self.assertIn("source failed", completed.error_message or "")
        capture_exception.assert_called_once()
        self.assertEqual(capture_exception.call_args.kwargs["source_type"], SourceType.ats.value)

    def test_job_search_run_persists_scrape_runs_before_refresh(self) -> None:
        from app.api.v1 import router as api_router

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="refresh-persist",
            email="refresh-persist@example.com",
            name="Refresh Persist",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            source = repo.create_source(
                SourceCreate(
                    name="Refreshing careers",
                    type=SourceType.ats,
                    url="https://refresh.example/jobs",
                )
            )
            run = repo.create_job_search_run(
                country="France",
                city="Paris",
                region=None,
                locations=["Paris, France"],
                keywords=["Security Analyst"],
                selected_sources=[source.id],
                source_ids=[source.id],
            )
            persisted_snapshot = repo.snapshot()

            async def fake_scrape_source(source, limit=25):
                repo.load_snapshot(persisted_snapshot)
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

            def fake_persist():
                nonlocal persisted_snapshot
                persisted_snapshot = repo.snapshot()

            with patch.object(api_router, "run_scrape_source", fake_scrape_source), patch.object(
                api_router,
                "persist_repository_state",
                side_effect=fake_persist,
            ), patch.object(api_router.operations_store, "record_event"), patch.object(
                api_router,
                "queue_first_scrape_completed",
            ), patch.object(api_router, "capture_exception") as capture_exception:
                asyncio.run(
                    api_router._execute_job_search_run(
                        repo,
                        run.id,
                        JobSearchStartRequest(),
                        profile.id,
                        profile.tenant_id,
                    )
                )

            completed = repo.get_job_search_run(run.id)
        finally:
            reset_request_context(context)

        self.assertEqual(completed.status, JobSearchRunStatus.completed)
        self.assertGreaterEqual(completed.jobs_found, 1)
        self.assertFalse(capture_exception.called)

    def test_complete_scrape_run_twice_is_idempotent(self) -> None:
        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="complete-twice",
            email="complete-twice@example.com",
            name="Complete Twice",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            source = repo.create_source(
                SourceCreate(
                    name="Idempotent careers",
                    type=SourceType.ats,
                    url="https://idempotent.example/jobs",
                )
            )
            run = repo.create_scrape_run(ScrapeRunCreate(source_id=source.id, limit=1))
            completed = repo.complete_scrape_run(run.id, jobs_discovered=0, status=ScrapeRunStatus.failed, error="first")
            completed_again = repo.complete_scrape_run(run.id, jobs_discovered=0, status=ScrapeRunStatus.failed, error="second")
        finally:
            reset_request_context(context)

        self.assertEqual(completed_again.status, ScrapeRunStatus.failed)
        self.assertEqual(completed_again.error, "second")

    def test_execute_job_search_run_missing_scrape_run_logs_and_does_not_crash(self) -> None:
        from app.api.v1 import router as api_router

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="missing-run",
            email="missing-run@example.com",
            name="Missing Run",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            run = repo.create_job_search_run(
                country="France",
                city="Paris",
                region=None,
                locations=["Paris, France"],
                keywords=["Security Analyst"],
                selected_sources=[],
                source_ids=[],
            )
            del repo.job_search_runs[run.id]
            with patch.object(api_router, "capture_exception") as capture_exception:
                asyncio.run(
                    api_router._execute_job_search_run(
                        repo,
                        run.id,
                        JobSearchStartRequest(),
                        profile.id,
                        profile.tenant_id,
                    )
                )
        finally:
            reset_request_context(context)

        capture_exception.assert_called_once()
        self.assertEqual(capture_exception.call_args.kwargs["operation"], "job_search_run")

    def test_complete_scrape_run_safe_handles_missing_run_gracefully(self) -> None:
        from app.api.v1 import router as api_router

        repo = InMemoryRepository()
        profile = repo.ensure_identity_user(
            subject="missing-safe",
            email="missing-safe@example.com",
            name="Missing Safe",
        )
        context = set_request_context(profile.id, profile.tenant_id)
        try:
            with patch.object(api_router, "capture_exception") as capture_exception:
                result = api_router._complete_scrape_run_safe(
                    repo,
                    "run_missing",
                    jobs_discovered=0,
                    status=ScrapeRunStatus.failed,
                    error="missing",
                    source_name="Missing Source",
                    job_search_run_id="job_search_run_missing",
                )
        finally:
            reset_request_context(context)

        self.assertIsNone(result)
        capture_exception.assert_called_once()
        self.assertEqual(capture_exception.call_args.kwargs["operation"], "scrape_run_completion")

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

    def test_free_plan_sees_only_the_best_cv_matches(self) -> None:
        """The free cap must be a curated slice, not the first N found.

        This is the Pro differentiator. A free tier that shows ten arbitrary
        listings reads as a broken product; ten best-fit listings read as a
        preview of one that works.
        """
        from app.api.v1.router import (
            LISTING_VISIBILITY_LIMITS,
            _best_matches_first,
        )

        class _Job:
            def __init__(self, title: str, score: float | None) -> None:
                self.title = title
                self.ai_score = score

        jobs = [
            _Job("weak", 0.10),
            _Job("unscored", None),
            _Job("best", 0.95),
            _Job("good", 0.60),
        ]

        free_cap = LISTING_VISIBILITY_LIMITS["starter"]
        pro_cap = LISTING_VISIBILITY_LIMITS["growth"]
        self.assertLess(free_cap, pro_cap)

        top_two = _best_matches_first(jobs, 2)
        self.assertEqual([job.title for job in top_two], ["best", "good"])

        # Unscored listings rank last but are not discarded.
        self.assertEqual(
            [job.title for job in _best_matches_first(jobs, None)],
            ["best", "good", "weak", "unscored"],
        )

    def test_acting_on_a_listing_frees_an_inbox_slot(self) -> None:
        """The visibility cap counts the inbox, not the pool.

        Capping the pool is the trap: a saved listing keeps its CV score, so it
        would hold its place in the top N forever and the inbox would shrink
        towards empty with no way to refill. Working through the queue has to
        make room in it.
        """
        _inbox_first = self._router()._inbox_first

        class _Job:
            def __init__(self, job_id: str, score: float | None) -> None:
                self.id = job_id
                self.ai_score = score

        jobs = [
            _Job("best", 0.95),
            _Job("good", 0.60),
            _Job("fair", 0.40),
            _Job("weak", 0.10),
        ]

        # Nothing acted on: a cap of two shows the two best.
        self.assertEqual([job.id for job in _inbox_first(jobs, set(), 2)][:2], ["best", "good"])

        # Save the best one and the next-best moves up into the freed slot,
        # rather than the inbox simply becoming shorter.
        with_one_saved = _inbox_first(jobs, {"best"}, 2)
        self.assertEqual([job.id for job in with_one_saved][:2], ["good", "fair"])

        # The saved listing is moved, not hidden: Saved and Applied render from
        # this same collection, so dropping it would empty those views.
        self.assertIn("best", [job.id for job in with_one_saved])

    def test_actioned_listings_are_not_charged_against_the_cap(self) -> None:
        _inbox_first = self._router()._inbox_first

        class _Job:
            def __init__(self, job_id: str, score: float) -> None:
                self.id = job_id
                self.ai_score = score

        jobs = [_Job(f"job-{index}", 1.0 - index / 100) for index in range(20)]
        actioned = {"job-0", "job-1", "job-2"}

        result = _inbox_first(jobs, actioned, 10)
        inbox = [job.id for job in result if job.id not in actioned]

        # Ten unactioned listings, not seven.
        self.assertEqual(len(inbox), 10)
        self.assertNotIn("job-0", inbox)
        self.assertEqual(len(result), 13)

    def test_listing_lifecycle_is_pro_only(self) -> None:
        """Free tenants keep a static list.

        The Application Tracker is Pro-gated, so a free tenant cannot mark
        anything applied. A list that drained on save alone would read as
        listings going missing rather than as a queue being worked through.
        """
        lifecycle_plans = self._router().LISTING_LIFECYCLE_PLANS

        self.assertNotIn("starter", lifecycle_plans)
        self.assertEqual(lifecycle_plans, {"growth", "scale"})

    def test_fetch_budget_is_larger_for_paid_plans(self) -> None:
        from app.api.v1.router import DEFAULT_SOURCE_FETCH_LIMIT, SOURCE_FETCH_LIMITS

        self.assertGreater(SOURCE_FETCH_LIMITS["growth"], SOURCE_FETCH_LIMITS["starter"])
        # The old hardcoded ceiling was 25 for everyone.
        self.assertGreater(SOURCE_FETCH_LIMITS["starter"], 25)
        self.assertEqual(DEFAULT_SOURCE_FETCH_LIMIT, SOURCE_FETCH_LIMITS["starter"])

    def test_every_plan_fetch_budget_is_a_valid_scrape_run_limit(self) -> None:
        """The budget the API asks for must be one the request model accepts.

        Stage 1.5 raised Pro to 120 while ScrapeRunCreate still capped at 100.
        Every paid run then died on its first source with a ValidationError,
        before any site was contacted, and was left "running" forever. Free
        tenants fetch 40 and stayed under the ceiling, so the whole failure was
        invisible to free-tier testing.
        """
        from app.api.v1.router import DEFAULT_SOURCE_FETCH_LIMIT, SOURCE_FETCH_LIMITS
        from app.models import ScrapeRunBatchCreate, ScrapeRunCreate

        for plan, budget in {
            **SOURCE_FETCH_LIMITS,
            "_default": DEFAULT_SOURCE_FETCH_LIMIT,
        }.items():
            with self.subTest(plan=plan):
                self.assertEqual(
                    ScrapeRunCreate(source_id="src", limit=budget).limit, budget
                )
                self.assertEqual(
                    ScrapeRunBatchCreate(source_ids=["src"], limit=budget).limit, budget
                )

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

    def test_start_route_automatically_uses_catalog_despite_legacy_sources(self) -> None:
        from fastapi import BackgroundTasks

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
            repo.update_preferences(
                JobSearchPreferencesUpdate(
                    target_titles=["Backend Engineer"],
                    target_locations=["Paris, France"],
                    skills=["Python"],
                )
            )
            for index in range(3):
                repo.create_source(
                    SourceCreate(
                        name=f"Saved source {index + 1}",
                        type=SourceType.ats,
                        url=f"https://saved-{index + 1}.example/jobs",
                    ),
                    tenant_id=profile.tenant_id,
                )
            response = start_job_search(
                JobSearchStartRequest(),
                BackgroundTasks(),
                repo,
            )
        finally:
            reset_request_context(context)

        self.assertGreaterEqual(response.coverage_count, 4)
        catalog_managed = [
            source
            for source in repo.sources.values()
            if source.tenant_id == profile.tenant_id
            and "catalog-managed" in source.tags
        ]
        self.assertEqual(len(catalog_managed), response.coverage_count)
        self.assertTrue(all(source.is_active for source in catalog_managed))
        self.assertTrue(
            all(
                not source.is_active
                for source in repo.sources.values()
                if source.tenant_id == profile.tenant_id
                and "catalog-managed" not in source.tags
            )
        )

    def _router(self):
        """Import the router without reaching for production Postgres.

        `dependencies.py` builds a `PostgresStateStore` at module load, so
        importing the router from a test opens a real connection to whatever
        `state_database_url` points at. `_test_client` below has always cleared
        the setting first; tests that only want a pure helper out of the module
        need the same guard rather than relying on running alphabetically after
        some test that happens to have called it.
        """
        from app.config import settings

        settings.state_database_url = None
        settings.state_file_path = None
        import app.api.v1.router as router

        return router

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
