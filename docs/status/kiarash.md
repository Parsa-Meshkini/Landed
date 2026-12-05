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
| **K-1.1** | 1 | Auth router (JWT + refresh cookie, Argon2, referral code gen, rate limit) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. JWT access (15 min, Bearer) + rotating HttpOnly refresh cookie `landed_refresh` (path `/api/v1/auth`, SameSite=Lax); Argon2id; Redis rate limit 10/min/IP; `EMAIL_TAKEN` 409, `INVALID_CREDENTIALS` 401 |
| **K-1.2** | 1 | Profile & Onboarding API (`GET/PATCH /api/v1/profile`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. `GET/PATCH /profile` returns the same `User` as `/auth/me` (flat `tier` + `plan`); PATCH accepts `campus_code` and `referral_code` |
| **K-2.1** | 2 | Checklist API (`GET /api/v1/checklist`, `PATCH /checklist/{item_id}`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Personalized by `newcomer_status`; `CHECKLIST_ITEM_NOT_FOUND` 404 |
| **K-2.2** | 2 | Lessons & Quiz API (`GET /lessons`, `/{slug}`, `POST /quiz`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Quiz answers never sent; pass = 2/3; best score kept; `LESSON_NOT_FOUND`, `INVALID_QUIZ_ANSWERS` |
| **K-3.1** | 3 | Credit readiness calculation engine (`credit_engine.py`) + unit tests | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Deterministic engine; thresholds documented in `credit_engine.py` |
| **K-3.2** | 3 | Credit Builder API (`overview`, `accounts`, `payments`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Free users get `preview: true` sample data; writes need Plus (`PLUS_REQUIRED` 403) |
| **K-3.3** | 3 | Landlord Credit Progress Report API + ReportLab PDF + `/verify/{token}` | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. ReportLab PDF; public `/reports/verify/{token}` (VALID/EXPIRED/REVOKED). List and revoke work on every plan |
| **K-4.1** | 4 | Budget Planner API (`GET/POST /budget`, `DELETE /budget/{id}`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Monthly summary, category totals, `INVALID_BUDGET_ENTRY` 422 |
| **K-4.2** | 4 | Stripe Checkout ($5.99 CAD Plus), Portal & Webhook handler | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Stripe Checkout/Portal/signed webhook; 503 `BILLING_NOT_CONFIGURED` without keys |
| **K-4.3** | 4 | Campus Pass redemption (`YORK2026`) & Referral Rewards engine | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. `POST /billing/campus-pass` (atomic, rate limited); `GET /referrals`; rewards per D3 |
| **K-5.1** | 5 | Partner Offers & Click Attribution API | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. `GET /partners?category=`; clicks store user_id only with consent |
| **K-5.2** | 5 | Admin KPI Analytics API (`GET /api/v1/admin/kpis`) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Group 9 Year-1 KPIs (definitions in `admin_service.py`) |
| **K-5.3** | 5 | PIPEDA Privacy APIs (`consents`, `export`, `account` delete) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Ready for review. Consents, JSON export (attachment), account deletion (cascade, Stripe cancel, cookie cleared) |
| **J-6.1** | 6 | Joint Playwright E2E suite (backend test runner & CI workflow) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Backend side ready for review: `.github/workflows/e2e.yml` boots docker compose and runs 10 API journeys (`backend/tests/e2e`); runs Playwright when `e2e/package.json` exists. Playwright specs are the joint part still to write |
| **K-6.2** | 6 | Security & PIPEDA audit + Render/Railway & Postgres Prod Deploy | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) + sub-agents | `kiarash/stage-0-foundation` | 2026-12-05 | Security part ready for review: security headers, HSTS in prod, prod refuses default secrets, `/health` 503 (D5), non-root Docker image. Production deploy still to do (needs hosting accounts) |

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
- **Demo admin:** `admin@example.com`, password set by `SEED_ADMIN_PASSWORD` in `.env`.
- **Partner offers are fictional demo brands** (e.g. "Northstar Bank (Demo)") with `example.com` URLs until real partner contracts exist.
- **Health response:** `{status: "ok"|"degraded", version, environment, database: "ok"|"unavailable"}` (always HTTP 200).

---

### 2026-12-05 — Stages 1–5 backend + Docker (same branch, PR #1)
- **All 37 endpoints are live.** No more 501 stubs, so set `VITE_USE_MOCKS=false` to work against the real API. Run `npm run gen:api-types`; I verified that it generates all 37 operations and that your current `typecheck` + 32 tests still pass. Every field in your `src/types/models.ts` exists in the contract, so you can now swap it for `api.d.ts`.
- **Contract requests 1–7 (from `docs/status/parsa.md`) are all done:**
  - `/auth/me` and `/profile` return the same `User` with flat `tier`, plus `plan` (`is_plus`, `current_period_end`, …).
  - `PATCH /profile` accepts `referral_code`.
  - Credit overview has `score_range`, `on_time_streak_months` and `reported_months`.
  - `EMAIL_TAKEN` 409 and `INVALID_CREDENTIALS` 401.
  - `/auth/refresh` returns the full `TokenResponse`, a superset of `{access_token}` that also includes `user`.
- **Run the whole stack with `docker compose up --build` and open http://localhost:8080.** The Caddy proxy sends `/api/*` to FastAPI and everything else to your Vite dev server (D1).
  - **Please change `frontend/.env.example` to `VITE_API_BASE_URL=/api/v1`** (relative), so the refresh cookie is same-origin.
  - Don't call `http://localhost:8000` from the browser.
  - For Vercel production, add a rewrite `/api/:path*` → `https://<api-host>/api/:path*` in `frontend/vercel.json`.
- **Logout:** `POST /auth/logout` works with or without a session.
- **Expired access tokens:** these return 401 with code `TOKEN_EXPIRED`, which your 401 → refresh flow already handles.
- **Rate limits:** login/register return 429 `RATE_LIMITED` with a `Retry-After` header.
- **Demo admin login:** `admin@example.com` / the `SEED_ADMIN_PASSWORD` value (`change-me-admin` by default in compose).
- **Plus gating:** check `user.plan.is_plus`. Free users get 403 `PLUS_REQUIRED` on credit writes, report creation and PDF downloads.

## Decisions (approved by Kiarash 2026-12-05)

| # | Affects | Question | Decision |
|---|--------|----------|------------------------------|
| D1 | `K-1.1` | Frontend (Vercel) and API (Render) are different sites, so a `SameSite=Lax` refresh cookie will not be sent on cross-site `fetch`. | **DECIDED — same-origin reverse proxy.** Docker Compose runs Caddy in front: `/api/*` → FastAPI, everything else → frontend. The browser sees one origin, so the `SameSite=Lax` refresh cookie works without cross-site CORS. In production, use the same proxy (or a Vercel `/api/*` rewrite). Frontend must call the relative base URL `VITE_API_BASE_URL=/api/v1`. |
| D2 | `K-3.2` | Spec mentions "receipt upload" for payment check-ins; no upload endpoint is planned. | **DECIDED** — deferred; check-in stays a button (no upload endpoint). |
| D3 | `K-4.3` | When does a referral "activate" (earn the free month)? | **DECIDED** — referral becomes `QUALIFIED` and is rewarded (1 month Plus to both users) when the referee becomes a paying Plus user or redeems Campus Pass. |
| D4 | `K-4.3` | Campus Pass "converts to Plus after 90 days" but no card is on file. | **DECIDED** — `current_period_end` passes, plan reads as `FREE`, and the user is prompted to upgrade. |
| D5 | `K-6.2` | `/health` returns 200 with `status: "degraded"` when the DB is down, so platform health checks won't catch an outage. | **DECIDED** — `/health` returns 503 when the DB (or Redis, if configured) is unavailable. |
