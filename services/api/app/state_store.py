from __future__ import annotations

import hashlib
import json
from pathlib import Path
from threading import RLock
from typing import Protocol


ENTITY_COLLECTIONS = (
    "tenants",
    "sources",
    "scrape_runs",
    "job_search_runs",
    "job_search_run_items",
    "jobs",
    "bookmarks",
    "saved_searches",
    "applications",
    "resumes",
    "rewarded_ad_sessions",
    "profiles",
    "preferences_by_user",
)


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
        self._lock = RLock()
        self._entity_fingerprints: dict[tuple[str, str], str] = {}
        self._catalog_fingerprints: dict[str, str] = {}
        self._ensure_table()

    def load(self) -> dict | None:
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT payload FROM app_state WHERE key = %s", ("repository",))
                row = cursor.fetchone()
                cursor.execute(
                    """
                    SELECT collection, entity_id, payload
                    FROM repository_entities
                    ORDER BY collection, entity_id
                    """
                )
                entity_rows = cursor.fetchall()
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

        payload = self._payload_from_entities(entity_rows) if entity_rows else (row[0] if row else None)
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
        self._remember_payload(payload)
        return payload

    def load_entities(self) -> dict:
        with self._connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT collection, entity_id, payload
                    FROM repository_entities
                    ORDER BY collection, entity_id
                    """
                )
                rows = cursor.fetchall()
        return self._payload_from_entities(rows)

    def save(self, payload: dict) -> None:
        with self._lock:
            catalog = payload.get("source_catalog") or {}
            entity_changes, entity_deletions = self._entity_changes(payload)
            catalog_changes, catalog_deletions = self._catalog_changes(catalog)
            if not entity_changes and not entity_deletions and not catalog_changes and not catalog_deletions:
                return

            with self._connect() as connection:
                with connection.cursor() as cursor:
                    for collection, entity_id, tenant_id, serialized in entity_changes:
                        cursor.execute(
                            """
                            INSERT INTO repository_entities (
                              collection, entity_id, tenant_id, payload, updated_at
                            )
                            VALUES (%s, %s, %s, %s::jsonb, now())
                            ON CONFLICT (collection, entity_id)
                            DO UPDATE SET
                              tenant_id = EXCLUDED.tenant_id,
                              payload = EXCLUDED.payload,
                              updated_at = now()
                            """,
                            (collection, entity_id, tenant_id, serialized),
                        )
                    for collection, entity_ids in entity_deletions.items():
                        cursor.execute(
                            """
                            DELETE FROM repository_entities
                            WHERE collection = %s AND entity_id = ANY(%s)
                            """,
                            (collection, entity_ids),
                        )
                    for source in catalog_changes:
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
                    if catalog_deletions:
                        cursor.execute(
                            "DELETE FROM source_catalog WHERE id = ANY(%s)",
                            (catalog_deletions,),
                        )
                connection.commit()
            self._remember_payload(payload)

    def _ensure_table(self) -> None:
        with self._connect() as connection:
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
                    CREATE TABLE IF NOT EXISTS repository_entities (
                      collection text NOT NULL,
                      entity_id text NOT NULL,
                      tenant_id text,
                      payload jsonb NOT NULL,
                      updated_at timestamptz NOT NULL DEFAULT now(),
                      PRIMARY KEY (collection, entity_id)
                    )
                    """
                )
                cursor.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_repository_entities_tenant_collection
                    ON repository_entities (tenant_id, collection)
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

    def _connect(self):
        import psycopg

        return psycopg.connect(
            self.database_url,
            prepare_threshold=None,
            connect_timeout=10,
            application_name="jobscraper-api",
            options="-c statement_timeout=20000 -c lock_timeout=5000",
        )

    def _payload_from_entities(self, rows: list[tuple[str, str, dict]]) -> dict:
        payload = {collection: {} for collection in ENTITY_COLLECTIONS}
        for collection, entity_id, value in rows:
            if collection in payload:
                payload[collection][entity_id] = value
        return payload

    def _entity_changes(
        self,
        payload: dict,
    ) -> tuple[list[tuple[str, str, str | None, str]], dict[str, list[str]]]:
        changes: list[tuple[str, str, str | None, str]] = []
        deletions: dict[str, list[str]] = {}
        current_keys: set[tuple[str, str]] = set()

        for collection in ENTITY_COLLECTIONS:
            values = payload.get(collection) or {}
            for entity_id, value in values.items():
                key = (collection, str(entity_id))
                current_keys.add(key)
                serialized = _canonical_json(value)
                if self._entity_fingerprints.get(key) == _fingerprint(serialized):
                    continue
                tenant_id = value.get("tenant_id") if isinstance(value, dict) else None
                changes.append((collection, str(entity_id), tenant_id, serialized))

        for collection, entity_id in self._entity_fingerprints:
            if (collection, entity_id) not in current_keys:
                deletions.setdefault(collection, []).append(entity_id)
        return changes, deletions

    def _catalog_changes(
        self,
        catalog: dict,
    ) -> tuple[list[dict], list[str]]:
        changes = []
        for source_id, source in catalog.items():
            serialized = _canonical_json(source)
            if self._catalog_fingerprints.get(str(source_id)) != _fingerprint(serialized):
                changes.append(source)
        deletions = [
            source_id
            for source_id in self._catalog_fingerprints
            if source_id not in catalog
        ]
        return changes, deletions

    def _remember_payload(self, payload: dict | None) -> None:
        if payload is None:
            return
        self._entity_fingerprints = {}
        for collection in ENTITY_COLLECTIONS:
            for entity_id, value in (payload.get(collection) or {}).items():
                serialized = _canonical_json(value)
                self._entity_fingerprints[(collection, str(entity_id))] = _fingerprint(serialized)
        self._catalog_fingerprints = {
            str(source_id): _fingerprint(_canonical_json(source))
            for source_id, source in (payload.get("source_catalog") or {}).items()
        }


def _canonical_json(value: object) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True, default=str)


def _fingerprint(serialized: str) -> str:
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
