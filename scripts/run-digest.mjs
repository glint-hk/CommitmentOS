const base = process.env.DIGEST_BASE_URL;
const token = process.env.WORKSPACE_TOKEN;
const forDate = process.env.DIGEST_DATE;
if (!base || !token || token.length < 32) throw new Error("DIGEST_BASE_URL and a strong WORKSPACE_TOKEN are required");
const url = new URL("/api/digest", base);
const body = JSON.stringify(forDate ? { forDate } : {});

for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body });
    if (response.ok) {
      const result = await response.json();
      console.log(`Digest ${result.run.for_date}: ${result.run.items.length} items; ${result.alreadyRun ? "reused" : "created"}; run ${result.run.id}`);
      break;
    }
    if (response.status < 500 || attempt === 3) throw new Error(`Digest request failed with HTTP ${response.status}`);
  } catch (error) {
    if (attempt === 3 || (error instanceof Error && error.message.startsWith("Digest request failed"))) throw error;
  }
  await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)));
}
