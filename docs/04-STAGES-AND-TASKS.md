# 04 — Staged Roadmap & Task Assignments (Kiarash vs. Parsa)

Tasks are prefixed by owner:
- **`K-X.Y`** = Kiarash (Track A: `backend/` FastAPI, PostgreSQL/SQLAlchemy/Alembic, Pydantic, Stripe, PDF, Pytest & CI)
- **`P-X.Y`** = Parsa (Track B: `frontend/` React, TypeScript, Vite, Tailwind, shadcn/ui, `react-i18next` + RTL, Vitest)
- **`J-X.Y`** = Joint (Stage 6 Playwright E2E, QA & Production Launch)

Because `backend/` and `frontend/` are completely independent folders, **Stage 0 starts in parallel for both Kiarash and Parsa on Day 1!**

---

## Stage 0 — Foundation, OpenAPI Contract & Design System
*Goal: Bootable FastAPI backend (`backend/`), bootable React+TS+Vite frontend (`frontend/`), exported OpenAPI contract (`contracts/openapi.json`), and green CI.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-0.1** | Kiarash | Scaffold `backend/` FastAPI app, `requirements.txt`/`pyproject.toml`, Pydantic Settings, CORS, Ruff, Pytest, `GET /api/v1/health`, `backend/.env.example` & GitHub Actions CI | — | `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/api/v1/health.py`, `.github/workflows/ci.yml` | `uvicorn app.main:app` boots, `/api/v1/health` returns `200`, `ruff check` & `pytest` pass in CI |
| **K-0.2** | Kiarash | SQLAlchemy 2.0 async models (all 15 tables) + Alembic initial migration + DB session dependency | `K-0.1` | `backend/app/db/*`, `backend/app/models/*`, `backend/alembic/*` | `alembic upgrade head` creates all 15 tables cleanly; `/api/v1/health` verifies DB connectivity |
| **K-0.3** | Kiarash | Define core Pydantic v2 request/response schemas (`backend/app/schemas/*`) & `export_openapi.py` generating `contracts/openapi.json` | `K-0.1` | `backend/app/schemas/*`, `backend/app/scripts/export_openapi.py`, `contracts/openapi.json` | `contracts/openapi.json` committed with typed schemas for all planned endpoints |
| **K-0.4** | Kiarash | Database seed script (`backend/app/db/seed.py`): First-90-Days items, 4 lesson modules, Campus Pass codes (`YORK2026`, `TMU2026`, `SENECA2026`), vetted partners & demo admin user | `K-0.2` | `backend/app/db/seed.py` | `python -m app.db.seed` is idempotent and populates realistic newcomer data |
| **P-0.1** | Parsa | Scaffold `frontend/` React + TypeScript + Vite + Tailwind v4 + React Router v7 + TanStack Query + Vitest + shadcn/ui primitives & Landed design tokens | — | `frontend/package.json`, `frontend/vite.config.ts`, `frontend/src/styles/globals.css`, `frontend/src/components/ui/*` | `npm run dev`, `npm run typecheck`, `npm test`, `npm run build` all pass |
| **P-0.2** | Parsa | `react-i18next` setup with 6 locales (`en`, `fa`, `fr`, `zh`, `hi`, `es`), automatic `<html dir="rtl" lang="fa">` switching & `LanguageSwitcher` component | `P-0.1` | `frontend/src/lib/i18n.ts`, `frontend/src/locales/*.json`, `frontend/src/components/layout/LanguageSwitcher.tsx` | Switching to Farsi (`fa`) flips layout to RTL cleanly; all 6 locales resolve |
| **P-0.3** | Parsa | `openapi-typescript` codegen (`npm run gen:api-types` → `src/types/api.d.ts`), typed `api-client.ts` with JWT refresh interceptor & `VITE_USE_MOCKS` fixtures | `P-0.1`, `K-0.3` | `frontend/src/types/api.d.ts`, `frontend/src/lib/api-client.ts`, `frontend/src/lib/mock-fixtures.ts` | Frontend builds and runs against typed mocks while backend routes are implemented |

*Sub-agent parallelization:* Kiarash runs `K-0.2` & `K-0.3` in parallel after `K-0.1`. Parsa starts `P-0.1` immediately without waiting for `K-0.1`!

---

## Stage 1 — Auth, Onboarding, Landing Page & App Shell
*Goal: Newcomers visit the marketing site, sign up, log in, complete the 4-step newcomer onboarding, and land on their personalized dashboard.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-1.1** | Kiarash | Auth service & router (`POST /auth/register`, `/login`, `/refresh`, `/logout`, `GET /auth/me`): Argon2 hashing, JWT access + HTTP-only refresh cookie, referral code generation, rate limiting | `K-0.2`, `K-0.3` | `backend/app/core/security.py`, `backend/app/services/auth_service.py`, `backend/app/api/v1/auth.py`, `backend/tests/api/test_auth.py` | Register, login, refresh, logout, role guard & duplicate-email 409 pass pytest |
| **K-1.2** | Kiarash | Profile & Onboarding API (`GET/PATCH /api/v1/profile`) supporting `locale`, `newcomer_status`, `arrival_stage`, `city`, `onboarding_done`, and optional Campus Pass redemption | `K-1.1` | `backend/app/services/profile_service.py`, `backend/app/api/v1/profile.py`, `backend/tests/api/test_profile.py` | Onboarding persists profile and updates `contracts/openapi.json` |
| **P-1.1** | Parsa | Marketing Landing Page (`/`) & Pricing Page (`/pricing`): hero, 3-tool overview, competitor comparison table (bank-agnostic), Free / Plus ($5.99) / Campus Pass cards | `P-0.1`, `P-0.2` | `frontend/src/pages/marketing/*`, `frontend/src/components/marketing/*` | Mobile & desktop responsive, localized in all 6 languages, clear CTAs to `/signup` |
| **P-1.2** | Parsa | Auth pages (`/login`, `/signup` with `?ref=` & `?campus=` capture), AuthContext/ProtectedRoute & 4-step Onboarding Wizard (`/onboarding`) | `P-0.3` | `frontend/src/pages/auth/*`, `frontend/src/hooks/useAuth.ts` | Full signup → onboarding → dashboard flow works with validation & error states |
| **P-1.3** | Parsa | Authenticated App Shell (Sidebar + Mobile bottom nav + Topbar with LanguageSwitcher & plan badge) + Dashboard overview (`/dashboard`) | `P-0.1`, `P-0.2`, `P-0.3` | `frontend/src/components/layout/*`, `frontend/src/pages/app/DashboardPage.tsx` | Clean responsive navigation across all routes; dashboard shows checklist %, credit card & next lesson |

*Sub-agent parallelization:* Parsa can assign `P-1.1`, `P-1.2`, and `P-1.3` to 3 sub-agents simultaneously!

---

## Stage 2 — First 90 Days Checklist & Multilingual Learning Hub
*Goal: Complete Free-tier core value — ordered settlement checklist + multilingual lessons with interactive quizzes.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-2.1** | Kiarash | Checklist service & router (`GET /api/v1/checklist`, `PATCH /api/v1/checklist/{item_id}`) personalized by `newcomer_status` & milestone progress | `K-1.2`, `K-0.4` | `backend/app/services/checklist_service.py`, `backend/app/api/v1/checklist.py`, `backend/tests/api/test_checklist.py` | Returns 5 grouped milestones with completion percentages; toggling persists & updates `last_active_at` |
| **K-2.2** | Kiarash | Lessons & Quiz service & router (`GET /api/v1/lessons`, `GET /lessons/{slug}`, `POST /lessons/{slug}/quiz`) | `K-1.2`, `K-0.4` | `backend/app/services/lessons_service.py`, `backend/app/api/v1/lessons.py`, `backend/tests/api/test_lessons.py` | Grades 3-question quiz server-side, stores best score & completion timestamp |
| **P-2.1** | Parsa | First 90 Days Checklist UI (`/checklist`): 5 milestone tabs/stepper, progress bar, "Why this order matters" callouts, linked lesson & partner quick-links, optimistic toggle | `P-1.3` | `frontend/src/pages/app/ChecklistPage.tsx`, `frontend/src/components/checklist/*` | Optimistic checkbox toggle via TanStack Query, milestone filter, mobile accordion, RTL-verified |
| **P-2.2** | Parsa | Learning Hub (`/learn`) & Lesson Detail + Interactive Quiz UI (`/learn/:slug`): module cards, reading time, completion badges, instant quiz feedback | `P-1.3` | `frontend/src/pages/app/LearnPage.tsx`, `LessonDetailPage.tsx`, `frontend/src/components/learn/*` | All 4 modules readable & completable; quiz displays explanations & updates progress |
| **P-2.3** | Parsa | Full 6-language translations (`en`, `fa`, `fr`, `zh`, `hi`, `es`) for checklist items, lesson summaries, and core UI | `P-2.1`, `P-2.2` | `frontend/src/locales/*.json` | Zero missing i18n keys across all 6 languages |

*Sub-agent parallelization:* Kiarash runs `K-2.1` and `K-2.2` in parallel. Parsa runs `P-2.1` and `P-2.2` in parallel.

---

## Stage 3 — Credit Builder & Landlord Credit Progress Report
*Goal: Complete Landed Plus flagship features — phone bill & secured line tracker, score trajectory, and verifiable Landlord Credit Progress Report (PDF + public link).*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-3.1** | Kiarash | Credit readiness calculation engine (`backend/app/services/credit_engine.py`) + unit tests covering 0–12 month trajectories, streaks & edge cases | `K-0.3` | `backend/app/services/credit_engine.py`, `backend/tests/unit/test_credit_engine.py` | Deterministic readiness tier (`NO_FILE` → `THIN_FILE` → `BUILDING` → `CREDIT_READY`) & estimated score range |
| **K-3.2** | Kiarash | Credit Builder router (`GET /credit/overview`, `POST/PATCH /credit/accounts`, `POST /credit/payments`) with Free-tier preview vs. Plus write gating | `K-3.1`, `K-1.2` | `backend/app/services/credit_service.py`, `backend/app/api/v1/credit.py`, `backend/tests/api/test_credit.py` | Users configure Canadian carrier & secured line, log monthly on-time payments, and see updated streak & trajectory |
| **K-3.3** | Kiarash | Landlord Credit Progress Report router + ReportLab PDF generator (`GET /reports/landlord/{id}/pdf`) + public verifier (`GET /reports/verify/{token}`) | `K-3.2` | `backend/app/services/report_service.py`, `backend/app/api/v1/reports.py`, `backend/tests/api/test_reports.py` | Generates valid downloadable PDF with verification ID; public verify enforces expiration & revocation |
| **P-3.1** | Parsa | Credit Builder UI (`/credit`): phone bill carrier setup, secured credit line card, monthly payment check-in, Recharts credit trajectory graph, bureau-partner transparency badge & Plus gate | `P-1.3` | `frontend/src/pages/app/CreditPage.tsx`, `frontend/src/components/credit/*` | Free users see compelling preview + upgrade/Campus Pass CTA; Plus users add carrier & log payments |
| **P-3.2** | Parsa | Landlord Reports Dashboard (`/reports`) + Public Verification Page (`/verify/:token`): generate report, download PDF, copy share link, revoke link | `P-1.3` | `frontend/src/pages/app/ReportsPage.tsx`, `frontend/src/pages/marketing/PublicVerifyPage.tsx`, `frontend/src/components/credit/ReportCard.tsx` | Landlords opening `/verify/:token` without login see a clean verification badge & payment summary |

*Sub-agent parallelization:* Kiarash runs `K-3.1` then `K-3.2` & `K-3.3`. Parsa runs `P-3.1` and `P-3.2` in parallel.

---

## Stage 4 — Budget Basics, Stripe Billing, Campus Pass & Referrals
*Goal: Monetization flywheel — Free budget tools, $5.99/mo Landed Plus Stripe checkout, Campus Pass orientation codes, and Give-a-Month/Get-a-Month referrals.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-4.1** | Kiarash | Budget Planner API (`GET/POST /api/v1/budget`, `DELETE /budget/{id}`) with monthly aggregation & category totals | `K-1.2` | `backend/app/services/budget_service.py`, `backend/app/api/v1/budget.py`, `backend/tests/api/test_budget.py` | CRUD for income/expense entries by `YYYY-MM`, returns net savings & category breakdown |
| **K-4.2** | Kiarash | Stripe Checkout ($5.99/mo CAD Plus), Customer Portal & verified Webhook handler (`POST /billing/checkout`, `/portal`, `/webhook`) | `K-1.2` | `backend/app/services/billing_service.py`, `backend/app/api/v1/billing.py`, `backend/tests/api/test_billing.py` | Handles `checkout.session.completed`, `customer.subscription.updated/deleted` idempotently in Stripe Test Mode |
| **K-4.3** | Kiarash | Campus Pass redemption (`POST /billing/campus-pass`) & Referral Rewards engine (`GET /referrals`) | `K-4.2`, `K-0.4` | `backend/app/services/referral_service.py`, `backend/app/api/v1/referrals.py`, `backend/tests/api/test_referrals.py` | Redeeming `YORK2026` grants 90 days of Plus atomically (`used_count` check); referrals credit 1 free month |
| **P-4.1** | Parsa | Budget Basics UI (`/budget`): monthly income/expense table, Recharts donut breakdown, savings runway card, interactive Credit Utilization Calculator | `P-1.3` | `frontend/src/pages/app/BudgetPage.tsx`, `frontend/src/components/budget/*` | Clean CAD formatting, quick-add newcomer presets (Rent, Phone, PRESTO, Groceries), live chart updates |
| **P-4.2** | Parsa | Settings & Billing UI (`/settings`) + Campus Pass Redemption modal + Referrals Hub (`/referrals`) with 1-click copy & WhatsApp share button | `P-1.3` | `frontend/src/pages/app/SettingsPage.tsx`, `ReferralsPage.tsx` | Users can upgrade via Stripe, redeem a Campus Pass code, or share their referral link on WhatsApp |

*Sub-agent parallelization:* Kiarash runs `K-4.1` and `K-4.2` in parallel, then `K-4.3`. Parsa runs `P-4.1` and `P-4.2` in parallel.

---

## Stage 5 — Vetted Partner Offers, Admin KPI Dashboard & PIPEDA Privacy Center
*Goal: Complete B2B revenue layer, Year-1 SMART KPI dashboard, and Canadian PIPEDA privacy controls.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **K-5.1** | Kiarash | Partner Offers & Click Attribution API (`GET /partners`, `POST /partners/{id}/click`) | `K-1.2`, `K-0.4` | `backend/app/services/partner_service.py`, `backend/app/api/v1/partners.py`, `backend/tests/api/test_partners.py` | Returns active bank/telecom/landlord offers; logs click attribution |
| **K-5.2** | Kiarash | Admin KPI Analytics API (`GET /api/v1/admin/kpis`, `ADMIN` role-gated) computing Group 9's Year-1 SMART targets | `K-4.3`, `K-5.1` | `backend/app/services/admin_service.py`, `backend/app/api/v1/admin.py`, `backend/tests/api/test_admin.py` | Returns sign-ups vs. 5,000, Free→Plus conversion vs. 10%, Day-90 retention vs. 40%, active partners vs. 5 |
| **K-5.3** | Kiarash | PIPEDA Privacy Center APIs (`GET/PATCH /privacy/consents`, `GET /privacy/export`, `DELETE /privacy/account`) | `K-1.2` | `backend/app/services/privacy_service.py`, `backend/app/api/v1/privacy.py`, `backend/tests/api/test_privacy.py` | Export returns full JSON archive; delete removes/anonymizes PII and clears refresh cookie |
| **P-5.1** | Parsa | Vetted Partner Marketplace UI (`/partners`): Bank / Telecom / Landlord tabs, bank-agnostic disclosure, click tracking | `P-1.3` | `frontend/src/pages/app/PartnersPage.tsx`, `frontend/src/components/partners/*` | Clear "Sponsored Partner" tags, category filter, opens offer after logging click |
| **P-5.2** | Parsa | Admin KPI Dashboard UI (`/admin`) & PIPEDA Privacy Center UI (`/settings/privacy`) | `P-1.3` | `frontend/src/pages/app/AdminKpisPage.tsx`, `PrivacyCenterPage.tsx`, `frontend/src/components/admin/*` | Visual KPI progress gauges vs. Group 9 Year-1 targets; privacy page has consent toggles, JSON export & delete confirmation |

*Sub-agent parallelization:* Kiarash runs `K-5.1`, `K-5.2`, `K-5.3` in parallel. Parsa runs `P-5.1` and `P-5.2` in parallel.

---

## Stage 6 — E2E Testing, Visual/RTL QA, Security Audit & Production Deployment
*Goal: Verify every critical user journey in a real headless browser, harden security, and deploy live.*

| Task ID | Owner | Title | Depends On | Files Owned | Acceptance Criteria |
|---------|-------|-------|------------|-------------|---------------------|
| **J-6.1** | Joint | Playwright E2E test suite (`e2e/`) covering Signup → Onboarding → Checklist → Lesson Quiz → Campus Pass → Credit Payment → Landlord PDF/Verify → Budget → Privacy Export | All Stage 1–5 | `e2e/*.spec.ts` | All E2E specs pass in CI against running FastAPI + Vite build |
| **P-6.2** | Parsa | Browser Visual QA across Desktop (1280px), Mobile (375px), and Farsi RTL (`fa`) + Vercel Frontend Production Deploy | `J-6.1` | `frontend/*` | Zero console errors, zero overflow/clipping in LTR & RTL; live Vercel URL connected to production API |
| **K-6.2** | Kiarash | Security & PIPEDA Audit (CORS, headers, rate limits, zero SIN fields, Stripe webhook signature) + Backend Production Deploy (Render/Railway + Neon/Supabase Postgres) | `J-6.1` | `backend/*`, `.github/workflows/*` | Production FastAPI URL live, `/api/v1/health` green, Stripe webhook active, seeded demo verified |
