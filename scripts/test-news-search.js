// Unit checks for lib/newsSearch and lib/cronAlert (no network).
// Run: npm run test:news
const assert = require('assert');
const { selectArticles, fetchRecentNews, formatNewsForPrompt, sourceUrls } = require('../lib/newsSearch');
const { reportCronFailure } = require('../lib/cronAlert');

const now = new Date('2026-12-09T12:00:00Z');
const since = new Date('2026-12-02T12:00:00Z');
const item = (url, date, score = 0.5, content = 'texto') => ({ url, title: url, content, published_date: date, score });

const okFetch = (results) => async () => ({ ok: true, json: async () => ({ results }) });

async function main() {
  // window, undated, duplicates, ranking
  const picked = selectArticles([
    item('https://a.test/old', 'Tue, 01 Dec 2026 10:00:00 GMT'),
    item('https://a.test/new', 'Mon, 07 Dec 2026 10:00:00 GMT', 0.4),
    item('https://a.test/new', 'Mon, 07 Dec 2026 10:00:00 GMT', 0.4),
    item('https://a.test/best', '2026-12-08T09:00:00Z', 0.9),
    { url: 'https://a.test/undated', content: 'x', score: 1 },
    item('https://a.test/future', '2027-01-20T00:00:00Z'),
  ], { since, now });
  assert.deepStrictEqual(picked.map((r) => r.url), ['https://a.test/best', 'https://a.test/new']);

  // one failing query is tolerated, all failing is an outage
  let calls = 0;
  const flaky = async () => (calls++ === 0
    ? { ok: false, status: 401, text: async () => 'bad key' }
    : { ok: true, json: async () => ({ results: [item('https://a.test/x', '2026-12-08T09:00:00Z')] }) });
  assert.strictEqual((await fetchRecentNews({ apiKey: 'k', now, fetchImpl: flaky })).length, 1);
  await assert.rejects(
    fetchRecentNews({ apiKey: 'k', now, fetchImpl: async () => ({ ok: false, status: 432, text: async () => 'credits' }) }),
    (e) => e.status === 432,
  );
  // nothing recent -> refuse instead of writing an unsourced post
  await assert.rejects(fetchRecentNews({ apiKey: 'k', now, fetchImpl: okFetch([]) }), /No dated news/);

  const prompt = formatNewsForPrompt(picked);
  assert.ok(prompt.includes('Data: 2026-12-08') && prompt.includes('URL: https://a.test/best'));
  // cited indices: order kept, dupes/out-of-range/garbage dropped, cap applied
  const six = ['a','b','c','d','e','f','g','h'].map((x) => item(`https://${x}.test/`, '2026-12-08T09:00:00Z'));
  assert.deepStrictEqual(sourceUrls(six, [3, 1, 3, 99, 0, 'x', 2.5]), ['https://c.test/', 'https://a.test/']);
  assert.strictEqual(sourceUrls(six, [1, 2, 3, 4, 5, 6, 7, 8]).length, 6);
  // nothing usable -> top-ranked fallback, never an empty list
  for (const bad of [undefined, [], 'abc', [99], null]) {
    assert.deepStrictEqual(sourceUrls(six, bad), six.slice(0, 5).map((a) => a.url));
  }

  // alert: opens an issue, then comments on the existing one
  const log = [];
  const octokit = (open) => ({ issues: {
    listForRepo: async () => ({ data: open }),
    create: async (a) => (log.push(['create', a.title]), { data: { html_url: 'new' } }),
    createComment: async (a) => (log.push(['comment', a.issue_number]), {}),
  } });
  const args = { owner: 'o', repo: 'r', job: 'j', error: Object.assign(new Error('boom'), { status: 429 }) };
  assert.strictEqual(await reportCronFailure({ octokit: octokit([]), ...args }), 'new');
  assert.strictEqual(await reportCronFailure({ octokit: octokit([{ title: '🚨 Cron failed: j', number: 7, html_url: 'old' }]), ...args }), 'old');
  assert.deepStrictEqual(log, [['create', '🚨 Cron failed: j'], ['comment', 7]]);
  // a broken alert never throws
  const broken = { issues: { listForRepo: async () => { throw new Error('403'); } } };
  const origErr = console.error; console.error = () => {};
  assert.strictEqual(await reportCronFailure({ octokit: broken, ...args }), null);
  console.error = origErr;

  console.log('newsSearch + cronAlert: all checks passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
