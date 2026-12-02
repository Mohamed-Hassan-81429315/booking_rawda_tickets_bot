from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except ValueError:
        return False


def create_access_token(user_id: int) -> str:
    s = get_settings()
    exp = datetime.now(timezone.utc) + timedelta(minutes=s.access_token_minutes)
    return jwt.encode({"sub": str(user_id), "exp": exp}, s.secret_key, algorithm="HS256")


def decode_access_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=["HS256"])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def create_permit_qr_download_token(permit_id: int, user_id: int) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    return jwt.encode(
        {
            "sub": "permit-qr-download",
            "purpose": "permit_qr_download",
            "permit_id": permit_id,
            "user_id": user_id,
            "exp": expires_at,
        },
        get_settings().secret_key,
        algorithm="HS256",
    )


def decode_permit_qr_download_token(token: str) -> tuple[int, int] | None:
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=["HS256"])
        if payload.get("sub") != "permit-qr-download" or payload.get("purpose") != "permit_qr_download":
            return None
        user_id, permit_id = int(payload["user_id"]), int(payload["permit_id"])
        if user_id <= 0 or permit_id <= 0:
            return None
        return user_id, permit_id
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        return None


def _fernet() -> Fernet:
    return Fernet(get_settings().fernet_key.encode())


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str | None:
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        return None
