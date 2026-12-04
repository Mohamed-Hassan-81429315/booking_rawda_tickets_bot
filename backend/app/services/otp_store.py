import hmac
import secrets
import time
from abc import ABC, abstractmethod
from hashlib import sha256

import redis

from app.core.config import get_settings

MAX_ATTEMPTS = 5


def digest(challenge_id: str, code: str) -> str:
    key = get_settings().secret_key.encode()
    return hmac.new(key, f"{challenge_id}:{code}".encode(), sha256).hexdigest()


class OtpStore(ABC):
    @abstractmethod
    def put(self, challenge_id: str, value: str, ttl: int | None = None) -> None: ...

    @abstractmethod
    def cooldown(self, key: str, seconds: int) -> bool:
        """True if the caller may proceed now; False while still cooling down."""

    @abstractmethod
    def clear_cooldown(self, key: str) -> None:
        """Clear a cooldown after the protected operation succeeds."""

    @abstractmethod
    def try_lock(self, key: str, ttl: int) -> str | None:
        """Return a lock ownership token, or None if another owner holds the lock."""

    @abstractmethod
    def renew_lock(self, key: str, token: str, ttl: int) -> bool:
        """Extend a lock only while token still owns it."""

    @abstractmethod
    def unlock(self, key: str, token: str) -> bool:
        """Release only if token still owns the lock."""

    @abstractmethod
    def verify(self, challenge_id: str, value: str) -> bool:
        """One-time check. Wrong guesses are counted; the code dies after MAX_ATTEMPTS or on success."""


class RedisOtpStore(OtpStore):
    def __init__(self) -> None:
        self._r = redis.Redis.from_url(get_settings().redis_url, decode_responses=True)

    def put(self, challenge_id: str, value: str, ttl: int | None = None) -> None:
        ttl = ttl or get_settings().otp_ttl_seconds
        self._r.set(f"otp:{challenge_id}", value, ex=ttl)
        self._r.set(f"otp:{challenge_id}:n", 0, ex=ttl)

    def cooldown(self, key: str, seconds: int) -> bool:
        return bool(self._r.set(f"cool:{key}", 1, nx=True, ex=seconds))

    def clear_cooldown(self, key: str) -> None:
        self._r.delete(f"cool:{key}")

    def try_lock(self, key: str, ttl: int) -> str | None:
        token = secrets.token_urlsafe(24)
        return token if self._r.set(f"lock:{key}", token, nx=True, ex=ttl) else None

    def renew_lock(self, key: str, token: str, ttl: int) -> bool:
        return bool(
            self._r.eval(
                "if redis.call('get', KEYS[1]) == ARGV[1] then "
                "return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end",
                1,
                f"lock:{key}",
                token,
                ttl * 1000,
            )
        )

    def unlock(self, key: str, token: str) -> bool:
        return bool(
            self._r.eval(
                "if redis.call('get', KEYS[1]) == ARGV[1] then "
                "return redis.call('del', KEYS[1]) else return 0 end",
                1,
                f"lock:{key}",
                token,
            )
        )

    def verify(self, challenge_id: str, value: str) -> bool:
        key = f"otp:{challenge_id}"
        stored = self._r.get(key)
        if stored is None:
            return False
        if self._r.incr(f"{key}:n") > MAX_ATTEMPTS:
            self._r.delete(key, f"{key}:n")
            return False
        if hmac.compare_digest(stored, value):
            self._r.delete(key, f"{key}:n")
            return True
        return False


class MemoryOtpStore(OtpStore):
    """For tests."""

    def __init__(self) -> None:
        self._d: dict[str, tuple[str, float, int]] = {}
        self._cool: dict[str, float] = {}
        self._locks: dict[str, tuple[str, float]] = {}

    def put(self, challenge_id: str, value: str, ttl: int | None = None) -> None:
        self._d[challenge_id] = (value, time.time() + (ttl or get_settings().otp_ttl_seconds), 0)

    def cooldown(self, key: str, seconds: int) -> bool:
        if self._cool.get(key, 0) > time.time():
            return False
        self._cool[key] = time.time() + seconds
        return True

    def clear_cooldown(self, key: str) -> None:
        self._cool.pop(key, None)

    def try_lock(self, key: str, ttl: int) -> str | None:
        now = time.time()
        current = self._locks.get(key)
        if current and current[1] > now:
            return None
        token = secrets.token_urlsafe(24)
        self._locks[key] = (token, now + ttl)
        return token

    def renew_lock(self, key: str, token: str, ttl: int) -> bool:
        current = self._locks.get(key)
        if current is None or current[0] != token or current[1] <= time.time():
            return False
        self._locks[key] = (token, time.time() + ttl)
        return True

    def unlock(self, key: str, token: str) -> bool:
        current = self._locks.get(key)
        if current is None or current[0] != token:
            return False
        del self._locks[key]
        return True

    def verify(self, challenge_id: str, value: str) -> bool:
        item = self._d.get(challenge_id)
        if not item or item[1] < time.time():
            return False
        stored, exp, n = item
        if n + 1 > MAX_ATTEMPTS:
            del self._d[challenge_id]
            return False
        self._d[challenge_id] = (stored, exp, n + 1)
        if hmac.compare_digest(stored, value):
            del self._d[challenge_id]
            return True
        return False


_STORE: OtpStore | None = None


def get_store() -> OtpStore:
    global _STORE
    if _STORE is None:
        _STORE = RedisOtpStore()
    return _STORE
