# CommitmentOS

**Every promise. Accounted for.**

This is an early development build. The intended product tracks evidence-backed commitments across conversations. The current application shell and database migration do not yet implement extraction, reconciliation, review, dashboard, or the flagship demo. See [progress](PROGRESS.md) and the [evidence index](evidence/README.md) for observed status.

## Local setup

Requires Node 24 and PostgreSQL. Create a PostgreSQL database, copy `.env.example` to `.env.local`, replace every example secret, then run:

```sh
npm ci
npm run db:migrate
npm run dev
```

Next.js loads `.env.local` for the app. The migration CLI reads `DATABASE_URL` from the shell, so export it or prefix the command when running migrations. The private API is disabled unless `DATABASE_URL`, `WORKSPACE_ID`, and a strong `WORKSPACE_TOKEN` are configured. Do not put real conversation data in this repository. `GET /api/health` reports process availability only.

Quality checks: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`; `npm run verify` runs them together. Database-backed integration tests require `DATABASE_URL`. CI provides PostgreSQL. Do not interpret a successful shell build as proof that the planned product features work.
