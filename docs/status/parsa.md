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
| **P-1.1** | 1 | Marketing Landing Page (`/`) & Pricing Page (`/pricing`) | `IN_REVIEW` | Sub-agent (landing) | `parsa/p-1.1-landing` | 2026-12-04 | 39 tests green; checked in browser at 375px (no overflow) and Farsi RTL. Comparison-table claims about banks/budget apps are qualitative, so please confirm. Non-English copy needs a native-speaker review (fa, hi, zh). |
| **P-1.2** | 1 | Auth pages (`/login`, `/signup`), ProtectedRoute & 4-step Onboarding Wizard | `IN_REVIEW` | Sub-agent (auth) + Senior Developer (AuthProvider/ProtectedRoute) | `parsa/p-1.2-auth` | 2026-12-04 | 53 tests green against the mock backend. Signup captures `?ref=` / `?campus=`. Onboarding saves per step via `PATCH /profile`. Wizard not yet clicked through in a browser. |
| **P-1.3** | 1 | App Shell (Sidebar, MobileNav, Topbar) & Dashboard (`/dashboard`) | `IN_REVIEW` | Sub-agent (shell) | `parsa/p-1.3-app-shell` | 2026-12-04 | 45 tests green; checked in browser at 375px and 1280px Farsi RTL (sidebar mirrors, 0 console errors). Mobile bottom nav has 5 tabs, so Budget is desktop-only for now. Checklist/lesson titles show humanized slugs until real copy lands (Kiarash's `contracts/i18n/content.en.json`). |
| **P-2.1** | 2 | First 90 Days Checklist UI (`/checklist`) with 5 milestones | `TODO` | — | — | — | — |
| **P-2.2** | 2 | Learning Hub (`/learn`) & Lesson Detail + Interactive Quiz UI | `TODO` | — | — | — | — |
| **P-2.3** | 2 | Full 6-language translations (`en`, `fa`, `fr`, `zh`, `hi`, `es`) | `TODO` | — | — | — | — |
| **P-3.1** | 3 | Credit Builder UI (`/credit`) + Recharts trajectory + Plus gate | `TODO` | — | — | — | — |
| **P-3.2** | 3 | Landlord Reports UI (`/reports`) & Public Verify Page (`/verify/:token`) | `TODO` | — | — | — | — |
| **P-4.1** | 4 | Budget Basics UI (`/budget`) + Credit Utilization Calculator | `TODO` | — | — | — | — |
| **P-4.2** | 4 | Settings/Billing UI (`/settings`), Campus Pass modal & Referrals (`/referrals`) | `TODO` | — | — | — | — |
| **P-5.1** | 5 | Vetted Partner Marketplace UI (`/partners`) | `TODO` | — | — | — | — |
| **P-5.2** | 5 | Admin KPI Dashboard UI (`/admin`) & Privacy Center UI (`/settings/privacy`) | `TODO` | — | — | — | — |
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
