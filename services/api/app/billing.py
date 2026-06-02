from datetime import datetime, timedelta, timezone
from typing import Any

from app.config import settings
from app.models import (
    BillingCheckoutRead,
    BillingCheckoutRequest,
    BillingPortalRead,
    BillingPortalRequest,
    TenantPlan,
    TenantRead,
    TenantStatus,
    UserProfile,
)


class BillingConfigurationError(Exception):
    pass


class StripeBillingError(Exception):
    pass


def stripe_billing_ready() -> bool:
    price_ids = _stripe_price_ids()
    return bool(
        settings.stripe_secret_key
        and settings.stripe_webhook_secret
        and all(_is_valid_price_id(price_id) for price_id in price_ids.values())
    )


def stripe_billing_detail() -> str:
    missing = []
    invalid = []
    if not settings.stripe_secret_key:
        missing.append("Stripe secret key")
    if not settings.stripe_webhook_secret:
        missing.append("Stripe webhook secret")

    for plan, price_id in _stripe_price_ids().items():
        env_name = _stripe_price_env_names()[plan]
        if not price_id:
            missing.append(env_name)
        elif not _is_valid_price_id(price_id):
            invalid.append(env_name)

    if missing:
        return f"Missing: {', '.join(missing)}."
    if invalid:
        return f"Invalid Stripe price ID: {', '.join(invalid)} must start with price_, not prod_."
    return "Stripe Checkout, customer portal, and signed webhooks are configured."


def create_stripe_checkout(
    payload: BillingCheckoutRequest,
    *,
    tenant: TenantRead,
    user: UserProfile,
) -> BillingCheckoutRead:
    stripe = _configured_stripe()
    price_id = _price_id_for_plan(payload.plan)
    metadata = {
        "tenant_id": tenant.id,
        "user_id": user.id,
        "plan": payload.plan.value,
        "seats": str(payload.seats),
    }
    session_payload: dict[str, Any] = {
        "mode": "subscription",
        "line_items": [{"price": price_id, "quantity": payload.seats}],
        "success_url": str(payload.success_url),
        "cancel_url": str(payload.cancel_url),
        "client_reference_id": tenant.id,
        "metadata": metadata,
        "subscription_data": {"metadata": metadata},
        "allow_promotion_codes": True,
        "billing_address_collection": "auto",
    }
    if tenant.stripe_customer_id:
        session_payload["customer"] = tenant.stripe_customer_id
    else:
        session_payload["customer_email"] = user.email

    try:
        session = stripe.checkout.Session.create(**session_payload)
    except Exception as exc:
        raise StripeBillingError(f"Stripe Checkout failed: {exc}") from exc

    checkout_url = _as_string(_stripe_get(session, "url"))
    if not checkout_url:
        raise StripeBillingError("Stripe did not return a Checkout URL.")

    return BillingCheckoutRead(
        provider="stripe",
        plan=payload.plan,
        checkout_url=checkout_url,
        expires_at=_datetime_from_timestamp(_stripe_get(session, "expires_at"))
        or datetime.now(timezone.utc) + timedelta(minutes=30),
        message=f"Stripe Checkout is ready for the {payload.plan.value} plan.",
    )


def create_stripe_portal(
    payload: BillingPortalRequest,
    *,
    tenant: TenantRead,
) -> BillingPortalRead:
    if not tenant.stripe_customer_id:
        raise StripeBillingError("No Stripe customer exists yet. Start with Checkout first.")

    stripe = _configured_stripe()
    try:
        session = stripe.billing_portal.Session.create(
            customer=tenant.stripe_customer_id,
            return_url=str(payload.return_url),
        )
    except Exception as exc:
        raise StripeBillingError(f"Stripe customer portal failed: {exc}") from exc

    portal_url = _as_string(_stripe_get(session, "url"))
    if not portal_url:
        raise StripeBillingError("Stripe did not return a customer portal URL.")

    return BillingPortalRead(
        provider="stripe",
        portal_url=portal_url,
        message="Stripe customer portal session created.",
    )


def construct_stripe_webhook_event(payload: bytes, signature: str | None) -> Any:
    if not settings.stripe_webhook_secret:
        raise BillingConfigurationError("Stripe webhook secret is not configured.")
    if not signature:
        raise StripeBillingError("Missing Stripe webhook signature.")

    stripe = _configured_stripe()
    try:
        return stripe.Webhook.construct_event(
            payload,
            signature,
            settings.stripe_webhook_secret,
        )
    except ValueError as exc:
        raise StripeBillingError("Invalid Stripe webhook payload.") from exc
    except Exception as exc:
        if exc.__class__.__name__ == "SignatureVerificationError":
            raise StripeBillingError("Invalid Stripe webhook signature.") from exc
        raise StripeBillingError(f"Stripe webhook verification failed: {exc}") from exc


def handle_stripe_webhook_event(event: Any, repo: Any) -> dict[str, Any]:
    event_type = _as_string(_stripe_get(event, "type")) or "unknown"
    event_object = _stripe_get(_stripe_get(event, "data"), "object") or {}

    if event_type == "checkout.session.completed":
        return _sync_checkout_session(event_type, event_object, repo)
    if event_type.startswith("customer.subscription."):
        return _sync_subscription(event_type, event_object, repo)

    return {"type": event_type, "action": "ignored"}


def _sync_checkout_session(event_type: str, session: Any, repo: Any) -> dict[str, Any]:
    metadata = _stripe_get(session, "metadata") or {}
    tenant_id = _as_string(
        _stripe_get(session, "client_reference_id")
        or _stripe_get(metadata, "tenant_id")
    )
    if not tenant_id:
        return {"type": event_type, "action": "ignored", "reason": "missing tenant metadata"}

    plan = _plan_from_metadata(metadata)
    try:
        repo.update_tenant_billing(
            tenant_id,
            plan=plan,
            status=TenantStatus.active,
            stripe_customer_id=_object_id(_stripe_get(session, "customer")),
            stripe_subscription_id=_object_id(_stripe_get(session, "subscription")),
        )
    except Exception:
        return {"type": event_type, "action": "ignored", "reason": "tenant not found"}
    return {"type": event_type, "action": "tenant_billing_updated", "tenant_id": tenant_id}


def _sync_subscription(event_type: str, subscription: Any, repo: Any) -> dict[str, Any]:
    subscription_id = _object_id(subscription)
    customer_id = _object_id(_stripe_get(subscription, "customer"))
    tenant = None
    if subscription_id:
        tenant = repo.find_tenant_by_stripe_subscription(subscription_id)
    if tenant is None and customer_id:
        tenant = repo.find_tenant_by_stripe_customer(customer_id)

    if tenant is None:
        return {"type": event_type, "action": "ignored", "reason": "tenant not found"}

    metadata = _stripe_get(subscription, "metadata") or {}
    plan = _plan_from_metadata(metadata) or _plan_from_subscription_price(subscription)
    repo.update_tenant_billing(
        tenant.id,
        plan=plan,
        status=_tenant_status_from_stripe(_as_string(_stripe_get(subscription, "status"))),
        stripe_customer_id=customer_id,
        stripe_subscription_id=subscription_id,
        current_period_end=_datetime_from_timestamp(_stripe_get(subscription, "current_period_end")),
    )
    return {"type": event_type, "action": "tenant_subscription_synced", "tenant_id": tenant.id}


def _configured_stripe() -> Any:
    if not settings.stripe_secret_key:
        raise BillingConfigurationError("Stripe secret key is not configured.")
    try:
        import stripe
    except ImportError as exc:
        raise BillingConfigurationError("The stripe Python package is not installed in the API service.") from exc

    stripe.api_key = settings.stripe_secret_key
    return stripe


def _price_id_for_plan(plan: TenantPlan) -> str:
    price_id = _as_string(_stripe_price_ids()[plan])
    env_name = _stripe_price_env_names()[plan]
    if not price_id:
        raise BillingConfigurationError(f"{env_name} is not configured.")
    if price_id.startswith("prod_"):
        raise BillingConfigurationError(
            f"{env_name} is a Stripe Product ID. Use the recurring Stripe Price ID that starts with price_."
        )
    if not _is_valid_price_id(price_id):
        raise BillingConfigurationError(f"{env_name} must be a Stripe Price ID that starts with price_.")
    return price_id


def _stripe_price_ids() -> dict[TenantPlan, str | None]:
    return {
        TenantPlan.starter: settings.stripe_starter_price_id,
        TenantPlan.growth: settings.stripe_growth_price_id,
        TenantPlan.scale: settings.stripe_scale_price_id,
    }


def _stripe_price_env_names() -> dict[TenantPlan, str]:
    return {
        TenantPlan.starter: "JOBSCRAPER_API_STRIPE_STARTER_PRICE_ID",
        TenantPlan.growth: "JOBSCRAPER_API_STRIPE_GROWTH_PRICE_ID",
        TenantPlan.scale: "JOBSCRAPER_API_STRIPE_SCALE_PRICE_ID",
    }


def _is_valid_price_id(value: str | None) -> bool:
    return bool(value and value.strip().startswith("price_"))


def _plan_from_metadata(metadata: Any) -> TenantPlan | None:
    raw_plan = _as_string(_stripe_get(metadata, "plan"))
    if not raw_plan:
        return None
    try:
        return TenantPlan(raw_plan)
    except ValueError:
        return None


def _plan_from_subscription_price(subscription: Any) -> TenantPlan | None:
    items = _stripe_get(_stripe_get(subscription, "items"), "data") or []
    if not items:
        return None
    price_id = _object_id(_stripe_get(items[0], "price"))
    if not price_id:
        return None
    for plan, configured_price_id in _stripe_price_ids().items():
        if configured_price_id == price_id:
            return plan
    return None


def _tenant_status_from_stripe(stripe_status: str | None) -> TenantStatus:
    if stripe_status == "trialing":
        return TenantStatus.trialing
    if stripe_status in {"active", "past_due"}:
        return TenantStatus.active
    return TenantStatus.suspended


def _stripe_get(value: Any, key: str) -> Any:
    if value is None:
        return None
    if isinstance(value, dict):
        return value.get(key)
    return getattr(value, key, None)


def _object_id(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value
    return _as_string(_stripe_get(value, "id"))


def _as_string(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _datetime_from_timestamp(value: Any) -> datetime | None:
    if value is None:
        return None
    try:
        return datetime.fromtimestamp(int(value), timezone.utc)
    except (TypeError, ValueError, OSError):
        return None
