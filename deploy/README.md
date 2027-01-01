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

## Option C: shared home server behind nginx, auto-deployed from GitHub Actions

Used for `https://landed.parsameshkini.com`. The host already runs nginx on :80/:443 (other sites),
so Caddy does not get public ports: `docker-compose.server.yml` binds the `web` container to
`127.0.0.1:3101` over plain HTTP, and host nginx terminates TLS (certbot) and proxies to it.

```
browser ─TLS─▶ host nginx :443 ─▶ 127.0.0.1:3101 (Caddy: SPA + /api/* proxy) ─▶ api:8000 ─▶ db, redis
```

**One-time server setup** (done once; the workflow handles every later deploy):

1. DNS: `A landed.parsameshkini.com → <server public IP>`.
2. `git clone https://github.com/Parsa-Meshkini/Landed.git ~/Landed && cd ~/Landed`
3. `cp deploy/env.prod.example .env.prod && chmod 600 .env.prod`, then fill it in
   (`DOMAIN=landed.parsameshkini.com`; generate secrets with `openssl rand -base64 48`).
4. Install the nginx vhost and certificate: see the header of `deploy/nginx/landed.parsameshkini.com.conf`.
5. First start: `sudo docker compose -f docker-compose.prod.yml -f docker-compose.server.yml --env-file .env.prod up -d --build`
6. Sudoers: the deploy user needs NOPASSWD for docker, `nginx -t` and `systemctl reload nginx`.

**CI/CD** (`.github/workflows/deploy.yml`): when the **CI** workflow succeeds on a push to `main`
(or on manual *Run workflow*), the runner joins Tailscale, SSHes to the server, checks out the exact
commit CI tested, runs `docker compose ... up -d --build` (migrations run automatically), reloads nginx
and fails the job unless `https://landed.parsameshkini.com/api/v1/health` returns 200.
Secrets: `TS_AUTHKEY`, `DEPLOY_USER`, `SSH_PRIVATE_KEY`. Rollback: revert on `main` (CI then redeploys),
or run the workflow manually, or `git checkout <sha>` and re-run the compose command on the server.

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
| `DATABASE_URL` | yes | any Postgres URL form; normalized to asyncpg. The example passwords (`landed`, `postgres`, `password`) are refused in production |
| `REDIS_URL` | yes | rate limits and refresh-token revocation must be shared across workers |
| `JWT_SECRET` | yes | 32+ random characters (`openssl rand -base64 48`). The app refuses to start with a shorter one or a placeholder such as the `.env.example` value (anything containing `change-me`, `dev-only`, `insecure`, `example`, ...) |
| `FRONTEND_URL`, `CORS_ORIGINS` | yes | `https://<your-domain>`; used for Stripe redirects, verify links and referral links |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | yes | the demo admin; the password is never overwritten on re-seed, and a placeholder like `change-me-admin` is refused |
| `STRIPE_SECRET_KEY`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | for billing | without them, billing endpoints return 503 `BILLING_NOT_CONFIGURED` |
| `EMAIL_BACKEND`, `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | for password reset | set `EMAIL_BACKEND=smtp` and a sender on a verified domain; with the default `log`, production sends nothing |
| `ALERT_EMAIL` | recommended | maintainer address warned when Stripe won't cancel a deleted account's subscription; needs `EMAIL_BACKEND=smtp` |
| `WEB_CONCURRENCY` | no | uvicorn workers (default 2) |
| `LOG_LEVEL`, `LOG_FORMAT` | no | `INFO`; `json` by default outside dev/test |

## Stripe

1. Create the product **Landed Plus**: $5.99 CAD, monthly recurring. Copy the price id into `STRIPE_PLUS_PRICE_ID`.
2. Add a webhook endpoint at `https://<domain>/api/v1/billing/webhook` with the events
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`
   and `customer.subscription.deleted`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
3. Enable the Customer Portal (Billing → Customer portal) so `POST /billing/portal` works.

**Deleted accounts.** Deleting an account cancels its subscription. If Stripe can't confirm, the cancellation
stays in the `stripe_cancellations` table and the API retries it (after 5 minutes, then less often, at most
6 hours apart). From the third failure it logs an error with the subscription id and emails `ALERT_EMAIL`:
cancel that subscription in the Stripe dashboard. The row disappears once Stripe shows it as ended.

## Visitor stats (Umami)

Landed counts anonymous visits to the **public pages only** (`/`, `/pricing`, `/signup`, `/login`) with a
self-hosted [Umami](https://umami.is): no cookies, no user ids, nothing from inside the signed-in app,
Do Not Track respected. Query strings and secret links such as `/verify/<token>` never leave the browser
(`frontend/src/lib/analytics.ts`). The tracker script and its endpoint are proxied through the main site
at `/u/script.js` and `/u/api/send`, so no CSP change is needed and it is a first-party request.

**Set up (once):**

1. Add to `.env.prod` on the server: `COMPOSE_PROFILES=analytics`, `UMAMI_DB_PASSWORD` and `UMAMI_APP_SECRET`
   (see `env.prod.example`; use `openssl rand -hex`, the password goes inside a URL). Umami is a Compose
   profile, so without `COMPOSE_PROFILES=analytics` it simply does not start and the app deploys as before.
2. DNS `A analytics.parsameshkini.com -> <server IP>`, then install `deploy/nginx/analytics.parsameshkini.com.conf`
   (the commands are in its header). Umami listens on `127.0.0.1:3102` only.
3. Deploy, open `https://analytics.parsameshkini.com`, sign in with **admin / umami** and **change the password
   immediately**.
4. *Settings → Websites → Add website* (name `Landed`, domain `landed.parsameshkini.com`), copy the website id.
5. Put it in `.env.prod` as `VITE_UMAMI_WEBSITE_ID=<id>` and redeploy (it is baked into the web build).

Without `VITE_UMAMI_WEBSITE_ID` nothing is loaded or sent. On Option A (no nginx) Umami has no published port:
add `ports: ["127.0.0.1:3102:3000"]` to the `umami` service (the Option C overlay already does) and reach it
with `ssh -L 3102:localhost:3102 <host>`. Not covered on Render (Option B).

## Smoke test (after every deploy)

```bash
D=https://<domain>
curl -fsS $D/api/v1/health                 # 200 {"status":"ok",...,"database":"ok","redis":"ok"}
curl -fsSI $D/ | grep -i strict-transport  # HSTS present
# Or run the full API journeys (temporarily raise RATE_LIMIT_AUTH_PER_MINUTE, or run from several IPs):
cd backend && E2E_BASE_URL=$D E2E_ADMIN_PASSWORD=... pytest -q --noconftest tests/e2e
```
Then by hand: sign up → redeem `YORKU-K7QM-P4XD` → toggle a checklist item → generate a landlord PDF → open `/verify/<token>` in a private window.

## Operations

- **Logs:** one JSON object per line. Every request has an `X-Request-ID` (also returned to the
  client), so you can grep a user-reported ID across the proxy and API logs.
- **Health:** `/api/v1/health` returns **503** when Postgres or Redis is down, so platform health checks catch it.
- **Backups (Option A):**
  `docker compose -f docker-compose.prod.yml exec -T db pg_dump -U landed -Fc landed > landed-$(date +%F).dump`
  Restore with `pg_restore --clean -d landed`. Managed databases (Render/Neon/Supabase) include point-in-time recovery.
- **Rollback:** redeploy the previous commit. If a migration must be reverted, run
  `docker compose ... run --rm migrate alembic downgrade -1` before starting the older image.
- **CSP:** production Caddy sends an enforcing `Content-Security-Policy` (Maps/Places Google hosts
  allowed; Umami stays same-origin via `/u`). If a deploy breaks a third-party script, check the
  browser console for violations before widening the policy.
