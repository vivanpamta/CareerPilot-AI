"""FastAPI application entry point for CareerPilot AI."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import check_database_connection, init_db
from app.routes import (
    auth_router,
    career_router,
    interviews_router,
    jobs_router,
    resume_router,
    roadmaps_router,
    skills_router,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables on application startup."""
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-powered career guidance and placement preparation backend.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(resume_router)
app.include_router(jobs_router)
app.include_router(skills_router)
app.include_router(roadmaps_router)
app.include_router(interviews_router)
app.include_router(career_router)


@app.get("/")
def read_root() -> dict[str, str]:
    """Return basic API metadata for the root endpoint."""
    return {
        "message": f"Welcome to {settings.app_name} API",
        "version": settings.app_version,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health_check() -> dict[str, str]:
    """Verify API and database availability."""
    db_ok = check_database_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "database": "connected" if db_ok else "disconnected",
    }
