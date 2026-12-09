import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';

const postsDirectory = path.join(process.cwd(), 'posts');

// Helper to calculate reading time
function calculateReadingTime(text) {
  const wordsPerMinute = 200;
  const wordCount = text.trim().split(/\s+/).length;
  const minutes = Math.ceil(wordCount / wordsPerMinute);
  const formattedMinutes = String(minutes).padStart(2, '0');
  return `EST_TIME: ${formattedMinutes}_MIN`;
}

// Category mapping helper
function deriveCategory(title, content) {
  const text = (title + ' ' + content).toLowerCase();
  if (text.includes('agent') || text.includes('autônomo') || text.includes('autonomous')) {
    return 'autonomous_agents';
  }
  if (text.includes('llm') || text.includes('prompt') || text.includes('rag') || text.includes('model')) {
    return 'llm_ops';
  }
  if (text.includes('ssr') || text.includes('static') || text.includes('next') || text.includes('render')) {
    return 'web_architecture';
  }
  return 'ai_engineering';
}

// Newest first. `date` only has day granularity, so posts published on the same
// day are ordered by `publishedAt` (full timestamp); without it the order would
// fall back to filename order and the INDEX numbers would shuffle whenever a new
// post lands on an already-used day. Posts without publishedAt sort as the
// oldest of their day, then by id so the order is always deterministic.
export function compareNewestFirst(a, b) {
  const dayDiff = new Date(b.date || '1970-01-01') - new Date(a.date || '1970-01-01');
  if (dayDiff !== 0) return dayDiff;
  const stamp = (p) => (p.publishedAt ? new Date(p.publishedAt).getTime() : 0);
  const tsDiff = stamp(b) - stamp(a);
  if (tsDiff !== 0) return tsDiff;
  return String(a.id).localeCompare(String(b.id));
}

export function getSortedPostsData() {
  // Get .md file names under /posts
  const fileNames = fs.readdirSync(postsDirectory).filter((fileName) => fileName.endsWith('.md'));
  
  const allPostsData = fileNames.map((fileName) => {
    // Remove ".md" from file name to get id/slug
    const id = fileName.replace(/\.md$/, '');

    // Read markdown file as string
    const fullPath = path.join(postsDirectory, fileName);
    const fileContents = fs.readFileSync(fullPath, 'utf8');

    // Use gray-matter to parse post metadata
    const matterResult = matter(fileContents);
    const content = matterResult.content || '';

    // Calculate reading time and category
    const readingTime = calculateReadingTime(content);
    const category = matterResult.data.category || deriveCategory(matterResult.data.title || id, content);
    // Prefer frontmatter description/excerpt, fallback to clean truncated excerpt (cut at word boundary, ~155 chars)
    const rawExcerpt = content
      .replace(/^#+.*$/gm, '')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\[.*?\]\(.*?\)/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const truncated = rawExcerpt.length > 155 ? rawExcerpt.slice(0, 155).split(' ').slice(0, -1).join(' ') + '...' : rawExcerpt + (rawExcerpt ? '...' : '');
    const excerpt = matterResult.data.excerpt || matterResult.data.description || truncated;
    const description = matterResult.data.description || excerpt;

    return {
      id,
      readingTime,
      category,
      excerpt,
      description,
      content,
      ...matterResult.data,
      ...(matterResult.data.date instanceof Date && { date: matterResult.data.date.toISOString().slice(0, 10) }),
      ...(matterResult.data.updated instanceof Date && { updated: matterResult.data.updated.toISOString().slice(0, 10) }),
    };
  });

  const sorted = allPostsData.sort(compareNewestFirst);

  const totalPosts = sorted.length;

  // Assign INDEX_01 to the oldest post, and highest index (totalPosts) to the newest post
  return sorted.map((post, idx) => {
    const indexNum = totalPosts - idx;
    return {
      ...post,
      indexLabel: `// INDEX_${String(indexNum).padStart(2, '0')}`,
    };
  });
}

export function getAllPostIds() {
  const fileNames = fs.readdirSync(postsDirectory).filter((fileName) => fileName.endsWith('.md'));

  return fileNames.map((fileName) => {
    return {
      params: {
        id: fileName.replace(/\.md$/, ''),
      },
    };
  });
}

export async function getPostData(id) {
  const fullPath = path.join(postsDirectory, `${id}.md`);
  const fileContents = fs.readFileSync(fullPath, 'utf8');

  // Use gray-matter to parse the post metadata section
  const matterResult = matter(fileContents);
  let content = matterResult.content || '';

  // The page renders the frontmatter title as the H1, so drop a leading H1 from
  // the body even when its wording differs (the editor pass may retitle a post).
  const title = matterResult.data.title || id;
  content = content.replace(/^\s*#[ \t]+[^\n]*(\n|$)/, '');

  // Use remark to convert markdown into HTML string
  const processedContent = await remark()
    .use(html)
    .process(content);
  const contentHtml = processedContent.toString();

  const readingTime = calculateReadingTime(content);
  const category = matterResult.data.category || deriveCategory(title || id, content);
  const rawExcerpt = content
    .replace(/^#+.*$/gm, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const truncated = rawExcerpt.length > 155 ? rawExcerpt.slice(0, 155).split(' ').slice(0, -1).join(' ') + '...' : rawExcerpt + (rawExcerpt ? '...' : '');
  const excerpt = matterResult.data.excerpt || matterResult.data.description || truncated;
  const description = matterResult.data.description || excerpt;

  // Unquoted YAML dates parse as Date objects, which Next cannot serialize.
  const { updated, date } = matterResult.data;
  const asString = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

  return {
    id,
    contentHtml,
    readingTime,
    category,
    excerpt,
    description,
    content,
    ...matterResult.data,
    ...(date && { date: asString(date) }),
    ...(updated && { updated: asString(updated) }),
  };
}