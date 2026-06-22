from __future__ import annotations

import json
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any


class OperationsStore:
    def __init__(self, database_url: str | None) -> None:
        self.database_url = (
            database_url.replace("postgresql+psycopg://", "postgresql://", 1)
            if database_url
            else None
        )

    @property
    def enabled(self) -> bool:
        return bool(self.database_url)

    def record_event(
        self,
        event_name: str,
        *,
        user_id: str | None = None,
        tenant_id: str | None = None,
        metadata: dict[str, Any] | None = None,
        source: str = "api",
        event_key: str | None = None,
    ) -> None:
        if not self.database_url:
            return
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO product_events (
                      event_key, event_name, user_id, tenant_id, source, metadata
                    )
                    VALUES (%s, %s, %s, %s, %s, %s::jsonb)
                    ON CONFLICT (event_key) DO NOTHING
                    """,
                    (
                        event_key,
                        event_name,
                        user_id,
                        tenant_id,
                        source,
                        _json(metadata or {}),
                    ),
                )
            connection.commit()

    def record_ai_usage(
        self,
        *,
        provider: str,
        model: str | None,
        operation: str,
        user_id: str | None,
        tenant_id: str | None,
        input_tokens: int = 0,
        output_tokens: int = 0,
        estimated_cost_eur: Decimal | float = 0,
        succeeded: bool = True,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        if not self.database_url:
            return
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO ai_usage_events (
                      user_id, tenant_id, provider, model, operation,
                      input_tokens, output_tokens, estimated_cost_eur,
                      succeeded, metadata
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    """,
                    (
                        user_id,
                        tenant_id,
                        provider,
                        model,
                        operation,
                        max(0, input_tokens),
                        max(0, output_tokens),
                        estimated_cost_eur,
                        succeeded,
                        _json(metadata or {}),
                    ),
                )
            connection.commit()

    def enqueue_email(
        self,
        *,
        idempotency_key: str,
        template: str,
        recipient_email: str,
        recipient_name: str | None,
        user_id: str | None,
        tenant_id: str | None,
        payload: dict[str, Any] | None = None,
        locale: str = "en",
        scheduled_at: datetime | None = None,
    ) -> None:
        if not self.database_url or not recipient_email:
            return
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO email_outbox (
                      idempotency_key, template, recipient_email, recipient_name,
                      user_id, tenant_id, locale, payload, scheduled_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s)
                    ON CONFLICT (idempotency_key) DO NOTHING
                    """,
                    (
                        idempotency_key,
                        template,
                        recipient_email,
                        recipient_name,
                        user_id,
                        tenant_id,
                        locale if locale in {"en", "fr"} else "en",
                        _json(payload or {}),
                        scheduled_at or datetime.now(timezone.utc),
                    ),
                )
            connection.commit()

    def claim_due_emails(self, limit: int = 20) -> list[dict[str, Any]]:
        if not self.database_url:
            return []
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    WITH due AS (
                      SELECT id
                      FROM email_outbox
                      WHERE status IN ('pending', 'failed')
                        AND scheduled_at <= now()
                        AND attempts < 5
                      ORDER BY scheduled_at, created_at
                      FOR UPDATE SKIP LOCKED
                      LIMIT %s
                    )
                    UPDATE email_outbox outbox
                    SET status = 'sending',
                        attempts = attempts + 1,
                        updated_at = now()
                    FROM due
                    WHERE outbox.id = due.id
                    RETURNING
                      outbox.id::text, outbox.idempotency_key, outbox.template,
                      outbox.recipient_email, outbox.recipient_name,
                      outbox.locale, outbox.payload, outbox.attempts
                    """,
                    (max(1, min(limit, 100)),),
                )
                rows = cursor.fetchall()
            connection.commit()
        return [
            {
                "id": row[0],
                "idempotency_key": row[1],
                "template": row[2],
                "recipient_email": row[3],
                "recipient_name": row[4],
                "locale": row[5],
                "payload": row[6] or {},
                "attempts": row[7],
            }
            for row in rows
        ]

    def complete_email(
        self,
        email_id: str,
        *,
        provider_message_id: str | None = None,
        error: str | None = None,
    ) -> None:
        if not self.database_url:
            return
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE email_outbox
                    SET status = %s,
                        sent_at = CASE WHEN %s IS NULL THEN now() ELSE sent_at END,
                        provider_message_id = %s,
                        last_error = %s,
                        scheduled_at = CASE
                          WHEN %s IS NULL THEN scheduled_at
                          ELSE now() + make_interval(mins => LEAST(60, attempts * 5))
                        END,
                        updated_at = now()
                    WHERE id = %s::uuid
                    """,
                    (
                        "sent" if error is None else "failed",
                        error,
                        provider_message_id,
                        error[:1000] if error else None,
                        error,
                        email_id,
                    ),
                )
            connection.commit()

    def admin_overview(self) -> dict[str, Any]:
        if not self.database_url:
            return _empty_overview()
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT
                      count(*) FILTER (WHERE collection = 'profiles')::int,
                      count(*) FILTER (
                        WHERE collection = 'tenants'
                          AND COALESCE(payload->>'plan', 'starter') = 'starter'
                      )::int,
                      count(*) FILTER (
                        WHERE collection = 'tenants'
                          AND COALESCE(payload->>'plan', 'starter') <> 'starter'
                      )::int,
                      count(*) FILTER (WHERE collection = 'scrape_runs')::int,
                      count(*) FILTER (
                        WHERE collection = 'scrape_runs'
                          AND payload->>'status' = 'failed'
                      )::int
                    FROM repository_entities
                    """
                )
                entity_metrics = cursor.fetchone() or (0, 0, 0, 0, 0)
                cursor.execute(
                    """
                    SELECT event_name, count(*)::int
                    FROM product_events
                    WHERE occurred_at >= now() - interval '30 days'
                    GROUP BY event_name
                    """
                )
                event_counts = dict(cursor.fetchall())
                cursor.execute(
                    """
                    SELECT
                      count(*)::int,
                      COALESCE(sum(input_tokens), 0)::int,
                      COALESCE(sum(output_tokens), 0)::int,
                      COALESCE(sum(estimated_cost_eur), 0)
                    FROM ai_usage_events
                    WHERE occurred_at >= now() - interval '30 days'
                    """
                )
                ai_metrics = cursor.fetchone() or (0, 0, 0, Decimal("0"))
                cursor.execute(
                    """
                    SELECT status, count(*)::int
                    FROM email_outbox
                    GROUP BY status
                    """
                )
                email_counts = dict(cursor.fetchall())
        users, free_users, pro_users, scrape_runs, failed_scrapes = entity_metrics
        return {
            "users": users,
            "free_users": free_users,
            "pro_users": pro_users,
            "scrape_runs": scrape_runs,
            "failed_scrapes": failed_scrapes,
            "scrapes_per_user": round(scrape_runs / users, 2) if users else 0,
            "ai_requests_30d": ai_metrics[0],
            "ai_input_tokens_30d": ai_metrics[1],
            "ai_output_tokens_30d": ai_metrics[2],
            "estimated_ai_cost_eur_30d": float(ai_metrics[3]),
            "ad_completions_30d": event_counts.get("ad_completed", 0),
            "upgrade_clicks_30d": event_counts.get("upgrade_clicked", 0),
            "subscriptions_30d": event_counts.get("subscription_started", 0),
            "cancellations_30d": event_counts.get("subscription_cancelled", 0),
            "events_30d": event_counts,
            "email_status": email_counts,
        }

    def _connect(self):
        import psycopg

        return psycopg.connect(
            self.database_url,
            prepare_threshold=None,
            connect_timeout=10,
            application_name="jobscraper-operations",
            options="-c statement_timeout=20000 -c lock_timeout=5000",
        )


def _json(value: object) -> str:
    return json.dumps(value, separators=(",", ":"), default=str)


def _empty_overview() -> dict[str, Any]:
    return {
        "users": 0,
        "free_users": 0,
        "pro_users": 0,
        "scrape_runs": 0,
        "failed_scrapes": 0,
        "scrapes_per_user": 0,
        "ai_requests_30d": 0,
        "ai_input_tokens_30d": 0,
        "ai_output_tokens_30d": 0,
        "estimated_ai_cost_eur_30d": 0,
        "ad_completions_30d": 0,
        "upgrade_clicks_30d": 0,
        "subscriptions_30d": 0,
        "cancellations_30d": 0,
        "events_30d": {},
        "email_status": {},
    }
