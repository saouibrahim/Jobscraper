from collections.abc import Generator
from threading import RLock
from time import monotonic

from fastapi import HTTPException, Request, status

from app.auth import bearer_token, resolve_clerk_identity
from app.config import settings
from app.email_service import queue_welcome
from app.operations_store import OperationsStore
from app.repository import InMemoryRepository, reset_request_context, set_request_context
from app.state_store import FileStateStore, PostgresStateStore, StateStore


repository = InMemoryRepository()
# The repository is process-local. When no persistent state_store is configured,
# job search runs and scrape run records exist only in memory and can disappear
# if the process restarts or if multiple worker processes are used.
operations_store = OperationsStore(settings.state_database_url)
state_store: StateStore | None = None
_refresh_lock = RLock()
_last_refresh_at = 0.0

if settings.state_database_url:
    state_store = PostgresStateStore(settings.state_database_url)
elif settings.state_file_path:
    state_store = FileStateStore(settings.state_file_path)

if state_store is not None:
    repository.load_snapshot(state_store.load())
    # Synchronize newly shipped catalog entries and metadata during deployment,
    # while preserving owner-managed fields merged by the repository.
    state_store.save(repository.snapshot())


def persist_repository_state() -> None:
    if state_store is not None:
        state_store.save(repository.snapshot())


def refresh_repository_state(max_age_seconds: float = 1.0) -> None:
    global _last_refresh_at
    if not isinstance(state_store, PostgresStateStore):
        return
    now = monotonic()
    if now - _last_refresh_at < max_age_seconds:
        return
    with _refresh_lock:
        now = monotonic()
        if now - _last_refresh_at < max_age_seconds:
            return
        payload = state_store.load_entities()
        payload["source_catalog"] = repository.snapshot().get("source_catalog", {})
        repository.load_snapshot(payload)
        _last_refresh_at = now


async def get_repository(request: Request) -> Generator[InMemoryRepository, None, None]:
    context_tokens = None
    request_succeeded = False
    try:
        refresh_repository_state()
        token = bearer_token(request)
        if _is_valid_cron_request(request):
            pass
        elif _is_public_webhook_request(request):
            pass
        elif token and token.startswith("demo_"):
            if not _demo_auth_enabled():
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Demo authentication is not available.",
                )
            user_id = repository.user_id_for_demo_session(token)
            if user_id:
                profile = repository.profiles[user_id]
                context_tokens = set_request_context(profile.id, profile.tenant_id)
            elif settings.auth_required:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid demo session.",
                )
        elif token and settings.auth_provider.lower() == "clerk":
            identity = await resolve_clerk_identity(token)
            is_new_user = not repository.identity_user_exists(identity.subject)
            profile = repository.ensure_identity_user(
                subject=identity.subject,
                email=identity.email,
                name=identity.name,
            )
            context_tokens = set_request_context(profile.id, profile.tenant_id)
            if is_new_user:
                persist_repository_state()
                operations_store.record_event(
                    "user_created",
                    user_id=profile.id,
                    tenant_id=profile.tenant_id,
                    event_key=f"user-created:{profile.id}",
                )
                queue_welcome(
                    operations_store,
                    user_id=profile.id,
                    tenant_id=profile.tenant_id,
                    email=profile.email,
                    name=profile.name,
                )
        elif token and settings.auth_required:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unsupported authentication token.",
            )
        elif settings.auth_required and not _is_demo_auth_session_request(request):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication is required.",
            )

        yield repository
        request_succeeded = True
    finally:
        if request_succeeded and request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            persist_repository_state()
        if context_tokens is not None:
            reset_request_context(context_tokens)


def _is_valid_cron_request(request: Request) -> bool:
    if not settings.cron_secret:
        return False
    if not request.url.path.endswith(
        (
            "/scrape-runs/scheduled",
            "/admin/email/schedule",
            "/admin/email/process",
        )
    ):
        return False
    return request.headers.get("x-jobscraper-cron-secret") == settings.cron_secret


def _is_public_webhook_request(request: Request) -> bool:
    return request.url.path.endswith("/billing/stripe/webhook")


def _is_demo_auth_session_request(request: Request) -> bool:
    return (
        request.url.path.endswith("/auth/session")
        and _demo_auth_enabled()
    )


def _demo_auth_enabled() -> bool:
    return (
        settings.auth_provider.lower() == "demo"
        and settings.environment.lower() not in {"production", "prod"}
    )
