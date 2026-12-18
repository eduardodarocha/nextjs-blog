import { Octokit } from '@octokit/rest';
import { GoogleGenAI } from '@google/genai';
import matter from 'gray-matter';
import { authenticateCron } from '../../../lib/cronAuth';
import { slugify, listExistingPostFiles, publishPostAsPR } from '../../../lib/githubPublisher';
import { generateWithRetry } from '../../../lib/geminiRetry';
import { editPost } from '../../../lib/editorAgent';
import { appendSources } from '../../../lib/resolveSources';
import { fetchRecentNews, formatNewsForPrompt, sourceUrls } from '../../../lib/newsSearch';
import { reportCronFailure } from '../../../lib/cronAlert';
import { CONTENT_GUIDELINES } from '../../../lib/contentGuidelines';
import { ANTI_SLOP_GUIDELINES } from '../../../lib/antiSlopGuidelines';

export const config = {
  // News retrieval adds a few seconds on top of the ~41s the sibling generator
  // already takes, so this needs the same explicit ceiling as
  // generate-post.js — see that file for why 300 requires Fluid Compute.
  maxDuration: 300,
};

// Trend agent: Mon/Wed. Same PT-BR, didactic voice as the Friday generator,
// but grounded in last-7-days news fetched from Tavily (lib/newsSearch.js)
// instead of the model's general knowledge, so the topic is whatever is
// actually trending in the AI industry/ecosystem right now. Gemini's own
// googleSearch tool is not used: its quota rejected every call with a 429.
export default async function handler(req, res) {
  if (!authenticateCron(req, res)) return;

  const githubToken = process.env.GITHUB_TOKEN;
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (!githubToken) {
    return res.status(500).json({ error: 'Missing GITHUB_TOKEN environment variable.' });
  }

  if (!geminiApiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY environment variable.' });
  }

  const rawOwner = process.env.GITHUB_OWNER;
  const rawRepo = process.env.GITHUB_REPO;
  const owner = (!rawOwner || rawOwner === 'your_github_username') ? 'eduardodarocha' : rawOwner;
  const repo = (!rawRepo || rawRepo === 'your_repository_name') ? 'nextjs-blog' : rawRepo;
  const defaultBranch = process.env.GITHUB_BRANCH || 'main';

  const octokit = new Octokit({ auth: githubToken });
  const ai = new GoogleGenAI({ apiKey: geminiApiKey });

  try {
    const existingFiles = await listExistingPostFiles({ octokit, owner, repo, ref: defaultBranch });
    const existingTitles = existingFiles.map((f) => f.replace(/\.md$/, ''));

    // The model has no clock: without explicit dates it treats anything it
    // remembers as "recent" (e.g. year-old model launches), so the window is
    // spelled out in the prompt.
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const toISODate = (d) => d.toISOString().slice(0, 10);

    const tavilyKey = process.env.TAVILY_API_KEY;
    if (!tavilyKey) throw new Error('Missing TAVILY_API_KEY environment variable.');
    const articles = await fetchRecentNews({ apiKey: tavilyKey, days: 7, now: today });

    const prompt = `Você é um jornalista especializado em Inteligência Artificial, cobrindo o ecossistema de IA (novos modelos, lançamentos, financiamentos, ferramentas e pesquisas) para um blog técnico em Português do Brasil.

Hoje é ${toISODate(today)}. Abaixo estão notícias REAIS publicadas no ecossistema de IA ENTRE ${toISODate(weekAgo)} E ${toISODate(today)} (últimos 7 dias). Escolha o acontecimento mais relevante (ou um conjunto coeso de acontecimentos relacionados) e escreva um artigo sobre isso.

NOTÍCIAS:
${formatNewsForPrompt(articles)}

REGRAS:
1. O artigo DEVE ser em Português do Brasil.
2. O tema deve ser uma tendência ou notícia REAL e ATUAL do ecossistema de IA (lançamentos de modelos, movimentos de mercado, novas ferramentas, pesquisas relevantes) — não um tópico genérico atemporal.
2.1. RECÊNCIA OBRIGATÓRIA: o evento central do artigo deve ter sido publicado/anunciado nos últimos 7 dias (a partir de ${toISODate(weekAgo)}). Use a data informada em cada notícia. Descarte lançamentos, modelos ou eventos mais antigos que isso, mesmo que sejam conhecidos ou importantes — não escreva sobre modelos ou eventos de meses ou anos atrás. Cite a data do evento no artigo.
3. Não repita estes tópicos existentes no blog: ${existingFiles.join(', ')}.
4. O conteúdo deve ser rico em detalhes, com títulos (##, ###), exemplos práticos, blocos de código se aplicável, em estilo didático e aprofundado. Termine quando o argumento terminar.
5. Baseie TODAS as afirmações factuais apenas nas notícias acima; não invente números, datas, citações ou links, e não inclua seção de fontes (ela será adicionada automaticamente).
6. No campo "sources" do Frontmatter, liste os números [N] de TODAS as notícias acima em que você baseou afirmações do artigo (a notícia principal primeiro) e apenas dessas. Não liste notícias que você não usou.

${CONTENT_GUIDELINES}

${ANTI_SLOP_GUIDELINES}
As regras de estrutura do blog, acima, continuam valendo mesmo quando o guia sugerir o contrário.

FORMATO DE SAÍDA:
Gere o artigo exatamente com o Frontmatter YAML no topo e o conteúdo Markdown logo abaixo:

---
title: "Título claro e específico em Português"
slug: "slug-do-artigo-em-kebab-case"
sources: [1, 4]
---

# Título do Artigo

Conteúdo completo em Markdown...`;

    const aiResponse = await generateWithRetry(ai, {
      contents: prompt,
    });

    let rawText = (aiResponse.text || '').trim();
    if (rawText.startsWith('```markdown')) {
      rawText = rawText.replace(/^```markdown\s*/i, '').replace(/```\s*$/, '').trim();
    } else if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
    }

    const parsedData = matter(rawText);
    const title = parsedData.data.title;
    let slug = parsedData.data.slug;

    if (!title) {
      console.error('[cron:trend] no title in AI output. Raw response:', rawText);
      return res.status(500).json({
        error: 'Failed to extract article title from AI output.',
      });
    }

    if (!slug) {
      slug = title;
    }

    const cleanSlug = slugify(slug);
    const draftBody = parsedData.content.trim();

    // Cited sources are real URLs from the fetched articles; the model only
    // chooses which numbered articles it used, it never writes a URL.
    const sources = sourceUrls(articles, parsedData.data.sources);

    // Editor agent reviews and corrects the draft before it's committed.
    const edited = await editPost({ ai, title, content: draftBody, existingTitles });

    const { pr, fileName, branch } = await publishPostAsPR({
      octokit,
      owner,
      repo,
      defaultBranch,
      title: edited.title,
      seoTitle: edited.seoTitle,
      description: edited.description,
      cleanSlug,
      existingFiles,
      bodyContent: appendSources(edited.content, sources),
      category: edited.category,
      tags: edited.tags,
      branchPrefix: 'draft/trend-post',
      commitMessage: `feat(blog): adicionei novo post de tendências sobre IA - "${edited.title}"`,
      prTitle: `🔥 Novo Post de Tendências IA: ${edited.title}`,
      prBodyExtra: `### 🔥 Artigo de Tendências Gerado Automaticamente por IA (com notícias dos últimos 7 dias)

**Título:** ${edited.title}
${edited.edited ? '\n✏️ Revisado automaticamente pelo Agente Editor antes deste PR.' : ''}`,
    });

    console.log('[cron:trend] pull request created', pr.html_url);

    return res.status(200).json({
      success: true,
      message: 'Post de tendências sobre IA gerado com sucesso e Pull Request criado!',
      title: edited.title,
      slug: fileName.replace(/\.md$/, ''),
      branch,
      prUrl: pr.html_url,
    });
  } catch (error) {
    console.error('[cron:trend] failed:', error.status || '', error.message, error);
    const alertUrl = await reportCronFailure({ octokit, owner, repo, job: 'generate-trend-post', error });
    return res.status(500).json({
      error: error.message || 'Erro ao gerar post de tendências via Vercel Cron.',
      upstreamStatus: error.status,
      alertUrl,
    });
  }
}
