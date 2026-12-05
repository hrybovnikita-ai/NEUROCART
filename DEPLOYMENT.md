# NEUROCART deployment (Vercel + Prisma Postgres)

## Database environments

| Environment | Variable | Target |
|-------------|----------|--------|
| Local dev & tests | `DATABASE_URL` in `frontend/.env.local` | Docker `neurocart-db` on `localhost:5434` |
| Cloud production | `DATABASE_URL` on Vercel | Prisma Postgres (`db.prisma.io`) |
| Local cloud ops | `CLOUD_DATABASE_URL` in `frontend/.env.local` | Same as production; used only by `npm run db:cloud:*` |

Do **not** point local `DATABASE_URL` at the cloud database for day-to-day development unless you intend to use cloud data.

## One-time cloud setup (from your machine)

```powershell
cd D:\Users\Никита\Desktop\NEUROCART\frontend
npm run db:cloud:check
npm run db:cloud:migrate
```

This runs `prisma migrate deploy` against `CLOUD_DATABASE_URL` only. No reset, no data copy from Docker.

## Vercel project (not deployed until you approve)

1. Import the repo; set **Root Directory** to `frontend`.
2. **Framework:** Next.js (auto-detected).
3. **Build command:** `prisma generate && npm run build` (or add `db:migrate` in build only if you accept migrate-on-deploy).
4. **Environment variables** (Production + Preview as needed):
   - `DATABASE_URL` — Prisma Postgres connection string (same value as `CLOUD_DATABASE_URL` locally).
   - `BETTER_AUTH_SECRET` — new random secret per environment.
   - `BETTER_AUTH_URL` — `https://<your-vercel-domain>`.
   - `AI_ENGINE_URL` — optional; cloud AI is not bundled. UI degrades when unset/offline.
5. **Free plan:** stay within Vercel Hobby and Prisma Postgres free tier limits.

## GitHub

- Initialize git at `NEUROCART` root when ready.
- Confirm `.gitignore` blocks `.env.local` and `.env*`.
- Never commit connection strings or `BETTER_AUTH_SECRET`.

## AI engine

The Python FastAPI service runs separately (local/Docker). Vercel hosts the Next.js app only; configure `AI_ENGINE_URL` when you host the engine elsewhere.

## Local Docker reference

`docker-compose.yml` documents the existing `neurocart-db` service on port `5434`. Use `scripts/check-db.ps1` to verify an already-created container without recreating volumes.

## CI

GitHub Actions workflow `.github/workflows/ci.yml` runs typecheck, lint, build, Vitest, Better Auth integration, and Python AI tests against a disposable PostgreSQL service. Playwright E2E remains a local gate before release.