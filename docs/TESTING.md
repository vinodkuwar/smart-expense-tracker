# Testing and verification

## Automated commands

From the repository root:

```powershell
npm test
npm run build
npm run test -w apps/web -- --configLoader native
```

- `npm test` runs the API Vitest suite. Current cases cover health and rejection of an unauthenticated transaction request.
- The frontend test command currently finds no test files; there is no frontend automated suite yet.
- `npm run build` runs API and frontend TypeScript checks and then builds frontend assets.

## Manual feature checks

Use a disposable account and delete only records created for that account after testing:

1. Register and log in; confirm a token is returned and protected requests work.
2. Confirm a bad password is rejected and an unauthenticated request returns 401.
3. Create, list, edit, and delete a transaction; verify its positive amount and separate type.
4. Create a custom category and a current-month budget; inspect usage, remaining value, and the 80% warning.
5. Check monthly income, expenses, balance, category breakdown, and cash flow.
6. Import a valid and invalid CSV row; verify imported/rejected counts and row errors.
7. Use a second disposable account to confirm it cannot see or mutate the first account's records.
8. Delete the disposable accounts and verify their user-owned records cascade away.

The health endpoint is `GET /api/health`; it queries the database and reports `database: connected` or an HTTP error without exposing credentials. Protected API routes should return 401 without a JWT.

## Windows build/cache note

On the current Windows `Documents` workspace, Vite may fail to create `apps/web/dist/assets` with `ENOENT`, even though TypeScript checks pass. Earlier evidence identified Windows Controlled Folder Access blocking Node writes to protected workspace locations. The Vite cache is already placed under `%LOCALAPPDATA%` on Windows. Do not treat a successful build redirected to a temporary output directory as proof that the default output directory is writable. Use a trusted workspace path or resolve the Windows folder-access policy rather than changing dependency versions at random.
