# Landed

[![CI](https://github.com/Parsa-Meshkini/Landed/actions/workflows/ci.yml/badge.svg)](https://github.com/Parsa-Meshkini/Landed/actions/workflows/ci.yml) [![E2E](https://github.com/Parsa-Meshkini/Landed/actions/workflows/e2e.yml/badge.svg)](https://github.com/Parsa-Meshkini/Landed/actions/workflows/e2e.yml) ![License: Proprietary](https://img.shields.io/badge/license-proprietary-lightgrey)

> **"Land, then build credit."**  
> The money and credit starter web application for newcomers to Canada — taking users from zero credit to credit-ready.

---

## Overview

Newcomers to Canada arrive with skills and savings, but zero Canadian credit history. **Landed** combines three tools in one bank-agnostic web app from week one:

1. **First 90 Days Settlement Checklist** *(Free)* — Ordered steps across 5 milestones (Before Arrival, Week 1, Term Start, Apartment Hunt, First Tax Season).
2. **Multilingual Short Lessons & Quizzes** *(Free)* — Bite-sized guides on Canadian credit scores, banking/TFSA/RRSP, first taxes, and renting in **6 languages** (`en`, `fa` with full RTL, `fr`, `zh`, `hi`, `es`).
3. **Credit Builder & Landlord Credit Progress Report** *(Landed Plus — $5.99/mo, or 3 months free via Campus Pass)* — Phone bill & starter credit line payment tracker, credit readiness trajectory, and downloadable/verifiable **Landlord Credit Progress Reports** (PDF + public `/verify/:token` link).

Also includes **Budget Basics**, **Referral Rewards** (*give a month, get a month*), **Vetted Partner Offers** (bank-agnostic), an **Admin KPI Dashboard**, and a **PIPEDA Privacy Center** (zero SIN storage).

---

## Tech Stack

| Layer | Technology | Directory | Owner |
|-------|------------|-----------|-------|
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PostgreSQL, Stripe SDK, ReportLab/WeasyPrint, Pytest | `backend/` | **Kiarash Bashokian** |
| **Frontend Web App** | React, TypeScript (strict), Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, `react-i18next` (LTR/RTL), Recharts, Vitest | `frontend/` | **Parsa Meshkini** |
| **Shared API Contract** | OpenAPI 3.1 (`contracts/openapi.json`) exported from FastAPI → auto-generated TS types (`openapi-typescript`) | `contracts/` | Shared (Contract-First) |
| **CI / Deploy** | GitHub Actions; production is **Docker Compose + Caddy** on a host (see [`deploy/README.md`](./deploy/README.md)). `render.yaml` remains an optional Render blueprint. | `.github/`, `deploy/` | Joint |

---

## Repository Layout

```text
Landed/
├── backend/          # FastAPI (Python) API, SQLAlchemy models, Alembic migrations, services & pytest
├── frontend/         # React + TypeScript + Vite SPA, Tailwind UI, i18n (6 locales + RTL) & vitest
├── contracts/        # Exported OpenAPI spec (openapi.json) for zero-drift backend↔frontend typing
├── deploy/           # Production Docker / Caddy / server deploy notes
└── docs/             # Full product spec, architecture, multi-agent protocol & live task boards
```

API journey tests live under `backend/tests/e2e/` (run in the E2E workflow against docker compose). A browser Playwright suite under `e2e/` is not in the repo yet; the workflow skips that step until `e2e/package.json` exists.

---

## Quick start (Docker)

This is the usual local stack (same path CI uses for API journeys):

```bash
cp .env.example .env
docker compose up --build
```

Open **http://localhost:8088** (Caddy proxies `/` → frontend and `/api` → API).

Useful follow-ups:

```bash
docker compose exec api pytest -q          # backend suite inside the api container
docker compose --profile stripe up         # optional Stripe CLI webhooks (needs STRIPE_* in .env)
```

See `docker-compose.yml` for services (db, redis, migrate, api, frontend, proxy) and [`deploy/README.md`](./deploy/README.md) for production.

---

## Without Docker

### 1. Backend (`backend/` — FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Set DATABASE_URL, JWT_SECRET, STRIPE_SECRET_KEY
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```
- Interactive Swagger docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

### 2. Frontend (`frontend/` — React + TypeScript + Vite)
```bash
cd frontend
npm install
cp .env.example .env.local       # Set VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev
```
- Local web app: `http://localhost:5173`

### 3. Regenerate TypeScript Types from FastAPI OpenAPI Contract
```bash
# Export OpenAPI spec from backend
cd backend && python -m app.scripts.export_openapi

# Generate typed frontend client definitions
cd ../frontend && npm run gen:api-types
```

---

## Documentation & Multi-Agent Collaboration

This project is developed in parallel by **Kiarash** and **Parsa**, each working with AI coding agents and sub-agents. Read [`docs/README.md`](./docs/README.md) first:

- [`docs/01-PRODUCT-SPEC.md`](./docs/01-PRODUCT-SPEC.md) — Full product requirements from the Group 9 Marketing Plan
- [`docs/02-ARCHITECTURE.md`](./docs/02-ARCHITECTURE.md) — FastAPI + Vite/React architecture, DB schema & API endpoints
- [`docs/03-AGENT-PROTOCOL.md`](./docs/03-AGENT-PROTOCOL.md) — Conflict-free multi-agent rules & git workflow
- [`docs/04-STAGES-AND-TASKS.md`](./docs/04-STAGES-AND-TASKS.md) — Stage 0 → Stage 6 task breakdown
- [`docs/05-TASK-BOARD.md`](./docs/05-TASK-BOARD.md) — Master Stage Gate tracker
- [`docs/status/kiarash.md`](./docs/status/kiarash.md) — Kiarash's live backend task board
- [`docs/status/parsa.md`](./docs/status/parsa.md) — Parsa's live frontend task board
- [`docs/06-TESTING-AND-DEPLOYMENT.md`](./docs/06-TESTING-AND-DEPLOYMENT.md) — Testing strategy, QA & deployment playbook

---

## Contributing, Security & License

- Contributions: see [`CONTRIBUTING.md`](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md).
- Security issues: report privately per [`SECURITY.md`](./SECURITY.md).
- License: proprietary, all rights reserved. See [`LICENSE`](./LICENSE).
