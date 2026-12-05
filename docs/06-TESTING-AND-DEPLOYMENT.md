# 06 — Testing Strategy, QA Checklists & Deployment Playbook

---

## 1. Automated Testing Pyramid

| Layer | Tool | Owner | What It Covers | Command |
|-------|------|-------|----------------|---------|
| **Backend Lint & Type** | Ruff (optional mypy) | Kiarash | Python formatting, unused imports, bugbear checks | `cd backend && ruff check .` |
| **Backend Unit Tests** | Pytest (`backend/tests/unit/`) | Kiarash | `credit_engine.py` trajectories, JWT/Argon2 helpers, Pydantic validation | `cd backend && pytest tests/unit` |
| **Backend API Tests** | Pytest + `httpx.AsyncClient` (`backend/tests/api/`) | Kiarash | Every `/api/v1/*` endpoint: happy path, 401/403 auth, 422 validation, tier gating, Stripe webhook signature | `cd backend && pytest tests/api` |
| **Frontend Lint & Type** | ESLint + `tsc --noEmit` | Parsa | Strict TypeScript, OpenAPI type compliance, React hooks rules | `cd frontend && npm run lint && npm run typecheck` |
| **Frontend Component Tests** | Vitest + React Testing Library (`frontend/src/__tests__/`) | Parsa | Checklist toggle, quiz UI, LanguageSwitcher RTL toggle, budget calculator, Plus gate | `cd frontend && npm test` |
| **End-to-End Tests** | Playwright (`e2e/`) | Joint (Stage 6) | Full browser journeys against live FastAPI + Vite build (Desktop + Mobile) | `npx playwright test` |

---

## 2. Critical E2E User Journeys (Must Pass Before Production)

1. **Newcomer Signup & Onboarding (Aisha Persona):**
   - Visit `/` → click Get Started → Sign up with `aisha@yorku.ca` → select Farsi (`fa`) → verify `<html dir="rtl">` → switch back to English → pick International Student + Week 1 + GTA → apply Campus Pass `YORK2026` → land on `/dashboard` showing **Campus Pass (90 days active)**.
2. **First 90 Days Checklist:**
   - Open `/checklist` → toggle "Get your SIN" and "Open a Canadian bank account" → reload page → verify persistence & updated milestone progress bar.
3. **Multilingual Lesson & Quiz:**
   - Open `/learn` → open "Canadian Credit Scores 101" → complete 3-question quiz → verify score saved & completion badge shown.
4. **Credit Builder & Landlord Credit Progress Report:**
   - Open `/credit` → add phone bill (e.g., Fido, $45/mo) → log 3 monthly on-time payments → verify streak ("Month 3") and chart progression → go to `/reports` → generate Landlord Report → download PDF (status 200, `application/pdf`) → open `/verify/:token` in incognito context → verify public report renders → revoke link → verify `/verify/:token` returns revoked/expired state.
5. **Budget Basics & Utilization Calculator:**
   - Open `/budget` → add Income + Rent + Phone + Transit entries → verify net balance & chart → test utilization slider.
6. **Stripe Plus Checkout (Test Mode) & Referrals:**
   - Free user clicks Upgrade to Plus ($5.99/mo) → Stripe Checkout session created → simulated webhook activates `PLUS` tier.
   - Referral signup via `/signup?ref=CODE` appears on referrer's `/referrals` page.
7. **Partner Click Attribution & Admin KPIs:**
   - Click a vetted partner offer on `/partners` → verify click logged → log in as `ADMIN` → visit `/admin` → verify KPI dashboard reflects updated counts.
8. **PIPEDA Privacy Center:**
   - Visit `/settings/privacy` → toggle consent → click Export My Data (downloads valid JSON) → test account deletion on a disposable test account.

---

## 3. Visual, Responsive & RTL QA Checklist (Stage 6)

- [ ] **Zero Console Errors & Zero Failed Network Requests** on every public and authenticated route.
- [ ] **Mobile (375×812):** No horizontal scrollbars, bottom navigation reachable, forms and modals fit cleanly.
- [ ] **Desktop (1280×800):** Balanced grid layout, charts scale cleanly, no clipped text.
- [ ] **Farsi RTL (`fa`):** Sidebar flips to right, icons/chevrons mirror properly, charts & numbers remain legible, no overlapping text.
- [ ] **Accessibility:** Keyboard tab navigation works on forms/modals; color contrast meets WCAG 2.1 AA.

---

## 4. Security & PIPEDA Pre-Launch Audit

- [ ] **Zero SIN Storage:** Confirmed no SQLAlchemy column, Pydantic field, or frontend form collects a real Social Insurance Number.
- [ ] **Passwords & Sessions:** Passwords hashed with Argon2/bcrypt; refresh token stored in `HttpOnly`, `SameSite=Lax`, `Secure` cookie; short-lived access JWT (15 min).
- [ ] **Input Validation:** Every FastAPI endpoint validates request bodies & query params via Pydantic v2.
- [ ] **Authorization:** Every user-owned resource (`UserChecklistProgress`, `CreditAccount`, `LandlordReport`, `BudgetEntry`) scopes DB queries by `current_user.id` (prevents IDOR). Admin routes enforce `current_user.role == "ADMIN"`.
- [ ] **CORS:** Strictly locked to `FRONTEND_URL` in production (no wildcard `*` with `allow_credentials=True`).
- [ ] **Rate Limiting:** Applied to `/api/v1/auth/*` and `/api/v1/billing/campus-pass`.
- [ ] **Stripe Webhook Integrity:** Verifies `stripe-signature` header using raw request body.

---

## 5. Deployment Playbook (Staging & Production)

### Infrastructure
- **Frontend (`frontend/`):** Vercel (Root Directory set to `frontend`, Framework Preset: Vite, SPA rewrite to `index.html`).
- **Backend (`backend/`):** Render or Railway (Root Directory set to `backend`, Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- **PostgreSQL Database:** Neon or Supabase.
- **Payments:** Stripe (Test Mode for staging/demo; Live Mode when ready for real billing).

### Step-by-Step First Deployment
1. **Database (Kiarash — `K-6.2`):** Provision Neon/Supabase PostgreSQL and copy `DATABASE_URL` (`postgresql+asyncpg://...`).
2. **Stripe (Kiarash):** Create product **"Landed Plus"** ($5.99 CAD / month recurring) in Stripe Dashboard and copy `STRIPE_PLUS_PRICE_ID`.
3. **Backend Deploy (Kiarash):** Connect `backend/` on Render/Railway, configure env vars (`DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `FRONTEND_URL`, `STRIPE_*`), and run:
   ```bash
   alembic upgrade head
   python -m app.db.seed
   ```
4. **Stripe Webhook (Kiarash):** Register `https://<api-domain>/api/v1/billing/webhook` in Stripe for `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`.
5. **Frontend Deploy (Parsa — `P-6.2`):** Connect `frontend/` on Vercel, set `VITE_API_BASE_URL=https://<api-domain>/api/v1`, `VITE_STRIPE_PUBLISHABLE_KEY`, and `VITE_USE_MOCKS=false`.
6. **Smoke Test (Joint):**
   - `GET https://<api-domain>/api/v1/health` returns `200 OK`
   - Open Vercel URL → Sign up → Redeem `YORK2026` → Toggle checklist → Generate & download Landlord PDF → Verify `/verify/:token`.
