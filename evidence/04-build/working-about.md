# Working feedback and About navigation

19 December 2026 (Asia/Kolkata). The worktree was clean before this change. The user requested a visible working graphic during app actions and an About CommitmentOS entry in navigation. This follows the synthetic demo architecture; no lifecycle, provider, database, or private API behavior was changed.

## Decisions and implementation

- Added a contextual animated working card for demo start/reset, conversation import, review, and digest actions. The initial workspace load uses the same graphic. A 45-second request timeout provides an actionable failure message; the graphic stops on failure or completion.
- Added an About view in the workspace navigation and an About link and section on the public landing page. It explains the proposal/agreement/report/accepted-closure distinction and states that the public walkthrough uses five synthetic conversations with fixed extraction fixtures. It does not claim arbitrary-conversation model accuracy or external messaging integrations.
- Kept the About item visible in the phone-width navigation by wrapping its buttons. The graphic is decorative to assistive technology; the working message has status semantics. The existing reduced-motion media rule covers the new animations.

## Commands and observed results

- `git status --short` before editing: clean.
- `DATABASE_URL=… MIGRATION_DATABASE_URL=… npm run verify` initially passed lint and typecheck but integration tests failed because the sandbox denied the temporary PostgreSQL Unix socket (`connect EPERM /tmp/.s.PGSQL.55432`). Rerunning the same command with local socket access passed lint, typecheck, 70/70 tests in 18 files, and the Next.js production build.
- `DEMO_BASE_URL=http://localhost:3196 node scripts/smoke-demo.mjs` passed five imports, six review decisions, one closed commitment, five grounded events, and idempotent protected digest.
- Local production browser inspection at 390 × 844 showed all six navigation items, including About CommitmentOS, visible across two rows. The About heading and content rendered; `document.documentElement.scrollWidth` and `clientWidth` were both 390 pixels. Desktop About view also rendered.
- A temporary localhost proxy delayed one demo import response by 1.8 seconds. During the pending request, the browser showed the working card titled “Importing the conversation” and disabled the import action. After completion, the card disappeared and the next conversation and review count updated. The proxy and local app server were stopped afterward.
- `git diff --check` passed before documentation edits.

## Limits

The working card was verified for one delayed import path; other action titles were checked in source and covered by the shared action handler, not individually delayed in a browser. This is a manual visual and behavior check, not a formal accessibility audit. Screenshots were viewed but not saved. No live Gemini extraction was exercised. Exact active model ID and reasoning effort: not available; the operator should record the actual configuration.

## Commit, visibility, and hosted result

- Commit `b35d7f7` (`Add working feedback and CommitmentOS About view`) was pushed to `origin/main`; local HEAD and `origin/main` matched afterward, and the worktree was clean. The staged diff had no whitespace errors, and a targeted credential-pattern scan found no matches in the staged changes.
- Before pushing, `gh repo view glint-hk/CommitmentOS --json visibility` unexpectedly returned `PUBLIC`. The user had previously requested a private repository. `gh repo edit glint-hk/CommitmentOS --visibility private --accept-visibility-change-consequences` exited 0, and a repeat visibility query returned `PRIVATE` before `git push origin main`. This does not undo any prior public access or copies; the duration and reach of that exposure were not established.
- `vercel inspect` reported the new production deployment Ready and listed `https://commitmentos-rust.vercel.app` as an alias. A production `/api/ready` request returned HTTP 200. In the hosted browser, the landing page showed the About CommitmentOS link; selecting it changed the URL to `#about-commitmentos` and visibly displayed the explanation and three-step section. The hosted full lifecycle was not rerun for this UI-only commit.
