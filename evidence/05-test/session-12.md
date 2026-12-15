# Session 12 — Controlled model comparison protocol

**Status:** Paired low/high comparison not run. The active exact model ID and reasoning effort are not observable here. No paired Codex run records or live OpenAI model configuration are present, and no API key was provided. The operator was asked to supply actual settings if runs exist.

**Frozen task for future comparison:** Use the same five demo fixtures and the four unseen synthetic extraction holdouts in `tests/evaluation/frozen.test.ts`, with the same source order, prompt version, database snapshot, and expected labels. Record the exact model ID, effort setting, start/end time, token usage and cost when reported by the platform, commands, patch/diff, test results, unsupported evidence count, and lifecycle errors. For low/high Codex effort, run each setting in a separate clean checkout against identical instructions. For extraction model comparison, use the same held-out inputs and validation gate; do not score the exact-fixture adapter as a live AI model.

**Decision rule:** Prefer the lowest effort/model that passes the flagship lifecycle, security checks, and evidence grounding without unsupported quotations or false accepted transitions. Report all failed cases and any unavailable telemetry. Do not compare synthetic fixture speed with live-model quality.

**Observed evidence available now:** Session 11's exact-fixture adapter accepted 0/4 unseen phrasings, and the deterministic matcher scored 6/6 on a small frozen set. These are single-configuration results, not a low/high model comparison.
