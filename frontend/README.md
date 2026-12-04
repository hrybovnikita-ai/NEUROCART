# NEUROCART

AI commerce dashboard built with [Next.js](https://nextjs.org).

## Local authentication

Authentication uses Better Auth, Prisma 7 and the existing Docker container
`neurocart-db` (PostgreSQL 17, `127.0.0.1:5434`, persistent volume `neurocart_data`).
Start that container with `docker start neurocart-db` if it is stopped,
or from the repository root run `powershell -File scripts/check-db.ps1`
and `powershell -File scripts/start-dev.ps1` to bring up Docker, PostgreSQL,
the Python AI engine, and the Next.js frontend.
The database is `neurocart`; use its existing credentials in `.env.local`.
Do not recreate the container or remove its volume to run migrations.

For another checkout, copy `.env.example` to `.env.local`, configure your local
database URL, and set a cryptographically random auth secret of at least 32
characters. Never commit or log `.env.local`. Prisma CLI explicitly loads this
file; Next.js loads it automatically. `BETTER_AUTH_URL` must match the application
origin (by default `http://localhost:3000`).

```bash
npm ci
npm run db:generate
npm run db:migrate
npm run dev
```

Sign Up creates an account and session; Sign In restores a session; Sign Out
revokes it. The header shows the signed-in user's name. Passwords are hashed by
Better Auth. The dashboard shell, charts and sample statistics are public demo
content. Private data, AI operations and account settings require sign-in; real
private data routes must check `auth.api.getSession` server-side before returning
user data. Successful email/password and Google authentication return to the
signed-in user's `/dashboard`.
Email verification and password-reset email delivery are not configured.

Google OAuth is prepared but disabled unless both `GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` exist on the server. No API keys or external services are
needed for email/password authentication. To enable Google later, configure a web
OAuth client with redirect URI
`http://localhost:3000/api/auth/callback/google`, supply both variables, and restart
the server. Provider availability is determined server-side from these
environment variables and passed to the UI. See the
[Better Auth Google setup](https://better-auth.com/docs/authentication/google).

## Local Python AI Engine

The Next.js server connects to the local Python service at
`http://127.0.0.1:8000` by default (`AI_ENGINE_URL` can override it). From the repository root, start it in a second terminal:

```bash
cd ai-engine
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Run the frontend from `frontend` in another terminal with `npm run dev`.

The `recommendations.pth` model scores products using the signed-in account's
catalog and sales data. Visual Search uses local ResNet18 inference and reads
candidate images from `ai-engine/datasets/images` (JPEG, PNG, WebP or BMP).
Torchvision downloads its free pretrained ResNet18 weights on the first visual
search and then caches them locally. No paid AI APIs, API keys or tokens are
used. The engine binds to loopback by default; keep it on a trusted private
network if changing that binding.

The dashboard checks the Next.js API, PostgreSQL and Python Engine independently.
`GET /api/system/health` exposes only their connection/model states; commerce
and AI inference endpoints remain authenticated.

## Commerce API

The commerce migration adds product, customer, order, order-item and dataset
tables without changing Better Auth tables. All commerce records are scoped to
the signed-in Better Auth user; route handlers enforce the session on the
server. Use `npm run db:migrate` to apply the additive migration.

- `GET/POST /api/products`; `GET/PATCH/DELETE /api/products/:id`
- `GET/POST /api/customers`; `GET/PATCH/DELETE /api/customers/:id`
- `GET/POST /api/orders`; `GET/PATCH/DELETE /api/orders/:id`
- `GET /api/analytics/sales` (date filters; revenue grouped by currency)
- `GET /api/recommendations` (local PyTorch recommendations; authenticated)
- `POST /api/ai/visual-search` (multipart image upload; authenticated)
- `GET/POST /api/datasets`; `GET/PATCH/DELETE /api/datasets/:id`
- `GET /api/system/health` (sanitized connection status)

List routes support `page`, `limit` (maximum 100), and text filtering where
applicable. Order creation validates ownership, calculates prices on the server
and updates inventory transactionally. Guests retain the demo dashboard; signed-in
users see live inventory, customer, order and stock metrics.

## Validation and dependency review

```bash
npm run lint
npm run typecheck
npm run build
npm run test:ai
npm run test:backend
npm run test:auth
npm run test:e2e
npm audit
```

Authentication tests start the production server on port 3107, use a unique test
account in the local database, and remove that account and its sessions afterward.
They cover registration, hashed passwords, duplicate registration, session reads,
logout revocation, incorrect credentials, short passwords, origin rejection, and
disabled Google OAuth. Build before running them. They test HTTP behavior, not
browser interactions.

The AI tests exercise the local recommendation checkpoint, feature validation,
visual similarity ranking, empty-catalog handling and engine health. Playwright
starts a local AI Engine automatically and covers the real recommendation API;
the visual-search UI flow uses a controlled response while the Python tests
exercise actual local image ranking.

The December 4, 2026 audit initially reported seven high-severity dependency
findings: four in Firebase/Firestore/gRPC and three in Prisma config/Effect.
Removing unused Firebase removed the first chain. A scoped npm override updates
`@prisma/config`'s Effect dependency from 3.20.0 to 3.22.6, fixing
[GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) while
retaining Prisma 7.10.1. No force fix or major dependency downgrade was used.
The resulting audit reports zero vulnerabilities. Reassess the override when
Prisma updates its pinned dependency; migrations, generation, build and auth tests
have been checked with this override.

The exposed local Better Auth secret was replaced with 48 cryptographically
random bytes without printing or retaining the old value.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
