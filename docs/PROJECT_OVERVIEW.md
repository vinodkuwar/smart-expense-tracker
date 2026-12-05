# Project overview

## Purpose

Smart Expense Tracker is a personal-finance web application for recording income and expenses, organizing them by category, setting monthly budgets, and reviewing monthly cash flow.

## Components

- `apps/web`: React, TypeScript, Vite, Recharts, and responsive styling.
- `apps/api`: Express API with authentication, input validation, and application services.
- `apps/api/prisma`: retained PostgreSQL schema and initial SQL migration.
- `packages/ui`: shared UI package scaffold; the web application currently defines its components locally.

## Runtime data flow

The browser sends JSON requests to the configured `VITE_API_URL`. After login, it attaches the JWT as a Bearer token. Express validates the token, derives the user ID, validates request data with Zod, and queries PostgreSQL through `@neondatabase/serverless`. Database statements use parameterized values; owner IDs are part of user-data queries.

## Implemented product areas

- Registration/login, password hashing, and JWT-protected routes.
- Transaction CRUD, filters, and CSV import.
- Per-user category creation and default categories.
- Monthly budget upsert and usage warnings.
- Monthly summaries and Recharts visualizations.

## Deliberate limitations

Runtime SQL is not Prisma Client. Prisma files are retained, but Prisma engine generation currently fails in the Windows environment. Recurring rules have schema models but no route/worker; OCR is an explicit 501 stub; currency conversion is not implemented. See the root README for details.
