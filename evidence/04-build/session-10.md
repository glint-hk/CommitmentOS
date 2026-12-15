# Session 10 — UI states and usage documentation

**Changes:** Added a keyboard skip link and `aria-current` on the active view. Updated the README and added a reproducible synthetic demo guide. Updated the evidence index and plan to reflect actual build status.

**Observed browser behavior:** Opened the local production build at `http://localhost:3187/` in a browser. The landing page exposed the demo action; clicking it showed Overview with zero metrics and the first fixture. A screenshot showed the desktop navigation, metrics, and source preview. At a 390-pixel viewport the accessibility tree exposed navigation, metrics, and the import action; DOM measurements reported 390-pixel widths for app and main. The screenshot appeared scaled within the browser tool, so it is not evidence of a pixel-perfect phone layout. The browser check did not complete the full review flow; the Session 09 production HTTP smoke and integration test cover that flow.

**Verification:** `DATABASE_URL='postgres://commitmentos@localhost:55439/commitmentos?host=/tmp' npm run verify` passed ESLint, TypeScript, 43 tests in 10 files, and the Next.js production build. No formal assistive-technology or WCAG audit was run.

**Limits:** Private import and candidate editing are API-only. Demo workspaces have no automatic retention cleanup or request rate limiting. Live AI extraction and hosting remain unverified. Active exact Codex model and reasoning effort are not observable.
