import json

from pydantic import AliasChoices, Field, field_validator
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
    platform_owner_email: str = "ibrsaou@gmail.com"
    platform_admin_emails: str = "demo@jobscraper.local"
    cron_secret: str | None = None
    rewarded_ads_enabled: bool = False
    rewarded_ads_live: bool = False
    rewarded_ads_allow_no_fill: bool = True
    rewarded_ad_credit_ttl_minutes: int = 10
    free_rewarded_scrapes_per_day: int = 3
    rewarded_ad_server_secret: str | None = None
    rewarded_ad_minimum_seconds: int = 8
    app_url: str = "http://localhost:3000"
    email_enabled: bool = False
    resend_api_key: str | None = None
    email_from: str = "JobScraper <onboarding@resend.dev>"
    email_reply_to: str | None = None
    ai_input_cost_eur_per_million: float = 0.14
    ai_output_cost_eur_per_million: float = 0.55
    discord_error_webhook_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "JOBSCRAPER_API_DISCORD_ERROR_WEBHOOK_URL",
            "DISCORD_ERROR_WEBHOOK_URL",
            "DISCORD_SUPPORT_WEBHOOK_URL",
        ),
    )
    stripe_secret_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_STRIPE_SECRET_KEY", "STRIPE_SECRET_KEY"),
    )
    stripe_publishable_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "JOBSCRAPER_API_STRIPE_PUBLISHABLE_KEY",
            "STRIPE_PUBLISHABLE_KEY",
            "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
        ),
    )
    stripe_webhook_secret: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_STRIPE_WEBHOOK_SECRET", "STRIPE_WEBHOOK_SECRET"),
    )
    stripe_starter_price_id: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_STRIPE_STARTER_PRICE_ID", "STRIPE_STARTER_PRICE_ID"),
    )
    stripe_growth_price_id: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_STRIPE_GROWTH_PRICE_ID", "STRIPE_GROWTH_PRICE_ID"),
    )
    stripe_scale_price_id: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_STRIPE_SCALE_PRICE_ID", "STRIPE_SCALE_PRICE_ID"),
    )
    s3_endpoint_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_S3_ENDPOINT_URL", "S3_ENDPOINT_URL"),
    )
    s3_access_key_id: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_S3_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID"),
    )
    s3_secret_access_key: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_S3_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY"),
    )
    s3_bucket: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JOBSCRAPER_API_S3_BUCKET", "S3_BUCKET"),
    )
    s3_region: str = Field(
        default="auto",
        validation_alias=AliasChoices("JOBSCRAPER_API_S3_REGION", "S3_REGION"),
    )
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
        extra="ignore",
    )


settings = Settings()
