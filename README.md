# CareerPilot AI

**CareerPilot AI** is a full-stack, AI-powered career guidance and placement preparation platform built as a solo B.Tech final-year project. It unifies resume analysis, job compatibility matching, skill gap diagnostics, personalized learning roadmaps, text/voice/conversational mock interviews, an AI Career Assistant, job discovery, and application tracking in a single workspace.

> **Project Status:** Phases 1–11 are complete and verified locally. The project is prepared for GitHub publishing and future cloud deployment, and is not currently deployed or publicly hosted.

---

## Table of Contents

1. [Main Features (Phases 1–11)](#main-features-phases-111)
2. [Technology Stack](#technology-stack)
3. [Architecture Overview](#architecture-overview)
4. [Project Folder Structure](#project-folder-structure)
5. [Prerequisites](#prerequisites)
6. [Installation & Local Setup](#installation--local-setup)
7. [Environment Variables](#environment-variables)
8. [Running Locally](#running-locally)
9. [Database Location & Backup (SQLite)](#database-location--backup-sqlite)
10. [API Documentation (Local Development)](#api-documentation-local-development)
11. [Authentication & Security Overview](#authentication--security-overview)
12. [Testing & Verification](#testing--verification)
13. [Current Limitations](#current-limitations)
14. [Planned Cloud Deployment Architecture](#planned-cloud-deployment-architecture)

---

## Main Features (Phases 1–11)

1. **Authentication & Account Management (Phase 2)**
   - User registration and login with `bcrypt` password hashing and `HS256` JWT Bearer authentication.
   - Strict user ownership scoping (`user_id == current_user.id`) across all saved records.

2. **AI Resume Analysis (Phase 3)**
   - Upload PDF or DOCX resumes (up to 5 MB) with in-memory text extraction (`pypdf` and `python-docx`).
   - Structured Google Gemini evaluation returning an overall score, 10 section scores, strengths, weaknesses, missing information, and actionable recommendations, stored with full analysis history.

3. **AI Job Matching (Phase 4)**
   - Compare an analyzed resume against any pasted job description using a deterministic weighted rubric:
     - **40%** Technical Skills
     - **25%** Projects & Experience
     - **15%** Education
     - **10%** Job-Specific Requirements
     - **10%** Resume Evidence
   - Produces transparent point-deduction explanations and keyword comparisons.

4. **Skill Gap Analysis (Phase 4)**
   - Evaluate a resume against 10 predefined tech roles or any custom role.
   - Surfaces existing skills, skills to improve, missing skills, recommended tools, and portfolio project ideas.

5. **Personalized Learning Roadmaps (Phase 4)**
   - Generates structured 5-stage learning plans (`Foundation` → `Core Technical Skills` → `Practical Implementation` → `Projects and Portfolio` → `Interview Preparation`) with persistent step completion tracking.

6. **Text, Voice & Conversational Mock Interviews (Phases 5, 9, 10)**
   - Configure target role, interview type (`Technical`, `HR / Behavioral`, `Mixed`), difficulty (`Beginner`, `Intermediate`, `Advanced`), question count (`5`, `10`, `15`), and mode (`Standard` or `Conversational`).
   - **Standard & Conversational Modes:** Answer one dynamic question at a time with structured rubric scoring (`35/25/15/15/10`), adaptive conversational follow-ups, safe early termination, and complete post-interview reports.
   - **Voice Interview Support:** Hands-free speech-to-text input (`SpeechRecognition`) and spoken AI interviewer prompts (`SpeechSynthesis`) using browser Web Speech APIs, with live waveform feedback and seamless text fallback.

7. **AI Career Assistant (Phase 6)**
   - Aggregates resume, job match, skill gap, roadmap, and interview progress into a unified career profile.
   - Computes a deterministic **Career Readiness Score** with proportional weight redistribution when modules are not yet completed.
   - Provides evidence-based **Role Recommendations**, persistent contextual **AI Career Chat**, and a prioritized **Career Action Plan** that preserves completed progress across regenerations.

8. **Premium Light & Dark Workspace UI (Phase 8.1)**
   - Responsive workspace shell with collapsible navigation, shared UI primitives, data visualizations, and a persistent dark/light theme toggle stored in `localStorage`.

9. **Job Discovery & Application Tracker (Phase 11)**
   - **Job Discovery Engine:** Search and filter job listings by title, company, keywords, location, work mode, job type, and experience level with pagination and deterministic resume skill-overlap hints (browsing does not call Gemini).
   - **Pluggable Providers:** Uses a `JobFeedProvider` interface with curated verified seed listings (`backend/app/data/curated_jobs.json`) and an optional external Remotive remote-jobs feed with URL validation and HTML stripping.
   - **Application Tracker:** Bookmark discovered jobs or add manual entries, manage application statuses (`saved`, `applied`, `assessment`, `interview`, `offer`, `rejected`, `withdrawn`), record deadlines and follow-up dates, store private notes, view activity timelines and analytics, and link directly to Resume, Job Match, Skill Gap, and Mock Interview preparation records.

---

## Technology Stack

- **Frontend:** React 19, Vite 8, JavaScript (JSX), Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios, Lucide React
- **Backend:** Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic v2
- **Local Database:** SQLite (`careerpilot.db` at repository root, with `PRAGMA foreign_keys=ON`)
- **Planned Cloud Database:** PostgreSQL (Neon)
- **Security:** `bcrypt` password hashing, `PyJWT` (`HS256`) Bearer tokens, environment-based configuration
- **AI Integration:** Google Gemini API via the `google-genai` Python SDK (`gemini-3.1-flash-lite` default with `gemini-3.5-flash-lite` fallback)

---

## Architecture Overview

```text
┌─────────────────────────┐   HTTP/JSON + JWT Bearer   ┌───────────────────────────┐
│  React + Vite Frontend  │ ─────────────────────────► │      FastAPI Backend      │
│  http://localhost:5173  │                            │   http://127.0.0.1:8001   │
└─────────────────────────┘                            └─────────────┬─────────────┘
                                                                     │
                       ┌─────────────────────────┬───────────────────┴──────────────────────┐
                       ▼                         ▼                                          ▼
          ┌─────────────────────────┐  ┌──────────────────────┐              ┌─────────────────────────────┐
          │   SQLite (SQLAlchemy)   │  │  Google Gemini API   │              │  Remotive Public API (Opt.) │
          │  <repo>/careerpilot.db  │  │ (Backend-only key)   │              │  External job listings feed │
          └─────────────────────────┘  └──────────────────────┘              └─────────────────────────────┘
```

- All AI prompts, structured JSON validation, resume file parsing, and database queries execute strictly on the FastAPI backend.
- Every protected endpoint authenticates the caller via `get_current_user` and scopes reads/writes to `current_user.id`.
- Frontend pages are lazy-loaded via `React.lazy` and `Suspense` under `BrowserRouter`.

---

## Project Folder Structure

```text
CareerPilot-AI/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── config.py
│       ├── database.py
│       ├── main.py
│       ├── data/
│       │   └── curated_jobs.json
│       ├── models/          # user, resume_analysis, job_match, skill_gap,
│       │                    # learning_roadmap, mock_interview, career_assistant, job_tracker
│       ├── routes/          # auth, resume, jobs, applications, skills,
│       │                    # roadmaps, interviews, career
│       ├── schemas/         # Pydantic request/response and Gemini output schemas
│       └── services/        # auth, parser, gemini, job_match, skill_gap, roadmap,
│                            # interview, conversational_interview_engine, career_*,
│                            # application_service, job_discovery_service, job_providers
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    ├── vercel.json          # SPA rewrite rules for Vercel deployment
    ├── vite.config.js
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── App.jsx
        ├── App.css
        ├── index.css
        ├── main.jsx
        ├── api/
        │   └── client.js
        ├── context/         # AuthContext, ThemeContext, useAuth, useTheme
        ├── hooks/           # useSpeechRecognition, useSpeechSynthesis
        ├── components/
        │   ├── AppHeader.jsx, CareerSubNav.jsx, ConfirmDialog.jsx,
        │   │   ProtectedRoute.jsx, PublicOnlyRoute.jsx, ThemeToggle.jsx, WorkspaceShell.jsx
        │   ├── interview/   # AudioWaveform, ConversationThread, VoiceInterviewerPanel, interviewLabels
        │   ├── jobs/        # ApplicationFormModal, applicationConstants
        │   └── ui/          # DataVisuals, PagePrimitives, themeTones
        └── pages/           # Home, Login, Register, Dashboard, ResumeAnalyzer, JobMatcher,
                             # JobDiscovery, ApplicationTracker, ApplicationDetail,
                             # SkillGapAnalyzer, LearningRoadmap, MockInterviewSetup,
                             # MockInterviewLive, MockInterviewReport, CareerOverview,
                             # CareerChat, CareerRecommendations, CareerActionPlan
```

---

## Prerequisites

- **Python:** 3.12+
- **Node.js:** 20+ and `npm`
- **Google Gemini API Key:** Required for AI resume analysis, job matching, skill gap analysis, learning roadmaps, mock interview generation/evaluation, and AI Career Chat

---

## Installation & Local Setup

Run all commands below from the repository root (`D:\Projects\CareerPilot-AI`).

### 1. Backend Setup

```powershell
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Create `backend\.env` by copying `backend\.env.example` and filling in your local configuration and secrets.

Generate a strong `JWT_SECRET_KEY`:

```powershell
backend\venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 2. Frontend Setup

```powershell
npm --prefix frontend install
```

*(Optional)* Copy `frontend\.env.example` to `frontend\.env` if you want to customize `VITE_API_BASE_URL` (the frontend defaults to `http://127.0.0.1:8001` if unset).

---

## Environment Variables

Do **not** commit `.env` files or API keys. Use the tracked `.env.example` templates as references.

### Backend (`backend/.env.example`)

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `APP_NAME` | Application display title | `CareerPilot AI` |
| `APP_ENV` | `development` or `production` | `development` |
| `DATABASE_URL` | SQLAlchemy database connection string | `sqlite:///./careerpilot.db` |
| `FRONTEND_ORIGIN` | Comma-separated allowed CORS origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `JWT_SECRET_KEY` | Signing secret for JWT tokens (min 32 chars in production) | `replace-with-a-secure-random-secret-key` |
| `JWT_ALGORITHM` | JWT signing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT access token lifetime in minutes | `60` |
| `GEMINI_API_KEY` | Google Gemini API key (backend-only) | `your-gemini-api-key` |
| `GEMINI_MODEL` | Primary Gemini model identifier | `gemini-3.1-flash-lite` |

### Frontend (`frontend/.env.example`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | FastAPI backend base URL (baked in at Vite build time) | `http://127.0.0.1:8001` |

---

## Running Locally

Open two terminals in the repository root (`D:\Projects\CareerPilot-AI`):

**Terminal 1 — Backend (FastAPI on port `8001`):**

```powershell
backend\venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8001
```

**Terminal 2 — Frontend (Vite on port `5173`):**

```powershell
npm --prefix frontend run dev -- --host localhost --port 5173
```

- **Frontend URL:** `http://localhost:5173`
- **Backend Root:** `http://127.0.0.1:8001/`
- **Backend Health Check:** `http://127.0.0.1:8001/health`

---

## Database Location & Backup (SQLite)

When `backend\.env` sets `DATABASE_URL=sqlite:///./careerpilot.db` and the backend is started from the repository root (`D:\Projects\CareerPilot-AI`), the active SQLite database file is:

```text
D:\Projects\CareerPilot-AI\careerpilot.db
```

> **Note:** Relative SQLite paths resolve against the current working directory. Starting `uvicorn` from the repository root with `--app-dir backend` ensures both local runs and backup scripts target `D:\Projects\CareerPilot-AI\careerpilot.db` rather than `backend\careerpilot.db`.

### Safe Online Backup (Repository Root)

```powershell
New-Item -ItemType Directory -Force -Path backups | Out-Null
backend\venv\Scripts\python.exe -c "import sqlite3, datetime; src=sqlite3.connect('careerpilot.db'); dst=sqlite3.connect(f'backups/careerpilot_{datetime.datetime.now().strftime(\"%Y%m%d_%H%M%S\")}.db'); src.backup(dst); dst.close(); src.close(); print('Backup complete')"
```

### Restore from Backup (Stop the Backend Server First)

```powershell
Copy-Item backups\<your-backup-file>.db careerpilot.db -Force
```

---

## API Documentation (Local Development)

When `APP_ENV=development`, FastAPI exposes interactive API documentation:

- **Swagger UI:** `http://127.0.0.1:8001/docs`
- **ReDoc:** `http://127.0.0.1:8001/redoc`

When `APP_ENV=production`, `/docs`, `/redoc`, and `/openapi.json` are automatically disabled.

---

## Authentication & Security Overview

- **Password Storage:** Passwords (8–72 bytes) are hashed with per-password salts using `bcrypt`.
- **Stateless JWT Auth:** `POST /auth/login` issues an `HS256` JWT expiring in `60` minutes by default. Protected endpoints verify tokens on every request via `get_current_user` and filter queries by `current_user.id`.
- **Production Guards:** Setting `APP_ENV=production` requires `JWT_SECRET_KEY` to be at least 32 characters long and disables public OpenAPI schema routes.
- **CORS & Browser Headers:** CORS is restricted to origins listed in `FRONTEND_ORIGIN` (no wildcard `*` with credentials). Responses attach `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Secret & Input Hygiene:** `GEMINI_API_KEY` stays strictly on the backend, unhandled exceptions return generic error payloads without stack traces, and external job listing HTML is stripped and URL-validated before storage or display.

---

## Testing & Verification

### 1. Frontend Lint & Production Build

```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
```

### 2. Backend Health Smoke Check

With the backend running, verify `GET http://127.0.0.1:8001/health` returns HTTP `200` with:

```json
{"status": "ok", "service": "CareerPilot AI", "database": "connected"}
```

### 3. Local End-to-End Verification Flow

1. Register and log in on `/register` and `/login`.
2. Upload a PDF/DOCX resume in **Resume Analysis** (`/resume-analysis`).
3. Run **Job Matching** (`/job-matching`), **Skill Gap Analysis** (`/skill-gap`), and generate a **Learning Roadmap** (`/learning-roadmap`).
4. Discover and save a job in **Job Discovery** (`/jobs/discover`), then manage status, notes, and linked preparation records in **Application Tracker** (`/applications`).
5. Launch a **Standard** or **Conversational** Mock Interview (`/mock-interviews`) — including Voice mode on Chrome/Edge — and inspect the saved report.
6. Review unified readiness metrics, role recommendations, AI chat, and action items under **Career Assistant** (`/career-assistant`).

---

## Current Limitations

- **Local SQLite Only by Default:** Suitable for local development and single-user demos, not ephemeral container filesystems or multi-worker concurrent writes.
- **No Schema Migration Tooling:** Tables are created on startup via SQLAlchemy's `Base.metadata.create_all`; future schema evolutions will require migrations (e.g., Alembic) before modifying live databases.
- **PostgreSQL Driver Not Yet Bundled:** `psycopg[binary]` is not yet included in `backend/requirements.txt` and must be added before connecting to PostgreSQL.
- **No Built-in Rate Limiting:** Public cloud exposure should pair the API with rate limiting on authentication and Gemini AI endpoints.
- **Voice Interview Browser Constraints:** Browser `SpeechRecognition` relies on Chromium/Web Speech support and requires a secure context (`localhost` in development or `HTTPS` in deployment).
- **Build-Time Frontend API URL:** `VITE_API_BASE_URL` is embedded by Vite during `npm run build` and must be configured in the frontend host environment before building.

---

## Planned Cloud Deployment Architecture

Target production architecture (not yet deployed):

```text
[ Vercel (React + Vite SPA) ] ──(HTTPS + JWT)──► [ Render (FastAPI + Uvicorn) ] ──► [ Neon PostgreSQL ]
    frontend/vercel.json                                                              (managed Postgres)
```

- **Frontend — Vercel:** Deploy `frontend/` as a Vite static site with [vercel.json](frontend/vercel.json) handling `BrowserRouter` SPA fallback rewrites (preserving `/assets/*`, static files, and `/api/*`) and `VITE_API_BASE_URL` set to the Render backend HTTPS URL.
- **Backend — Render:** Deploy `backend/` as a Python web service running `uvicorn app.main:app --host 0.0.0.0 --port $PORT` with `APP_ENV=production`, `JWT_SECRET_KEY` (≥ 32 chars), `GEMINI_API_KEY`, `FRONTEND_ORIGIN` set to the Vercel HTTPS domain, and `DATABASE_URL` pointing to Neon PostgreSQL.
- **Database — Neon PostgreSQL:** Managed serverless PostgreSQL replacing local SQLite persistence (requires adding `psycopg[binary]` to `backend/requirements.txt` and validating schema/query compatibility prior to go-live).
