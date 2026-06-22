from __future__ import annotations

import json
from pathlib import Path
from typing import Protocol


class StateStore(Protocol):
    def load(self) -> dict | None:
        ...

    def save(self, payload: dict) -> None:
        ...


class FileStateStore:
    def __init__(self, path: str) -> None:
        self.path = Path(path)

    def load(self) -> dict | None:
        if not self.path.exists():
            return None
        return json.loads(self.path.read_text(encoding="utf-8"))

    def save(self, payload: dict) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")


class PostgresStateStore:
    def __init__(self, database_url: str) -> None:
        self.database_url = database_url.replace("postgresql+psycopg://", "postgresql://", 1)
        self._ensure_table()

    def load(self) -> dict | None:
        import psycopg

        with psycopg.connect(self.database_url, prepare_threshold=None) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT payload FROM app_state WHERE key = %s", ("repository",))
                row = cursor.fetchone()
                cursor.execute(
                    """
                    SELECT id, name, adapter_id, type, url, is_active, priority,
                           cadence_minutes, tags, required_env, access_method,
                           verification_status, permission_required,
                           permission_reference, authorization_url,
                           documentation_url, terms_url, setup_steps,
                           created_at, updated_at
                    FROM source_catalog
                    ORDER BY priority, name
                    """
                )
                catalog_rows = cursor.fetchall()
        payload = row[0] if row else None
        if payload is not None and catalog_rows:
            payload["source_catalog"] = {
                source[0]: {
                    "id": source[0],
                    "name": source[1],
                    "adapter_id": source[2],
                    "type": source[3],
                    "url": source[4],
                    "is_active": source[5],
                    "priority": source[6],
                    "cadence_minutes": source[7],
                    "tags": source[8],
                    "required_env": source[9],
                    "access_method": source[10],
                    "verification_status": source[11],
                    "permission_required": source[12],
                    "permission_reference": source[13],
                    "authorization_url": source[14],
                    "documentation_url": source[15],
                    "terms_url": source[16],
                    "setup_steps": source[17],
                    "created_at": source[18],
                    "updated_at": source[19],
                }
                for source in catalog_rows
            }
        return payload

    def save(self, payload: dict) -> None:
        import psycopg

        catalog = payload.get("source_catalog") or {}
        with psycopg.connect(self.database_url, prepare_threshold=None) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO app_state (key, payload, updated_at)
                    VALUES (%s, %s::jsonb, now())
                    ON CONFLICT (key)
                    DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()
                    """,
                    ("repository", json.dumps(payload, separators=(",", ":"))),
                )
                for source in catalog.values():
                    cursor.execute(
                        """
                        INSERT INTO source_catalog (
                          id, name, adapter_id, type, url, is_active, priority,
                          cadence_minutes, tags, required_env, access_method,
                          verification_status, permission_required,
                          permission_reference, authorization_url,
                          documentation_url, terms_url, setup_steps,
                          created_at, updated_at
                        )
                        VALUES (
                          %(id)s, %(name)s, %(adapter_id)s, %(type)s, %(url)s,
                          %(is_active)s, %(priority)s, %(cadence_minutes)s,
                          %(tags)s, %(required_env)s, %(access_method)s,
                          %(verification_status)s, %(permission_required)s,
                          %(permission_reference)s, %(authorization_url)s,
                          %(documentation_url)s, %(terms_url)s, %(setup_steps)s,
                          %(created_at)s, %(updated_at)s
                        )
                        ON CONFLICT (id)
                        DO UPDATE SET
                          name = EXCLUDED.name,
                          adapter_id = EXCLUDED.adapter_id,
                          type = EXCLUDED.type,
                          url = EXCLUDED.url,
                          is_active = EXCLUDED.is_active,
                          priority = EXCLUDED.priority,
                          cadence_minutes = EXCLUDED.cadence_minutes,
                          tags = EXCLUDED.tags,
                          required_env = EXCLUDED.required_env,
                          access_method = EXCLUDED.access_method,
                          verification_status = EXCLUDED.verification_status,
                          permission_required = EXCLUDED.permission_required,
                          permission_reference = EXCLUDED.permission_reference,
                          authorization_url = EXCLUDED.authorization_url,
                          documentation_url = EXCLUDED.documentation_url,
                          terms_url = EXCLUDED.terms_url,
                          setup_steps = EXCLUDED.setup_steps,
                          updated_at = EXCLUDED.updated_at
                        """,
                        source,
                    )
                catalog_ids = list(catalog)
                if catalog_ids:
                    cursor.execute(
                        "DELETE FROM source_catalog WHERE NOT (id = ANY(%s))",
                        (catalog_ids,),
                    )
                else:
                    cursor.execute("DELETE FROM source_catalog")
            connection.commit()

    def _ensure_table(self) -> None:
        import psycopg

        with psycopg.connect(self.database_url, prepare_threshold=None) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    CREATE TABLE IF NOT EXISTS app_state (
                      key text PRIMARY KEY,
                      payload jsonb NOT NULL,
                      updated_at timestamptz NOT NULL DEFAULT now()
                    )
                    """
                )
                cursor.execute(
                    """
                    CREATE TABLE IF NOT EXISTS source_catalog (
                      id text PRIMARY KEY,
                      name text NOT NULL,
                      adapter_id text NOT NULL,
                      type text NOT NULL,
                      url text NOT NULL,
                      is_active boolean NOT NULL DEFAULT true,
                      priority integer NOT NULL DEFAULT 100,
                      cadence_minutes integer NOT NULL DEFAULT 180,
                      tags text[] NOT NULL DEFAULT '{}',
                      required_env text[] NOT NULL DEFAULT '{}',
                      access_method text NOT NULL DEFAULT 'public_feed',
                      verification_status text NOT NULL DEFAULT 'verified',
                      permission_required boolean NOT NULL DEFAULT false,
                      permission_reference text,
                      authorization_url text,
                      documentation_url text,
                      terms_url text,
                      setup_steps text[] NOT NULL DEFAULT '{}',
                      created_at timestamptz NOT NULL DEFAULT now(),
                      updated_at timestamptz NOT NULL DEFAULT now()
                    )
                    """
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS access_method text NOT NULL DEFAULT 'public_feed'"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'verified'"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS permission_required boolean NOT NULL DEFAULT false"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS permission_reference text"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS authorization_url text"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS documentation_url text"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS terms_url text"
                )
                cursor.execute(
                    "ALTER TABLE source_catalog ADD COLUMN IF NOT EXISTS setup_steps text[] NOT NULL DEFAULT '{}'"
                )
                cursor.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_source_catalog_active_priority
                    ON source_catalog (is_active, priority, name)
                    """
                )
                cursor.execute("ALTER TABLE source_catalog ENABLE ROW LEVEL SECURITY")
            connection.commit()
