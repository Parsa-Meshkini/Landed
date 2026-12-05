# Landed — Web App Development Hub

> **"Land, then build credit."**  
> The money and credit starter web application for newcomers to Canada — taking users from zero credit to credit-ready.

**Repository:** `https://github.com/Parsa-Meshkini/Landed`  
**Stack:** **FastAPI (Python)** backend (`backend/`) + **React + TypeScript + Vite** frontend (`frontend/`) + **OpenAPI** contract (`contracts/`)  
**Developers:**
- **Kiarash Bashokian** — Track A: `backend/` (FastAPI, PostgreSQL, SQLAlchemy, Alembic, Auth, Stripe, PDF Generation, Pytest, CI/CD)
- **Parsa Meshkini** — Track B: `frontend/` (React, TypeScript, Vite, Tailwind, shadcn/ui, i18n/RTL, Interactive Flows, Vitest)

Both developers work **in parallel**, each paired with an AI coding agent and sub-agents. Because `backend/` and `frontend/` are completely separate directories connected by `contracts/openapi.json`, both teams and their agents can develop simultaneously with **zero merge conflicts**.

---

## Document Map (Read in Order)

| # | File | Purpose | Who Edits |
|---|------|---------|-----------|
| 1 | [`01-PRODUCT-SPEC.md`](./01-PRODUCT-SPEC.md) | Full product requirements derived from the Group 9 Marketing Plan | Both (via PR) |
| 2 | [`02-ARCHITECTURE.md`](./02-ARCHITECTURE.md) | FastAPI + Vite/React stack, directory ownership, DB schema & API contracts | Both (Contract PRs) |
| 3 | [`03-AGENT-PROTOCOL.md`](./03-AGENT-PROTOCOL.md) | **Mandatory rules** for multi-agent / sub-agent conflict-free collaboration | Both (via PR) |
| 4 | [`04-STAGES-AND-TASKS.md`](./04-STAGES-AND-TASKS.md) | Complete Stage 0 → Stage 6 roadmap with exact Kiarash / Parsa task splits | Both (Stage Gates) |
| 5 | [`05-TASK-BOARD.md`](./05-TASK-BOARD.md) | Master stage gate board & how live task status works | Stage Gate merges only |
| 6 | [`status/kiarash.md`](./status/kiarash.md) | Live task & sub-agent tracker for **Kiarash's track (`backend/`)** | **Kiarash & agents ONLY** |
| 7 | [`status/parsa.md`](./status/parsa.md) | Live task & sub-agent tracker for **Parsa's track (`frontend/`)** | **Parsa & agents ONLY** |
| 8 | [`06-TESTING-AND-DEPLOYMENT.md`](./06-TESTING-AND-DEPLOYMENT.md) | Pytest, Vitest, Playwright E2E, i18n/RTL QA, security & deployment guide | Both (via PR) |

---

## Quick Start for Either Developer & Agent

### 1. Copy-Paste Prompt to Boot Your AI Agent

**For Kiarash's Agent (`backend/` — FastAPI + Python):**
```text
You are working on the Landed web app on Kiarash's track (Track A: Python/FastAPI backend, PostgreSQL/SQLAlchemy/Alembic, Auth, Stripe, PDF reports, Pytest, CI/CD).
Read docs/03-AGENT-PROTOCOL.md, docs/02-ARCHITECTURE.md, docs/04-STAGES-AND-TASKS.md, and docs/status/kiarash.md before making any edits.
Strictly respect directory ownership (backend/, contracts/, .github/, docs/status/kiarash.md). Claim your next unblocked task in docs/status/kiarash.md before coding, work on a feature branch named kiarash/<task-id>-<slug>, write pytest tests, export updated OpenAPI spec if endpoints changed, and update docs/status/kiarash.md when done.
```

**For Parsa's Agent (Claude — `frontend/` — React + TypeScript + Vite):**
```text
You are working on the Landed web app on Parsa's track (Track B: React + TypeScript + Vite frontend, Tailwind/shadcn/ui, react-i18next with Farsi RTL, TanStack Query, Vitest).
Read docs/03-AGENT-PROTOCOL.md, docs/02-ARCHITECTURE.md, docs/04-STAGES-AND-TASKS.md, and docs/status/parsa.md before making any edits.
Strictly respect directory ownership (frontend/, docs/status/parsa.md). Claim your next unblocked task in docs/status/parsa.md before coding, work on a feature branch named parsa/<task-id>-<slug>, write Vitest/RTL tests, and update docs/status/parsa.md when done.
```

### 2. Why There Are Two Status Files (`status/kiarash.md` & `status/parsa.md`)
If two AI agents working on separate branches both update the same markdown checklist, every PR will hit a git merge conflict. By isolating live status updates into `docs/status/kiarash.md` and `docs/status/parsa.md`:
- Each agent can read **both** files to see what the other side has finished.
- Each agent **only writes** to its own status file.
- `docs/05-TASK-BOARD.md` is updated once per **Stage Gate** when both tracks merge into `main`.

---

## High-Level Delivery Timeline (7 Stages)

| Stage | Name | Focus | Parallelism |
|-------|------|-------|-------------|
| **Stage 0** | Foundation, OpenAPI Contract & Design System | FastAPI + Alembic + Postgres scaffold (`backend/`), React + Vite + TS + Tailwind + i18n scaffold (`frontend/`), OpenAPI contract (`contracts/openapi.json`), CI | Full parallel from Day 1 |
| **Stage 1** | Auth, Onboarding, Landing Page & App Shell | JWT + Argon2 auth, newcomer onboarding API & wizard, landing/pricing pages, responsive shell | Full parallel |
| **Stage 2** | First 90 Days Checklist & Multilingual Lessons | Ordered settlement checklist, multilingual lessons + quizzes (`en`, `fa` [RTL], `fr`, `zh`, `hi`, `es`) | Full parallel |
| **Stage 3** | Credit Builder & Landlord Report | Phone bill + credit line tracker, score trajectory, verifiable Landlord Credit Progress Report (web + PDF) | Full parallel |
| **Stage 4** | Budget, Subscriptions, Campus Pass & Referrals | Budget planner, Landed Plus ($5.99/mo Stripe), Campus Pass codes (`YORK2026`), referral rewards | Full parallel |
| **Stage 5** | Partner Offers, KPI Dashboard & Privacy | Vetted bank/telecom/landlord offers, KPI analytics dashboard, PIPEDA privacy center | Full parallel |
| **Stage 6** | QA, E2E Testing, Hardening & Production Deploy | Playwright E2E, RTL visual QA, security/PIPEDA audit, Vercel + Render/Railway + Postgres deploy | Joint sign-off |
