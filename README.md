# MASTER_API

Production-hardened API intelligence platform for provider discovery, verified catalogue browsing, policy-gated direct execution, capability-based intelligent routing with automatic fallback, PostgreSQL-backed circuit breakers, and usage analytics.

---

## 1. System Architecture

MASTER_API separates the web dashboard, API gateway/backend, and relational storage cleanly:

- **Frontend (`/`):** Next.js 15 (App Router, React, TypeScript, Tailwind CSS) serving the developer dashboard, playground, analytics, and documentation with strict browser security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) and `poweredByHeader: false`.
- **Backend (`/backend`):** Express + TypeScript API gateway handling cookie/CSRF session auth, HMAC-SHA256 `ma_live_` API-key verification, capability routing, SSRF-guarded upstream execution, structured JSON logging, rate limiting, and health probes.
- **Database (`PostgreSQL 16+` via Prisma):** Persists users, projects, hashed refresh/reset tokens, hashed API keys, catalogue & discovery metadata, direct executions (`ApiExecution`), routing history (`RoutingExecution`, `RoutingAttempt`), and cross-instance circuit breaker state (`ProviderCircuitBreaker`).

---

## 2. Development Setup

### Prerequisites
- **Node.js** `20+` and **npm** `10+`
- **PostgreSQL 16+** (Docker Desktop + Docker Compose v2 recommended)

### Start Local Database & Run Seeded Stack

```bash
# 1. Copy local env templates (never commit .env files)
cp .env.example .env
cp backend/.env.example backend/.env

# 2. Start PostgreSQL 16 (bound to 127.0.0.1:5432)
docker compose up -d

# 3. Validate schema, generate Prisma Client, deploy migrations, and seed catalogue
npm --prefix backend run prisma:validate
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate:deploy
npm --prefix backend run prisma:seed

# 4. Run development servers
npm --prefix backend run dev
npm run dev
```

For real PostgreSQL integration testing (`npm --prefix backend run test:pg`), create and provision the isolated `master_api_test` database:

```bash
docker exec master_api_postgres psql -U postgres -d master_api -c "CREATE DATABASE master_api_test;"
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/master_api_test?schema=public" npm --prefix backend run prisma:migrate:deploy
```

---

## 3. Production Architecture & Deployment Configuration

Frontend, backend, and managed/containerized PostgreSQL are independently deployable:

- **Backend image:** `backend/Dockerfile` (multi-stage Node 22 Alpine build, non-root user `masterapi`, `HEALTHCHECK` polling `/api/v1/health/live`, starts via `node dist/server.js`).
- **Frontend image:** `Dockerfile` (multi-stage Node 22 Alpine build, builds `.next`, non-root user `masterapi`, starts via `npm run start`).
- **Self-hosted reference stack:** `docker-compose.prod.yml` orchestrates internal-only PostgreSQL + backend + frontend services.

### Production Prerequisites
- Set `NODE_ENV=production` on the backend.
- Generate distinct 64-char random secrets (`openssl rand -hex 32`) for `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_SECRET`, `API_KEY_HMAC_SECRET`, and `PASSWORD_RESET_SECRET`.
- Configure `CORS_ORIGIN` with exact `https://` frontend origin(s) (`localhost` and `*` are rejected in production).
- Set `TRUST_PROXY=1` when deployed behind a reverse proxy / load balancer so client IPs and rate limits work accurately.
- Configure HTTPS termination and set `COOKIE_SECURE=true` (`COOKIE_SAME_SITE=none` when frontend and backend live on separate top-level domains/subdomains; set `COOKIE_DOMAIN` if sharing a parent domain).
- Never run `prisma migrate reset` or `prisma db push` against production databases; apply versioned migrations strictly with `npm --prefix backend run prisma:migrate:deploy`.

---

## 4. Environment Variables

Templates containing placeholders only (no real credentials):
- Development: `.env.example`, `backend/.env.example`
- Production: `.env.production.example`, `backend/.env.production.example`

Key backend variables validated at startup by `backend/src/config/env.ts`:

| Variable | Description |
|----------|-------------|
| `NODE_ENV` | `development`, `test`, or `production` (enables strict production guards) |
| `PORT` / `HOST` | Bind address and port (`0.0.0.0:4000`) |
| `TRUST_PROXY` | Proxy hop count (`0` local, `1` behind TLS reverse proxy) |
| `CORS_ORIGIN` | Allowed frontend origin(s); HTTPS-only in production |
| `DATABASE_URL` | PostgreSQL URI (`?sslmode=require&connection_limit=20` recommended in prod) |
| `DATABASE_TEST_URL` | Isolated PostgreSQL URI for `npm --prefix backend run test:pg` |
| `JWT_ACCESS_SECRET` / `REFRESH_TOKEN_SECRET` / `API_KEY_HMAC_SECRET` / `PASSWORD_RESET_SECRET` | Distinct 32+ char secrets (placeholders rejected in production) |
| `COOKIE_SECURE` / `COOKIE_SAME_SITE` / `COOKIE_DOMAIN` | Auth & CSRF cookie flags (`HttpOnly` on session tokens) |
| `RATE_LIMIT_STORE` / `REDIS_URL` | `memory` (single instance) or `redis` (required `REDIS_URL` before multi-replica rollout) |
| `LOG_LEVEL` | `debug`, `info`, `warn`, or `error` |
| `SHUTDOWN_TIMEOUT_MS` | Max graceful close wait before forced exit (default `10000`) |
| `EXECUTION_DEFAULT_TIMEOUT_MS` / `EXECUTION_MAX_RESPONSE_BYTES` | Upstream safety timeout (`8000ms`) and body size cap (`1MB`) |

---

## 5. Build Commands & Production Startup

```bash
# Backend build & start
npm --prefix backend install
npm --prefix backend run prisma:generate
npm --prefix backend run build
npm --prefix backend start

# Frontend build & start
npm install
npm run build
npm run start
```

Graceful shutdown handles `SIGINT`, `SIGTERM`, and uncaught exceptions: closes the HTTP listener, closes idle keep-alive connections, disconnects Prisma cleanly, and enforces `SHUTDOWN_TIMEOUT_MS`.

---

## 6. Health, Readiness, Logging & Rate Limiting

### Health Endpoints
| Endpoint | Purpose | Dependency Check |
|----------|---------|------------------|
| `GET /healthz`, `GET /api/v1/health/live` | Process liveness | None — returns `200` if process responds (never fails on external API outages) |
| `GET /api/v1/health` | Service status summary | None — returns version, environment, uptime |
| `GET /api/v1/health/ready`, `GET /api/v1/health/database` | Traffic readiness | Executes `SELECT 1` on PostgreSQL; returns `200 ready` or sanitized `503 DATABASE_UNAVAILABLE` |

### Logging & Correlation
- Middleware assigns or validates `X-Request-Id` on every request and returns it in `X-Request-Id` response headers.
- `backend/src/utils/logger.ts` emits structured JSON (`timestamp`, `level`, `event`, `requestId`, `method`, `route`, `statusCode`, `durationMs`, `userId`, `projectId`) and automatically redacts secret keys (`password`, `token`, `secret`, `authorization`, `cookie`, `apiKey`, `rawKey`, `keyHash`), `ma_live_...` keys, Bearer headers, and DB credentials in URIs.

### Rate Limiting
- Configurable limiters for authentication, password reset, API key mutations, discovery reads, baseline API calls, and API gateway execution/routing (`429 TOO_MANY_REQUESTS` + `Retry-After` header).
- Authenticated gateway requests (`/api/v1/execute/*`, `/api/v1/route`) rate-limit by verified `apiKeyId` so callers do not share IP buckets unintentionally.
- Intelligent routing fallback counts key quota **once per logical routed request** while still protecting individual upstream providers per provider bucket.
- **Note:** Built-in limits currently use in-memory stores per Node process (`RATE_LIMIT_STORE=memory`); configure an external Redis store before scaling to multiple active backend replicas.

---

## 7. Backup & Restore Procedure (PostgreSQL)

Runboard commands for scheduled maintenance or manual snapshots before upgrades (no automated backup scheduler is bundled locally):

```bash
# 1. Logical compressed backup (`pg_dump`)
docker exec master_api_postgres pg_dump -U postgres -d master_api -Fc -f /tmp/master_api_backup.dump
docker cp master_api_postgres:/tmp/master_api_backup.dump ./master_api_backup.dump

# 2. Verify archive integrity (list table of contents without restoring)
pg_restore --list ./master_api_backup.dump

# 3. Restore into a fresh verification database before overwriting production
createdb master_api_restore_check
pg_restore --no-owner --no-privileges -d master_api_restore_check ./master_api_backup.dump
```

Always encrypt backups at rest outside the repository directory and test restores against a staging database prior to schema migrations.

---

## 8. Test Suites

```bash
# Mocked unit, gateway & security tests (no live PostgreSQL required)
npm --prefix backend test

# Real PostgreSQL persistence & concurrency suite (requires healthy PG + master_api_test)
npm --prefix backend run test:pg

# Backend & frontend typecheck + frontend unit tests
npm --prefix backend run typecheck
npm run typecheck
node --import ./backend/node_modules/tsx/dist/loader.mjs --test tests/apiClient.test.mjs
```

---

## 9. Known Limitations

- **Password-reset email delivery:** Token creation/rotation and hashing are persisted cleanly, and `/auth/forgot-password` accurately reports `emailDeliveryConfigured: false`; no external SMTP/transactional email provider is active until configured by the operator.
- **Single-instance HTTP rate-limit store:** `RATE_LIMIT_STORE=memory` operates per process; multi-replica production deployments require attaching a shared Redis store adapter (`REDIS_URL`).
- **Paid upstream providers:** External keyed/paid providers (`OpenWeatherMap`, `OpenAI`, `GitHub`, `Resend`) remain disabled/unconfigured until you populate server-side API credentials in `.env`.
