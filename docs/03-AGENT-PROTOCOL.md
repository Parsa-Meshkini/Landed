# 03 — Multi-Agent Conflict-Free Collaboration Protocol

> **MANDATORY READING** for Kiarash's agent, Parsa's Claude, and **every sub-agent** spawned by either developer.

Two developers + multiple AI agents & sub-agents will be editing this repository **at the same time**. Follow these rules strictly so zero work is overwritten and git merges remain clean.

---

## Rule 1: Strict Directory Ownership (Never Cross the Boundary)

| Developer / Track | Exclusive Write Ownership | Read-Only Access |
|-------------------|---------------------------|------------------|
| **Kiarash (Track A — FastAPI Backend & Infra)** | `backend/`, `contracts/`, `.github/`, `docs/status/kiarash.md` | Everything else |
| **Parsa (Track B — React + Vite + TS Frontend)** | `frontend/`, `docs/status/parsa.md` | Everything else |

Because `backend/` (Python) and `frontend/` (TypeScript/Vite) have **completely separate dependency trees, lockfiles, and build pipelines**, Kiarash and Parsa will almost never touch the same file!

### Shared Zones (Require Coordination)
1. **`contracts/openapi.json`** — Contract-First zone.
   - Kiarash generates and commits `contracts/openapi.json` whenever Pydantic schemas or FastAPI routes change (`python -m app.scripts.export_openapi`).
   - If Parsa needs a new field or endpoint shape, Parsa logs a **Contract Request** in `docs/status/parsa.md` under `## Contract Requests for Kiarash`.
   - Never silently break an existing field name or response shape; update `contracts/openapi.json` and note the change in `docs/status/kiarash.md` so Parsa can re-run `npm run gen:api-types`.
2. **`docs/05-TASK-BOARD.md`**
   - **Never** edit `docs/05-TASK-BOARD.md` on a regular feature branch!
   - Update **only** your own status file (`docs/status/kiarash.md` or `docs/status/parsa.md`).
   - `docs/05-TASK-BOARD.md` is updated once per Stage Gate after all Stage tasks are merged.
3. **`e2e/`**
   - Jointly authored in **Stage 6** (`J-6.1`), split by spec file so Kiarash and Parsa don't edit the same `.spec.ts` file simultaneously.

---

## Rule 2: Task Claiming & Status Lifecycle

Every task has a unique ID (e.g., `K-1.1`, `P-2.3`). Valid statuses:

| Status | Meaning |
|--------|---------|
| `TODO` | Not started |
| `IN_PROGRESS` | Actively claimed by a developer/agent (must include Branch + Agent ID) |
| `IN_REVIEW` | PR opened, tests passing, ready for merge |
| `BLOCKED` | Waiting on a dependency (must list exact blocker task ID) |
| `DONE` | Merged to `main` and verified |

### Before Starting ANY Task (Agent Checklist)
1. Run `git fetch origin && git checkout main && git pull --ff-only`.
2. Read **both** `docs/status/kiarash.md` and `docs/status/parsa.md` to check dependencies and handoff notes.
3. Verify `Depends On` task IDs are `DONE` (or that `VITE_USE_MOCKS=true` mode is allowed for Parsa's UI task).
4. Create a feature branch:
   - Kiarash: `kiarash/<task-id>-<short-slug>` (e.g., `kiarash/k-1.1-auth-jwt`)
   - Parsa: `parsa/<task-id>-<short-slug>` (e.g., `parsa/p-1.1-landing-page`)
5. Update your own status file (`docs/status/kiarash.md` or `docs/status/parsa.md`) to set the task to `IN_PROGRESS` with your `Agent` label, `Branch`, and timestamp.

### When Finishing a Task
1. Run track checks locally:
   - **Kiarash (`backend/`):** `ruff check . && pytest` (plus `python -m app.scripts.export_openapi` if routes/schemas changed)
   - **Parsa (`frontend/`):** `npm run lint && npm run typecheck && npm test && npm run build`
2. Update your status file (`IN_REVIEW` → `DONE` upon merge to `main`) and add any new endpoints, env vars, or notes under `Notes / Handoff`.
3. Open a small, focused PR (one task = one PR) targeting `main`.

---

## Rule 3: Sub-Agent Delegation Rules

Both Kiarash and Parsa may spawn sub-agents to parallelize tasks within their own track. To prevent sub-agents from colliding with *each other*:

1. **One Sub-Agent = One Task ID = Disjoint File Set.** Never give two sub-agents the same file to edit in parallel.
   - *Good example (Kiarash):* Sub-agent 1 builds `backend/app/services/checklist_service.py` + `backend/app/api/v1/checklist.py` + `backend/tests/api/test_checklist.py`; Sub-agent 2 builds `backend/app/services/lessons_service.py` + `backend/app/api/v1/lessons.py` + `backend/tests/api/test_lessons.py`.
   - *Good example (Parsa):* Sub-agent 1 builds `frontend/src/components/checklist/*` + `frontend/src/pages/app/ChecklistPage.tsx`; Sub-agent 2 builds `frontend/src/components/learn/*` + `frontend/src/pages/app/LearnPage.tsx`.
2. **Only the Parent Agent edits `docs/status/<dev>.md`** (sub-agents report completion back to the parent agent).
3. **Sub-agents must run tests/linters** for their touched files before returning.

---

## Rule 4: Stage Gate Synchronization

At the end of each Stage (Stage 0 → Stage 6):
1. All `K-<stage>.*` and `P-<stage>.*` tasks are merged to `main`.
2. Both tracks pass CI (`backend` ruff + pytest, `frontend` lint + typecheck + vitest + vite build).
3. One developer updates `docs/05-TASK-BOARD.md` marking the Stage as `PASSED` in a single `chore: stage-<N>-gate` commit on `main`.

---

## Rule 5: Environment Variables & Secrets Hygiene

- **Never commit `.env` or `.env.local`**.
- **Backend (`backend/.env.example` — Kiarash maintains):**
  - `DATABASE_URL` (async PostgreSQL URL, e.g., `postgresql+asyncpg://...`)
  - `JWT_SECRET`, `JWT_ACCESS_EXPIRE_MINUTES`, `JWT_REFRESH_EXPIRE_DAYS`
  - `CORS_ORIGINS` (e.g., `http://localhost:5173`)
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PLUS_PRICE_ID`
  - `FRONTEND_URL` (for Stripe redirect URLs & verification links)
- **Frontend (`frontend/.env.example` — Parsa maintains):**
  - `VITE_API_BASE_URL` (e.g., `http://localhost:8000/api/v1`)
  - `VITE_STRIPE_PUBLISHABLE_KEY`
  - `VITE_USE_MOCKS` (`false` in prod, optional `true` for offline frontend dev)
