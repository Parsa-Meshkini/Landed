<div align="center">

# Landed.

**Land, then build credit.**

Money and credit basics for newcomers to Canada, in the order you need them.

[![CI](https://github.com/Parsa-Meshkini/Landed/actions/workflows/ci.yml/badge.svg)](https://github.com/Parsa-Meshkini/Landed/actions/workflows/ci.yml)
[![E2E](https://github.com/Parsa-Meshkini/Landed/actions/workflows/e2e.yml/badge.svg)](https://github.com/Parsa-Meshkini/Landed/actions/workflows/e2e.yml)
[![Live](https://img.shields.io/badge/live-landed.parsameshkini.com-0f172a)](https://landed.parsameshkini.com)
![License: Proprietary](https://img.shields.io/badge/license-proprietary-lightgrey)

[**Try it live**](https://landed.parsameshkini.com) · [Watch the demo](#demo) · [Run it locally](#quick-start) · [Docs](./docs/README.md)

</div>

---

## Demo

<a href="./docs/media/landed-demo.mp4">
  <img src="./docs/media/landed-demo.gif" alt="Landed walkthrough: sign up, onboarding, dashboard, the 90-day checklist, a lesson and quiz, the budget, switching to Farsi, and pricing" width="100%">
</a>

<p align="center"><sub>Sign up, onboarding, dashboard, checklist, a lesson and quiz, budget, Farsi (right to left) and pricing.
Shown at 2x speed; <a href="./docs/media/landed-demo.mp4">watch the full-quality video (1 min)</a>.</sub></p>

---

## Why Landed

Newcomers arrive with skills and savings but **no Canadian credit history**, and the first months decide a lot:
which bank account, which phone plan, how to rent without a credit score. Landed puts the right steps in order
and helps build a record landlords can trust, from week one and without tying you to a bank.

## What it does

| | Feature | Plan |
|---|---|---|
| ✅ | **First 90 Days checklist.** Ordered steps across five milestones (before arrival, week one, term start, apartment hunt, first tax season), each with why it comes when it does | Free |
| 📚 | **Short lessons with quizzes.** Credit scores, banking, TFSA/RRSP, first taxes and renting, each a few minutes with a 3-question check | Free |
| 💸 | **Budget basics.** Income and expenses by month, where your money goes, and a savings runway | Free |
| 📈 | **Credit builder.** Track phone bill and starter credit line payments, on-time streaks and a credit readiness stage | Plus |
| 🏠 | **Landlord Credit Progress Report.** A PDF with a public verification link (`/verify/:token`) that landlords can check | Plus |
| 🎓 | **Campus Pass.** One code for a school or settlement organization; every member gets 90 days of Plus | Organizations |

Also included: referral rewards (give a month, get a month), vetted bank-agnostic partner offers, an admin KPI
dashboard and a privacy center. Landed **never asks for or stores your SIN**, and nothing is reported to credit
bureaus yet; the credit tools track your progress.

**Six languages**, switchable anywhere: English, فارسی (full right-to-left layout), Français, 简体中文, हिन्दी and Español.
Prices, dates and numbers follow each language's own format.

### Pricing

| Landed Free | Landed Plus | Campus Pass |
|---|---|---|
| **CA$0** forever | **CA$5.99** per month, cancel anytime | **CA$100** per month for a whole organization |

---

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, shadcn/ui, React Router, TanStack Query, react-i18next (LTR + RTL), Recharts, Vitest |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (async), Alembic, PostgreSQL, Redis, Stripe, ReportLab, pytest |
| **Contract** | OpenAPI 3.1 exported from FastAPI ([`contracts/openapi.json`](./contracts/openapi.json)) and turned into TypeScript types, so the two sides can't drift |
| **Infra** | Docker Compose, Caddy (HTTPS and a single origin for the app and `/api`), GitHub Actions for CI, end-to-end tests and deploys |

```text
Browser ──► Caddy ──┬──► /api/*  FastAPI ──► PostgreSQL
                    │                └────► Redis (rate limits, token revocation)
                    └──► /       React app (Vite)
```

One public origin serves both the app and the API, so the refresh-token cookie stays `SameSite=Lax` without cross-site CORS.

---

## Quick start

### With Docker (recommended)

```bash
git clone https://github.com/Parsa-Meshkini/Landed.git && cd Landed
cp .env.example .env
docker compose up --build
```

Open **http://localhost:8088**. The stack runs Postgres, Redis, migrations and seed data, the API and the app behind Caddy.
Add `--profile stripe` to forward Stripe test webhooks to the API (needs the `STRIPE_*` values in `.env`),
and run the backend tests inside the stack with `docker compose exec api pytest -q`.

#### Stripe test mode

For a hands-on demo of the Plus upgrade flow, fill in the four Stripe variables from
[`.env.example`](./.env.example) before you build:

| Variable | Where to get it |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys (Secret key, **test mode**) |
| `STRIPE_WEBHOOK_SECRET` | Run `stripe listen --print-secret` (after installing the [Stripe CLI](https://stripe.com/docs/stripe-cli)); copy the signing secret it prints (`whsec_…`) |
| `STRIPE_PLUS_PRICE_ID` | Stripe Dashboard → Products → **Landed Plus** ($5.99/mo) → copy the price ID (e.g. `price_xxx`) |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe Dashboard → Developers → API keys (Publishable key, **test mode**) |

Then run the full stack with Stripe forwarding:

```bash
docker compose --profile stripe up --build
```

The Stripe container injects `STRIPE_API_KEY` from the secret key and proxies test webhooks to the API.

To test the Plus upgrade locally, use Stripe's test card number:

> **4242 4242 4242 4242** — any future expiry date and any 3-digit CVC

This simulates a successful card payment and subscription creation without charging real money.

### Without Docker

<details>
<summary>Backend and frontend separately</summary>

```bash
# Backend (FastAPI)
cd backend
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # set DATABASE_URL, JWT_SECRET, STRIPE_SECRET_KEY
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```

API docs at `http://localhost:8000/docs`, health check at `http://localhost:8000/api/v1/health`.

```bash
# Frontend (React + Vite)
cd frontend
npm install
cp .env.example .env.local        # VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev                       # http://localhost:5173
```

Regenerate the TypeScript API types after changing the backend:

```bash
cd backend && python -m app.scripts.export_openapi
cd ../frontend && npm run gen:api-types
```

</details>

### Tests

```bash
cd backend && pytest              # API, services and migrations
cd frontend && npm test           # components, pages and i18n
```

Every pull request runs lint, type checks, both test suites, an OpenAPI contract check and a full-stack Docker
run with the API journeys in `backend/tests/e2e/` and the Chromium journey in `e2e/`.

To run the browser test locally, start the Compose stack with a fresh test database and seed data.
The test creates a disposable account and uses a seeded Campus Pass. Use Node 22.

```bash
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

The default target is `http://localhost:8088`. Set `BASE_URL` to use a different test proxy.
Run `npx playwright show-report` to inspect the result.

---

## Deployment

Merging to `main` deploys to [landed.parsameshkini.com](https://landed.parsameshkini.com). Production runs the same
Docker Compose stack with Caddy handling HTTPS; a Render Blueprint ([`render.yaml`](./render.yaml)) is included as
an alternative. Required settings and the deploy steps are in [`deploy/README.md`](./deploy/README.md).
In production the API refuses to start with the default secrets.

---

## Documentation

| | |
|---|---|
| [Product spec](./docs/01-PRODUCT-SPEC.md) | Requirements from the Group 9 marketing plan |
| [Architecture](./docs/02-ARCHITECTURE.md) | System design, database schema and API endpoints |
| [Agent protocol](./docs/03-AGENT-PROTOCOL.md) | How the team and its AI coding agents work in parallel without conflicts |
| [Stages and tasks](./docs/04-STAGES-AND-TASKS.md) · [Task board](./docs/05-TASK-BOARD.md) | Roadmap and stage gates |
| [Testing and deployment](./docs/06-TESTING-AND-DEPLOYMENT.md) | Test strategy, QA and release playbook |

## Team

Built by **Kiarash Bashokian** (backend) and **Parsa Meshkini** (frontend) as a Group 9 project for ENTR 3400.

## Contributing, security and license

- Contributions: [`CONTRIBUTING.md`](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md)
- Security issues: report privately as described in [`SECURITY.md`](./SECURITY.md)
- License: proprietary, all rights reserved. See [`LICENSE`](./LICENSE).
