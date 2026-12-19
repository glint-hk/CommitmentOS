# Codex activity export record

19 December 2026 (Asia/Kolkata). The user requested a Codex evidence pack covering chats, responses, time, model, effort, tokens, and capabilities. The user said they would change the repository to public for submission; a pre-push visibility check returned `PUBLIC`. The exporter keeps original chat text out of Git regardless of visibility.

## Sources and decision

- Selected local uncompressed Codex rollouts by exact repository working directory. The primary chat is thread `01a278ec-8872-7d13-8649-148adb668e18`. Internal guardian-review rollouts are labeled separately.
- Kept original user/assistant text in the Git-ignored `evidence-local/codex-pack/private-transcript.zip`; published only metadata, hashes, and Git history in this folder. This prevents an automatic push of the original chat transcript when the user makes the repository public.
- Recovered actual model and effort labels from local `turn_context` records. This is later evidence; earlier stage notes that marked them unavailable were accurate about what was observable at that time.

## Commands and observed results

- `python3 -m py_compile scripts/export_codex_evidence.py` exited 0.
- `python3 scripts/export_codex_evidence.py` produced the dated snapshot in `manifest.json`, with 12 selected rollouts (one primary, 11 guardian), primary-chat messages and model-response usage, separate guardian metadata, and 23 Git commits. The active turn is incomplete in the snapshot; the manifest holds its exact capture time and counts.
- A read-only Python verification compared CSV row counts and token sums with the manifest, checked both ZIP archives, confirmed all 12 source prefix SHA-256 hashes, and scanned public files for common API-key, database-URL, and private-key patterns. All checks passed. The scan is targeted and cannot prove that every possible sensitive string is absent.
- A local Markdown link check of `evidence/codex-pack/README.md` and `evidence/README.md` passed.

## Limitations

Token totals count repeated processed context and are not billed costs. `response-usage.csv` contains model responses and continuations, not a token count for each visible chat message. The archive excludes tool outputs, system/developer messages, hidden reasoning, attachments, and other ChatGPT conversations. The final response to the current request is absent until a later rerun. The private transcript must be reviewed before sharing. No controlled low/high effort comparison is established by these logs.
