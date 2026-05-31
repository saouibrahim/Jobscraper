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
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_prefix="JOBSCRAPER_API_",
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
    )


settings = Settings()
