import logging
from urllib.parse import urlsplit

from app.core.config import get_settings

log = logging.getLogger(__name__)
_LOCAL_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1"}


def _is_local(url: str) -> bool:
    return (urlsplit(url).hostname or "") in _LOCAL_HOSTS


def safe_link(url: str | None) -> str | None:
    """Never let a localhost link leave a production server: it would be a dead link for every recipient."""
    if not url:
        return None
    if get_settings().is_production and _is_local(url):
        log.error("Not putting a localhost link in an email. Set FRONTEND_URL to the deployed site (now: %s).", urlsplit(url).netloc)
        return None
    return url


def frontend_link(path: str) -> str | None:
    """Absolute URL of a page of the deployed frontend, honouring FRONTEND_URL and FRONTEND_LOCALE."""
    s = get_settings()
    base = s.frontend_url.strip().rstrip("/")
    if not base.startswith(("http://", "https://")):
        base = "https://" + base
    locale = s.frontend_locale.strip().strip("/")
    path = path if path.startswith("/") else "/" + path
    return safe_link(f"{base}/{locale}{path}" if locale else f"{base}{path}")
