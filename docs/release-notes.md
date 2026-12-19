# CommitmentOS local release notes — 15 December 2026

## Verified in this workspace

- A synthetic browser walkthrough imports five conversations separately, requires candidate review and explicit follow-up links, and produces one source-backed commitment history. The original deadline remains 11 December 2026; the recipient-accepted deadline is 14 December. Reported completion precedes accepted closure. The extra-scope request is dismissed, not treated as a promise.
- Private API import preserves source text and detects same-workspace duplicates. Extraction validates structured candidate output and exact quotations. Reconciliation suggestions are workspace scoped and do not auto-merge. Accepted transitions append to a ledger and update the current projection transactionally.
- A dated in-app digest uses reviewed commitment state. Same-workspace and same-date retries reuse a saved run. Private runs require an operator token; demo runs require a session cookie and same-origin mutation. No external message is sent.
- The original local release gate passed 52 tests in 13 files, ESLint, TypeScript, and Next.js build. Production HTTP smokes passed the five-conversation and digest scenarios. Database readiness returned 503 when PostgreSQL was stopped and 200 after restart. Later review remediation results are recorded in `evidence/06-review/`.

## Start and demonstrate

Follow [local release and recovery](local-release.md) to configure PostgreSQL and start the production build. Then follow the [synthetic demo guide](demo-guide.md). The repeatable HTTP check is `DEMO_BASE_URL=http://localhost:3000 node scripts/smoke-demo.mjs` against a disposable database. The private digest command is `npm run digest:run` with `DIGEST_BASE_URL` and `WORKSPACE_TOKEN`.

## Release boundary

This is a verified **local synthetic release**, not a verified public production deployment or a final competition submission. The exact-fixture extractor accepted 0/4 unseen phrasings by design; no live-model precision/recall is available. Review remediation added bounded demo creation, expired-workspace cleanup, database history guards, and production dependency upgrades. Cleanup still needs a trusted scheduler for unattended retention. There is no real-user validation, paired low/high model comparison, external human security review, hosted smoke result, or restore rehearsal. Private single-operator auth and missing private-data retention/deletion policy block confidential onboarding. Official competition stage names and judging requirements were not provided.
