from functools import lru_cache

from app.core.config import get_settings
from app.services.errors import ProviderNotConfigured
from app.services.providers.base import NusukProvider


@lru_cache
def get_provider() -> NusukProvider:
    s = get_settings()
    if s.provider == "official":
        from app.services.providers.official import OfficialNusukProvider

        return OfficialNusukProvider()
    if s.provider == "mock":
        if s.is_production:
            raise ProviderNotConfigured("Mock provider is disabled in production")
        from app.services.providers.mock import MockProvider

        return MockProvider()
    raise ProviderNotConfigured(f"Unknown provider '{s.provider}'")
