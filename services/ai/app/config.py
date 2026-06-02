from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class Settings(BaseSettings):
    environment: str = "local"
    ai_provider: str = "openai"
    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    mistral_api_key: str | None = None
    deepseek_api_key: str | None = None
    custom_ai_api_key: str | None = None
    ai_model: str = "gpt-4o-mini"
    ai_custom_base_url: str | None = None
    anthropic_api_version: str = "2023-06-01"
    ai_resume_input_char_limit: int = Field(default=12000, ge=2000, le=60000)
    ai_resume_max_output_tokens: int = Field(default=1200, ge=300, le=4000)

    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
