"""Shared Google Gemini AI integration for structured JSON generation."""

import json
import logging
import re
import time
from typing import TypeVar
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.schemas.resume import ResumeAnalysisData

T = TypeVar("T", bound=BaseModel)

FALLBACK_MODELS = ("gemini-3.5-flash-lite",)

logger = logging.getLogger("careerpilot.gemini")
_REDACT_KEY_RE = re.compile(r"(AIza[0-9A-Za-z_-]{10,}|key=[^&\s]+)", re.IGNORECASE)


def _sanitize_error_message(raw_message: object, max_len: int = 300) -> str:
    """Collapse whitespace, redact key-like tokens, and truncate API error text."""
    cleaned = " ".join(str(raw_message or "").split())
    cleaned = _REDACT_KEY_RE.sub("[REDACTED]", cleaned)
    return cleaned[:max_len]

RESUME_SYSTEM_PROMPT = """You are an objective, constructive career coach and ATS resume reviewer for B.Tech / early-career and experienced candidates.
Analyze ONLY the resume text provided by the user and return structured JSON matching the requested schema.

Strict rules:
1. Never invent, assume, or fabricate qualifications, companies, job titles, dates, projects, certifications, or achievements that do not appear in the resume text.
2. Distinguish clearly between:
   - missing_information: standard resume details or quality elements that appear missing or incomplete (e.g., missing portfolio/GitHub link, missing measurable impact metrics, missing professional summary).
   - genuinely absent sections: if the candidate does not have work experience, certifications, or achievements listed, return an empty list [] for that field and reflect that fairly without fabricating entries.
3. Score overall_score and every field in section_scores as integers from 0 to 100 based strictly on the resume text.
4. Provide specific, actionable improvement_suggestions and actionable_recommendations grounded in the actual resume content.
5. In the disclaimer field, explicitly state that this score evaluates resume presentation and content quality only and does not guarantee interviews or job selection."""


def _candidate_models() -> list[str]:
    """Build an ordered list of unique Gemini models to try."""
    models = [settings.gemini_model]
    for fallback in FALLBACK_MODELS:
        if fallback not in models:
            models.append(fallback)
    return models


def generate_structured_json(
    *,
    system_prompt: str,
    user_prompt: str,
    response_schema: type[T],
    temperature: float = 0.2,
) -> tuple[T, str]:
    """Call Gemini with structured JSON output and validate with Pydantic."""
    if not settings.gemini_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI analysis service is not configured on the server.",
        )

    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=20000),
    )

    response = None
    used_model = settings.gemini_model
    models = _candidate_models()

    for model_idx, model_name in enumerate(models):
        has_fallback_model = model_idx < len(models) - 1
        max_attempts = 2 if model_idx == 0 else 1

        for attempt in range(max_attempts):
            has_retry_for_model = attempt < max_attempts - 1
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=user_prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                        temperature=temperature,
                    ),
                )
                used_model = model_name
                break
            except genai_errors.APIError as exc:
                code = getattr(exc, "code", None)
                err_status = getattr(exc, "status", None)
                safe_message = _sanitize_error_message(getattr(exc, "message", None))
                logger.warning(
                    "Gemini APIError (model=%s, code=%s, status=%s, message=%s)",
                    model_name,
                    code,
                    err_status,
                    safe_message or "No message provided.",
                )
                if code in (500, 502, 503, 504):
                    if has_retry_for_model:
                        time.sleep(1.5)
                        continue
                    if has_fallback_model:
                        break
                if code == 404 and has_fallback_model:
                    break
                if code == 400:
                    upper_status = str(err_status or "").upper()
                    lower_msg = safe_message.lower()
                    if (
                        upper_status == "FAILED_PRECONDITION"
                        or "api key" in lower_msg
                        or "api_key" in lower_msg
                        or "location is not supported" in lower_msg
                    ):
                        raise HTTPException(
                            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                            detail="AI analysis service credentials or region configuration could not be verified.",
                        ) from exc
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="The AI service could not process this analysis request. Please try again.",
                    ) from exc
                if code == 429:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="AI analysis rate limit or quota was reached. Please wait a moment and try again.",
                    ) from exc
                if code in (401, 403):
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="AI analysis service credentials could not be verified.",
                    ) from exc
                if code == 404:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="The configured AI model is currently unavailable.",
                    ) from exc
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="AI analysis service is temporarily unavailable. Please try again.",
                ) from exc
            except Exception as exc:
                logger.warning(
                    "Gemini transport exception (model=%s, error_type=%s)",
                    model_name,
                    type(exc).__name__,
                )
                if has_retry_for_model or has_fallback_model:
                    if has_retry_for_model:
                        time.sleep(1.0)
                        continue
                    break
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Unable to reach the AI analysis service right now. Please try again.",
                ) from exc

        if response is not None:
            break

    if response is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI analysis service is temporarily unavailable. Please try again.",
        )

    try:
        if getattr(response, "parsed", None) is not None:
            validated = response_schema.model_validate(response.parsed)
        elif getattr(response, "text", None):
            raw_json = json.loads(response.text)
            validated = response_schema.model_validate(raw_json)
        else:
            raise ValueError("Empty response from AI model.")
    except (ValidationError, ValueError, json.JSONDecodeError) as exc:
        logger.warning(
            "Gemini response validation failed (model=%s, error_type=%s)",
            used_model,
            type(exc).__name__,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service returned an unexpected format. Please try again.",
        ) from exc

    return validated, used_model


def analyze_resume_with_gemini(resume_text: str) -> tuple[ResumeAnalysisData, str]:
    """Send extracted resume text to Gemini and validate the structured JSON output."""
    user_prompt = (
        "Evaluate the following extracted resume text and produce a complete, "
        "accurate, structured analysis.\n\n"
        "--- RESUME TEXT START ---\n"
        f"{resume_text}\n"
        "--- RESUME TEXT END ---"
    )
    return generate_structured_json(
        system_prompt=RESUME_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_schema=ResumeAnalysisData,
        temperature=0.2,
    )
