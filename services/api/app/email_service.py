from __future__ import annotations

from html import escape
from typing import Any

import httpx

from app.config import settings
from app.operations_store import OperationsStore


SUBJECTS = {
    "welcome": {
        "en": "Welcome to JobScraper",
        "fr": "Bienvenue sur JobScraper",
    },
    "preferences_incomplete": {
        "en": "Finish your JobScraper preferences",
        "fr": "Terminez vos préférences JobScraper",
    },
    "first_scrape_completed": {
        "en": "Your first JobScraper search is ready",
        "fr": "Votre première recherche JobScraper est prête",
    },
    "scrape_failed": {
        "en": "JobScraper could not complete a scheduled search",
        "fr": "JobScraper n'a pas pu terminer une recherche planifiée",
    },
    "new_jobs_found": {
        "en": "New matching jobs are ready",
        "fr": "De nouvelles offres correspondantes sont disponibles",
    },
    "weekly_job_summary": {
        "en": "Your weekly JobScraper summary",
        "fr": "Votre résumé hebdomadaire JobScraper",
    },
    "welcome_pro": {
        "en": "Welcome to JobScraper Pro",
        "fr": "Bienvenue sur JobScraper Pro",
    },
}


def queue_welcome(
    store: OperationsStore,
    *,
    user_id: str,
    tenant_id: str,
    email: str,
    name: str,
) -> None:
    store.enqueue_email(
        idempotency_key=f"welcome:{user_id}",
        template="welcome",
        recipient_email=email,
        recipient_name=name,
        user_id=user_id,
        tenant_id=tenant_id,
        payload={"app_url": settings.app_url},
    )


def queue_preferences_incomplete(
    store: OperationsStore,
    *,
    user_id: str,
    tenant_id: str,
    email: str,
    name: str,
) -> None:
    store.enqueue_email(
        idempotency_key=f"preferences-incomplete:{user_id}",
        template="preferences_incomplete",
        recipient_email=email,
        recipient_name=name,
        user_id=user_id,
        tenant_id=tenant_id,
        payload={"preferences_url": f"{settings.app_url.rstrip('/')}/workspace/job-preferences"},
    )


def queue_first_scrape_completed(
    store: OperationsStore,
    *,
    user_id: str,
    tenant_id: str,
    email: str,
    name: str,
    jobs_found: int,
) -> None:
    store.enqueue_email(
        idempotency_key=f"first-scrape:{user_id}",
        template="first_scrape_completed",
        recipient_email=email,
        recipient_name=name,
        user_id=user_id,
        tenant_id=tenant_id,
        payload={
            "jobs_found": jobs_found,
            "listings_url": f"{settings.app_url.rstrip('/')}/workspace/listings",
        },
    )


def queue_pro_scrape_result(
    store: OperationsStore,
    *,
    run_id: str,
    user_id: str,
    tenant_id: str,
    email: str,
    name: str,
    jobs_found: int,
    failed: bool,
) -> None:
    template = "scrape_failed" if failed else "new_jobs_found"
    store.enqueue_email(
        idempotency_key=f"{template}:{run_id}",
        template=template,
        recipient_email=email,
        recipient_name=name,
        user_id=user_id,
        tenant_id=tenant_id,
        payload={
            "jobs_found": jobs_found,
            "listings_url": f"{settings.app_url.rstrip('/')}/workspace/listings",
        },
    )


def queue_welcome_pro(
    store: OperationsStore,
    *,
    subscription_id: str,
    user_id: str,
    tenant_id: str,
    email: str,
    name: str,
) -> None:
    store.enqueue_email(
        idempotency_key=f"welcome-pro:{subscription_id}",
        template="welcome_pro",
        recipient_email=email,
        recipient_name=name,
        user_id=user_id,
        tenant_id=tenant_id,
        payload={"settings_url": f"{settings.app_url.rstrip('/')}/workspace/settings"},
    )


async def process_email_outbox(store: OperationsStore, limit: int = 20) -> dict[str, int | bool]:
    if not settings.email_enabled or not settings.resend_api_key:
        return {"enabled": False, "claimed": 0, "sent": 0, "failed": 0}

    emails = store.claim_due_emails(limit)
    sent = 0
    failed = 0
    async with httpx.AsyncClient(timeout=20) as client:
        for item in emails:
            try:
                response = await client.post(
                    "https://api.resend.com/emails",
                    headers={
                        "Authorization": f"Bearer {settings.resend_api_key}",
                        "Content-Type": "application/json",
                        "Idempotency-Key": item["idempotency_key"],
                    },
                    json=_resend_payload(item),
                )
                response.raise_for_status()
                message_id = response.json().get("id")
                store.complete_email(item["id"], provider_message_id=message_id)
                sent += 1
            except (httpx.HTTPError, ValueError) as exc:
                store.complete_email(item["id"], error=str(exc))
                failed += 1
    return {"enabled": True, "claimed": len(emails), "sent": sent, "failed": failed}


def _resend_payload(item: dict[str, Any]) -> dict[str, Any]:
    locale = item.get("locale") if item.get("locale") in {"en", "fr"} else "en"
    template = item["template"]
    payload = {
        "from": settings.email_from,
        "to": [item["recipient_email"]],
        "subject": SUBJECTS.get(template, {}).get(locale, "JobScraper update"),
        "html": _render_html(template, locale, item.get("recipient_name"), item.get("payload") or {}),
    }
    if settings.email_reply_to:
        payload["reply_to"] = settings.email_reply_to
    return payload


def _render_html(
    template: str,
    locale: str,
    recipient_name: str | None,
    data: dict[str, Any],
) -> str:
    name = escape(recipient_name or ("there" if locale == "en" else ""))
    app_url = escape(str(data.get("app_url") or settings.app_url))
    listings_url = escape(str(data.get("listings_url") or f"{settings.app_url.rstrip('/')}/workspace/listings"))
    preferences_url = escape(str(data.get("preferences_url") or f"{settings.app_url.rstrip('/')}/workspace/job-preferences"))
    settings_url = escape(str(data.get("settings_url") or f"{settings.app_url.rstrip('/')}/workspace/settings"))
    jobs_found = int(data.get("jobs_found") or 0)

    copy = _template_copy(
        template,
        locale,
        name=name,
        jobs_found=jobs_found,
        app_url=app_url,
        listings_url=listings_url,
        preferences_url=preferences_url,
        settings_url=settings_url,
    )
    return f"""<!doctype html>
<html><body style="margin:0;background:#f8fafc;color:#111827;font-family:Arial,sans-serif">
<div style="max-width:600px;margin:0 auto;padding:32px 20px">
  <div style="background:#0b1220;color:#fff;padding:18px 22px;border-radius:8px 8px 0 0;font-weight:700">JobScraper</div>
  <div style="background:#fff;border:1px solid #e2e8f0;border-top:0;padding:28px 22px;border-radius:0 0 8px 8px">
    <h1 style="font-size:22px;margin:0 0 14px">{copy["title"]}</h1>
    <p style="font-size:15px;line-height:1.65;color:#475569;margin:0 0 22px">{copy["body"]}</p>
    <a href="{copy["url"]}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:7px">{copy["cta"]}</a>
  </div>
</div></body></html>"""


def _template_copy(template: str, locale: str, **values: Any) -> dict[str, str]:
    fr = locale == "fr"
    if template == "preferences_incomplete":
        return {
            "title": "Finalisez votre recherche" if fr else "Finish setting up your search",
            "body": (
                "Ajoutez vos métiers, lieux et compétences pour obtenir des offres plus pertinentes."
                if fr
                else "Add your target roles, locations, and skills so JobScraper can find more relevant opportunities."
            ),
            "cta": "Compléter mes préférences" if fr else "Complete preferences",
            "url": values["preferences_url"],
        }
    if template == "first_scrape_completed":
        return {
            "title": "Votre première recherche est prête" if fr else "Your first search is ready",
            "body": (
                f"JobScraper a trouvé {values['jobs_found']} offre(s). Consultez-les et commencez à suivre vos candidatures."
                if fr
                else f"JobScraper found {values['jobs_found']} job(s). Review them and start tracking your applications."
            ),
            "cta": "Voir les offres" if fr else "View listings",
            "url": values["listings_url"],
        }
    if template == "scrape_failed":
        return {
            "title": "Une recherche planifiée a échoué" if fr else "A scheduled search needs attention",
            "body": (
                "Nous n'avons pas pu terminer cette recherche. L'équipe a été informée et la prochaine exécution réessaiera."
                if fr
                else "We could not complete this search. The team has been notified and the next scheduled run will retry."
            ),
            "cta": "Ouvrir JobScraper" if fr else "Open JobScraper",
            "url": values["listings_url"],
        }
    if template in {"new_jobs_found", "weekly_job_summary"}:
        return {
            "title": "De nouvelles offres vous attendent" if fr else "New opportunities are waiting",
            "body": (
                f"{values['jobs_found']} nouvelle(s) offre(s) correspondent à votre recherche."
                if fr
                else f"{values['jobs_found']} new job(s) matched your search."
            ),
            "cta": "Voir les offres" if fr else "View listings",
            "url": values["listings_url"],
        }
    if template == "welcome_pro":
        return {
            "title": "Bienvenue sur JobScraper Pro" if fr else "Welcome to JobScraper Pro",
            "body": (
                "La surveillance automatique et les recherches sans publicité sont maintenant activées."
                if fr
                else "Automatic monitoring and ad-free searches are now active for your account."
            ),
            "cta": "Gérer mon abonnement" if fr else "Manage subscription",
            "url": values["settings_url"],
        }
    return {
        "title": f"Bienvenue sur JobScraper, {values['name']}" if fr else f"Welcome to JobScraper, {values['name']}",
        "body": (
            "Ajoutez votre CV et vos préférences pour lancer votre première recherche d'emploi automatisée."
            if fr
            else "Add your CV and preferences to start your first automated job search."
        ),
        "cta": "Commencer" if fr else "Get started",
        "url": values["app_url"],
    }
