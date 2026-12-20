"""In-process sliding-window rate limiter (per client IP).

For multi-instance deployments, put rate limiting at the edge (Render/Cloudflare)
or replace this store with Redis. It intentionally has no external dependency.
"""

from __future__ import annotations

import json
import threading
import time
from collections import defaultdict, deque

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config import Settings, get_settings
from app.core.net import resolve_client_ip

_EXEMPT_PREFIXES = ("/health", "/api/v1/health", "/docs", "/redoc", "/openapi.json")


class RateLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self._last_sweep = time.monotonic()

    @staticmethod
    def _client_key(scope: Scope) -> str:
        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        forwarded = headers.get(b"x-forwarded-for", b"").decode("latin-1")
        real_ip = headers.get(b"x-real-ip", b"").decode("latin-1")
        client = scope.get("client")
        peer = client[0] if client else None
        # Forwarding headers are only trusted from a local/private reverse proxy, so a direct
        # client cannot dodge the limit by sending a fresh X-Forwarded-For on every request.
        return resolve_client_ip(peer, forwarded, real_ip)

    def _sweep(self, now: float, window: float) -> None:
        if now - self._last_sweep < 60:
            return
        self._last_sweep = now
        stale = [key for key, bucket in self._hits.items() if not bucket or now - bucket[-1] > window]
        for key in stale:
            self._hits.pop(key, None)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = scope.get("path", "")
        method = scope.get("method", "GET").upper()
        if method == "OPTIONS" or any(path.startswith(prefix) for prefix in _EXEMPT_PREFIXES):
            await self.app(scope, receive, send)
            return

        settings: Settings = get_settings()
        limit = max(1, int(settings.rate_limit_per_minute))
        window = 60.0
        now = time.monotonic()
        key = self._client_key(scope)
        with self._lock:
            self._sweep(now, window)
            bucket = self._hits[key]
            while bucket and now - bucket[0] >= window:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(window - (now - bucket[0])) + 1)
                remaining = 0
                allowed = False
            else:
                bucket.append(now)
                remaining = max(0, limit - len(bucket))
                retry_after = 0
                allowed = True

        if not allowed:
            body = json.dumps(
                {"detail": "Too many requests. Please wait a moment and try again."}
            ).encode("utf-8")
            await send(
                {
                    "type": "http.response.start",
                    "status": 429,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"content-length", str(len(body)).encode()),
                        (b"retry-after", str(retry_after).encode()),
                        (b"x-ratelimit-limit", str(limit).encode()),
                        (b"x-ratelimit-remaining", b"0"),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": body})
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-ratelimit-limit", str(limit).encode()))
                headers.append((b"x-ratelimit-remaining", str(remaining).encode()))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_headers)
