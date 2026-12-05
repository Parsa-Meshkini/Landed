# Kiarash's Track — Live Task Status (Track A: `backend/` FastAPI + Python + Postgres)

> **WRITE OWNER:** Kiarash & Kiarash's AI agents **ONLY**.  
> Parsa & Parsa's Claude may **read** this file to check backend readiness, but must **never edit** it.

**Valid Statuses:** `TODO` | `IN_PROGRESS` | `IN_REVIEW` | `BLOCKED` | `DONE`

---

## Active Tasks

| Task ID | Stage | Title | Status | Agent / Sub-Agent | Branch | Updated | Notes / Handoff for Parsa |
|---------|-------|-------|--------|-------------------|--------|---------|---------------------------|
| **K-0.1** | 0 | FastAPI scaffold, Pydantic Settings, CORS, Ruff, Pytest, `/api/v1/health`, CI | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Ready for review. `uvicorn app.main:app` boots; `GET /api/v1/health` → 200; CORS allows `http://localhost:5173` with credentials |
| **K-0.2** | 0 | SQLAlchemy 2.0 async models (15 tables), Alembic migration, DB session | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Ready for review. Migration `0001` creates all 15 tables on Postgres 16; up/down/`alembic check` clean |
| **K-0.3** | 0 | Pydantic v2 schemas (`app/schemas/*`) & `export_openapi.py` → `contracts/openapi.json` | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Ready for review. **Unblocks `P-0.3`**: `contracts/openapi.json` has all 37 planned operations (unbuilt ones return `501 NOT_IMPLEMENTED`) |
| **K-0.4** | 0 | Seed script (`app/db/seed.py`): checklist, lessons, campus codes, partners, admin | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/stage-0-foundation` | 2026-12-04 | Ready for review. Idempotent: 20 checklist items, 8 lessons (4 modules × 2), 3 campus codes, 5 demo partners, admin user |
| **K-1.1** | 1 | Auth router (JWT + refresh cookie, Argon2, referral code gen, rate limit) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-1.2** | 1 | Profile & Onboarding API (`GET/PATCH /api/v1/profile`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-2.1** | 2 | Checklist API (`GET /api/v1/checklist`, `PATCH /checklist/{item_id}`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-2.2** | 2 | Lessons & Quiz API (`GET /lessons`, `/{slug}`, `POST /quiz`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-3.1** | 3 | Credit readiness calculation engine (`credit_engine.py`) + unit tests | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-3.2** | 3 | Credit Builder API (`overview`, `accounts`, `payments`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-3.3** | 3 | Landlord Credit Progress Report API + ReportLab PDF + `/verify/{token}` | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-4.1** | 4 | Budget Planner API (`GET/POST /budget`, `DELETE /budget/{id}`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-4.2** | 4 | Stripe Checkout ($5.99 CAD Plus), Portal & Webhook handler | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-4.3** | 4 | Campus Pass redemption (`YORK2026`) & Referral Rewards engine | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-5.1** | 5 | Partner Offers & Click Attribution API | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-5.2** | 5 | Admin KPI Analytics API (`GET /api/v1/admin/kpis`) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-5.3** | 5 | PIPEDA Privacy APIs (`consents`, `export`, `account` delete) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **J-6.1** | 6 | Joint Playwright E2E suite (backend test runner & CI workflow) | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |
| **K-6.2** | 6 | Security & PIPEDA audit + Render/Railway & Postgres Prod Deploy | `IN_PROGRESS` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | — |

---

## Handoff Notes & New Environment Variables for Parsa
*(Kiarash's agent appends OpenAPI updates, new `.env.example` keys, or live endpoint readiness notes here.)*

### 2026-12-04 — Stage 0 (branch `kiarash/stage-0-foundation`)
- **OpenAPI contract:** `contracts/openapi.json` (OpenAPI 3.1). Run `npm run gen:api-types`. Every planned endpoint is already there with its final request/response schema; endpoints not built yet return `501` `{"detail":{"code":"NOT_IMPLEMENTED",...}}`, so use `VITE_USE_MOCKS=true` for those.
- **operationIds** follow the `<tag>_<name>` pattern, e.g. `auth_login`, `checklist_get_checklist`, `credit_credit_overview`.
- **Error shape** is the same everywhere: `{"detail": {"code": "ERROR_CODE", "message": "..."}}`. A 422 also includes `detail.errors: [{loc, msg, type}]`.
- **Auth (coming in K-1.1):** `Authorization: Bearer <access_token>`. The refresh token is an HttpOnly cookie, so send `credentials: "include"` on `/auth/refresh` and `/auth/logout`.
- **Money** is always integer cents (`*_cents`). **Months** are `"YYYY-MM"` strings.
- **Content i18n:** checklist, lesson, quiz and partner rows return translation *keys* (e.g. `checklist.apply-for-sin.title`, `lesson.credit-scores-101.quiz.q1.opt.b`, `lessons.module.1.title`, `checklist.milestone.WEEK_1`). The English text for all 209 keys is in **`contracts/i18n/content.en.json`**; please merge it into `frontend/src/locales/en.json` and translate it for P-2.3.
- **Quiz answers are never sent to the client.** `POST /lessons/{slug}/quiz` grades on the server.
- **Demo admin:** `admin@landed.local`, password set by `SEED_ADMIN_PASSWORD` in `.env`.
- **Partner offers are fictional demo brands** (e.g. "Northstar Bank (Demo)") with `example.com` URLs until real partner contracts exist.
- **Health response:** `{status: "ok"|"degraded", version, environment, database: "ok"|"unavailable"}` (always HTTP 200).

---

## Decisions (approved by Kiarash 2026-12-05)

| # | Affects | Question | Decision |
|---|--------|----------|------------------------------|
| D1 | `K-1.1` | Frontend (Vercel) and API (Render) are different sites, so a `SameSite=Lax` refresh cookie will not be sent on cross-site `fetch`. | **DECIDED — same-origin reverse proxy.** Docker Compose runs Caddy in front: `/api/*` → FastAPI, everything else → frontend. The browser sees one origin, so the `SameSite=Lax` refresh cookie works without cross-site CORS. In production, use the same proxy (or a Vercel `/api/*` rewrite). Frontend must call the relative base URL `VITE_API_BASE_URL=/api/v1`. |
| D2 | `K-3.2` | Spec mentions "receipt upload" for payment check-ins; no upload endpoint is planned. | **DECIDED** — deferred; check-in stays a button (no upload endpoint). |
| D3 | `K-4.3` | When does a referral "activate" (earn the free month)? | **DECIDED** — referral becomes `QUALIFIED` and is rewarded (1 month Plus to both users) when the referee becomes a paying Plus user or redeems Campus Pass. |
| D4 | `K-4.3` | Campus Pass "converts to Plus after 90 days" but no card is on file. | **DECIDED** — `current_period_end` passes, plan reads as `FREE`, and the user is prompted to upgrade. |
| D5 | `K-6.2` | `/health` returns 200 with `status: "degraded"` when the DB is down, so platform health checks won't catch an outage. | **DECIDED** — `/health` returns 503 when the DB (or Redis, if configured) is unavailable. |
