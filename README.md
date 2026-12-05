# Smart Expense Tracker Web App

A responsive personal-finance application for recording income and expenses, organizing transactions by category, setting monthly category budgets, and reviewing monthly reports.

## Main objectives

- Provide a simple, responsive way to track income and expenses.
- Keep each user's transactions, categories, and budgets private to that account.
- Make monthly cash flow and budget usage easy to review.
- Keep local setup and database configuration explicit and safe.

## Features

- Email registration and login with bcrypt password hashing and JWT authentication.
- Transaction create, list, edit, and delete with positive amounts and separate `INCOME` / `EXPENSE` types.
- Per-user default categories and custom category creation.
- Transaction search, type filtering, and date-range filtering.
- Monthly category budgets with usage, remaining amount, and an 80% warning threshold.
- Monthly income, expenses, balance (`income - expenses`), category expenses, and daily cash-flow reports.
- CSV import with row validation, partial success reporting, optional category/currency, and keyword-based category suggestions.
- Responsive dashboard with charts, recent transactions, and clear empty/error states.
- API hardening with Helmet, CORS allow-listing, authentication rate limiting, Zod validation, and parameterized SQL.

### Current limitations

- The dashboard and reports summarize the current UTC month; the UI does not expose historical month selection.
- Currency codes can be stored, but values are **not converted**; totals across different currencies are not comparable.
- Categories can be listed and created, but not edited or deleted in the UI.
- Budgets can be created or updated for the current month; budget deletion and historical budget selection are not exposed in the UI.
- Recurring rules exist in the database schema only; there is no recurring API or worker.
- Receipt OCR returns `501 Not Implemented`; it is not an OCR integration.
- There are no frontend automated test cases yet. The backend suite currently covers health and an unauthenticated protected-route check.
- Runtime database access uses `@neondatabase/serverless`, not Prisma Client. Prisma schema/migration files are retained, but Prisma generation/migrations are blocked by a Windows engine-file issue in this environment.

## Technology stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide.
- Backend: Node.js, Express, TypeScript, Zod, bcryptjs, JSON Web Tokens.
- Database: PostgreSQL, normally hosted by Neon; SQL access through `@neondatabase/serverless`.
- ORM artifacts: Prisma schema and initial migration retained for reference; not used by the running API.
- Optional local database: PostgreSQL 16 via Docker Compose.

## Project folder structure

```text
apps/
  api/
    prisma/                 Prisma schema, SQL migration, and seed placeholder
    src/                    Express API, migration runner, API tests
  web/
    src/                    React application and styles
packages/
  ui/                       Shared UI package scaffold
docs/                       Project, setup, and testing notes
.env.example                Safe root environment template
docker-compose.yml          Optional local PostgreSQL service
package.json                npm workspace and root scripts
```

## Application architecture

```text
Browser (React/Vite)
  ├─ VITE_API_URL (public API origin)
  └─ Bearer JWT ──> Express API
                       ├─ Helmet, CORS, auth rate limit, Zod validation
                       └─ @neondatabase/serverless ──> PostgreSQL / Neon
```

The API owns authentication and database access. Password hashes are stored in the `User` table; the API does not return them. Protected routes derive the account ID from the verified JWT and scope user-owned records to it. Do not put database credentials, JWT secrets, or other private values in frontend `VITE_*` variables: Vite embeds those values in browser assets.

## Prerequisites

- Node.js 22.12 or newer and npm. The current workspace has also been run with Node.js 26.
- A Neon PostgreSQL database, or optionally Docker with PostgreSQL 16.
- Git for source control.

## Installation and environment variable setup

From the repository root in PowerShell:

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

Edit `apps/api/.env` locally:

- `DATABASE_URL`: paste the connection string from your Neon dashboard. Keep it in this ignored file; never commit or share it.
- `JWT_SECRET`: set a unique, random value of at least 32 characters. Production startup rejects a missing/short secret.
- `PORT`: API port (default `4000`).
- `WEB_ORIGIN`: exact browser origin allowed by CORS (local default `http://localhost:5173`).

Edit `apps/web/.env` if the API is not at `http://localhost:4000`. `VITE_API_URL` is a public origin, not a place for credentials.

The root `.env.example` contains placeholders only. It is also a template for the optional Compose password; replace the placeholder before using Compose. Real `.env` files remain local and are ignored by Git.

## Neon PostgreSQL configuration and migrations

The API uses `DATABASE_URL` from `apps/api/.env` and executes parameterized SQL through `@neondatabase/serverless`. The running application does not instantiate Prisma Client.

Apply the initial SQL schema with:

```powershell
npm run db:migrate
```

The custom migration runner applies the retained initial SQL migration transactionally. It skips if `public."User"` already exists; it does not repair a partially created schema. Confirm the target database and schema before running it against a database containing existing data.

The Prisma schema and migration are preserved under `apps/api/prisma/`. Prisma Client generation and Prisma-managed migrations are not part of the working runtime path; generation has previously failed on this Windows environment because a required engine file could not be created. `prisma:seed` is currently a placeholder, not a database seeder. Do not treat either as a completed setup path.

### Optional local PostgreSQL

1. Copy `.env.example` to `.env` at the repository root.
2. Replace `POSTGRES_PASSWORD` with a strong local-only value.
3. Run `docker compose up -d`.
4. Set `DATABASE_URL` in `apps/api/.env` to the local database URL using that same password, then run `npm run db:migrate`.

Compose binds PostgreSQL to loopback (`127.0.0.1`) only. Docker is optional; do not install it just to use Neon.

## How to run the frontend and backend

From the repository root:

```powershell
npm run dev
```

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:4000](http://localhost:4000)
- Database health: [http://localhost:4000/api/health](http://localhost:4000/api/health)

The health endpoint runs `SELECT 1` and reports database connectivity without returning connection details.

## Register, log in, and track transactions

1. Open the frontend and choose **New here? Create account**.
2. Register with your name, email, and a password of at least 8 characters.
3. After sign-in, choose **Add transaction**.
4. Enter a description, positive amount, date, `INCOME` or `EXPENSE`, currency, and one of your categories.
5. To edit or delete a transaction, open **Transactions** and use its row actions.

The stored amount remains positive. Transaction type determines whether it contributes to income or expenses; balance is income minus expenses.

## How to manage budgets and view reports

- **Categories** lists default categories and lets you add more.
- **Budgets** creates or updates the current month's limit for a category. Usage and remaining amounts are calculated from that month's expenses. The warning becomes active at 80% of the limit.
- **Reports** and the dashboard show monthly income, expenses, balance, category expense breakdown, and daily cash flow. Current reports are not currency-converted.

## CSV transaction import

Required headers are `description,amount,date,type`. Optional headers are `currency,category`. Header matching is case-insensitive. Use ISO dates (`YYYY-MM-DD`), positive numeric amounts, and `INCOME` or `EXPENSE`.

Example (fictional data):

```csv
description,amount,date,type,currency,category
Market groceries,24.50,2026-01-15,EXPENSE,USD,Groceries
Monthly pay,2500,2026-01-31,INCOME,USD,Salary
```

Unknown/missing categories are suggested from keywords including Uber/Ola, Swiggy/Zomato, Amazon/Flipkart, and Rent; unmatched descriptions fall back to `Other` when available. Invalid rows are reported while valid rows can still be imported. The API accepts CSV text up to 100 KB; the importer is not an all-or-nothing batch transaction.

## Available npm scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run API and web development servers together |
| `npm run build` | Type-check API and frontend, then build frontend assets |
| `npm test` | Run backend Vitest tests |
| `npm run db:migrate` | Apply the initial SQL migration through Neon serverless |
| `npm run prisma:generate` | Prisma Client generation; currently blocked on this Windows setup |
| `npm run prisma:migrate` | Prisma migration command; not used by the running application |
| `npm run prisma:seed` | Placeholder only; does not seed the database |

Workspace commands include `npm run dev -w apps/api`, `npm run build -w apps/api`, `npm run test -w apps/api`, `npm run dev -w apps/web`, `npm run build -w apps/web`, and `npm run test -w apps/web`.

## Testing instructions

Run API tests with `npm test`. The current suite checks the health response and rejection of an unauthenticated protected route. No frontend test files are currently present; browser verification is manual.

For manual checks and current environment notes, see [docs/TESTING.md](./docs/TESTING.md).

## Security considerations

- Keep `apps/api/.env` and any other real environment files local; Git ignores `.env`, `.env.*`, and local transaction data.
- The examples contain placeholders only. Rotate any credential if it is ever committed or shared.
- Production must use a unique JWT secret of at least 32 characters, HTTPS, and a correctly restricted `WEB_ORIGIN`.
- JWTs are currently stored in browser `localStorage`; protect against XSS and consider HttpOnly secure cookies before a production deployment.
- SQL values are parameterized. Do not interpolate user-supplied values into raw SQL strings.
- Screenshots or CSV exports may contain names and financial data; do not add them to a public repository unless sanitized and approved.

## Future improvements

- Add frontend unit and end-to-end tests.
- Move browser authentication to secure HttpOnly cookies.
- Implement recurring transaction APIs and a safe worker.
- Add currency conversion with an explicitly maintained rate source.
- Integrate a real receipt OCR provider or keep the current endpoint clearly disabled.
- Replace Prisma's blocked engine workflow or formalize the direct SQL migration system.
- Improve migration detection so partial schemas are handled safely.

## License information

This project is distributed under the MIT License. MIT permits use, copying, modification, distribution, sublicensing, and sale, provided the copyright and license notices are retained. See [LICENSE](./LICENSE).

## Windows filesystem note

This workspace previously encountered Windows `ENOENT` errors when Vite wrote under `apps/web/node_modules` and `apps/web/dist`. The Vite dependency cache uses `%LOCALAPPDATA%\SmartExpenseTracker\vite-cache` on Windows and falls back to the standard workspace cache on other operating systems. In the current protected `Documents` workspace, the development app can run, but a production build may still fail when Windows blocks creation of `apps/web/dist/assets`. Avoid random Vite version changes; use a trusted workspace path or adjust the applicable Windows security policy only if appropriate. A successful build directed to a temporary directory does not mean the default output path works here.
