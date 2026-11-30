import hmac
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
    def try_lock(self, key: str, ttl: int) -> bool:
        """Non-blocking lock. True if acquired."""

    @abstractmethod
    def unlock(self, key: str) -> None: ...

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

    def try_lock(self, key: str, ttl: int) -> bool:
        return bool(self._r.set(f"lock:{key}", 1, nx=True, ex=ttl))

    def unlock(self, key: str) -> None:
        self._r.delete(f"lock:{key}")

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
        self._locks: set[str] = set()

    def put(self, challenge_id: str, value: str, ttl: int | None = None) -> None:
        self._d[challenge_id] = (value, time.time() + (ttl or get_settings().otp_ttl_seconds), 0)

    def cooldown(self, key: str, seconds: int) -> bool:
        if self._cool.get(key, 0) > time.time():
            return False
        self._cool[key] = time.time() + seconds
        return True

    def try_lock(self, key: str, ttl: int) -> bool:
        if key in self._locks:
            return False
        self._locks.add(key)
        return True

    def unlock(self, key: str) -> None:
        self._locks.discard(key)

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
