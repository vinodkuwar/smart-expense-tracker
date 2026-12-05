# Setup guide

## Requirements

- Node.js 22.12+ and npm.
- A Neon PostgreSQL database, or optional Docker with PostgreSQL 16.

## Install

From the repository root:

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

Set `DATABASE_URL` to the intended Neon PostgreSQL connection string and set `JWT_SECRET` to a unique random value of at least 32 characters in `apps/api/.env`. Set `PORT=4000` and `WEB_ORIGIN=http://localhost:5173` for local development. Never commit or print the real values.

`apps/web/.env` contains only the public API origin (`VITE_API_URL`); it must not contain credentials.

## Apply the initial schema

```powershell
npm run db:migrate
```

This command uses `@neondatabase/serverless` and the checked-in SQL migration. It skips when `public."User"` already exists, so inspect a partially initialized database before relying on it. Prisma commands are not the runtime migration path.

## Run and verify

```powershell
npm run dev
```

Open `http://localhost:5173`. Check `http://localhost:4000/api/health` for API/database status. Health output contains status only; it must not include connection details.

## Optional Docker PostgreSQL

Copy the root `.env.example` to `.env`, replace `POSTGRES_PASSWORD` with a strong local-only value, and run `docker compose up -d`. Set the API's `DATABASE_URL` to that local database before running the migration. Compose binds to loopback only.

For Windows `ENOENT` issues creating Vite output in a protected workspace, see the root README and testing guide; do not change Vite versions randomly.
