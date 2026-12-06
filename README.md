# Smart Expense Tracker Web App

<p>
  <a href="https://github.com/vinodkuwar/smart-expense-tracker"><img src="https://img.shields.io/badge/GitHub-Repository-181717?logo=github" alt="GitHub repository"></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white" alt="TypeScript 7">
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5">
  <img src="https://img.shields.io/badge/Database-Neon_PostgreSQL-00E599?logo=postgresql&logoColor=white" alt="Neon PostgreSQL">
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License">
</p>

Smart Expense Tracker is a full-stack web application developed to simplify personal financial management. It enables users to track income and expenses, manage transactions and budgets, organize spending categories, and monitor their financial activity through a centralized dashboard and reports.

The application combines a React-based frontend, Node.js and Express backend, and Neon PostgreSQL database to provide a structured approach to personal expense management.

**Repository:** [github.com/vinodkuwar/smart-expense-tracker](https://github.com/vinodkuwar/smart-expense-tracker)

## Project Screenshots

The following screenshots show the application's dashboard, transaction workflows, categories, budgets, and reports.

### Dashboard

![Smart Expense Tracker dashboard](docs/screenshots/dashboard.png)

*Financial summary, cash flow, and expense breakdown.*

### Add transaction

![Add transaction form](docs/screenshots/add-transaction.png)

*Transaction form with description, amount, date, type, currency, and category fields.*

### Transactions

![Transaction management page](docs/screenshots/transactions.png)

*Searchable transaction list with type and date filters.*

### Categories

![Category management page](docs/screenshots/categories.png)

*Create and review spending categories.*

### Budgets

![Monthly budgets page](docs/screenshots/budgets.png)

*Set category budgets and review current usage.*

### Reports

![Financial reports page](docs/screenshots/reports.png)

*Income-versus-expenses and category expense charts.*

## Key features

- **Authentication:** Register and sign in with bcrypt-hashed passwords and JWT-protected API routes.
- **Transaction management:** Create, view, edit, and delete income and expense entries. Amounts are positive; transaction type determines how they contribute to totals.
- **Categories:** New accounts receive default categories and can create additional categories.
- **Search and filters:** Search transaction descriptions and filter by type and date range.
- **Budgets:** Set or update a current-month budget per category and review usage, remaining amount, and an 80% warning.
- **Dashboard and reports:** View current-month income, expenses, balance, category expense breakdown, and daily cash flow.
- **CSV import:** Validate and import transaction rows, report rejected rows, and suggest categories from supported keywords.
- **Account data separation:** Protected database operations scope user-owned records to the authenticated account.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide |
| Backend | Node.js, Express, TypeScript |
| Authentication and validation | JWT, bcryptjs, Zod |
| Database | PostgreSQL on Neon, accessed with `@neondatabase/serverless` |
| Schema artifacts | Prisma schema and initial SQL migration (not the runtime database client) |

## Architecture and project structure

```text
Browser
  React + Vite
    └── VITE_API_URL + Bearer JWT
          └── Express API
                ├── Helmet, CORS, authentication rate limiting, Zod validation
                └── @neondatabase/serverless
                      └── Neon PostgreSQL
```

```text
apps/
  api/
    prisma/                 Prisma schema and retained initial SQL migration
    src/                    Express routes, migration runner, API tests
  web/
    src/                    React application and styles
packages/
  ui/                       Shared UI package scaffold
docs/                       Project, setup, and testing notes
.env.example                Safe root template
docker-compose.yml          Optional local PostgreSQL service
```

## Installation and setup

### Prerequisites

- Node.js 22.12 or newer and npm.
- A Neon PostgreSQL database, or optionally Docker with PostgreSQL 16.

### Install dependencies and create local environment files

Run these commands from the repository root in PowerShell:

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

Set the following values in `apps/api/.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string for the API |
| `JWT_SECRET` | Unique random signing secret; use at least 32 characters |
| `PORT` | API port; defaults to `4000` |
| `WEB_ORIGIN` | Exact frontend origin allowed by CORS; local default is `http://localhost:5173` |

Set `VITE_API_URL` in `apps/web/.env` to the public API origin, normally `http://localhost:4000`. This variable is included in browser assets; **never put credentials or secrets in a `VITE_*` variable**.

The checked-in environment examples contain placeholders only. Keep real environment files local; they are excluded by `.gitignore`.

The local values should follow this shape (replace every placeholder locally):

```dotenv
# apps/api/.env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
JWT_SECRET="replace-with-a-random-secret-at-least-32-characters"
PORT=4000
WEB_ORIGIN="http://localhost:5173"

# apps/web/.env
VITE_API_URL="http://localhost:4000"
```

## Neon PostgreSQL setup

The running API reads `DATABASE_URL` and sends parameterized SQL through `@neondatabase/serverless`. It does not use Prisma Client at runtime.

Apply the initial SQL schema with:

```powershell
npm run db:migrate
```

The custom migration runner applies the retained SQL migration transactionally. It skips if `public."User"` already exists; it does not repair a partially applied schema. Check the target database before running it where existing data matters.

The Prisma schema and migration are preserved in `apps/api/prisma/`. Prisma Client generation has previously been blocked in this Windows environment by a missing engine file. Prisma commands are therefore not the working database setup path. The current `prisma:seed` script is a placeholder and does not insert seed data.

### Optional local PostgreSQL with Docker

1. Copy the root template: `Copy-Item .env.example .env`.
2. Replace `POSTGRES_PASSWORD` in the local `.env` with a strong local-only value.
3. Start the database: `docker compose up -d`.
4. Set the API's `DATABASE_URL` to that local database and run `npm run db:migrate`.

Compose binds PostgreSQL to loopback only. Docker is optional when using Neon.

## Run the application

Start both development servers from the repository root:

```powershell
npm run dev
```

Or start them separately:

```powershell
npm run dev -w apps/api
npm run dev -w apps/web
```

| Service | Local URL |
| --- | --- |
| Frontend | [http://localhost:5173](http://localhost:5173) |
| Backend API | [http://localhost:4000](http://localhost:4000) |
| API/database health | [http://localhost:4000/api/health](http://localhost:4000/api/health) |

The health endpoint performs a database check and reports status without returning connection details.

## API overview

All routes below `/api` other than health and authentication require a valid Bearer JWT.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API and database health |
| `POST` | `/api/auth/register` | Register an account |
| `POST` | `/api/auth/login` | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Return the authenticated user's profile |
| `GET`, `POST` | `/api/transactions` | List/filter and create transactions |
| `PUT`, `DELETE` | `/api/transactions/:id` | Update or delete an owned transaction |
| `POST` | `/api/transactions/import` | Validate and import CSV transaction rows |
| `GET`, `POST` | `/api/categories` | List account categories and create a category |
| `GET`, `POST` | `/api/budgets` | Read or create/update a monthly category budget |
| `GET` | `/api/reports` | Current-month income, expenses, balance, category totals, cash flow, and budget status |
| `POST` | `/api/receipt/ocr` | Returns `501`; documented stub, not an OCR integration |

Report and budget endpoints accept optional `month` and `year` query parameters. The current UI displays the current UTC month.

## CSV import format

Required headers: `description,amount,date,type`. Optional headers: `currency,category`. Header matching is case-insensitive. Use ISO dates (`YYYY-MM-DD`), positive amounts, and `INCOME` or `EXPENSE`.

```csv
description,amount,date,type,currency,category
Market groceries,24.50,2026-01-15,EXPENSE,USD,Groceries
Monthly pay,2500,2026-01-31,INCOME,USD,Salary
```

The importer reports invalid rows while accepting valid rows. Category suggestions recognize Uber/Ola, Swiggy/Zomato, Amazon/Flipkart, and Rent; unmatched descriptions fall back to `Other` when available. CSV text is limited to 100 KB, and import is not an all-or-nothing batch.

## Testing and verification

Run backend tests:

```powershell
npm test
```

The automated API suite currently covers database health and rejection of an unauthenticated protected request. No frontend automated test files are present.

During local verification, registration/login/logout and incorrect-password handling were exercised in the browser. API checks covered transaction CRUD, category creation, budgets and warning calculations, reports, CSV row validation, protected-route behavior, and account data isolation using disposable accounts that were removed afterward. Database health reported connected.

TypeScript checks passed for both apps. The frontend production bundle built when its output was directed outside the protected workspace. The default `npm run build` still encounters a Windows `ENOENT` creating `apps/web/dist/assets` in this `Documents` workspace; do not treat an alternate output directory as proof that the default path works.

## Known limitations and future improvements

- Reports summarize the current UTC month; historical month selection is not exposed in the UI.
- Currency codes can be stored, but no exchange-rate conversion is performed. Totals across currencies are not comparable.
- Categories can be listed and created but not edited or deleted through the UI.
- Budgets can be created or updated for the current month; budget deletion is not exposed.
- Recurring rules exist in the database schema only; no recurring API or worker is implemented.
- Receipt OCR is a `501` stub.
- JWTs are stored in browser `localStorage`; consider secure HttpOnly cookies and appropriate CSRF protection before production deployment.
- Prisma engine generation remains blocked in this Windows environment; the API currently uses direct parameterized Neon SQL.
- Frontend automated tests and end-to-end CI coverage are future work.

Potential next steps include adding frontend tests, implementing recurring transactions, choosing a supported currency-conversion source, and improving migration detection for partially created schemas.

## Author and repository

- **Author:** [vinodkuwar](https://github.com/vinodkuwar)
- **Repository:** [github.com/vinodkuwar/smart-expense-tracker](https://github.com/vinodkuwar/smart-expense-tracker)
- **License:** [MIT](LICENSE)

## Acknowledgements

I sincerely thank Umesh Yadav Sir and the entire IIP Team for their valuable guidance, encouragement, and support throughout this learning and development journey. This project has provided an opportunity to apply technical knowledge and gain practical experience in web application development.
