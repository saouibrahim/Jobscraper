import json

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "JobScraper API"
    app_version: str = "0.1.0"
    environment: str = "local"
    auth_provider: str = "demo"
    auth_required: bool = False
    clerk_jwks_url: str | None = None
    clerk_issuer: str | None = None
    clerk_audience: str | None = None
    ai_url: str = "http://localhost:8020"
    scraper_url: str = "http://localhost:8010"
    state_database_url: str | None = None
    state_file_path: str | None = None
    platform_admin_emails: str = "demo@jobscraper.local"
    cors_origins: str | list[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
    ]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> object:
        if not isinstance(value, str):
            return value

        cleaned = value.strip()
        if not cleaned:
            return []

        if cleaned.startswith("["):
            return json.loads(cleaned)

        return [origin.strip() for origin in cleaned.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_prefix="JOBSCRAPER_API_",
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
    )


settings = Settings()
