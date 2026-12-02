// Unit checks for lib/resolveSources (no network).
// Run: npm run test:sources
const assert = require('assert');
const { resolveGroundingSources, resolveRedirect, appendSources } = require('../lib/resolveSources');

const base = 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/';
const fakeFetch = async (uri) => {
  const status = { ok: 302, dead: 404, busy: 429 }[uri.slice(base.length)];
  return { status, headers: new Map(status === 302 ? [['location', 'https://www.example.com/a_(b)']] : []) };
};

async function main() {
  assert.strictEqual((await resolveRedirect(`${base}dead`, fakeFetch)).status, 'dead');
  assert.strictEqual((await resolveRedirect(`${base}busy`, fakeFetch)).status, 'error');

  const chunks = ['ok', 'ok', 'dead'].map((id) => ({ web: { uri: base + id } }));
  const urls = await resolveGroundingSources({ candidates: [{ groundingMetadata: { groundingChunks: chunks } }] }, fakeFetch);
  assert.deepStrictEqual(urls, ['https://www.example.com/a_(b)']);

  const body = appendSources('## A\n\ntexto\n\n## Fontes\n\n- [x](https://invented.test)\n\n## Fim\n\nfim', urls);
  assert.ok(!body.includes('invented.test'));
  assert.ok(body.includes('## Fim'));
  assert.ok(body.endsWith('- [example.com/a\\_(b)](https://www.example.com/a_%28b%29)'));
  assert.strictEqual(appendSources('texto', []), 'texto');
  console.log('resolveSources: all checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
