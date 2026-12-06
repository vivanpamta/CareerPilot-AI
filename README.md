# CareerPilot AI

**CareerPilot AI** is an AI-powered career guidance and placement preparation platform built as a solo B.Tech final-year project. It helps students evaluate their resumes, check compatibility against job descriptions, uncover target-role skill gaps, follow personalized learning roadmaps, practice interactive mock interviews, and consult an AI Career Assistant backed by their unified profile data.

---

## Main Features

1. **Authentication & Account Management** — Secure registration, login, `bcrypt` password hashing, and HS256 JWT session management.
2. **AI Resume Analysis** — Upload PDF or DOCX resumes (up to 5 MB) for in-memory text extraction, structured Gemini evaluation, overall & 10 section scores, strengths/weaknesses, and saved history.
3. **AI Job Matching** — Compare an analyzed resume against any pasted job description using a deterministic weighted rubric (40% technical skills, 25% projects/experience, 15% education, 10% job-specific requirements, 10% resume evidence) with explicit point-deduction explanations.
4. **Skill Gap Analysis** — Evaluate a resume against 10 predefined roles or any custom role to identify existing skills, skills to improve, missing skills, tools, and portfolio project ideas.
5. **Personalized Learning Roadmaps** — Generate ordered 5-stage learning plans (`Foundation` → `Core Technical Skills` → `Practical Implementation` → `Projects and Portfolio` → `Interview Preparation`) with persistent item completion tracking.
6. **AI Mock Interview System** — Configure role, type (`Technical`, `HR / Behavioral`, `Mixed`), difficulty (`Beginner`, `Intermediate`, `Advanced`), and question count (`5`, `10`, `15`); answer one dynamically generated question at a time; receive immediate rubric feedback (`35/25/15/15/10`) before advancing; and review final reports or end early safely.
7. **AI Career Assistant & Guidance** — Centralized career profile aggregation, deterministic Career Readiness Score with proportional weight redistribution for missing modules, evidence-based role recommendations, persistent contextual AI Career Chat, and a prioritized Career Action Plan that preserves completed progress on regeneration.

---

## Technology Stack

- **Frontend:** React 19, Vite 8, JavaScript (JSX), Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios, Lucide React
- **Backend:** Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic v2
- **Database:** SQLite (`backend/careerpilot.db`, with `PRAGMA foreign_keys=ON`)
- **Security:** `bcrypt` password hashing, `PyJWT` HS256 Bearer tokens, environment-based secrets
- **AI Integration:** Google Gemini API via the official `google-genai` Python SDK (`gemini-3.1-flash-lite` default with transient fallback)

---

## Architecture Overview

```text
[ React + Vite Frontend ] ──(HTTPS/JSON + JWT Bearer)──► [ FastAPI Backend ] ──► [ SQLite (SQLAlchemy) ]
    localhost:5173                                         127.0.0.1:8001          backend/careerpilot.db
                                                                 │
                                                                 │ (HTTPS + GEMINI_API_KEY)
                                                                 ▼
                                                         [ Google Gemini API ]
```

- All AI calls, file parsing, and database queries run strictly on the FastAPI backend.
- Every protected endpoint validates the Bearer JWT via `get_current_user` and scopes database queries to `user_id == current_user.id`.
- Frontend routes are code-split with `React.lazy` and `Suspense` for fast initial loading.

---

## Folder Structure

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
│       ├── models/          # user, resume_analysis, job_match, skill_gap, learning_roadmap, mock_interview, career_assistant
│       ├── schemas/         # Pydantic request/response and Gemini JSON output schemas
│       ├── routes/          # auth, resume, jobs, skills, roadmaps, interviews, career
│       └── services/        # auth, parser, gemini, job_match, skill_gap, roadmap, interview, career_*
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/client.js
        ├── context/
        ├── components/      # AppHeader, CareerSubNav, ConfirmDialog, ProtectedRoute, PublicOnlyRoute
        └── pages/           # Home, Login, Register, Dashboard, ResumeAnalyzer, JobMatcher,
                             # SkillGapAnalyzer, LearningRoadmap, MockInterview*, Career*
```

---

## Installation & Environment Setup

### 1. Prerequisites
- Python 3.12+
- Node.js 20+ and npm
- A Google Gemini API key

### 2. Backend Setup
```powershell
cd D:\Projects\CareerPilot-AI
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Create `backend\.env` by copying `backend\.env.example` and filling in your secrets:
```env
APP_NAME=CareerPilot AI
APP_ENV=development
DATABASE_URL=sqlite:///./careerpilot.db
FRONTEND_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET_KEY=<generate-a-long-random-secret>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
GEMINI_API_KEY=<your-google-gemini-api-key>
GEMINI_MODEL=gemini-3.1-flash-lite
```

> **Tip:** Generate a strong `JWT_SECRET_KEY` with:
> `backend\venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"`

### 3. Frontend Setup
```powershell
cd D:\Projects\CareerPilot-AI
npm --prefix frontend install
```
*(Optional)* Copy `frontend\.env.example` to `frontend\.env` if you want to override `VITE_API_BASE_URL` (defaults to `http://127.0.0.1:8001`).

---

## Running the Application Locally

Open two terminals inside `D:\Projects\CareerPilot-AI`:

**Terminal 1 — Backend (FastAPI on port `8001`):**
```powershell
backend\venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8001
```

**Terminal 2 — Frontend (Vite on port `5173`):**
```powershell
npm --prefix frontend run dev -- --host localhost --port 5173
```

- **Frontend App:** `http://localhost:5173`
- **Backend API Root & Health:** `http://127.0.0.1:8001/` and `http://127.0.0.1:8001/health`

---

## API Documentation

When `APP_ENV=development` (default for local runs), FastAPI automatically serves interactive API docs:
- **Swagger UI:** `http://127.0.0.1:8001/docs`
- **ReDoc:** `http://127.0.0.1:8001/redoc`

When `APP_ENV=production`, `/docs`, `/redoc`, and `/openapi.json` are automatically disabled.

---

## Testing Instructions

1. **Frontend Lint & Production Build:**
   ```powershell
   npm --prefix frontend run lint
   npm --prefix frontend run build
   ```
2. **Backend Health & OpenAPI Smoke Check:**
   Verify `GET /health` returns `{"status": "ok", "service": "CareerPilot AI", "database": "connected"}`.
3. **End-to-End Faculty Demo Flow:**
   Register a student account → Log in → Upload a PDF/DOCX resume in **Resume Analysis** → Run **Job Matching** → Run **Skill Gap Analysis** → Generate and check off items in **Learning Roadmap** → Run an interactive **Mock Interview** → Inspect your **Career Readiness Score**, **Recommendations**, **Career Chat**, and **Action Plan** under **Career Assistant**.

---

## Database Backup & Restore (SQLite)

Your entire local state is stored in `backend\careerpilot.db`. Before major demos or updates:

**Safe Online Backup (using Python `sqlite3` backup API, safe even if server is running):**
```powershell
New-Item -ItemType Directory -Force -Path backups | Out-Null
backend\venv\Scripts\python.exe -c "import sqlite3, datetime; src=sqlite3.connect('backend/careerpilot.db'); dst=sqlite3.connect(f'backups/careerpilot_{datetime.datetime.now().strftime(\"%Y%m%d_%H%M%S\")}.db'); src.backup(dst); dst.close(); src.close(); print('Backup complete')"
```

**Restore from Backup (stop the FastAPI server first!):**
```powershell
Copy-Item backups\<your-backup-file>.db backend\careerpilot.db -Force
```

---

## Deployment Preparation Notes

### Required Environment Variables
- **Backend (`backend/.env` or hosting provider secrets):**
  - `APP_ENV=production`
  - `JWT_SECRET_KEY` (required, minimum 32 characters in production)
  - `GEMINI_API_KEY` (required for AI modules)
  - `FRONTEND_ORIGIN` (comma-separated allowed HTTPS origins, e.g. `https://careerpilot.example.com`)
  - `DATABASE_URL` (SQLite path on a persistent volume or managed PostgreSQL URL)
- **Frontend (build-time env):**
  - `VITE_API_BASE_URL` (your deployed backend HTTPS URL, e.g. `https://api.careerpilot.example.com`)

### Deploying Frontend & Backend
1. **Frontend (Static Hosting — Vercel, Netlify, Cloudflare Pages):**
   - Build command: `npm run build` (inside `frontend/`)
   - Output directory: `frontend/dist`
   - Configure SPA rewrite rules so all routes (`/dashboard`, `/career-assistant`, etc.) serve `index.html`.
2. **Backend (Container / Python Host — Render, Railway, Fly.io, Cloud Run, VM):**
   - Start command (inside `backend/`):
     `uvicorn app.main:app --host 0.0.0.0 --port 8001` (or `$PORT`)

### SQLite vs. PostgreSQL in Production
- **SQLite** is ideal for local development, solo projects, and faculty demonstrations because it requires zero setup.
- However, many cloud platforms use **ephemeral filesystems** (restarting/redeploying wipes local files) and limit concurrent writes.
- For real multi-user production hosting:
  - Either mount a **persistent disk volume** for `careerpilot.db` on a single-instance server, **or**
  - Switch `DATABASE_URL` to a managed **PostgreSQL** database (e.g., `postgresql+psycopg://...`) with `psycopg[binary]` added to `requirements.txt`. Because CareerPilot AI uses SQLAlchemy ORM, no query rewrites are needed to target PostgreSQL.
