# NEUROCART deployment checklist

Do **not** push or deploy until explicitly approved. Never reset databases or commit secrets.

## Architecture (free / no mandatory paid APIs)

| Piece | Hosting | Notes |
|-------|---------|-------|
| Next.js app | Vercel (Hobby OK) | Root directory: `frontend` |
| PostgreSQL | Prisma Postgres / Neon free, or self-hosted | Pooled URL for runtime; direct URL for migrations |
| Redis / Valkey | Self-hosted Docker (`neurocart-valkey`) or free Upstash-compatible | Required for BullMQ workers + shared cache |
| AI Engine (FastAPI + local models) | Always-on VM / home PC / Railway free trial / Fly.io free allowance / Docker VPS | Not runnable as a Vercel serverless function |
| Google OAuth | Google Cloud free OAuth client | No paid Google APIs required |
| Email | Optional Resend/SMTP; omit for Google+password only | `PASSWORD_RESET_DELIVERY=file` is **local-only** |

## Production environment variables (Vercel)

Set these in Vercel → Project → Settings → Environment Variables. Never paste real values into git.

### Required

| Variable | Example shape | Purpose |
|----------|---------------|---------|
| `DATABASE_URL` | pooled `postgres://…@…-pooler…/…?sslmode=require` | Prisma runtime |
| `DIRECT_DATABASE_URL` or `DATABASE_URL_UNPOOLED` | direct (non-pooler) URL | `prisma migrate deploy` |
| `BETTER_AUTH_SECRET` | ≥32 random chars | Session crypto |
| `BETTER_AUTH_URL` | `https://your-domain.vercel.app` | Cookies + OAuth callbacks (exact origin) |

### Strongly recommended

| Variable | Purpose |
|----------|---------|
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google sign-in + account linking |
| `REDIS_URL` or `VALKEY_URL` | Cache, rate limits, BullMQ |
| `AI_ENGINE_URL` | `https://ai.your-host.example` or LAN URL reachable from Vercel only if public |
| `INTERNAL_SERVICE_JWT_SECRET` | HMAC between Next.js and AI Engine |
| `AI_ENGINE_REQUIRE_SERVICE_JWT` | `1` in production |
| `ADMIN_EMAILS` | Comma-separated bootstrap admins |

### Optional

| Variable | Purpose |
|----------|---------|
| `DATABASE_POOL_SIZE` | Cap Prisma pool (cloud default ~8) |
| `RESEND_API_KEY` / `RESEND_FROM` | Password reset email |
| `NEUROCART_ENABLE_DUCKDB` | `1` only if `duckdb` native package is installed on the Node host |
| `OTEL_*` | Local/free OpenTelemetry collector |

### Local-only (never on Vercel Production)

- `CLOUD_DATABASE_URL` — local scripts talking to cloud
- `TEST_DATABASE_URL` — isolated `neurocart_test`
- `PASSWORD_RESET_DELIVERY=file`

## Google OAuth (secure linking)

1. Google Cloud Console → Credentials → OAuth 2.0 Client (Web).
2. Authorized redirect URI (exact):
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Prod: `https://<BETTER_AUTH_URL-host>/api/auth/callback/google`
3. Browse **only** the `BETTER_AUTH_URL` origin (do not mix `localhost` and `127.0.0.1`).
4. Linking policy (already coded):
   - Different emails never auto-link
   - Implicit cold Google link requires local `emailVerified=true`
   - Password users: sign in → **Settings → Security → Connect Google** (same email)
5. Verify without secrets dump: `cd frontend && npm run auth:google:verify` (app must be running).

## Persistent AI Engine (no mandatory paid host)

Run FastAPI on a machine that stays online:

```bash
cd ai-engine
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Recommendations without paid lock-in:

1. **Home / office PC or NAS** with Docker + reverse proxy (Caddy/Nginx) + HTTPS (Let’s Encrypt).
2. **Always-free / free-tier VPS** (Oracle free ARM, Fly.io / Railway free allowances — confirm current limits).
3. **Same LAN only** for demos: set `AI_ENGINE_URL` to that host; production Vercel needs a public HTTPS URL.

Also run the worker where Redis is reachable:

```bash
cd frontend
npm run dev:worker
```

Health checks:

- AI: `GET {AI_ENGINE_URL}/health`
- Next: `GET {BETTER_AUTH_URL}/api/system/health`
- Readiness smoke: `npm run audit:readiness`

## Vercel project settings

- Root Directory: `frontend`
- Framework: Next.js
- Install: `npm install`
- Build: `prisma generate && npm run build` (matches `vercel.json`)
- Migrations: run `prisma migrate deploy` from CI or a laptop using `DIRECT_DATABASE_URL` — prefer **not** migrate-on-every-deploy against production without review
- Headers: security headers shipped in `vercel.json` + `next.config.ts`

## Pre-deploy verification (local)

```powershell
cd frontend
npm run lint
npm run typecheck
npm run build
npm run test:backend
npm run test:auth
npm run test:db
npm run test:ai
npm run auth:google:verify
npm run audit:readiness
$env:SECURITY_TEST=1; $env:BASE_URL="http://127.0.0.1:3000"; npm run test:security
npm run test:isolated:integration
npm run test:isolated -- --migrate   # full Playwright against TEST_DATABASE_URL
npx playwright test                   # Chromium/Firefox/WebKit/mobile
```

## Database environments

| Environment | Variable | Target |
|-------------|----------|--------|
| Local app | `DATABASE_URL` | Docker `neurocart-db` `:5434/neurocart` |
| Isolated tests | `TEST_DATABASE_URL` | `:5434/neurocart_test` (never prod) |
| Cloud | Vercel `DATABASE_URL` + local `CLOUD_DATABASE_URL` | Prisma Postgres |

Commands:

```powershell
npm run db:cloud:check
npm run db:cloud:migrate    # migrate deploy only — no reset
npm run db:test:bootstrap   # create/migrate neurocart_test
```

## Cross-device persistence

- Auth sessions: PostgreSQL via Better Auth Prisma adapter
- Files: `FileAsset.contentBytes` in Postgres (no paid blob required)
- Record history: `RecordRevision` for products, orders, customers, schema snapshots
- Jobs: BullMQ on Redis/Valkey + `BackgroundJob` rows

## Git release gate

1. Commit on `main` (or release branch) after tests green.
2. **Wait for explicit approval** before `git push` and Vercel promote.
3. Confirm `.gitignore` excludes `.env.local`, credentials, model weights, `.local/`.
