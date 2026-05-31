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

        with psycopg.connect(self.database_url) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT payload FROM app_state WHERE key = %s", ("repository",))
                row = cursor.fetchone()
        return row[0] if row else None

    def save(self, payload: dict) -> None:
        import psycopg

        with psycopg.connect(self.database_url) as connection:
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
            connection.commit()

    def _ensure_table(self) -> None:
        import psycopg

        with psycopg.connect(self.database_url) as connection:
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
            connection.commit()
