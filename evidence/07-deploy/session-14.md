# Session 14 — Local release gate

**Outcome:** Verified a runnable local production build. No external deployment was attempted; no hosting target or credentials were supplied, and public production blockers remain open.

**Commands and observations:**

- `DATABASE_URL=… npm run db:migrate` exited 0 with no new migrations, confirming the existing local schema was current.
- `DATABASE_URL=… npm run verify` passed ESLint, TypeScript, 49 tests in 11 files, and Next.js production build, including `/api/ready`.
- `DATABASE_URL=… npm run start -- -p 3189` served the build locally. `DEMO_BASE_URL=http://localhost:3189 node scripts/smoke-demo.mjs` passed readiness, five imports, six reviews, one closed commitment, and five grounded events with correct dates.
- Stopped the disposable PostgreSQL server: `GET /api/ready` returned HTTP 503 `{"status":"unavailable"}`. Restarted it: the same endpoint returned HTTP 200 `{"status":"ready"}`. No connection details were returned to the caller.

**Recovery:** [Local release and recovery guide](../../docs/local-release.md) records startup, backup/restore precautions, migration replay, and smoke conditions. No actual backup restore rehearsal was run.

**Limits:** External hosting, load testing, retention cleanup, public-demo rate limiting, production secrets management, and independent security approval remain unverified. This evidence supports local release only.
