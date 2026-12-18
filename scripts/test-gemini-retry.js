// Unit checks for lib/geminiRetry (no network). Run: npm run test:retry
const assert = require('assert');
const { generateWithRetry } = require('../lib/geminiRetry');

const err = (status) => Object.assign(new Error(`e${status}`), { status });
const fake = (script) => { const seen = []; return { seen, models: { generateContent: async ({ model }) => {
  seen.push(model); const step = script[seen.length - 1]; if (step instanceof Error) throw step; return step; } } }; };
const opts = { sleep: async () => {} };
const quiet = console.warn; console.warn = () => {};

(async () => {
  // transient then success on the same model
  let ai = fake([err(503), err(503), { text: 'ok' }]);
  assert.strictEqual((await generateWithRetry(ai, { contents: 'x' }, opts)).text, 'ok');
  assert.deepStrictEqual(ai.seen, ['gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.5-flash']);

  // primary exhausted -> fallback model
  ai = fake([err(503), err(503), err(503), { text: 'fb' }]);
  assert.strictEqual((await generateWithRetry(ai, {}, opts)).text, 'fb');
  assert.strictEqual(ai.seen[3], 'gemini-3.5-flash-lite');

  // everything down -> last error surfaces (so the alert fires)
  ai = fake(Array(6).fill(err(503)));
  await assert.rejects(generateWithRetry(ai, {}, opts), (e) => e.status === 503);
  assert.strictEqual(ai.seen.length, 6);

  // quota: no retry on the same model, straight to the next one
  ai = fake([err(429), { text: 'fb' }]);
  assert.strictEqual((await generateWithRetry(ai, {}, opts)).text, 'fb');
  assert.deepStrictEqual(ai.seen, ['gemini-2.5-flash', 'gemini-3.5-flash-lite']);

  // quota on every model -> one call each, then the 429 surfaces
  ai = fake([err(429), err(429)]);
  await assert.rejects(generateWithRetry(ai, {}, opts), (e) => e.status === 429);
  assert.strictEqual(ai.seen.length, 2);

  // client errors are never retried
  for (const status of [400, 401]) {
    ai = fake([err(status), { text: 'no' }]);
    await assert.rejects(generateWithRetry(ai, {}, opts), (e) => e.status === status);
    assert.strictEqual(ai.seen.length, 1);
  }
  // a hung call times out and goes straight to the next model
  const hang = new Promise(() => {});
  ai = fake([hang, { text: 'after-hang' }]);
  assert.strictEqual((await generateWithRetry(ai, {}, { ...opts, callTimeoutMs: 20 })).text, 'after-hang');
  assert.deepStrictEqual(ai.seen, ['gemini-2.5-flash', 'gemini-3.5-flash-lite']);

  // every call hangs -> total budget stops the chain with a surfaced error
  let t = 0;
  ai = fake(Array(6).fill(hang));
  await assert.rejects(
    generateWithRetry(ai, {}, { ...opts, callTimeoutMs: 20, totalBudgetMs: 50, now: () => (t += 20) }),
    (e) => e.status === 504,
  );
  assert.strictEqual(ai.seen.length, 2, 'one hung call per model');

  // an abort signal is passed through to the SDK call
  let signal;
  await generateWithRetry({ models: { generateContent: async (p) => { signal = p.config.abortSignal; return { text: 'x' }; } } }, { config: { a: 1 } }, opts);
  assert.ok(signal instanceof AbortSignal);

  console.warn = quiet;
  console.log('geminiRetry: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
