# Landed API (`backend/`)

FastAPI · SQLAlchemy 2.0 (async) · Alembic · PostgreSQL · Pydantic v2. Owner: Kiarash (Track A).

## Quick start

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # set DATABASE_URL etc.

# Local Postgres (optional, via Docker)
docker run -d --name landed-pg -e POSTGRES_USER=landed -e POSTGRES_PASSWORD=landed \
  -e POSTGRES_DB=landed -p 5432:5432 postgres:16-alpine

alembic upgrade head            # create the 15 tables
python -m app.db.seed           # idempotent demo content + admin user
uvicorn app.main:app --reload   # http://localhost:8000/api/v1/health · docs at /docs
```

## Checks (run before every PR)

```bash
ruff check . && pytest
python -m app.scripts.export_openapi          # regenerate ../contracts/openapi.json
python -m app.db.seed --export-i18n --only-i18n   # regenerate ../contracts/i18n/content.en.json
```

## Conventions

- **Errors:** always `{"detail": {"code": "ERROR_CODE", "message": "..."}}` — raise `app.core.errors.AppError`.
- **Contract-first:** every planned endpoint exists in `app/api/v1/planned.py` with its final
  request/response schema and returns `501 NOT_IMPLEMENTED`. When a task implements an endpoint,
  delete its stub there, add the real router in `app/api/v1/router.py`, and re-export the contract.
- **Content i18n:** DB rows store translation *keys*; English source text lives in
  `app/db/seed_data.py` and is exported to `contracts/i18n/content.en.json`.
- **Zero SIN storage:** no column or schema field may hold a Social Insurance Number (enforced by a test).
- Tests run on in-memory SQLite; migrations + seed are verified on PostgreSQL in CI.
