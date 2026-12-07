# MASTER_API

Intelligent API Platform for provider discovery, verified catalogue exploration, direct & policy-gated execution, capability-based routing with automatic fallback, persistent PostgreSQL circuit breakers, and usage analytics.

---

## Prerequisites

- **Node.js** `20+` and **npm** `10+`
- **PostgreSQL 16+** (recommended via **Docker Desktop** + **Docker Compose v2**, or a local PostgreSQL 16 installation)

---

## 1. Environment Configuration

Environment files are ignored by Git (`.gitignore`). **Never commit `.env` files, database passwords, or cryptographic keys.**

1. **Frontend environment (root `.env`):**
   ```bash
   cp .env.example .env
   ```
   Defaults to:
   ```env
   NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
   ```

2. **Backend environment (`backend/.env`):**
   ```bash
   cp backend/.env.example backend/.env
   ```
   Configure:
   - `DATABASE_URL` — Development PostgreSQL connection string (e.g., `postgresql://<user>:<password>@localhost:5432/master_api?schema=public`)
   - `DATABASE_TEST_URL` — Separate database for real PostgreSQL integration tests (e.g., `postgresql://<user>:<password>@localhost:5432/master_api_test?schema=public`)
   - Strong 32+ character random values for `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_SECRET`, `API_KEY_HMAC_SECRET`, and `PASSWORD_RESET_SECRET`
   - Optional external API credentials (`OPENWEATHER_API_KEY`, `OPENAI_API_KEY`, `GITHUB_API_TOKEN`, `RESEND_API_KEY`) — kept strictly server-side

The backend validates all required environment variables at startup in `backend/src/config/env.ts` and refuses to boot with missing or malformed secrets.

---

## 2. Database Startup (Docker Compose)

A development-only `docker-compose.yml` is provided at the repository root. It binds PostgreSQL exclusively to `127.0.0.1` (`5432`), persists data in the named volume `master_api_postgres_data`, and includes a `pg_isready` health check.

```bash
# Start local PostgreSQL container
docker compose up -d

# Check container health
docker compose ps
```

Optional overrides (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`) can be passed via environment variables without editing `docker-compose.yml`.

Create the dedicated integration test database if it does not yet exist:

```bash
docker exec master_api_postgres psql -U postgres -d master_api -c "CREATE DATABASE master_api_test;"
```

---

## 3. Safe Database Migrations

Always use tracked Prisma migrations rather than `prisma db push` or destructive resets (`prisma migrate reset`) on shared or persistent databases:

```bash
# 1. Validate schema
npm --prefix backend run prisma:validate

# 2. Generate Prisma Client
npm --prefix backend run prisma:generate

# 3. Inspect migration state (from inside backend/)
cd backend && npx prisma migrate status && cd ..

# 4. Apply pending migrations safely
npm --prefix backend run prisma:migrate:deploy
```

To also provision `master_api_test` before running real database integration tests:

```bash
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/master_api_test?schema=public" npm --prefix backend run prisma:migrate:deploy
```

---

## 4. Database Seeding

Run the idempotent seed script to populate initial categories (`8`), verified providers (`13`), catalogue entries (`15`), and discovery sources (`4`):

```bash
npm --prefix backend run prisma:seed
```

Re-running `prisma:seed` uses `upsert` and will not create duplicate categories, providers, catalogue entries, or discovery sources.

---

## 5. Running Backend & Frontend

### Backend (`http://localhost:4000/api/v1`)

```bash
# Install dependencies (first run)
npm --prefix backend install

# Development mode
npm --prefix backend run dev

# Production build & start
npm --prefix backend run build
npm --prefix backend start
```

### Frontend (`http://localhost:3000`)

```bash
# Install dependencies (first run)
npm install

# Development mode
npm run dev

# Production build & start
npm run build
npm run start
```

---

## 6. Test Suites & Verification

### Mocked Unit & Gateway Tests (No Live DB Required)
```bash
npm --prefix backend test
```

### Real PostgreSQL Persistence & Concurrency Integration Tests
Requires healthy PostgreSQL + migrated `master_api_test` database:
```bash
npm --prefix backend run test:pg
```

### Backend & Frontend Typecheck / Frontend Unit Tests
```bash
npm --prefix backend run typecheck
npm run typecheck
node --import ./backend/node_modules/tsx/dist/loader.mjs --test tests/apiClient.test.mjs
```

---

## 7. Troubleshooting

- **Docker daemon unreachable (`open //./pipe/dockerDesktopLinuxEngine`):** Ensure Docker Desktop is running before invoking `docker compose up -d`.
- **PostgreSQL port `5432` already in use:** Set `POSTGRES_PORT=5433` in your environment and update `DATABASE_URL` / `DATABASE_TEST_URL` accordingly.
- **Prisma `P3019` (`<PROVIDER NOT FOUND>`):** Ensure `backend/prisma/migrations/migration_lock.toml` is saved as UTF-8 **without** a Byte Order Mark (BOM).
- **PostgreSQL enum migration error `55P04`:** PostgreSQL requires `ALTER TYPE ... ADD VALUE` statements to be committed before a subsequent migration uses the new enum value as a column `DEFAULT`. Keep enum additions in their own committed migration step.
- **Migration failed mid-run (`P3018`):** Inspect `_prisma_migrations`, resolve the root cause in SQL/data without dropping tables, mark rolled back if no partial DDL was applied (`npx prisma migrate resolve --rolled-back <name>`), and re-run `npm --prefix backend run prisma:migrate:deploy`.
