"""Pluggable JobFeedProvider architecture for curated and external job feeds."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
import html
import json
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

CURATED_DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "curated_jobs.json"
REMOTIVE_API_URL = "https://remotive.com/api/remote-jobs?limit=50"
REMOTIVE_TIMEOUT_SECONDS = 8.0

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_WHITESPACE_RE = re.compile(r"\s+")


def is_valid_http_url(url: str | None) -> bool:
    """Validate that a listing URL uses http:// or https:// with a valid host."""
    if not url or not isinstance(url, str):
        return False
    cleaned = url.strip()
    if not cleaned or any(ch.isspace() for ch in cleaned):
        return False
    parsed = urlparse(cleaned)
    return parsed.scheme.lower() in {"http", "https"} and bool(parsed.netloc)


def strip_untrusted_html(raw_text: str | None, max_len: int = 12000) -> str:
    """Strip HTML tags and decode entities into safe plain text."""
    if not raw_text or not isinstance(raw_text, str):
        return ""
    text = _HTML_TAG_RE.sub(" ", raw_text)
    text = html.unescape(text)
    text = _WHITESPACE_RE.sub(" ", text).strip()
    return text[:max_len]


def _parse_iso_datetime(raw: str | None) -> datetime | None:
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    if not cleaned:
        return None
    if cleaned.endswith("Z"):
        cleaned = cleaned[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(cleaned)
    except ValueError:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@dataclass
class NormalizedDiscoveredJob:
    """Provider-agnostic job listing payload mapped into DiscoveredJob rows."""

    external_source: str
    external_job_id: str | None
    title: str
    company_name: str
    location: str | None
    work_mode: str | None
    job_type: str | None
    experience_level: str | None
    description: str
    apply_url: str | None
    tags_json: list[str] = field(default_factory=list)
    salary_text: str | None = None
    posted_at: datetime | None = None
    expires_at: datetime | None = None
    is_active: bool = True


class JobFeedProvider(ABC):
    """Abstract interface for job discovery feed sources."""

    source_name: str
    source_label: str
    is_external: bool = False

    @abstractmethod
    def fetch_listings(self) -> list[NormalizedDiscoveredJob]:
        """Fetch and normalize job listings into common DiscoveredJob format."""


class CuratedSeedProvider(JobFeedProvider):
    """Reads verified official student & early-career portal tracks from local JSON."""

    source_name = "curated"
    source_label = "Curated Verified Portals"
    is_external = False

    def __init__(self, data_path: Path | None = None) -> None:
        self.data_path = data_path or CURATED_DATA_PATH

    def fetch_listings(self) -> list[NormalizedDiscoveredJob]:
        if not self.data_path.exists():
            raise RuntimeError("Curated job directory data file is missing.")
        payload = json.loads(self.data_path.read_text(encoding="utf-8"))
        verified_at = _parse_iso_datetime(payload.get("verified_at")) or datetime.now(
            timezone.utc
        )
        # Curated portal tracks refresh cleanly over long cycles (30 days)
        expires_at = verified_at + timedelta(days=30)

        results: list[NormalizedDiscoveredJob] = []
        for entry in payload.get("listings", []):
            title = strip_untrusted_html(entry.get("title"), max_len=200)
            company = strip_untrusted_html(entry.get("company_name"), max_len=200)
            apply_url = (entry.get("apply_url") or "").strip()
            description = strip_untrusted_html(entry.get("description"), max_len=12000)
            if not title or not company or not description or not is_valid_http_url(apply_url):
                continue

            ext_id = (entry.get("external_job_id") or "").strip() or None
            tags = [
                str(t).strip()[:50]
                for t in (entry.get("tags") or [])
                if isinstance(t, str) and str(t).strip()
            ][:20]

            results.append(
                NormalizedDiscoveredJob(
                    external_source=self.source_name,
                    external_job_id=ext_id,
                    title=title,
                    company_name=company,
                    location=strip_untrusted_html(entry.get("location"), max_len=160) or None,
                    work_mode=(entry.get("work_mode") or "").strip().lower() or None,
                    job_type=(entry.get("job_type") or "").strip().lower() or None,
                    experience_level=(entry.get("experience_level") or "").strip().lower()
                    or None,
                    description=description,
                    apply_url=apply_url,
                    tags_json=tags,
                    salary_text=strip_untrusted_html(entry.get("salary_text"), max_len=120)
                    or None,
                    posted_at=verified_at,
                    expires_at=expires_at,
                    is_active=True,
                )
            )
        return results


def _fetch_remotive_json(url: str, timeout: float = REMOTIVE_TIMEOUT_SECONDS) -> dict:
    """Perform an explicit-timeout GET request against the hardcoded Remotive endpoint."""
    req = Request(
        url,
        headers={
            "User-Agent": "CareerPilot-AI/1.0 (Student Job Discovery Adapter)",
            "Accept": "application/json",
        },
        method="GET",
    )
    with urlopen(req, timeout=timeout) as resp:  # noqa: S310 - constant HTTPS API URL only
        status_code = getattr(resp, "status", 200)
        if status_code == 429:
            raise RuntimeError("External provider rate limit reached.")
        if status_code >= 400:
            raise RuntimeError(f"External provider returned HTTP {status_code}.")
        raw_bytes = resp.read(2_000_000)
    data = json.loads(raw_bytes.decode("utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("jobs"), list):
        raise ValueError("Unexpected payload structure from external provider.")
    return data


def _infer_experience_level(title: str, tags: list[str]) -> str:
    combined = f"{title} {' '.join(tags)}".lower()
    if "intern" in combined:
        return "internship"
    if any(k in combined for k in ("junior", "entry", "graduate", "fresher", "associate")):
        return "entry"
    if any(k in combined for k in ("senior", "staff", "principal", "lead")):
        return "senior"
    return "mid"


def _map_remotive_job_type(raw_type: str | None) -> str:
    val = (raw_type or "").strip().lower()
    if val in {"full_time", "part_time", "contract", "internship"}:
        return val
    if "intern" in val:
        return "internship"
    if "contract" in val or "freelance" in val:
        return "contract"
    if "part" in val:
        return "part_time"
    return "full_time"


class RemotiveProvider(JobFeedProvider):
    """Server-side adapter for the unauthenticated public Remotive remote jobs API."""

    source_name = "remotive"
    source_label = "Remotive Remote Jobs"
    is_external = True

    def __init__(self, api_url: str = REMOTIVE_API_URL, timeout: float = REMOTIVE_TIMEOUT_SECONDS) -> None:
        self.api_url = api_url
        self.timeout = timeout

    def fetch_listings(self) -> list[NormalizedDiscoveredJob]:
        try:
            payload = _fetch_remotive_json(self.api_url, timeout=self.timeout)
        except HTTPError as exc:
            if exc.code == 429:
                raise RuntimeError("Remotive rate limit reached; try again later.") from exc
            raise RuntimeError(f"Remotive HTTP error ({exc.code}).") from exc
        except (URLError, TimeoutError, json.JSONDecodeError, ValueError) as exc:
            raise RuntimeError("Remotive feed is temporarily unavailable.") from exc

        now_utc = datetime.now(timezone.utc)
        expires_at = now_utc + timedelta(days=14)
        normalized: list[NormalizedDiscoveredJob] = []

        for raw in payload.get("jobs", []):
            if not isinstance(raw, dict):
                continue
            raw_id = raw.get("id")
            ext_id = str(raw_id).strip() if raw_id is not None else ""
            title = strip_untrusted_html(raw.get("title"), max_len=200)
            company = strip_untrusted_html(raw.get("company_name"), max_len=200)
            apply_url = (raw.get("url") or "").strip()
            plain_desc = strip_untrusted_html(raw.get("description"), max_len=11500)
            if not ext_id or not title or not company or not plain_desc or not is_valid_http_url(apply_url):
                continue

            raw_loc = strip_untrusted_html(raw.get("candidate_required_location"), max_len=100)
            location = (
                f"Remote - {raw_loc} (Global remote feed; check region eligibility)"
                if raw_loc
                else "Remote - Global (Check region eligibility)"
            )[:160]

            tags: list[str] = []
            category = strip_untrusted_html(raw.get("category"), max_len=50)
            if category:
                tags.append(category)
            for t in raw.get("tags") or []:
                cleaned_tag = strip_untrusted_html(str(t), max_len=50)
                if cleaned_tag and cleaned_tag not in tags:
                    tags.append(cleaned_tag)
                    if len(tags) >= 20:
                        break

            posted_at = _parse_iso_datetime(raw.get("publication_date"))
            desc_with_note = (
                f"[Remote / Global Listing via Remotive — confirm location eligibility before applying.] "
                f"{plain_desc}"
            )[:12000]

            normalized.append(
                NormalizedDiscoveredJob(
                    external_source=self.source_name,
                    external_job_id=ext_id,
                    title=title,
                    company_name=company,
                    location=location,
                    work_mode="remote",
                    job_type=_map_remotive_job_type(raw.get("job_type")),
                    experience_level=_infer_experience_level(title, tags),
                    description=desc_with_note,
                    apply_url=apply_url,
                    tags_json=tags,
                    salary_text=strip_untrusted_html(raw.get("salary"), max_len=120) or None,
                    posted_at=posted_at,
                    expires_at=expires_at,
                    is_active=True,
                )
            )
        return normalized
