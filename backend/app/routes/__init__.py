"""API route handlers package."""

from app.routes.applications import router as applications_router
from app.routes.auth import router as auth_router
from app.routes.career import router as career_router
from app.routes.interviews import router as interviews_router
from app.routes.jobs import router as jobs_router
from app.routes.resume import router as resume_router
from app.routes.roadmaps import router as roadmaps_router
from app.routes.skills import router as skills_router

__all__ = [
    "applications_router",
    "auth_router",
    "career_router",
    "interviews_router",
    "jobs_router",
    "resume_router",
    "roadmaps_router",
    "skills_router",
]
