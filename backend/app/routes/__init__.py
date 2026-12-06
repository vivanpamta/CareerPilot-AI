"""API route handlers package."""

from app.routes.auth import router as auth_router
from app.routes.resume import router as resume_router

__all__ = ["auth_router", "resume_router"]
