from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "JobScraper API"
    app_version: str = "0.1.0"
    environment: str = "local"
    ai_url: str = "http://localhost:8020"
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
