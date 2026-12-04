# NEUROCART

Full-stack AI commerce platform (Next.js, Better Auth, Prisma PostgreSQL, local FastAPI AI engine).

## Local development

```powershell
cd frontend
npm install
D:\Users\Никита\Desktop\NEUROCART\scripts\check-db.ps1
npm run dev
```

`DATABASE_URL` in `frontend/.env.local` points at Docker PostgreSQL (`localhost:5434`).

## Cloud database

Prisma Postgres is configured via `CLOUD_DATABASE_URL` in `.env.local`. See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel and migration commands.

## Tests

```powershell
cd frontend
npm run typecheck && npm run lint && npm run build
npm run test:backend && npm run test:auth && npm run test:ai && npm run test:e2e
```