# Premium demo UI refinement

19 December 2026 (Asia/Kolkata). The worktree was clean before editing. The product and architecture records require a usable synthetic demo with source-backed review and an evidence timeline; this change affects presentation only.

## Changes and decisions

- Replaced the plain landing screen with a dark editorial introduction and a clearly illustrative commitment record. The example is synthetic and does not claim live extraction.
- Reworked the workspace shell, navigation, progress display, cards, review evidence, deadline summaries, and timeline styling. Date-only values are formatted in UTC to avoid shifting their calendar day.
- Kept existing demo endpoints, review actions, state transitions, and source text unchanged. CSS uses local system fonts and no remote assets.

## Verification observed

- `npm run lint`, `npm run typecheck`, and `npm run build` passed after the initial visual edit.
- In the local production browser on port 3195, the landing page, overview, review inbox, and commitment timeline rendered. Imported the first synthetic conversation and approved its grounded candidate through the UI. The review view visibly highlighted the source quotation; the detail view showed the original/current deadline and event evidence.
- At a 1440 × 900 viewport, the landing preview and dashboard rendered in desktop columns. At 390 × 844, the commitment detail stacked vertically; DOM measurements showed `innerWidth` 390 and `document.documentElement.scrollWidth` 390. Browser error log query returned no entries. This is a manual visual check, not an accessibility audit.
- `DATABASE_URL=… MIGRATION_DATABASE_URL=… npm run verify` passed ESLint, TypeScript, 70/70 tests in 18 files, and the Next.js production build after the final date display edit.
- `DEMO_BASE_URL=http://localhost:3195 node scripts/smoke-demo.mjs` passed five imports, six review decisions, one closed commitment, five grounded events, and idempotent digest retry. The local server was stopped afterward.
- `git diff --check` passed before staging. No new external assets, dependencies, or credentials were added.
- Commit `109c068` (`Refine CommitmentOS demo with premium evidence-first UI`) was pushed to private `main`. Vercel production deployment became Ready; the public alias returned `/api/ready` 200. Browser inspection of `https://commitmentos-rust.vercel.app/` showed the redesigned hero and illustrated commitment record rendered, with the Explore action visible. The hosted demo interaction was not repeated after deployment; the full lifecycle smoke above ran locally.

## Limits

The browser screenshots were inspected but not saved as standalone artifacts. Formal accessibility testing and user preference research remain open. Exact active model ID and reasoning effort: not available; the operator should record the actual configuration.
