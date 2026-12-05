# 01 — Product Specification (Landed Web App)

Derived directly from **SB/ENTR 3400 · Marketing Plan · Group 9 (Landed)**.

---

## 1. Vision & Positioning

- **Product Name:** Landed
- **Brand Promise:** *"Land, then build credit."*
- **Positioning Statement:** For newcomers to Canada who arrive with no credit history, Landed is the money and credit starter app that takes you from *"no credit"* to *"credit-ready."* Unlike bank packages or general budgeting apps, it is built around the newcomer journey and is **bank-agnostic**.
- **Core Problem Solved:**
  - 4 in 5 newcomers say it is hard to start a credit history in Canada.
  - 58% of newcomers have paid several months' rent upfront because they had no credit history.
  - Only 12% of newcomers know their credit score affects whether they can rent a home before applying.

---

## 2. Target Users & Personas

### Primary Persona — Aisha (23, International Student / Young Newcomer)
- Landed at Toronto Pearson two weeks before fall term at York University.
- **Goals:** Rent a room, get a phone plan, and obtain a first credit card within one term.
- **Pains:** Landlords demand months of rent upfront; Canadian banking terms (TFSA, RRSP, SIN, credit utilization) and fees are confusing.
- **What Wins Her:** A clear ordered checklist, lessons in her own language, and a credit builder under $10/month (or free 3 months via Campus Pass).

### Secondary Segment — Newcomer Families
- Households setting up a Canadian monthly budget, filing first taxes, and understanding savings accounts (TFSA/RRSP).

### B2B / Partner Segment (Admin & Partner Portal)
- Universities/colleges (starting with York University International Student Office), settlement agencies, banks, telecoms, and landlords.

---

## 3. Core Feature Requirements

### Feature A: Onboarding & Newcomer Profile
- Account registration/login (Email + Password, Google OAuth optional).
- 4-step newcomer onboarding wizard:
  1. Preferred language (`en`, `fa`, `fr`, `zh`, `hi`, `es`) — applies immediately (including RTL for Farsi `fa`).
  2. Status in Canada (`international_student`, `permanent_resident`, `work_permit`, `newcomer_family`, `pre_arrival`).
  3. Arrival timeline (`before_arrival`, `week_1`, `month_1_3`, `month_3_12`, `year_1_plus`) & City (default GTA / Toronto).
  4. Optional Campus Pass code (e.g., `YORK2026`) or Friend Referral code.
- Personalizes the First 90 Days checklist and recommended lessons.

### Feature B: First 90 Days Settlement Checklist *(Free)*
- Organized around the **5 Newcomer Journey Milestones**:
  1. **Before Arrival (Plan):** Gather key documents, research GTA transit & housing, understand SIN & banking basics.
  2. **Week 1 (Land):** Apply for SIN, open a Canadian chequing account, get a Canadian phone plan, enable phone bill reporting.
  3. **Term Start / Month 1 (Learn):** Apply for first secured/student credit card, set up health coverage (OHIP/UHIP), set up PRESTO/transit, complete Credit 101 lesson.
  4. **Apartment Hunt / Month 2 (Rent):** Understand Ontario tenant rights, build rental dossier, generate Landlord Credit Progress Report.
  5. **First Tax Season / Month 3+ (Grow):** Register CRA My Account, file first tax return (T2202/tuition & GST/HST credit), learn TFSA/RRSP basics, refer a friend.
- Interactive checkboxes, progress bar per milestone & overall, "Why this order matters" guidance, estimated time, and links to relevant lessons or vetted partner offers.

### Feature C: Multilingual Short Lessons & Quizzes *(Free)*
- Bite-sized, plain-language lessons (2–3 min read, inspired by *"credit in 30 seconds"*):
  - **Module 1: Canadian Credit Scores** — 300–900 scale, Equifax vs. TransUnion, the 5 score factors, utilization < 30%.
  - **Module 2: Banking & Savings Accounts** — Chequing vs. savings, avoiding monthly fees, TFSA, RRSP, FHSA explained simply.
  - **Module 3: First Canadian Taxes** — SIN privacy, CRA My Account, filing even with $0 income for GST/HST credits, T2202 tuition credits.
  - **Module 4: Renting in Canada (GTA/Ontario)** — Credit checks for landlords, legal deposits (first & last month only in Ontario), avoiding rental scams.
- **Languages supported from Day 1:**
  - English (`en`) — primary
  - Farsi / Persian (`fa`) — full RTL layout support
  - French (`fr`)
  - Simplified Chinese (`zh`)
  - Hindi (`hi`)
  - Spanish (`es`)
- Each lesson has a 3-question quick quiz, completion tracking, and XP/progress indicator.

### Feature D: Credit Builder & Progress Tracker *(Landed Plus — $5.99/mo or Campus Pass)*
- **Phone Bill Reporting Tracker:**
  - User selects Canadian carrier (Rogers, Bell, Telus, Fido, Koodo, Virgin Plus, Freedom, Public Mobile, Chatr), monthly amount, and billing date.
  - Monthly on-time payment check-in / receipt upload (sandboxed bureau reporting simulation with clear partner-reporting transparency badge: *"Simulated Bureau Reporting — Partner Integration Ready for Equifax/TransUnion"*).
- **Starter Secured Credit Line Tracker:**
  - Configurable monthly credit-builder plan ($25–$100/mo savings-backed builder simulation), on-time payment streak counter ("Month 3 of on-time payments reported").
- **Credit Readiness Score & Progress Chart:**
  - Visual timeline showing progression from *"No File"* → *"Thin File"* → *"Building"* → *"Credit-Ready"* over months 1–6+.
  - Clear breakdown of positive factors (on-time streak, reported tradelines, utilization health).

### Feature E: Landlord Credit Progress Report *(Landed Plus)*
- One-click generation of a clean, professional **Landlord Credit Progress Report** summarizing:
  - Newcomer name, verified months of on-time phone bill & credit-builder payments, payment reliability rate (e.g., 100% on-time over 3 months), Landed readiness badge, and verification ID.
- **Two formats:**
  1. Downloadable **PDF** (`GET /api/reports/landlord/[id]/pdf`).
  2. Shareable **public verification link** (`/verify/[token]`) with configurable expiration (7 / 30 days) and revoke button.

### Feature F: Budget Basics & Newcomer Calculators *(Free)*
- Simple monthly newcomer budget planner (Income/Savings vs. Rent, Phone, Groceries, Transit, Utilities, Tuition/Books, Emergency Fund).
- Visual breakdown chart + savings runway indicator.
- **Credit Utilization Calculator** (interactive slider showing impact of balance vs. limit).

### Feature G: Subscriptions, Campus Pass & Referral Rewards
- **Plans:**
  - **Landed Free ($0 forever):** All lessons in all languages, First-90-Days checklist, Budget basics.
  - **Landed Plus ($5.99/mo, cancel anytime):** Credit builder reporting, Phone bill reporting, Landlord Credit Progress Report.
  - **Campus Pass (Free 3 months of Plus):** Activated via school orientation codes (e.g., `YORK2026`, `TMU2026`, `SENECA2026`), tracks partner school attribution, converts to Plus after 90 days.
- **Referral Program ("Give a month, get a month"):**
  - Every user gets a unique referral code & shareable link (`/signup?ref=CODE`).
  - Tracks referred sign-ups and awards 1 free month of Plus credit when a referred friend activates.

### Feature H: Vetted Partner Offers & B2B KPI Dashboard
- **Partner Marketplace (Bank-Agnostic):**
  - Curated newcomer offers across 3 categories: **Banks**, **Telecoms**, **Landlords/Housing**.
  - Clear *"Sponsored Partner"* disclosure badge; click-through & referral attribution logging (`/api/partners/[id]/click`).
- **Admin / Team KPI Dashboard (`/admin`):**
  - Tracks Group 9's exact Year-1 SMART KPIs:
    - Total Sign-ups (Target: 5,000)
    - Free → Plus Conversion Rate (Target: 10%)
    - Day-90 Active Retention (Target: 40%)
    - Active Campus & Settlement Partners (Target: 5)
    - Referral & Campus Pass redemption breakdown + partner click counts.

### Feature I: Trust, Privacy & PIPEDA Compliance
- **Zero-SIN-Storage Rule:** Landed **never** collects or stores a user's actual Social Insurance Number (SIN). Checklist items explain *how* to get a SIN at Service Canada without ever asking for the number.
- **Privacy Center (`/settings/privacy`):**
  - Consent preferences (analytics, partner offers, email reminders).
  - One-click **Export My Data (JSON)** and **Delete My Account** (PIPEDA right of access & erasure).
  - Transparent disclosure of credit-reporting partner architecture.

---

## 4. Non-Functional Requirements

- **Web-First, Mobile-Responsive:** Must feel great on mobile browsers (375px) as well as desktop (1280px+), since newcomers access via campus booths, WhatsApp links, and phones.
- **Accessible & RTL-Ready:** WCAG 2.1 AA contrast, keyboard navigation, automatic `dir="rtl"` when Farsi (`fa`) is selected.
- **Performance:** Lighthouse Performance ≥ 90 on landing page; API p95 response < 300ms.
- **Security:** Password hashing (bcrypt/argon2), HTTP-only secure session cookies, Zod input validation on every API route, CSRF protection, rate limiting on auth & code redemption endpoints, no secrets committed to git.
