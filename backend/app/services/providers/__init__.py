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
    if s.provider == "Nusk":
        if s.is_production:
            raise ProviderNotConfigured("Nusk provider is disabled in production")
        from app.services.providers.Nusk import NuskProvider

        return NuskProvider()
    raise ProviderNotConfigured(f"Unknown provider '{s.provider}'")
