"""Job discovery caching, deduplication, deterministic skill overlap, and search."""

from datetime import datetime, timedelta, timezone
import re
import threading
from fastapi import HTTPException, status
from sqlalchemy import String, cast, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.job_tracker import DiscoveredJob, JobApplication
from app.models.resume_analysis import ResumeAnalysis
from app.schemas.jobs import (
    DiscoveredJobDetailResponse,
    DiscoveredJobPublic,
    DiscoveredJobsListResponse,
    JobDiscoverySyncResponse,
    ProviderSyncStatusItem,
    ResumeSkillOverlapHint,
)
from app.services.job_providers import (
    CuratedSeedProvider,
    JobFeedProvider,
    NormalizedDiscoveredJob,
    RemotiveProvider,
    is_valid_http_url,
    strip_untrusted_html,
)

DISCOVERY_CACHE_TTL_HOURS = 8
DISCOVERY_SYNC_COOLDOWN_SECONDS = 300

SOURCE_LABELS: dict[str, str] = {
    "curated": "Curated Verified Portals",
    "remotive": "Remotive Remote Jobs",
    "manual": "Manual Listing",
}

SKILL_OVERLAP_DISCLAIMER = (
    "Deterministic keyword overlap between your latest resume skills and this listing's "
    "tags/description. Not an AI Job Match evaluation."
)


_curated_seed_lock = threading.Lock()


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def get_configured_providers(*, include_external: bool = True) -> list[JobFeedProvider]:
    """Return enabled discovery feed providers in deterministic priority order."""
    providers: list[JobFeedProvider] = [CuratedSeedProvider()]
    if include_external:
        providers.append(RemotiveProvider())
    return providers


def _find_existing_discovered_job(
    db: Session,
    item: NormalizedDiscoveredJob,
) -> DiscoveredJob | None:
    """Look up an existing cached listing by provider ID or title/company."""
    if item.external_job_id is not None:
        return (
            db.query(DiscoveredJob)
            .filter(
                DiscoveredJob.external_source == item.external_source,
                DiscoveredJob.external_job_id == item.external_job_id,
            )
            .first()
        )
    return (
        db.query(DiscoveredJob)
        .filter(
            DiscoveredJob.external_source == item.external_source,
            DiscoveredJob.title == item.title,
            DiscoveredJob.company_name == item.company_name,
        )
        .first()
    )


def _apply_listing_updates(
    existing: DiscoveredJob,
    item: NormalizedDiscoveredJob,
    now_utc: datetime,
    active_flag: bool,
) -> None:
    """Apply refreshed listing attributes to an existing DiscoveredJob row."""
    existing.title = item.title
    existing.company_name = item.company_name
    existing.location = item.location
    existing.work_mode = item.work_mode
    existing.job_type = item.job_type
    existing.experience_level = item.experience_level
    existing.description = strip_untrusted_html(item.description)
    existing.apply_url = item.apply_url
    existing.tags_json = item.tags_json
    existing.salary_text = item.salary_text
    existing.posted_at = item.posted_at
    existing.expires_at = item.expires_at
    existing.fetched_at = now_utc
    existing.is_active = active_flag


def _upsert_provider_listings(
    db: Session,
    provider: JobFeedProvider,
    items: list[NormalizedDiscoveredJob],
    now_utc: datetime,
) -> tuple[int, int]:
    """Deduplicate and upsert normalized listings safely across concurrent workers."""
    upserted = 0
    seen_ids: set[int] = set()

    for item in items:
        if item.apply_url and not is_valid_http_url(item.apply_url):
            continue

        existing = _find_existing_discovered_job(db, item)
        is_expired = item.expires_at is not None and _as_utc(item.expires_at) <= now_utc
        active_flag = bool(item.is_active and not is_expired)

        if existing is None:
            row = DiscoveredJob(
                external_source=item.external_source,
                external_job_id=item.external_job_id,
                title=item.title,
                company_name=item.company_name,
                location=item.location,
                work_mode=item.work_mode,
                job_type=item.job_type,
                experience_level=item.experience_level,
                description=strip_untrusted_html(item.description),
                apply_url=item.apply_url,
                tags_json=item.tags_json,
                salary_text=item.salary_text,
                posted_at=item.posted_at,
                expires_at=item.expires_at,
                fetched_at=now_utc,
                is_active=active_flag,
            )
            try:
                with db.begin_nested():
                    db.add(row)
                    db.flush()
                seen_ids.add(row.id)
            except IntegrityError:
                existing = _find_existing_discovered_job(db, item)
                if existing is None:
                    raise
                _apply_listing_updates(existing, item, now_utc, active_flag)
                seen_ids.add(existing.id)
        else:
            _apply_listing_updates(existing, item, now_utc, active_flag)
            seen_ids.add(existing.id)

        upserted += 1

    # Deactivate expired rows without deleting records referenced by JobApplication
    deactivated = _mark_expired_listings_inactive(db, source=provider.source_name, now_utc=now_utc)
    return upserted, deactivated


def _mark_expired_listings_inactive(
    db: Session,
    *,
    source: str | None = None,
    now_utc: datetime | None = None,
) -> int:
    """Deactivate expired cached listings while preserving referenced application history."""
    ref_now = now_utc or datetime.now(timezone.utc)
    query = db.query(DiscoveredJob).filter(
        DiscoveredJob.is_active.is_(True),
        DiscoveredJob.expires_at.isnot(None),
        DiscoveredJob.expires_at <= ref_now,
    )
    if source is not None:
        query = query.filter(DiscoveredJob.external_source == source)

    expired_rows = query.all()
    for row in expired_rows:
        row.is_active = False

    if expired_rows:
        # Also remove truly stale unreferenced non-curated expired rows older than 30 days
        stale_cutoff = ref_now - timedelta(days=30)
        referenced_subq = db.query(JobApplication.discovered_job_id).filter(
            JobApplication.discovered_job_id.isnot(None)
        )
        stale_unreferenced = (
            db.query(DiscoveredJob)
            .filter(
                DiscoveredJob.external_source != "curated",
                DiscoveredJob.expires_at.isnot(None),
                DiscoveredJob.expires_at <= stale_cutoff,
                DiscoveredJob.id.notin_(referenced_subq),
            )
            .all()
        )
        for old_row in stale_unreferenced:
            db.delete(old_row)

    return len(expired_rows)


def sync_job_providers(
    db: Session,
    *,
    providers: list[JobFeedProvider] | None = None,
    cooldown_seconds: int = DISCOVERY_SYNC_COOLDOWN_SECONDS,
) -> JobDiscoverySyncResponse:
    """Refresh configured providers safely with cooldown protection and graceful fallback."""
    now_utc = datetime.now(timezone.utc)
    active_providers = providers if providers is not None else get_configured_providers(include_external=True)
    provider_results: list[ProviderSyncStatusItem] = []

    for provider in active_providers:
        last_fetched = _as_utc(
            db.query(func.max(DiscoveredJob.fetched_at))
            .filter(DiscoveredJob.external_source == provider.source_name)
            .scalar()
        )

        # Enforce cooldown/cache-TTL protection on external network providers
        if (
            provider.is_external
            and last_fetched is not None
            and (now_utc - last_fetched).total_seconds() < cooldown_seconds
        ):
            cached_count = (
                db.query(DiscoveredJob)
                .filter(
                    DiscoveredJob.external_source == provider.source_name,
                    DiscoveredJob.is_active.is_(True),
                )
                .count()
            )
            provider_results.append(
                ProviderSyncStatusItem(
                    provider=provider.source_name,
                    source_label=provider.source_label,
                    status="cached_cooldown",
                    fetched_count=cached_count,
                    upserted_count=0,
                    deactivated_count=0,
                    skipped_cooldown=True,
                    message=(
                        f"Cooldown active ({cooldown_seconds}s). Serving {cached_count} cached listing(s)."
                    ),
                )
            )
            continue

        try:
            normalized = provider.fetch_listings()
            upserted, deactivated = _upsert_provider_listings(
                db, provider, normalized, now_utc
            )
            db.commit()
            provider_results.append(
                ProviderSyncStatusItem(
                    provider=provider.source_name,
                    source_label=provider.source_label,
                    status="synced",
                    fetched_count=len(normalized),
                    upserted_count=upserted,
                    deactivated_count=deactivated,
                    skipped_cooldown=False,
                    message=f"Synced {upserted} listing(s) from {provider.source_label}.",
                )
            )
        except Exception as exc:
            db.rollback()
            # Keep existing cached listings intact when provider fails temporarily
            cached_count = (
                db.query(DiscoveredJob)
                .filter(
                    DiscoveredJob.external_source == provider.source_name,
                    DiscoveredJob.is_active.is_(True),
                )
                .count()
            )
            provider_results.append(
                ProviderSyncStatusItem(
                    provider=provider.source_name,
                    source_label=provider.source_label,
                    status="failed_fallback",
                    fetched_count=cached_count,
                    upserted_count=0,
                    deactivated_count=0,
                    skipped_cooldown=False,
                    message=(
                        f"{provider.source_label} temporarily unavailable; "
                        f"preserved {cached_count} cached listing(s)."
                    ),
                )
            )

    total_active = (
        db.query(DiscoveredJob)
        .filter(
            DiscoveredJob.is_active.is_(True),
            (DiscoveredJob.expires_at.is_(None) | (DiscoveredJob.expires_at > now_utc)),
        )
        .count()
    )
    return JobDiscoverySyncResponse(
        synced_at=now_utc,
        total_active_listings=total_active,
        providers=provider_results,
    )


def _ensure_curated_cache_seeded(db: Session) -> None:
    """Lazy-seed local verified curated listings safely across concurrent requests."""
    curated_count = (
        db.query(DiscoveredJob)
        .filter(DiscoveredJob.external_source == "curated")
        .count()
    )
    if curated_count > 0:
        return

    with _curated_seed_lock:
        curated_count = (
            db.query(DiscoveredJob)
            .filter(DiscoveredJob.external_source == "curated")
            .count()
        )
        if curated_count == 0:
            sync_job_providers(db, providers=[CuratedSeedProvider()], cooldown_seconds=0)


def _get_latest_user_resume_skills(
    db: Session,
    user_id: int,
) -> tuple[int, str, list[str]] | None:
    """Load only the authenticated user's latest resume technical skills."""
    latest = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user_id)
        .order_by(ResumeAnalysis.created_at.desc(), ResumeAnalysis.id.desc())
        .first()
    )
    if latest is None:
        return None
    raw_skills = (latest.analysis_json or {}).get("technical_skills", [])
    seen: set[str] = set()
    cleaned_skills: list[str] = []
    for raw in raw_skills:
        s = str(raw or "").strip()
        if not s:
            continue
        key = s.lower()
        if key not in seen:
            seen.add(key)
            cleaned_skills.append(s)
    return latest.id, latest.original_filename, cleaned_skills


def compute_resume_skill_overlap(
    resume_info: tuple[int, str, list[str]] | None,
    job: DiscoveredJob,
) -> ResumeSkillOverlapHint | None:
    """Compute deterministic skill overlap without invoking Gemini or touching JobMatch."""
    if resume_info is None:
        return None

    resume_id, resume_filename, resume_skills = resume_info
    if not resume_skills:
        return ResumeSkillOverlapHint(
            resume_analysis_id=resume_id,
            resume_filename=resume_filename,
            matching_skills=[],
            overlap_count=0,
            match_percentage=0,
            disclaimer=SKILL_OVERLAP_DISCLAIMER,
        )

    job_tags = [str(t).strip() for t in (job.tags_json or []) if str(t).strip()]
    tags_lower = {t.lower(): t for t in job_tags}
    searchable_text = f"{job.title} {job.description}".lower()

    matched: list[str] = []
    matched_tags_lower: set[str] = set()
    for skill in resume_skills:
        sk_lower = skill.lower()
        in_tags = sk_lower in tags_lower
        in_text = bool(
            re.search(rf"(?<!\w){re.escape(sk_lower)}(?!\w)", searchable_text)
        )
        if in_tags or in_text:
            matched.append(skill)
            if in_tags:
                matched_tags_lower.add(sk_lower)
            else:
                for t_lower in tags_lower:
                    if re.search(rf"(?<!\w){re.escape(t_lower)}(?!\w)", sk_lower) or re.search(
                        rf"(?<!\w){re.escape(sk_lower)}(?!\w)", t_lower
                    ):
                        matched_tags_lower.add(t_lower)

    if job_tags:
        pct = round((len(matched_tags_lower) / len(job_tags)) * 100)
    else:
        pct = round((len(matched) / len(resume_skills)) * 100)

    return ResumeSkillOverlapHint(
        resume_analysis_id=resume_id,
        resume_filename=resume_filename,
        matching_skills=matched[:20],
        overlap_count=len(matched),
        match_percentage=max(0, min(100, pct)),
        disclaimer=SKILL_OVERLAP_DISCLAIMER,
    )


def _to_discovered_job_public(
    row: DiscoveredJob,
    overlap: ResumeSkillOverlapHint | None,
) -> DiscoveredJobPublic:
    desc = strip_untrusted_html(row.description)
    preview = desc if len(desc) <= 260 else f"{desc[:257].rstrip()}..."
    return DiscoveredJobPublic(
        id=row.id,
        external_source=row.external_source,
        source_label=SOURCE_LABELS.get(
            row.external_source, row.external_source.title()
        ),
        external_job_id=row.external_job_id,
        title=row.title,
        company_name=row.company_name,
        location=row.location,
        work_mode=row.work_mode,
        job_type=row.job_type,
        experience_level=row.experience_level,
        description_preview=preview,
        apply_url=row.apply_url if is_valid_http_url(row.apply_url) else None,
        tags=[str(t) for t in (row.tags_json or [])],
        salary_text=row.salary_text,
        is_external_remote=row.external_source == "remotive",
        is_active=row.is_active,
        posted_at=row.posted_at,
        expires_at=row.expires_at,
        fetched_at=row.fetched_at,
        skill_overlap=overlap,
    )


def discover_jobs(
    db: Session,
    user_id: int,
    *,
    q: str | None = None,
    location: str | None = None,
    work_mode: str | None = None,
    job_type: str | None = None,
    experience_level: str | None = None,
    source: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> DiscoveredJobsListResponse:
    """Search, filter, and paginate cached job listings with per-user skill overlap hints."""
    _ensure_curated_cache_seeded(db)
    now_utc = datetime.now(timezone.utc)
    if _mark_expired_listings_inactive(db, now_utc=now_utc) > 0:
        db.commit()

    query = db.query(DiscoveredJob).filter(
        DiscoveredJob.is_active.is_(True),
        (DiscoveredJob.expires_at.is_(None) | (DiscoveredJob.expires_at > now_utc)),
    )

    cleaned_q = (q or "").strip()
    if cleaned_q:
        pattern = f"%{_escape_like(cleaned_q)}%"
        query = query.filter(
            DiscoveredJob.title.ilike(pattern, escape="\\")
            | DiscoveredJob.company_name.ilike(pattern, escape="\\")
            | DiscoveredJob.description.ilike(pattern, escape="\\")
            | cast(DiscoveredJob.tags_json, String).ilike(pattern, escape="\\")
        )

    cleaned_loc = (location or "").strip()
    if cleaned_loc:
        loc_pattern = f"%{_escape_like(cleaned_loc)}%"
        query = query.filter(DiscoveredJob.location.ilike(loc_pattern, escape="\\"))

    if work_mode:
        query = query.filter(func.lower(DiscoveredJob.work_mode) == work_mode.strip().lower())
    if job_type:
        query = query.filter(func.lower(DiscoveredJob.job_type) == job_type.strip().lower())
    if experience_level:
        query = query.filter(
            func.lower(DiscoveredJob.experience_level) == experience_level.strip().lower()
        )
    if source:
        query = query.filter(func.lower(DiscoveredJob.external_source) == source.strip().lower())

    total = query.count()
    rows = (
        query.order_by(
            DiscoveredJob.posted_at.is_(None),
            DiscoveredJob.posted_at.desc(),
            DiscoveredJob.fetched_at.desc(),
            DiscoveredJob.id.desc(),
        )
        .offset(offset)
        .limit(limit)
        .all()
    )

    resume_info = _get_latest_user_resume_skills(db, user_id)
    items = [
        _to_discovered_job_public(row, compute_resume_skill_overlap(resume_info, row))
        for row in rows
    ]

    last_synced_at = _as_utc(db.query(func.max(DiscoveredJob.fetched_at)).scalar())

    return DiscoveredJobsListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items)) < total,
        cache_ttl_hours=DISCOVERY_CACHE_TTL_HOURS,
        last_synced_at=last_synced_at,
        providers_available=[p.source_name for p in get_configured_providers()],
    )


def get_discovered_job_detail(
    db: Session,
    user_id: int,
    discovered_job_id: int,
) -> DiscoveredJobDetailResponse:
    """Return full plain-text details for a single discovered job listing."""
    row = (
        db.query(DiscoveredJob)
        .filter(DiscoveredJob.id == discovered_job_id)
        .first()
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job listing not found.",
        )

    resume_info = _get_latest_user_resume_skills(db, user_id)
    public = _to_discovered_job_public(
        row, compute_resume_skill_overlap(resume_info, row)
    )
    return DiscoveredJobDetailResponse(
        **public.model_dump(),
        description=strip_untrusted_html(row.description),
    )
