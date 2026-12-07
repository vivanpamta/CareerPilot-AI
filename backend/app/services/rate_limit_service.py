"""Lightweight DB-backed fixed-window rate limiter for auth and Gemini endpoints.

Storing counters in SQLAlchemy (`rate_limit_buckets`) keeps rate limiting
consistent across multiple Uvicorn/Gunicorn workers and process restarts in
PostgreSQL (Neon) and SQLite without requiring an unconfigured Redis server.
For high-throughput multi-region scaling later, replace the bucket store with Redis.
"""

from datetime import datetime, timedelta, timezone
import ipaddress
import logging
import threading
import time
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.rate_limit import RateLimitBucket
from app.models.user import User
from app.services.auth_service import get_current_user

logger = logging.getLogger("careerpilot.ratelimit")

AUTH_CLEANUP_INTERVAL_SECONDS = 300.0
AUTH_CLEANUP_BATCH_SIZE = 100

_cleanup_lock = threading.Lock()
_last_cleanup_monotonic: float | None = None

# Only accept X-Forwarded-For from standard loopback, private, link-local, or CGNAT
# reverse-proxy peer addresses (e.g. Render edge/internal proxies or local Nginx).
_TRUSTED_PROXY_NETWORKS = (
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("100.64.0.0/10"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
)


def _as_utc(value: datetime | None) -> datetime:
    if value is None:
        return datetime.min.replace(tzinfo=timezone.utc)
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _parse_ip(raw_value: str | None) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    if not raw_value:
        return None
    cleaned = raw_value.strip()
    if not cleaned:
        return None
    try:
        return ipaddress.ip_address(cleaned)
    except ValueError:
        return None


def _is_trusted_proxy_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return any(ip_obj in network for network in _TRUSTED_PROXY_NETWORKS)


def extract_client_ip(request: Request) -> str:
    """Resolve client IP safely without trusting spoofed leftmost X-Forwarded-For values.

    X-Forwarded-For is inspected ONLY when the direct TCP peer (`request.client.host`)
    is a trusted private/loopback/CGNAT reverse-proxy address, and hops are walked
    from right to left so client-injected leftmost entries cannot bypass IP limits.
    """
    peer_host = str(request.client.host).strip() if request.client and request.client.host else ""
    peer_ip = _parse_ip(peer_host)

    if peer_ip is None or not _is_trusted_proxy_ip(peer_ip):
        return (str(peer_ip) if peer_ip is not None else peer_host)[:64] or "unknown"

    forwarded_for = request.headers.get("x-forwarded-for", "")
    if forwarded_for:
        rightmost_valid: ipaddress.IPv4Address | ipaddress.IPv6Address | None = None
        for part in reversed(forwarded_for.split(",")):
            hop_ip = _parse_ip(part)
            if hop_ip is None:
                # Stop at malformed entries rather than trusting unverified data further left.
                break
            if rightmost_valid is None:
                rightmost_valid = hop_ip
            if not _is_trusted_proxy_ip(hop_ip):
                return str(hop_ip)[:64]

        if rightmost_valid is not None:
            return str(rightmost_valid)[:64]

    return str(peer_ip)[:64]


def _fetch_bucket(db: Session, bucket_key: str) -> RateLimitBucket | None:
    query = db.query(RateLimitBucket).filter(RateLimitBucket.bucket_key == bucket_key)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        query = query.with_for_update()
    return query.first()


def cleanup_expired_auth_buckets(
    db: Session,
    *,
    now_utc: datetime | None = None,
    batch_size: int = AUTH_CLEANUP_BATCH_SIZE,
) -> int:
    """Delete up to `batch_size` expired auth IP buckets without touching active or AI buckets."""
    ref_now = _as_utc(now_utc) if now_utc is not None else datetime.now(timezone.utc)
    cutoff = ref_now - timedelta(seconds=settings.rate_limit_auth_window_seconds)

    with db.begin_nested():
        expired_keys = [
            row[0]
            for row in (
                db.query(RateLimitBucket.bucket_key)
                .filter(
                    RateLimitBucket.bucket_key.like("auth:%"),
                    RateLimitBucket.window_started_at <= cutoff,
                )
                .limit(batch_size)
                .all()
            )
        ]
        if not expired_keys:
            return 0

        deleted = (
            db.query(RateLimitBucket)
            .filter(
                RateLimitBucket.bucket_key.in_(expired_keys),
                RateLimitBucket.bucket_key.like("auth:%"),
                RateLimitBucket.window_started_at <= cutoff,
            )
            .delete(synchronize_session=False)
        )
        return int(deleted or 0)


def _maybe_cleanup_expired_auth_buckets(db: Session, *, now_utc: datetime) -> None:
    """Periodically prune expired auth IP buckets without running on every request."""
    global _last_cleanup_monotonic

    now_mono = time.monotonic()
    if (
        _last_cleanup_monotonic is not None
        and (now_mono - _last_cleanup_monotonic) < AUTH_CLEANUP_INTERVAL_SECONDS
    ):
        return

    if not _cleanup_lock.acquire(blocking=False):
        return

    try:
        now_mono = time.monotonic()
        if (
            _last_cleanup_monotonic is not None
            and (now_mono - _last_cleanup_monotonic) < AUTH_CLEANUP_INTERVAL_SECONDS
        ):
            return
        _last_cleanup_monotonic = now_mono
        cleanup_expired_auth_buckets(db, now_utc=now_utc)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        logger.warning(
            "Expired auth bucket cleanup skipped due to database error (%s)",
            type(exc).__name__,
        )
    finally:
        _cleanup_lock.release()


def enforce_rate_limit(
    db: Session,
    *,
    bucket_key: str,
    max_requests: int,
    window_seconds: int,
) -> None:
    """Increment and enforce a fixed-window rate limit, raising HTTP 429 when exceeded."""
    if not settings.rate_limit_enabled:
        return

    now_utc = datetime.now(timezone.utc)
    retry_after: int | None = None

    try:
        created_new = False
        bucket = _fetch_bucket(db, bucket_key)
        if bucket is None:
            try:
                with db.begin_nested():
                    bucket = RateLimitBucket(
                        bucket_key=bucket_key,
                        request_count=1,
                        window_started_at=now_utc,
                        updated_at=now_utc,
                    )
                    db.add(bucket)
                    db.flush()
                created_new = True
            except IntegrityError:
                bucket = _fetch_bucket(db, bucket_key)

        if bucket is not None and not created_new:
            elapsed = (now_utc - _as_utc(bucket.window_started_at)).total_seconds()
            if elapsed >= window_seconds:
                bucket.window_started_at = now_utc
                bucket.request_count = 1
                bucket.updated_at = now_utc
            elif bucket.request_count >= max_requests:
                retry_after = max(1, int(window_seconds - elapsed) + 1)
            else:
                bucket.request_count += 1
                bucket.updated_at = now_utc

        db.commit()
    except SQLAlchemyError as exc:
        # Fail open cleanly on unexpected transient DB lock without leaking internals
        db.rollback()
        logger.warning("Rate-limit check skipped due to database error (%s)", type(exc).__name__)
        return

    if retry_after is None and bucket_key.startswith("auth:"):
        _maybe_cleanup_expired_auth_buckets(db, now_utc=now_utc)

    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a moment and try again.",
            headers={"Retry-After": str(retry_after)},
        )


def limit_auth_register(
    request: Request,
    db: Session = Depends(get_db),
) -> None:
    """Rate limit unauthenticated registration attempts by client IP."""
    client_ip = extract_client_ip(request)
    enforce_rate_limit(
        db,
        bucket_key=f"auth:register:{client_ip}",
        max_requests=settings.rate_limit_auth_max_requests,
        window_seconds=settings.rate_limit_auth_window_seconds,
    )


def limit_auth_login(
    request: Request,
    db: Session = Depends(get_db),
) -> None:
    """Rate limit unauthenticated login attempts by client IP."""
    client_ip = extract_client_ip(request)
    enforce_rate_limit(
        db,
        bucket_key=f"auth:login:{client_ip}",
        max_requests=settings.rate_limit_auth_max_requests,
        window_seconds=settings.rate_limit_auth_window_seconds,
    )


def limit_ai_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Rate limit Gemini-backed AI requests per authenticated user."""
    enforce_rate_limit(
        db,
        bucket_key=f"ai:user:{current_user.id}",
        max_requests=settings.rate_limit_ai_max_requests,
        window_seconds=settings.rate_limit_ai_window_seconds,
    )
