# Kiarash's Track — Live Task Status (Track A: `backend/` FastAPI + Python + Postgres)

> **WRITE OWNER:** Kiarash & Kiarash's AI agents **ONLY**.  
> Parsa & Parsa's Claude may **read** this file to check backend readiness, but must **never edit** it.

**Valid Statuses:** `TODO` | `IN_PROGRESS` | `IN_REVIEW` | `BLOCKED` | `DONE`

---

## Active Tasks

| Task ID | Stage | Title | Status | Agent / Sub-Agent | Branch | Updated | Notes / Handoff for Parsa |
|---------|-------|-------|--------|-------------------|--------|---------|---------------------------|
| **K-0.1** | 0 | FastAPI scaffold, Pydantic Settings, CORS, Ruff, Pytest, `/api/v1/health`, CI | `DONE` | Kiarash agent (Claude Opus 5.5) | merged in PR #1 | 2026-12-05 | `uvicorn app.main:app` boots; `GET /api/v1/health` → 200; CORS allows `http://localhost:5173` with credentials |
| **K-0.2** | 0 | SQLAlchemy 2.0 async models (15 tables), Alembic migration, DB session | `DONE` | Kiarash agent (Claude Opus 5.5) | merged in PR #1 | 2026-12-05 | Migration `0001` creates all 15 tables on Postgres 16; up/down/`alembic check` clean |
| **K-0.3** | 0 | Pydantic v2 schemas (`app/schemas/*`) & `export_openapi.py` → `contracts/openapi.json` | `DONE` | Kiarash agent (Claude Opus 5.5) | merged in PR #1 | 2026-12-05 | **Unblocks `P-0.3`**: `contracts/openapi.json` has all 37 planned operations (unbuilt ones return `501 NOT_IMPLEMENTED`) |
| **K-0.4** | 0 | Seed script (`app/db/seed.py`): checklist, lessons, campus codes, partners, admin | `DONE` | Kiarash agent (Claude Opus 5.5) | merged in PR #1 | 2026-12-05 | Idempotent: 20 checklist items, 8 lessons (4 modules × 2), 3 campus codes, 5 demo partners, admin user |
| **K-1.1** | 1 | Auth router (JWT + refresh cookie, Argon2, referral code gen, rate limit) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | JWT access (15 min, Bearer) + rotating HttpOnly refresh cookie `landed_refresh` (path `/api/v1/auth`, SameSite=Lax); Argon2id; Redis rate limit 10/min/IP; `EMAIL_TAKEN` 409, `INVALID_CREDENTIALS` 401 |
| **K-1.2** | 1 | Profile & Onboarding API (`GET/PATCH /api/v1/profile`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | `GET/PATCH /profile` returns the same `User` as `/auth/me` (flat `tier` + `plan`); PATCH accepts `campus_code` and `referral_code` |
| **K-2.1** | 2 | Checklist API (`GET /api/v1/checklist`, `PATCH /checklist/{item_id}`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Personalized by `newcomer_status`; `CHECKLIST_ITEM_NOT_FOUND` 404 |
| **K-2.2** | 2 | Lessons & Quiz API (`GET /lessons`, `/{slug}`, `POST /quiz`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Quiz answers never sent; pass = 2/3; best score kept; `LESSON_NOT_FOUND`, `INVALID_QUIZ_ANSWERS` |
| **K-3.1** | 3 | Credit readiness calculation engine (`credit_engine.py`) + unit tests | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Deterministic engine; thresholds documented in `credit_engine.py` |
| **K-3.2** | 3 | Credit Builder API (`overview`, `accounts`, `payments`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Free users get `preview: true` sample data; writes need Plus (`PLUS_REQUIRED` 403) |
| **K-3.3** | 3 | Landlord Credit Progress Report API + ReportLab PDF + `/verify/{token}` | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | ReportLab PDF; public `/reports/verify/{token}` (VALID/EXPIRED/REVOKED). List and revoke work on every plan |
| **K-4.1** | 4 | Budget Planner API (`GET/POST /budget`, `DELETE /budget/{id}`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Monthly summary, category totals, `INVALID_BUDGET_ENTRY` 422 |
| **K-4.2** | 4 | Stripe Checkout ($5.99 CAD Plus), Portal & Webhook handler | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Stripe Checkout/Portal/signed webhook; 503 `BILLING_NOT_CONFIGURED` without keys |
| **K-4.3** | 4 | Campus Pass redemption (`YORK2026`) & Referral Rewards engine | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | `POST /billing/campus-pass` (atomic, rate limited); `GET /referrals`; rewards per D3 |
| **K-5.1** | 5 | Partner Offers & Click Attribution API | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | `GET /partners?category=`; clicks store user_id only with consent |
| **K-5.2** | 5 | Admin KPI Analytics API (`GET /api/v1/admin/kpis`) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Group 9 Year-1 KPIs (definitions in `admin_service.py`) |
| **K-5.3** | 5 | PIPEDA Privacy APIs (`consents`, `export`, `account` delete) | `DONE` | Kiarash agent (Claude Opus 5.5) + sub-agents | merged in PR #1 | 2026-12-05 | Consents, JSON export (attachment), account deletion (cascade, Stripe cancel, cookie cleared) |
| **J-6.1** | 6 | Joint Playwright E2E suite (backend test runner & CI workflow) | `BLOCKED` | Kiarash agent (Claude Opus 5.5) | — | 2026-12-05 | Backend half merged in PR #1 (E2E workflow + 10 API journeys). Playwright specs blocked on Parsa's UI merging (P-1.x onward) | Backend side ready for review: `.github/workflows/e2e.yml` boots docker compose and runs 10 API journeys (`backend/tests/e2e`); runs Playwright when `e2e/package.json` exists. Playwright specs are the joint part still to write |
| **K-6.2** | 6 | Security & PIPEDA audit + Render/Railway & Postgres Prod Deploy | `DONE` | Kiarash agent (Claude Opus 5.5) | merged in PR #3 | 2026-12-05 | Deploy-ready: hashed `requirements.lock`, request IDs + JSON logs, coverage gate (97%), pip-audit, Dependabot, `docker-compose.prod.yml` + Caddy auto-HTTPS (verified locally over HTTPS with the frontend build), `render.yaml`, runbook `deploy/README.md`. Live deploy only when we need one (local or lab demo is fine for the presentation) |
| **#29** | post | Fix random logout on reload (refresh-token rotation race) | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/29-refresh-race` | 2026-12-06 | Frontend: one shared in-flight refresh (`refreshTokens()`), used for session restore and 401 retries, with a cross-tab Web Lock. Backend: `REFRESH_REUSE_GRACE_SECONDS` (default 10) reuse grace that's refused once the successor is revoked and isn't extended by reuse. Live stack: 1 refresh per load (was 2), 0 logouts |
| **K-7.1** | post | Signup & Campus Pass changes requested by Kiarash: confirm password, codes only at onboarding, city autosuggest, Campus Pass as a CA$100 organization plan, non-guessable codes | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/signup-campus-pass` | 2026-12-05 | **Touches `frontend/` at the owner's request** (see handoff note). Backend: new codes `YORKU-K7QM-P4XD`, `TMU-9RHT-B3WN`, `SENECA-5JZC-V8EK`; seed deactivates `YORK2026`/`TMU2026`/`SENECA2026` |
| **K-7.2** | post | Contributing guide (issues → fix → PR), PR/issue templates, labels, Dependabot off | `IN_REVIEW` | Kiarash agent (Claude Opus 5.5) | `kiarash/contributing-guide` | 2026-12-06 | `CONTRIBUTING.md` rewritten; PR template with `Closes #N`; bug/feature/CI-CD issue forms; labels `ci/cd`, `feature`, `severity: low/mid/high/critical`; `.github/dependabot.yml` removed; QA issues #29–#42 filed |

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

### 2026-12-05 — Deploy readiness (branch `kiarash/k-6.2-deploy-readiness`)
- **Demo / presentation:** run `docker compose up --build` at the repo root and open http://localhost:8080 (local or lab machine). Demo admin: `admin@example.com` / `change-me-admin`. Campus code: `YORK2026`.
- **Production builds:** `deploy/web.Dockerfile` runs `npm ci && npm run build` in `frontend/`, with `VITE_API_BASE_URL=/api/v1`. Keep `package-lock.json` committed and `npm run build` green.
- **Content-Security-Policy:** production Caddy enforces CSP (#69) with Maps/Places Google hosts allowed; Umami is same-origin (`/u`). Avoid new third-party script CDNs without updating `deploy/Caddyfile.prod`.
- **New response header:** every API response carries `X-Request-ID`. Show it in error toasts if useful for support.

### 2026-12-05 — Signup & Campus Pass (branch `kiarash/signup-campus-pass`)

Requested directly by Kiarash, so this branch edits `frontend/` (normally Parsa's folder). Parsa, please skim the frontend part:
- **Signup** (`SignupPage.tsx`): a "Confirm password" field was added (name stays required), and the code section is gone. Codes are entered in one place: the onboarding code step. `?ref=` / `?campus=` links still work: the code is saved (`lib/pending-code.ts`, sessionStorage) and prefilled on that step.
- **City autosuggest**: `components/auth/onboarding/CityCombobox.tsx` (ARIA combobox, offline list in `lib/canadian-cities.ts`, accent-insensitive). Used in onboarding and Settings → Profile. Free text is still allowed.
- **Campus Pass**: shown as a CA$100/month plan paid by a school or organization (pricing + settings cards); no "free" wording; copy updated in all 6 locales.
- **Onboarding**: if Continue is pressed with no status/arrival chosen, the options get a red border (`ChoiceGroup` `invalid` prop).
- **Codes**: demo campus codes are now `YORKU-K7QM-P4XD`, `TMU-9RHT-B3WN`, `SENECA-5JZC-V8EK`. Run `python -m app.db.seed` on existing databases; it adds the new codes and deactivates the old guessable ones.

## Decisions (approved by Kiarash 2026-12-05)

| # | Affects | Question | Decision |
|---|--------|----------|------------------------------|
| D1 | `K-1.1` | Frontend (Vercel) and API (Render) are different sites, so a `SameSite=Lax` refresh cookie will not be sent on cross-site `fetch`. | **DECIDED — same-origin reverse proxy.** Docker Compose runs Caddy in front: `/api/*` → FastAPI, everything else → frontend. The browser sees one origin, so the `SameSite=Lax` refresh cookie works without cross-site CORS. In production, use the same proxy (or a Vercel `/api/*` rewrite). Frontend must call the relative base URL `VITE_API_BASE_URL=/api/v1`. |
| D2 | `K-3.2` | Spec mentions "receipt upload" for payment check-ins; no upload endpoint is planned. | **DECIDED** — deferred; check-in stays a button (no upload endpoint). |
| D3 | `K-4.3` | When does a referral "activate" (earn the free month)? | **DECIDED** (updated #58) — referral becomes `QUALIFIED` and is rewarded (1 month Plus to both users) only when the referee becomes a **paying** Stripe Plus subscriber. Campus Pass redemption does **not** qualify referrals (shared school codes were farmable). |
| D4 | `K-4.3` | Campus Pass "converts to Plus after 90 days" but no card is on file. | **DECIDED** — `current_period_end` passes, plan reads as `FREE`, and the user is prompted to upgrade. |
| D5 | `K-6.2` | `/health` returns 200 with `status: "degraded"` when the DB is down, so platform health checks won't catch an outage. | **DECIDED** — `/health` returns 503 when the DB (or Redis, if configured) is unavailable. |
