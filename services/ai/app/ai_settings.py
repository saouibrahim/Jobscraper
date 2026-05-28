from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from threading import RLock

from .config import settings
from .models import AIProvider, AIProviderSettingsRead, AIProviderSettingsUpdate

PROVIDER_DEFAULT_MODELS: dict[AIProvider, str] = {
    AIProvider.local: "local-resume-analyzer",
    AIProvider.openai: settings.ai_model,
    AIProvider.anthropic: "claude-sonnet-4-5",
    AIProvider.mistral: "mistral-small-latest",
    AIProvider.deepseek: "deepseek-v4-flash",
    AIProvider.custom: "custom-model",
}


@dataclass(frozen=True)
class ActiveAISettings:
    provider: AIProvider
    model: str
    api_key: str | None
    custom_base_url: str | None


_lock = RLock()
_current_provider = _normalize_provider(settings.ai_provider)
_updated_at = datetime.now(timezone.utc)
_provider_models: dict[AIProvider, str] = {
    provider: default_model for provider, default_model in PROVIDER_DEFAULT_MODELS.items()
}
_provider_models[_current_provider] = settings.ai_model or _provider_models[_current_provider]
_provider_api_keys: dict[AIProvider, str | None] = {
    AIProvider.local: None,
    AIProvider.openai: settings.openai_api_key,
    AIProvider.anthropic: settings.anthropic_api_key,
    AIProvider.mistral: settings.mistral_api_key,
    AIProvider.deepseek: settings.deepseek_api_key,
    AIProvider.custom: settings.custom_ai_api_key,
}
_custom_base_url = settings.ai_custom_base_url


def get_public_ai_settings() -> AIProviderSettingsRead:
    with _lock:
        return AIProviderSettingsRead(
            provider=_current_provider,
            model=_provider_models[_current_provider],
            api_key_present=bool(_provider_api_keys.get(_current_provider)),
            custom_base_url=_custom_base_url,
            allowed_providers=list(AIProvider),
            updated_at=_updated_at,
        )


def get_active_ai_settings() -> ActiveAISettings:
    with _lock:
        return ActiveAISettings(
            provider=_current_provider,
            model=_provider_models[_current_provider],
            api_key=_provider_api_keys.get(_current_provider),
            custom_base_url=_custom_base_url,
        )


def update_ai_settings(payload: AIProviderSettingsUpdate) -> AIProviderSettingsRead:
    global _current_provider, _custom_base_url, _updated_at

    with _lock:
        if payload.provider is not None:
            _current_provider = payload.provider

        if payload.model is not None:
            _provider_models[_current_provider] = payload.model.strip()

        if payload.clear_api_key:
            _provider_api_keys[_current_provider] = None
        elif payload.api_key is not None and payload.api_key.strip():
            _provider_api_keys[_current_provider] = payload.api_key.strip()

        if payload.custom_base_url is not None:
            _custom_base_url = payload.custom_base_url.strip() or None

        _updated_at = datetime.now(timezone.utc)
        return get_public_ai_settings()


def _normalize_provider(value: str) -> AIProvider:
    try:
        return AIProvider(value.lower())
    except ValueError:
        return AIProvider.local
