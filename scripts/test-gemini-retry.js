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
  assert.deepStrictEqual(ai.seen, ['gemini-3.8-flash', 'gemini-3.8-flash', 'gemini-3.8-flash']);

  // primary exhausted -> next model, then the one after
  ai = fake([err(503), err(503), err(503), { text: 'fb' }]);
  assert.strictEqual((await generateWithRetry(ai, {}, opts)).text, 'fb');
  assert.strictEqual(ai.seen[3], 'gemini-3.5-flash-lite');
  ai = fake([...Array(6).fill(err(503)), { text: 'fb2' }]);
  assert.strictEqual((await generateWithRetry(ai, {}, opts)).text, 'fb2');
  assert.strictEqual(ai.seen[6], 'gemini-2.5-flash');

  // everything down -> last error surfaces (so the alert fires)
  ai = fake(Array(9).fill(err(503)));
  await assert.rejects(generateWithRetry(ai, {}, opts), (e) => e.status === 503);
  assert.strictEqual(ai.seen.length, 9);

  // quota and client errors are never retried
  for (const status of [429, 400, 401]) {
    ai = fake([err(status), { text: 'no' }]);
    await assert.rejects(generateWithRetry(ai, {}, opts), (e) => e.status === status);
    assert.strictEqual(ai.seen.length, 1);
  }
  console.warn = quiet;
  console.log('geminiRetry: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
