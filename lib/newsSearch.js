// Recent-news retrieval for the trend agent, via Tavily's free tier
// (https://tavily.com). It replaces Gemini's googleSearch grounding, whose
// quota was returning 429 RESOURCE_EXHAUSTED on every call.
//
// Only real, dated results are kept: the model writes from these snippets and
// the cited sources are these URLs, so nothing in the article's "Fontes"
// section can be invented by the model.

const TAVILY_URL = 'https://api.tavily.com/search';
const MAX_PER_QUERY = 8;
const MAX_ARTICLES = 12;
const MAX_SNIPPET_CHARS = 700;

// Several narrow queries cover the ecosystem better than one broad query.
export const NEWS_QUERIES = [
  'artificial intelligence new model release announcement',
  'AI startup funding acquisition deal',
  'AI research breakthrough OR new AI tool launch',
];

export async function searchNews({ apiKey, query, days, fetchImpl = fetch }) {
  const res = await fetchImpl(TAVILY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      query,
      topic: 'news',
      days,
      max_results: MAX_PER_QUERY,
      search_depth: 'basic',
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const err = new Error(`Tavily search failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return data.results || [];
}

// Merges, de-duplicates by URL, drops anything outside the window (or
// undated, since recency cannot be verified) and keeps the best-scored items.
export function selectArticles(results, { since, now = new Date() }) {
  const seen = new Set();
  return results
    .filter((r) => r?.url && r.content && r.published_date)
    .filter((r) => {
      const t = Date.parse(r.published_date);
      return !Number.isNaN(t) && t >= since.getTime() && t <= now.getTime() + 24 * 60 * 60 * 1000;
    })
    .filter((r) => !seen.has(r.url) && seen.add(r.url))
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, MAX_ARTICLES);
}

export async function fetchRecentNews({ apiKey, days = 7, now = new Date(), fetchImpl = fetch }) {
  const settled = await Promise.allSettled(
    NEWS_QUERIES.map((query) => searchNews({ apiKey, query, days, fetchImpl })),
  );
  const failures = settled.filter((s) => s.status === 'rejected');
  // One failed query is tolerable; all of them failing is an outage and must
  // surface (bad key, exhausted credits) instead of producing an empty post.
  if (failures.length === settled.length) throw failures[0].reason;

  const results = settled.filter((s) => s.status === 'fulfilled').flatMap((s) => s.value);
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const articles = selectArticles(results, { since, now });
  if (articles.length === 0) {
    throw new Error(`No dated news results in the last ${days} days; refusing to write a post without sources.`);
  }
  return articles;
}

export function formatNewsForPrompt(articles) {
  return articles
    .map((a, i) => {
      const date = new Date(a.published_date).toISOString().slice(0, 10);
      const snippet = a.content.replace(/\s+/g, ' ').trim().slice(0, MAX_SNIPPET_CHARS);
      return `[${i + 1}] ${a.title || a.url}\nData: ${date}\nURL: ${a.url}\nResumo: ${snippet}`;
    })
    .join('\n\n');
}

// URLs to cite under "Fontes". The model reports which numbered articles it
// relied on (`sources: [1, 4]` in its frontmatter); those are cited in the
// order given. Out-of-range or non-numeric entries are ignored, and if
// nothing usable remains the top-ranked articles are cited instead, so a bad
// response can never produce a post without sources.
export function sourceUrls(articles, cited, max = 6) {
  const picked = [];
  for (const n of Array.isArray(cited) ? cited : []) {
    const article = Number.isInteger(n) ? articles[n - 1] : undefined;
    if (article && !picked.includes(article.url)) picked.push(article.url);
  }
  if (picked.length > 0) return picked.slice(0, max);
  return articles.slice(0, 5).map((a) => a.url);
}
