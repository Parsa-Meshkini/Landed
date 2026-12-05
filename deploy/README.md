# Deploying Landed (K-6.2)

Both options keep **one public origin**: the SPA and `/api/*` are served from the same domain
(decision D1), so the `SameSite=Lax` refresh cookie works without cross-site CORS.

| | Option A: single host (Docker Compose) | Option B: Render Blueprint |
|---|---|---|
| Files | `docker-compose.prod.yml`, `deploy/web.Dockerfile`, `deploy/Caddyfile.prod` | `render.yaml` |
| HTTPS | Caddy obtains and renews Let's Encrypt certs automatically | Render-managed |
| DB / Redis | containers with volumes (or a managed `DATABASE_URL`) | Render Postgres + Key Value |
| Migrations | `migrate` service runs before `api` on every `up` | `preDeployCommand` |

## Option A: single host (any VM with Docker)

1. Point the DNS `A`/`AAAA` record for your domain at the host, and open ports 80 and 443.
2. On the host:
   ```bash
   git clone https://github.com/Parsa-Meshkini/Landed.git && cd Landed
   cp deploy/env.prod.example .env.prod   # fill in every value (see table below)
   chmod 600 .env.prod
   docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
   ```
3. Run the smoke test (below). Caddy gets the certificate on the first request to the domain.

Update / redeploy: `git pull && docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build`
(the migrations run again automatically and are idempotent).

## Option B: Render

1. Render dashboard → **New → Blueprint** → select the repo. `render.yaml` creates `landed-db`,
   `landed-redis`, `landed-api` and `landed-web`.
2. Fill in the prompted values. `FRONTEND_URL` and `CORS_ORIGINS` are the `landed-web` URL (or your custom domain).
3. If the API service URL is not `https://landed-api.onrender.com`, update the `/api/*` rewrite
   destination in `render.yaml`.
4. The `postgres://` connection string Render provides is converted to `postgresql+asyncpg://` by
   the app (and so are Neon/Supabase URLs with `sslmode=require`).

## Environment variables (API)

| Variable | Required | Notes |
|---|---|---|
| `APP_ENV` | yes | `production` turns on HSTS, Secure cookies and JSON logs, disables `/docs`, and refuses insecure defaults |
| `DATABASE_URL` | yes | any Postgres URL form; normalized to asyncpg |
| `REDIS_URL` | yes | rate limits and refresh-token revocation must be shared across workers |
| `JWT_SECRET` | yes | 32+ characters (`openssl rand -base64 48`); the app refuses to start otherwise |
| `FRONTEND_URL`, `CORS_ORIGINS` | yes | `https://<your-domain>`; used for Stripe redirects, verify links and referral links |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | yes | the demo admin; the password is never overwritten on re-seed |
| `STRIPE_SECRET_KEY`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | for billing | without them, billing endpoints return 503 `BILLING_NOT_CONFIGURED` |
| `WEB_CONCURRENCY` | no | uvicorn workers (default 2) |
| `LOG_LEVEL`, `LOG_FORMAT` | no | `INFO`; `json` by default outside dev/test |

## Stripe

1. Create the product **Landed Plus**: $5.99 CAD, monthly recurring. Copy the price id into `STRIPE_PLUS_PRICE_ID`.
2. Add a webhook endpoint at `https://<domain>/api/v1/billing/webhook` with the events
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`
   and `customer.subscription.deleted`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
3. Enable the Customer Portal (Billing → Customer portal) so `POST /billing/portal` works.

## Smoke test (after every deploy)

```bash
D=https://<domain>
curl -fsS $D/api/v1/health                 # 200 {"status":"ok",...,"database":"ok","redis":"ok"}
curl -fsSI $D/ | grep -i strict-transport  # HSTS present
# Or run the full API journeys (temporarily raise RATE_LIMIT_AUTH_PER_MINUTE, or run from several IPs):
cd backend && E2E_BASE_URL=$D E2E_ADMIN_PASSWORD=... pytest -q --noconftest tests/e2e
```
Then by hand: sign up → redeem `YORK2026` → toggle a checklist item → generate a landlord PDF → open `/verify/<token>` in a private window.

## Operations

- **Logs:** one JSON object per line. Every request has an `X-Request-ID` (also returned to the
  client), so you can grep a user-reported ID across the proxy and API logs.
- **Health:** `/api/v1/health` returns **503** when Postgres or Redis is down, so platform health checks catch it.
- **Backups (Option A):**
  `docker compose -f docker-compose.prod.yml exec -T db pg_dump -U landed -Fc landed > landed-$(date +%F).dump`
  Restore with `pg_restore --clean -d landed`. Managed databases (Render/Neon/Supabase) include point-in-time recovery.
- **Rollback:** redeploy the previous commit. If a migration must be reverted, run
  `docker compose ... run --rm migrate alembic downgrade -1` before starting the older image.
- **CSP:** the policy is report-only for now. Once the frontend is verified in production, change
  `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `deploy/Caddyfile.prod`.
