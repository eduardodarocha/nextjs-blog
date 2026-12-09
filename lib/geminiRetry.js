// Gemini answers 503 UNAVAILABLE ("high demand") and sometimes 500/504 during
// demand spikes; they clear on their own within seconds to minutes. A single
// unretried call used to fail the whole cron run (and lose a week of posts),
// so every generation goes through here: retry with backoff on each model in
// turn, falling back to the next one when a model stays unavailable.
//
// 429 is deliberately NOT retried: it is a quota problem and retrying only
// burns more of it. Everything else (400, 401, 403, 404) is a real bug.

// Ordered by preference; the first is tried first.
export const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];

const TRANSIENT = new Set([500, 503, 504]);
const BACKOFF_MS = [3000, 8000];

export function isTransient(error) {
  return TRANSIENT.has(error?.status);
}

export async function generateWithRetry(
  ai,
  params,
  { models = MODELS, backoff = BACKOFF_MS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {},
) {
  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt <= backoff.length; attempt++) {
      try {
        return await ai.models.generateContent({ ...params, model });
      } catch (error) {
        if (!isTransient(error)) throw error;
        lastError = error;
        console.warn(`[gemini] ${model} attempt ${attempt + 1} failed with ${error.status}`);
        if (attempt < backoff.length) await sleep(backoff[attempt]);
      }
    }
  }
  throw lastError;
}
