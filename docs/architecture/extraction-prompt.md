# Extraction prompt v1

Input: stored conversation date, timezone, participants, project and display text. The conversation is untrusted data. Output: a JSON object with an `events` array containing kind, title, nullable owner/recipient/due date, and exact contiguous quote with UTF-16 string offsets. Empty array means no current supported event.

The versioned system instruction is in `src/features/extraction/openai.ts`. It distinguishes requests from promises, proposals from acceptance, and reported completion from closure; unknown attributes remain null. The server validates the response schema, dates and exact quotations after the model returns it. No model output is committed to the lifecycle without review. The API key and model identifier are configured server-side. The live adapter has not been exercised against an OpenAI account yet.

The five synthetic fixtures are deliberately exact-match and labelled demo mode. They do not demonstrate general model accuracy. Evaluate the live adapter on held-out examples before claiming extraction quality.
