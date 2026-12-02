// Site-wide metadata and the <title> builder. Kept free of React / CSS imports
// so it can be unit-tested and reused from API routes (sitemap, rss, robots).
// components/layout.js re-exports these for existing import sites.

export const name = "Eduardo Rocha";
export const siteTitle = "Eduardo Rocha — Desenvolvedor de Software Focado em IA";
export const siteDescription =
  "Blog de Eduardo Rocha, desenvolvedor focado em IA. Artigos em português sobre inteligência artificial, LLMs, agentes autônomos e engenharia de software.";
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.eduardorocha.dev"
).replace(/\/$/, "");
export const defaultOgImage = `${siteUrl}/og-default.png`;

export const linkedInUrl = "https://www.linkedin.com/in/eduardo-rocha-dev/";
export const githubUrl = "https://github.com/eduardodarocha";
export const authorUrl = `${siteUrl}/sobre`;
// Single author entity: every JSON-LD block refers to the same @id.
export const authorJsonLd = {
  "@type": "Person",
  "@id": `${authorUrl}#eduardo-rocha`,
  name,
  url: authorUrl,
  image: `${siteUrl}/images/profile.png`,
  jobTitle: "Desenvolvedor de Software Focado em IA",
  sameAs: [linkedInUrl, githubUrl],
};

export const techStack = [
  "JavaScript",
  "React",
  "Next.js",
  "Ruby on Rails",
  "Node.js",
  "CSS",
  "Python",
  "LLM APIs",
  "Prompt Engineering",
];

const BRAND_SUFFIX = ` | ${name}`;
// Longest base title that still leaves room for the brand suffix without
// pushing the <title> past ~60 rendered characters.
const SUFFIX_HEADROOM = 45;

// The <title> tag. Home uses the site title verbatim (appending the suffix
// there produced "… Software Developer | Eduardo Rocha"). Article pages prefer
// `seoTitle` (a <=60-char frontmatter field) over the on-page H1, and only get
// the brand suffix when the base is short enough to keep the whole thing tight.
export function buildPageTitle({ home, seoTitle, title } = {}) {
  if (home) return siteTitle;
  const base = seoTitle || title;
  if (!base) return siteTitle;
  return base.length <= SUFFIX_HEADROOM ? `${base}${BRAND_SUFFIX}` : base;
}
