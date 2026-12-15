# Session 09 — Synthetic demo UI

**Scope:** Five fixed synthetic sources, browser-isolated demo workspaces, review inbox, current-state dashboard, and evidence timeline. Private conversation import stays on the authenticated API.

**Decisions:** The browser receives only a random HttpOnly cookie. Its SHA-256 hash is stored with a one-day expiry and a server-created workspace ID. Demo mutations require an exact same-origin header. Source data is selected from the five bundled fixtures; arbitrary text is not accepted by these routes. Candidate review and state transitions remain in the existing service layer.

**Commands and observed results:**

- `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run db:migrate` applied `0005_demo_sessions.sql`.
- `DATABASE_URL=… npm run verify` passed ESLint, TypeScript, 43 tests in 10 files, and Next.js production build. The first lint attempt flagged synchronous state updates through an effect; the initial fetch was changed to an asynchronous completion callback and the full rerun passed.
- `DATABASE_URL=… npm run start -- -p 3187` started the production build. A Node HTTP smoke returned `/` 200, `/api/demo/state` without cookie `{active:false}`, cross-origin start 403, valid start 200. Five sequential `/api/demo/step` and `/api/demo/review` calls produced one closed commitment with original deadline `2026-12-11`, accepted deadline `2026-12-14`, five events, and no pending candidates.

**Limits:** No real browser visual or assistive-technology check yet. The public demo has no request rate limit or expired-session cleanup. It is limited to synthetic data; no live OpenAI call was made. Exact active model and reasoning effort are not observable.
