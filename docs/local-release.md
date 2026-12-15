# Local release and recovery

## Start

Use Node 24 and PostgreSQL 16 or a compatible server. Configure `DATABASE_URL` for the application and shell; set `WORKSPACE_ID` and a strong `WORKSPACE_TOKEN` only if using the private API. The public synthetic demo uses exact bundled fixtures and does not need an OpenAI key. Run:

```sh
npm ci
npm run db:migrate
npm run verify
npm run start
```

Open the local URL shown by Next.js. `GET /api/health` checks that the process responds; `GET /api/ready` checks database connectivity. Run `DEMO_BASE_URL=http://localhost:3000 node scripts/smoke-demo.mjs` against the production server. It creates synthetic demo records and checks the five-event lifecycle. Do not run the smoke against a production database until synthetic record retention is configured.

The protected private digest job is `DIGEST_BASE_URL=http://localhost:3000 WORKSPACE_TOKEN=... npm run digest:run`, with optional `DIGEST_DATE=YYYY-MM-DD`. Use a trusted scheduler only after configuring the private workspace, secret storage, monitoring, and retention. The job retries transient HTTP failures and reuses a same-date run; it does not send external messages.

## Recover

Before changing a database, use the hosting provider's snapshot or a tested PostgreSQL backup. Stop application writes, restore the database with the provider's documented procedure, then run `npm run db:migrate` and `npm run verify` with the restored `DATABASE_URL`. Restart the application and check `/api/ready`. Re-run the synthetic smoke only in a disposable or approved environment. The migrations are forward-only; there are no down migrations or verified automated restore tests in this repository. Do not roll back the schema by deleting migration records.

If extraction fails, inspect the `extraction_runs` error code and candidate status within the authorized workspace; retry only failed conversations. If the current commitment projection disagrees with its ledger, use the authenticated rebuild route after preserving a backup and investigating the cause. Never edit the append-only `commitment_events` history to make a dashboard appear correct.

## Release limits

The verified path is local. No external deployment, load test, restore rehearsal, independent security sign-off, public-demo rate limit, or expired-workspace purge has been completed. The single-operator private token and absent retention/deletion policy are unsuitable for confidential production onboarding.
