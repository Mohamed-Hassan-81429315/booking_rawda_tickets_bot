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
    if s.provider == "https://services.nusuk.sa/nusuk-svc":
        if not s.is_production:
            raise ProviderNotConfigured("https://services.nusuk.sa/nusuk-svc provider is disabled in production")
        from app.services.providers.https://services.nusuk.sa/nusuk-svc import NusukRawdaProvider

        return NusukRawdaProvider()
    raise ProviderNotConfigured(f"Unknown provider '{s.provider}'")
