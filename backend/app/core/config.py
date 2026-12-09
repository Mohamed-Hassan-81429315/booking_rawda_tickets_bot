from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "development"
    database_url: str
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str
    fernet_key: str
    access_token_minutes: int = 60
    cors_origins: list[str] = ["https://nusuk-rawdah.vercel.app"]
    allow_registration: bool = True
    provider: str = "https://services.nusuk.sa/nusuk-svc"
    nusuk_api_base_url: str = ""
    nusuk_api_key: str = ""
    monitor_interval_seconds: int = 30
    Nusk_session_hours: int = 24
    otp_ttl_seconds: int = 300
    reset_otp_ttl_seconds: int = 600
    reset_resend_seconds: int = 60
    frontend_url: str = "https://nusuk-rawdah.vercel.app"
    frontend_locale: str = ""  # e.g. "ar" when the site is served under /ar/...
    email_buttons: bool = True  # False = emails contain only the code, no buttons or links
    api_public_url: str = "https://nusuk-rawdah.vercel.app"
    mail_host: str = ""
    mail_port: int = 587
    mail_username: str = ""
    mail_password: str = ""
    mail_from_address: str = ""
    mail_from_name: str = "شركة ابو مصطفى لحجز الروضة الشريفة"

    @property
    def is_production(self) -> bool:
        return self.env == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
