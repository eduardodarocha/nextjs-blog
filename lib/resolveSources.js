// Search grounding returns temporary `grounding-api-redirect` links that 404
// after a few weeks. Everything cited in a post must be resolved to the real
// publisher URL before it is committed.

const REDIRECT_PREFIX = 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/';
const MAX_SOURCES = 5;
const SOURCES_SECTION = /^##\s+(Fontes|Referências)\b[^\n]*\n[\s\S]*?(?=^##\s|(?![\s\S]))/gim;

export function isGroundingRedirect(uri) {
  return uri.startsWith(REDIRECT_PREFIX);
}

// `dead` means the redirect is gone for good; `error` means we could not tell
// (timeout, 429, 5xx) and the caller should not destroy anything over it.
export async function resolveRedirect(uri, fetchImpl = fetch) {
  if (!isGroundingRedirect(uri)) return { status: 'ok', url: uri };
  try {
    const res = await fetchImpl(uri, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location?.startsWith('http')) {
      return { status: 'ok', url: location };
    }
    return { status: res.status === 404 || res.status === 410 ? 'dead' : 'error' };
  } catch {
    return { status: 'error' };
  }
}

export function formatSourceLink(url) {
  const { hostname, pathname } = new URL(url);
  let label = `${hostname.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}`;
  if (label.length > 90) label = `${label.slice(0, 87)}...`;
  label = label.replace(/[[\]_*`<>]/g, '\\$&');
  const href = url.replace(/\(/g, '%28').replace(/\)/g, '%29');
  return `[${label}](${href})`;
}

export async function resolveGroundingSources(aiResponse, fetchImpl = fetch) {
  const chunks = aiResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const uris = chunks.map((chunk) => chunk.web?.uri).filter(Boolean);
  const results = await Promise.all(uris.map((uri) => resolveRedirect(uri, fetchImpl)));
  const urls = results.filter((r) => r.status === 'ok').map((r) => r.url);
  return [...new Set(urls)].slice(0, MAX_SOURCES);
}

// Replaces any model-written sources section with the verified URLs. Must run
// after the editor pass so no model gets a chance to rewrite them.
export function appendSources(body, urls) {
  if (urls.length === 0) return body;
  const clean = body.replace(SOURCES_SECTION, '').trimEnd();
  const lines = urls.map((url) => `- ${formatSourceLink(url)}`).join('\n');
  return `${clean}\n\n## Fontes\n\n${lines}`;
}
