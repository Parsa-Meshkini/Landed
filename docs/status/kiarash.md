# Kiarash's Track — Live Task Status (Track A: `backend/` FastAPI + Python + Postgres)

> **WRITE OWNER:** Kiarash & Kiarash's AI agents **ONLY**.  
> Parsa & Parsa's Claude may **read** this file to check backend readiness, but must **never edit** it.

**Valid Statuses:** `TODO` | `IN_PROGRESS` | `IN_REVIEW` | `BLOCKED` | `DONE`

---

## Active Tasks

| Task ID | Stage | Title | Status | Agent / Sub-Agent | Branch | Updated | Notes / Handoff for Parsa |
|---------|-------|-------|--------|-------------------|--------|---------|---------------------------|
| **K-0.1** | 0 | FastAPI scaffold, Pydantic Settings, CORS, Ruff, Pytest, `/api/v1/health`, CI | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Ready to start immediately |
| **K-0.2** | 0 | SQLAlchemy 2.0 async models (15 tables), Alembic migration, DB session | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | — |
| **K-0.3** | 0 | Pydantic v2 schemas (`app/schemas/*`) & `export_openapi.py` → `contracts/openapi.json` | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Unblocks `P-0.3` TS typegen |
| **K-0.4** | 0 | Seed script (`app/db/seed.py`): checklist, lessons, campus codes, partners, admin | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | — |
| **K-1.1** | 1 | Auth router (JWT + refresh cookie, Argon2, referral code gen, rate limit) | `TODO` | — | — | — | — |
| **K-1.2** | 1 | Profile & Onboarding API (`GET/PATCH /api/v1/profile`) | `TODO` | — | — | — | — |
| **K-2.1** | 2 | Checklist API (`GET /api/v1/checklist`, `PATCH /checklist/{item_id}`) | `TODO` | — | — | — | — |
| **K-2.2** | 2 | Lessons & Quiz API (`GET /lessons`, `/{slug}`, `POST /quiz`) | `TODO` | — | — | — | — |
| **K-3.1** | 3 | Credit readiness calculation engine (`credit_engine.py`) + unit tests | `TODO` | — | — | — | — |
| **K-3.2** | 3 | Credit Builder API (`overview`, `accounts`, `payments`) | `TODO` | — | — | — | — |
| **K-3.3** | 3 | Landlord Credit Progress Report API + ReportLab PDF + `/verify/{token}` | `TODO` | — | — | — | — |
| **K-4.1** | 4 | Budget Planner API (`GET/POST /budget`, `DELETE /budget/{id}`) | `TODO` | — | — | — | — |
| **K-4.2** | 4 | Stripe Checkout ($5.99 CAD Plus), Portal & Webhook handler | `TODO` | — | — | — | — |
| **K-4.3** | 4 | Campus Pass redemption (`YORK2026`) & Referral Rewards engine | `TODO` | — | — | — | — |
| **K-5.1** | 5 | Partner Offers & Click Attribution API | `TODO` | — | — | — | — |
| **K-5.2** | 5 | Admin KPI Analytics API (`GET /api/v1/admin/kpis`) | `TODO` | — | — | — | — |
| **K-5.3** | 5 | PIPEDA Privacy APIs (`consents`, `export`, `account` delete) | `TODO` | — | — | — | — |
| **J-6.1** | 6 | Joint Playwright E2E suite (backend test runner & CI workflow) | `TODO` | — | — | — | — |
| **K-6.2** | 6 | Security & PIPEDA audit + Render/Railway & Postgres Prod Deploy | `TODO` | — | — | — | — |

---

## Handoff Notes & New Environment Variables for Parsa
*(Kiarash's agent appends OpenAPI updates, new `.env.example` keys, or live endpoint readiness notes here.)*

- *(None yet)*
