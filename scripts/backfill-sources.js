// One-off: rewrite grounding redirect links in posts/ to the real publisher
// URLs, and remove the ones that are already dead.
// Run: node scripts/backfill-sources.js
const fs = require('fs');
const path = require('path');
const { resolveRedirect, formatSourceLink } = require('../lib/resolveSources');

const postsDir = path.join(__dirname, '..', 'posts');
const LINK = /\[([^\]]*)\]\((https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\/[^)\s]+)\)/g;
const EMPTY_SECTION = /^##\s+(Fontes|Referências)[^\n]*\n\s*(?=^##\s|(?![\s\S]))/gim;

async function main() {
  const totals = { ok: 0, dead: 0, error: 0 };
  const report = [];

  for (const file of fs.readdirSync(postsDir).filter((f) => f.endsWith('.md'))) {
    const filePath = path.join(postsDir, file);
    const original = fs.readFileSync(filePath, 'utf8');
    const matches = [...original.matchAll(LINK)];
    if (matches.length === 0) continue;

    let text = original;
    const removed = [];
    // Sequential on purpose: a burst of requests risks being rate limited.
    for (const [link, label, uri] of matches) {
      const result = await resolveRedirect(uri);
      totals[result.status] += 1;
      if (result.status === 'ok') {
        text = text.replace(link, () => formatSourceLink(result.url));
      } else if (result.status === 'dead') {
        removed.push(label);
        const listItem = text.split('\n').find((line) => line.replace(/^\s*[-*]\s+/, '') === link);
        text = listItem ? text.replace(`${listItem}\n`, '').replace(listItem, '') : text.replace(link, label);
      }
    }

    text = `${text.replace(EMPTY_SECTION, '').trimEnd()}\n`;
    if (text !== original) fs.writeFileSync(filePath, text);
    if (removed.length) report.push(`${file}: removed ${removed.length} dead (${removed.join(', ')})`);
  }

  console.log(report.join('\n'));
  console.log(`resolved=${totals.ok} dead=${totals.dead} unknown(left untouched)=${totals.error}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
