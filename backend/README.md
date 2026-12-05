# Landed API (`backend/`)

FastAPI · SQLAlchemy 2.0 (async) · Alembic · PostgreSQL · Pydantic v2. Owner: Kiarash (Track A).

## Quick start (Docker, recommended)

From the repo root:

```bash
cp .env.example .env              # optional: all values have dev defaults
docker compose up --build         # → http://localhost:8080  (proxy: /api → API, / → frontend)
```

| Service | What | Host port |
|---|---|---|
| `proxy` | Caddy same-origin entrypoint (decision D1): `/api/*`, `/docs` → API, everything else → frontend | `8080` (`PROXY_PORT`) |
| `api` | FastAPI with `--reload`, `./backend` mounted | `8000` (`API_PORT`) |
| `migrate` | one-shot `alembic upgrade head` + idempotent seed, runs before `api` | — |
| `db` | PostgreSQL 16 (volume `pgdata`) | `5432` (`POSTGRES_PORT`) |
| `redis` | Redis 7: rate limits and refresh-token revocation | `6379` (`REDIS_PORT`) |
| `frontend` | Vite dev server for `./frontend` (idles until `frontend/package.json` exists) | via proxy only |
| `stripe` *(profile)* | `docker compose --profile stripe up`: forwards Stripe test webhooks | — |
| `adminer` *(profile)* | `docker compose --profile tools up`: DB UI | `8081` |

Useful commands:

```bash
docker compose exec api pytest -q                       # tests inside the container
docker compose exec api python -m app.scripts.export_openapi
docker compose run --rm migrate                         # re-run migrations + seed
docker compose down -v                                  # stop and wipe volumes
```

**Always open the app through the proxy (`:8080`), not Vite directly**, so the browser sees one origin and the `SameSite=Lax` refresh cookie is sent. Production uses the same pattern (one domain that routes `/api/*` to the API, through Caddy or a Vercel rewrite).

## Quick start (without Docker)

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install --require-hashes -r requirements.lock
cp .env.example .env            # set DATABASE_URL etc.

# Local Postgres (optional, via Docker)
docker run -d --name landed-pg -e POSTGRES_USER=landed -e POSTGRES_PASSWORD=landed \
  -e POSTGRES_DB=landed -p 5432:5432 postgres:16-alpine

alembic upgrade head            # create the 15 tables (+ later migrations)
python -m app.db.seed           # idempotent demo content + admin user
uvicorn app.main:app --reload   # http://localhost:8000/api/v1/health · docs at /docs
```

## Checks (run before every PR)

```bash
ruff check . && pytest
python -m app.scripts.export_openapi          # regenerate ../contracts/openapi.json
python -m app.db.seed --export-i18n --only-i18n   # regenerate ../contracts/i18n/content.en.json
```

## Dependencies

`requirements.txt` lists direct dependencies as version ranges; `requirements.lock` pins every
package (including transitive ones) to an exact version with hashes, and is what Docker and CI
install. After editing `requirements.txt`:

```bash
pip install pip-tools
pip-compile --strip-extras --generate-hashes --allow-unsafe -o requirements.lock requirements.txt
```

## Conventions

- **Errors:** always `{"detail": {"code": "ERROR_CODE", "message": "..."}}` — raise `app.core.errors.AppError`.
- **Contract-first:** Pydantic schemas in `app/schemas/` are the source of truth. After any route or schema
  change, run `python -m app.scripts.export_openapi` and commit `contracts/openapi.json` (CI fails if it's stale),
  then note the change in `docs/status/kiarash.md` so the frontend re-runs `npm run gen:api-types`.
- **Auth in routers:** use `CurrentUser`, `PlusUser` (403 `PLUS_REQUIRED`) or `AdminUser` (403 `FORBIDDEN`) from
  `app.api.deps`, and always scope queries by `user.id` (no IDOR).
- **Content i18n:** DB rows store translation *keys*; English source text lives in
  `app/db/seed_data.py` and is exported to `contracts/i18n/content.en.json`.
- **Zero SIN storage:** no column or schema field may hold a Social Insurance Number (enforced by a test).
- Tests run on in-memory SQLite; migrations + seed are verified on PostgreSQL in CI.
