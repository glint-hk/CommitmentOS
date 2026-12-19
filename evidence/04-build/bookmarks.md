# Demo commitment bookmarks

19 December 2026. The user chose bookmarks for the public demo over arbitrary TXT extraction. Git status was clean before editing at `babfaf0`.

The Commitments view now offers a bookmark toggle and a bookmarked-only filter. Overview shows saved commitments for quick access. The saved IDs live in browser local storage; server-side commitment and evidence records are unchanged. Starting a fresh demo clears the saved IDs. Invalid or blocked browser storage is handled without breaking the demo; if writing fails, the bookmark remains available only on the current page. Bookmarks follow this browser, not an account, and expire in practical use when the demo workspace expires after one day.

## Verification

- `npm run lint && npm run typecheck && npx vitest run tests/unit/bookmarks.test.ts`: passed; 2 focused tests cover invalid storage, duplicate IDs, blocked storage reads, and add/remove behavior.
- `DATABASE_URL=… MIGRATION_DATABASE_URL=… npm run verify` against local PostgreSQL 16.14: lint, typecheck, 76/76 tests in 19 files, and Next.js production build passed.
- Started the local production build on port 3195. In the browser, Commitments showed the bookmark control and saved-only filter. Clicking the control changed it to **Bookmarked**; after reload, Overview displayed **Bookmarked commitments** with the saved record. The filter checkbox became checked when selected. Fresh-demo clearing was verified from the action path in source, not by a browser interaction.
- Commit `ec14671` (`Add browser-local bookmarks to synthetic demo`) was pushed to `main`. `vercel inspect` reported production deployment `dpl_7KbKU68H9KMasXMPKSmp2N24gDur` Ready with the public alias. `curl https://commitmentos-rust.vercel.app/api/ready` returned 200. The bookmark interaction was checked locally; no hosted browser interaction was run.

## Limits

This is a convenience feature for the synthetic demo. It does not create a server-side bookmark or sync between devices. Arbitrary TXT conversations remain private-API only; the public fixture adapter does not establish live extraction accuracy. Active exact model ID and reasoning effort: not available; the operator should record the actual configuration.
