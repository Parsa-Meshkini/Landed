# Parsa's Track — Live Task Status (Track B: `frontend/` React + TypeScript + Vite)

> **WRITE OWNER:** Parsa & Parsa's AI agents (Claude) **ONLY**.  
> Kiarash & Kiarash's agents may **read** this file to check frontend progress and contract requests, but must **never edit** it.

**Valid Statuses:** `TODO` | `IN_PROGRESS` | `IN_REVIEW` | `BLOCKED` | `DONE`

---

## Active Tasks

| Task ID | Stage | Title | Status | Agent / Sub-Agent | Branch | Updated | Notes / Handoff for Kiarash |
|---------|-------|-------|--------|-------------------|--------|---------|-----------------------------|
| **P-0.1** | 0 | React + TS + Vite + Tailwind v4 + React Router + TanStack Query + shadcn/ui | `IN_REVIEW` | Senior Developer (Claude) | `parsa/p-0.1-scaffold` | 2026-12-04 | Lint, typecheck, vitest, build all green. Palette/fonts from Group 9 deck (Inter + Space Grotesk). TypeScript pinned to 5.x (openapi-typescript peer dep). Path alias `@/` -> `src/`. |
| **P-0.2** | 0 | `react-i18next` setup, Farsi (`fa`) RTL sync, LanguageSwitcher, 6 locales | `IN_REVIEW` | Senior Developer (Claude) | `parsa/p-0.2-i18n` | 2026-12-04 | Stacked on `parsa/p-0.1-scaffold`. 19 tests green. `<html dir/lang>` syncs on language change; choice persists in localStorage (`landed.locale`). Vazirmatn for fa. Core keys only (app/common/nav) — full copy lands in P-2.3. Use logical Tailwind classes (`ms-`, `ps-`, `start-`) everywhere for RTL. |
| **P-0.3** | 0 | `openapi-typescript` codegen (`src/types/api.d.ts`), `api-client.ts` & mock fixtures | `IN_REVIEW` | Senior Developer (Claude) | `parsa/p-0.3-api-client` | 2026-12-04 | Typed `api-client.ts` (Bearer in memory, shared refresh on 401, `ApiError`), stateful `mock-fixtures.ts` (`VITE_USE_MOCKS=true`), 32 tests green. **Codegen not run:** `contracts/openapi.json` doesn't exist yet (waiting on `K-0.3`); `npm run gen:api-types` is wired. Interim hand-written types in `src/types/models.ts` — swap for `api.d.ts` once the spec lands. Locales split to `src/locales/<lang>/<feature>.json` so parallel agents never share a file. |
| **P-1.1** | 1 | Marketing Landing Page (`/`) & Pricing Page (`/pricing`) | `IN_REVIEW` | Sub-agent (landing) | `parsa/frontend` | 2026-12-05 | **Changed by owner decision (2026-12-05): app-first, no sales site.** `/` now redirects to dashboard or sign-in; `/pricing` route removed; plan/pricing live in Settings (P-4.2). Landing/pricing/comparison code still in the tree, to be deleted. Installable PWA added (icons, manifest, service worker). |
| **P-1.2** | 1 | Auth pages (`/login`, `/signup`), ProtectedRoute & 4-step Onboarding Wizard | `IN_REVIEW` | Sub-agent (auth) + Senior Developer (AuthProvider/ProtectedRoute) | `parsa/p-1.2-auth` | 2026-12-04 | 53 tests green against the mock backend. Signup captures `?ref=` / `?campus=`. Onboarding saves per step via `PATCH /profile`. Wizard not yet clicked through in a browser. |
| **P-1.3** | 1 | App Shell (Sidebar, MobileNav, Topbar) & Dashboard (`/dashboard`) | `IN_REVIEW` | Sub-agent (shell) | `parsa/p-1.3-app-shell` | 2026-12-04 | 45 tests green; checked in browser at 375px and 1280px Farsi RTL (sidebar mirrors, 0 console errors). Mobile bottom nav has 5 tabs, so Budget is desktop-only for now. Checklist/lesson titles show humanized slugs until real copy lands (Kiarash's `contracts/i18n/content.en.json`). |
| **P-2.1** | 2 | First 90 Days Checklist UI (`/checklist`) with 5 milestones | `IN_REVIEW` | Sub-agent (checklist) | `parsa/frontend` | 2026-12-05 | Optimistic toggle with rollback; milestone in `?milestone=`; quick links to `/partners?category=`. Mock follows `checklist_service.py`. Not yet checked in a browser. |
| **P-2.2** | 2 | Learning Hub (`/learn`) & Lesson Detail + Interactive Quiz UI | `IN_REVIEW` | Sub-agent (learn) | `parsa/frontend` | 2026-12-05 | Server-graded quiz (answers never in payload), pass mark and best score as in `lessons_service.py`. Not yet checked in a browser. |
| **P-2.3** | 2 | Full 6-language translations (`en`, `fa`, `fr`, `zh`, `hi`, `es`) | `IN_REVIEW` | Sub-agent (translations) | `parsa/frontend` | 2026-12-05 | 209 backend content keys translated to fa/fr/zh/hi/es. **Not human-reviewed**: native speaker should check fr "tradeline"/"CELIAPP"/"NAS (SIN)", Farsi digits, hi "सिक्योर्ड कार्ड", zh "信贷记录", es "puntaje". |
| **P-3.1** | 3 | Credit Builder UI (`/credit`) + Recharts trajectory + Plus gate | `IN_REVIEW` | Sub-agent (credit) | `parsa/frontend` | 2026-12-05 | Mock ports `credit_engine.py`. Free = labelled preview, writes 403 `PLUS_REQUIRED`. Factor `value` strings are English from the API (needs i18n keys from backend). Chart not yet checked in a browser. |
| **P-3.2** | 3 | Landlord Reports UI (`/reports`) & Public Verify Page (`/verify/:token`) | `IN_REVIEW` | Sub-agent (reports) | `parsa/frontend` | 2026-12-05 | PDF download, copy link (built from `window.location.origin`), revoke; public verify page with VALID/EXPIRED/REVOKED. Mock reads credit data defensively; not tested together with the credit mock. |
| **P-4.1** | 4 | Budget Basics UI (`/budget`) + Credit Utilization Calculator | `IN_REVIEW` | Sub-agent (budget) | `parsa/frontend` | 2026-12-05 | Recharts donut, runway card (formula shown), undoable delete, client-side utilization calculator. |
| **P-4.2** | 4 | Settings/Billing UI (`/settings`), Campus Pass modal & Referrals (`/referrals`) | `IN_REVIEW` | Sub-agent (billing) | `parsa/frontend` | 2026-12-05 | Plan cards, Stripe checkout/portal redirects, Campus Pass dialog (D4), referrals + WhatsApp share (D3). Upgrade CTAs elsewhere link to `/settings`. Mock core ignores `?ref=` signups. |
| **P-5.1** | 5 | Vetted Partner Marketplace UI (`/partners`) | `IN_REVIEW` | Sub-agent (partners) | `parsa/frontend` | 2026-12-05 | Real `<a target=_blank>` with click POST in parallel (popup-safe). Static consent note linking to `/settings/privacy`. |
| **P-5.2** | 5 | Admin KPI Dashboard UI (`/admin`) & Privacy Center UI (`/settings/privacy`) | `IN_REVIEW` | Sub-agent (admin/privacy) | `parsa/frontend` | 2026-12-05 | KPI meters vs Group 9 targets; consent toggles, JSON export, typed-confirmation delete. **TODO:** LoginPage should show `privacyPage.delete.notice` after `state.accountDeleted`. |
| **J-6.1** | 6 | Joint Playwright E2E suite (UI selectors & user flows) | `TODO` | — | — | — | — |
| **P-6.2** | 6 | Visual QA (Desktop, Mobile 375px, Farsi RTL) + Vercel Prod Deploy | `TODO` | — | — | — | — |

---

## Contract Requests for Kiarash
*(If Parsa's UI needs a new API field, query param, or endpoint change, log it here.)*

The frontend is coded against the shapes in `frontend/src/types/models.ts` (taken from `docs/02-ARCHITECTURE.md`). Please match them in the Pydantic schemas, or tell me what differs:

1. `POST /auth/register` body `{ email, password, name, referral_code?, campus_code? }` and `POST /auth/login` body `{ email, password }` both return `{ access_token, token_type: "bearer", user }`. The refresh token is an HTTP-only cookie.
2. `POST /auth/refresh` (cookie only, no body) returns `{ access_token }`. `POST /auth/logout` returns `204`.
3. `GET /auth/me` and `GET /profile` return the same `User` object: `id, email, name, role, locale, newcomer_status, arrival_stage, city, onboarding_done, referral_code, tier`. The `tier` field (`FREE | PLUS | CAMPUS_PASS`) is derived from the subscription so the UI can gate Plus features without a second call.
4. `PATCH /profile` accepts a partial of `locale, newcomer_status, arrival_stage, city, onboarding_done` plus optional `campus_code` and `referral_code` (onboarding step 4). It returns the updated `User`.
5. `GET /checklist` returns `{ milestones: [{ milestone, items[], completed, total, percent }], overall_percent }`. `PATCH /checklist/{item_id}` takes `{ completed: boolean }` and returns the updated item.
6. `GET /credit/overview` returns `{ preview, readiness_tier, score_range, on_time_streak_months, reported_months }`. `preview: true` means a Free user is seeing sample data.
7. Errors always use `{ "detail": { "code", "message" } }`. Please use `EMAIL_TAKEN` (409) and `INVALID_CREDENTIALS` (401) for signup and login.
