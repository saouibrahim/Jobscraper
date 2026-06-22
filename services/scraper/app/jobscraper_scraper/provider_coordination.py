from collections import defaultdict, deque
from contextlib import contextmanager
import json
import os
import threading
import time
from typing import Any
from uuid import uuid4


class ProviderCoordinator:
    """Coordinates provider quotas and short-lived caches across scraper replicas."""

    _RATE_LIMIT_SCRIPT = """
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count < limit then
  redis.call('ZADD', key, now, member)
  redis.call('PEXPIRE', key, window + 1000)
  return 0
end
local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
if oldest[2] == nil then
  return window
end
return math.max(1, window - (now - tonumber(oldest[2])))
"""

    def __init__(self, redis_url: str | None = None) -> None:
        self._redis_url = redis_url if redis_url is not None else os.getenv("REDIS_URL", "")
        self._redis: Any | None = None
        self._redis_retry_at = 0.0
        self._local_lock = threading.Lock()
        self._local_cache: dict[str, tuple[float, str]] = {}
        self._local_windows: dict[str, deque[float]] = defaultdict(deque)
        self._local_named_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)

    def wait_for_slot(
        self,
        provider: str,
        *,
        limit: int,
        window_seconds: float = 1.0,
    ) -> None:
        limit = max(1, limit)
        window_ms = max(1, int(window_seconds * 1000))
        key = f"jobscraper:provider:{provider}:rate"

        while True:
            client = self._redis_client()
            if client is not None:
                try:
                    now_ms = int(time.time() * 1000)
                    wait_ms = int(
                        client.eval(
                            self._RATE_LIMIT_SCRIPT,
                            1,
                            key,
                            now_ms,
                            window_ms,
                            limit,
                            f"{now_ms}:{uuid4().hex}",
                        )
                    )
                    if wait_ms <= 0:
                        return
                    time.sleep((wait_ms + 10) / 1000)
                    continue
                except Exception:
                    self._disable_redis()

            wait_seconds = self._local_wait(provider, limit, window_seconds)
            if wait_seconds <= 0:
                return
            time.sleep(wait_seconds + 0.01)

    @property
    def distributed_available(self) -> bool:
        return self._redis_client() is not None

    def get_json(self, key: str) -> Any | None:
        raw = self.get_text(key)
        if raw is None:
            return None
        try:
            return json.loads(raw)
        except (TypeError, json.JSONDecodeError):
            return None

    def set_json(self, key: str, value: Any, ttl_seconds: int) -> None:
        self.set_text(key, json.dumps(value), ttl_seconds)

    def get_text(self, key: str) -> str | None:
        client = self._redis_client()
        if client is not None:
            try:
                value = client.get(key)
                if value is None:
                    return None
                return value.decode("utf-8") if isinstance(value, bytes) else str(value)
            except Exception:
                self._disable_redis()

        with self._local_lock:
            cached = self._local_cache.get(key)
            if cached is None:
                return None
            expires_at, value = cached
            if expires_at <= time.monotonic():
                self._local_cache.pop(key, None)
                return None
            return value

    def set_text(self, key: str, value: str, ttl_seconds: int) -> None:
        ttl_seconds = max(1, ttl_seconds)
        client = self._redis_client()
        if client is not None:
            try:
                client.setex(key, ttl_seconds, value)
                return
            except Exception:
                self._disable_redis()

        with self._local_lock:
            self._local_cache[key] = (time.monotonic() + ttl_seconds, value)

    @contextmanager
    def singleflight(self, key: str, timeout_seconds: int = 30):
        """Allows one replica to fill a missing cache entry at a time."""

        client = self._redis_client()
        if client is not None:
            lock = client.lock(
                f"{key}:lock",
                timeout=max(5, timeout_seconds),
                blocking_timeout=max(1, timeout_seconds),
            )
            try:
                acquired = bool(lock.acquire())
            except Exception:
                self._disable_redis()
                acquired = False
            if acquired:
                try:
                    yield
                finally:
                    try:
                        lock.release()
                    except Exception:
                        pass
                return

        local_lock = self._local_named_locks[key]
        acquired = local_lock.acquire(timeout=max(1, timeout_seconds))
        try:
            yield
        finally:
            if acquired:
                local_lock.release()

    def _local_wait(self, provider: str, limit: int, window_seconds: float) -> float:
        now = time.monotonic()
        with self._local_lock:
            window = self._local_windows[provider]
            while window and now - window[0] >= window_seconds:
                window.popleft()
            if len(window) < limit:
                window.append(now)
                return 0
            return max(0, window_seconds - (now - window[0]))

    def _redis_client(self) -> Any | None:
        if self._redis is not None:
            return self._redis
        if not self._redis_url:
            return None
        if time.monotonic() < self._redis_retry_at:
            return None
        try:
            from redis import Redis

            self._redis = Redis.from_url(
                self._redis_url,
                socket_connect_timeout=1,
                socket_timeout=2,
                health_check_interval=30,
            )
            self._redis.ping()
        except Exception:
            self._redis = None
            self._redis_retry_at = time.monotonic() + 10
        return self._redis

    def _disable_redis(self) -> None:
        self._redis = None
        self._redis_retry_at = time.monotonic() + 10


provider_coordinator = ProviderCoordinator()
