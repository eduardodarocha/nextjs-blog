// Gemini answers 503 UNAVAILABLE ("high demand") and sometimes 500/504 during
// demand spikes; they clear on their own within seconds to minutes. A single
// unretried call used to fail the whole cron run (and lose a week of posts),
// so every generation goes through here: retry with backoff on each model in
// turn, falling back to the next one when a model stays unavailable.
//
// 429 (quota) and our own timeouts skip straight to the next model: retrying
// the same one burns more quota, or spends the whole time budget before the
// fallback is ever tried. Everything else (400, 401, 403, 404) is a real bug.

// Ordered by preference; the first is tried first.
export const MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];

const TRANSIENT = new Set([500, 503, 504]);
const BACKOFF_MS = [3000, 8000];

// Under load Gemini sometimes accepts a request and then hangs for minutes
// instead of answering 503. Without a ceiling a single hung call, repeated
// across retries, outlives Vercel's 300s limit: the function is killed before
// the route can send its failure alert. So every call gets its own timeout
// (surfaced as a 504), and one generateWithRetry gets a total budget.
// The draft and the editor pass each run their own generateWithRetry, so the
// budget is kept well under half of the 300s function ceiling.
export const CALL_TIMEOUT_MS = 45_000;
export const TOTAL_BUDGET_MS = 100_000;

function callWithTimeout(ai, params, model, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Object.assign(new Error(`Gemini call timed out after ${timeoutMs}ms`), { status: 504, timedOut: true }));
    }, timeoutMs);
  });
  const call = ai.models.generateContent({
    ...params,
    model,
    config: { ...params.config, abortSignal: controller.signal },
  });
  call.catch(() => {}); // the aborted call may reject after the race is settled
  return Promise.race([call, timeout]).finally(() => clearTimeout(timer));
}

export function isTransient(error) {
  return TRANSIENT.has(error?.status);
}

export async function generateWithRetry(
  ai,
  params,
  {
    models = MODELS,
    backoff = BACKOFF_MS,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    callTimeoutMs = CALL_TIMEOUT_MS,
    totalBudgetMs = TOTAL_BUDGET_MS,
    now = Date.now,
  } = {},
) {
  const deadline = now() + totalBudgetMs;
  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt <= backoff.length; attempt++) {
      const remaining = deadline - now();
      if (remaining <= 0) {
        console.warn(`[gemini] time budget of ${totalBudgetMs}ms exhausted, giving up`);
        throw lastError;
      }
      try {
        return await callWithTimeout(ai, params, model, Math.min(callTimeoutMs, remaining));
      } catch (error) {
        const skipModel = error?.status === 429 || error?.timedOut;
        if (!skipModel && !isTransient(error)) throw error;
        lastError = error;
        console.warn(`[gemini] ${model} attempt ${attempt + 1} failed with ${error.status}`);
        if (skipModel) break;
        if (attempt < backoff.length) await sleep(backoff[attempt]);
      }
    }
  }
  throw lastError;
}
