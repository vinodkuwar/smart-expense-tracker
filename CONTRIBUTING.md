# Contributing

Thanks for helping improve Smart Expense Tracker.

## Before making a change

- Keep changes focused and preserve the direct Neon SQL runtime unless a migration plan is agreed.
- Do not commit `.env` files, connection strings, tokens, real transaction exports, or screenshots containing personal/financial information.
- Do not add credentials to browser code or any `VITE_*` variable.
- Add or update tests for behavior changes; do not describe an unimplemented stub as complete.

## Local checks

```powershell
npm test
npm run build
```

The frontend currently has no automated test cases. The Windows `Documents` workspace may block Vite's default output directory; see the Windows filesystem note in `README.md` and `docs/TESTING.md`.

## Pull requests

- Explain the user-visible change and any database impact.
- Include migration/schema updates when required, preserving existing data.
- Report the exact tests/build commands run and any failures.
- Keep screenshots and sample data sanitized.
