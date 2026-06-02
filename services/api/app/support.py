from typing import Any

import httpx

from app.config import settings


async def report_internal_error(
    *,
    title: str,
    message: str,
    context: dict[str, Any] | None = None,
    severity: str = "high",
) -> None:
    if not settings.discord_error_webhook_url:
        return

    payload = {
        "username": "JobScraper API",
        "embeds": [
            {
                "title": _limit(title, 180),
                "description": _limit(message, 1400),
                "color": _severity_color(severity),
                "fields": [
                    {"name": "Severity", "value": severity, "inline": True},
                    {"name": "Environment", "value": settings.environment, "inline": True},
                    {
                        "name": "Context",
                        "value": _limit(str(context or {}), 900),
                        "inline": False,
                    },
                ],
            }
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=8) as client:
            await client.post(settings.discord_error_webhook_url, json=payload)
    except httpx.HTTPError:
        return


def _severity_color(severity: str) -> int:
    if severity == "low":
        return 0x64748B
    if severity == "medium":
        return 0xF59E0B
    return 0xEF4444


def _limit(value: str, max_chars: int) -> str:
    compact = " ".join(value.split())
    return compact if len(compact) <= max_chars else compact[: max_chars - 1].rstrip() + "."
