// Unit checks for post ordering in lib/posts (no network). Run: npm run test:order
const assert = require('assert');
const { compareNewestFirst } = require('../lib/posts');

const order = (posts) => [...posts].sort(compareNewestFirst).map((p) => p.id);

// newer day first
assert.deepStrictEqual(order([{ id: 'a', date: '2026-12-01' }, { id: 'b', date: '2026-12-02' }]), ['b', 'a']);

// same day: publishedAt decides, regardless of filename or input order
const day = '2026-12-09';
const early = { id: 'cognition', date: day, publishedAt: '2026-12-09T14:24:00.000Z' };
const mid = { id: 'ia-saude', date: day, publishedAt: '2026-12-09T14:34:00.000Z' };
const late = { id: 'explosao', date: day, publishedAt: '2026-12-09T18:49:00.000Z' };
assert.deepStrictEqual(order([early, late, mid]), ['explosao', 'ia-saude', 'cognition']);
assert.deepStrictEqual(order([late, mid, early]), ['explosao', 'ia-saude', 'cognition']);

// a post with publishedAt is newer than a legacy one without it on the same day
assert.deepStrictEqual(order([{ id: 'legacy', date: day }, late]), ['explosao', 'legacy']);

// no publishedAt anywhere: deterministic by id, independent of input order
const x = { id: 'x', date: day }, y = { id: 'y', date: day };
assert.deepStrictEqual(order([y, x]), order([x, y]));

console.log('post order: all checks passed');
