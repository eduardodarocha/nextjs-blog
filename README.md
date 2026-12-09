# 🚀 Next.js Blog - Publicador Autônomo de IA

Um blog moderno construído com **Next.js**, **Static Site Generation (SSG)** e arquivos **Markdown**, equipado com um **sistema autônomo multi-agente de geração de artigos por Inteligência Artificial**.

Três agentes colaboram via **Google Gemini API**, **Tavily** e **Vercel Cron**: um **agente de tendências** que busca as notícias dos últimos 7 dias do ecossistema de IA (Seg/Qua), um **agente gerador** de artigos aprofundados sobre temas atemporais (Sex), e um **agente editor** que revisa e corrige todo rascunho antes de submetê-lo automaticamente como **Pull Request no GitHub** para sua aprovação e deploy via **Vercel**.

---

## 📑 Sumário

- [Destaques e Funcionalidades](#-destaques-e-funcionalidades)
- [Arquitetura do Sistema](#-arquitetura-do-sistema)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Tecnologias Utilizadas](#-tecnologias-utilizadas)
- [Variáveis de Ambiente](#-variáveis-de-ambiente)
- [Como Rodar Localmente](#-como-rodar-localmente)
- [Testando o Gerador de IA Localmente](#-testando-o-gerador-de-ia-localmente)
- [Testes Unitários](#-testes-unitários)
- [Configuração de Deploy no Vercel](#-configuração-de-deploy-no-vercel)
- [Alertas de Falha e Solução de Problemas](#-alertas-de-falha-e-solução-de-problemas)

---

## ✨ Destaques e Funcionalidades

- ⚡ **Next.js Static Generation (SSG)**: Desempenho ultrarrápido servindo páginas pré-renderizadas via CDN.
- 📝 **Postagens em Markdown com Frontmatter**: Gestão simples e flexível de conteúdo através de arquivos `.md` na pasta `posts/`.
- 🤖 **Três Agentes de IA Especializados**:
  - **🔥 Agente de Tendências** (Seg/Qua): busca no Tavily as notícias dos últimos 7 dias do ecossistema de IA e escreve um artigo sobre elas. As fontes citadas são os links reais das notícias que o artigo de fato usou (o modelo indica quais, mas nunca escreve URLs).
  - **📚 Agente Gerador** (Sex): escreve artigos aprofundados e didáticos sobre temas atemporais do ecossistema de IA (LLMs, Agentes Autônomos, RAG, Engenharia de Prompt, Ética, etc.).
  - **✏️ Agente Editor**: revisa e corrige gramática, estrutura e consistência factual de todo rascunho antes de qualquer Pull Request ser aberto.
  - **Resiliência**: erros temporários do Gemini (500/503/504) são repetidos com espera e, se persistirem, a chamada cai para um segundo modelo (`lib/geminiRetry.js`). Erros de cota (429) não são repetidos.
  - **Idioma**: Artigos gerados estritamente em **Português do Brasil**.
  - **Evita Tópicos Duplicados**: O sistema consulta os artigos existentes no repositório antes de gerar novos temas.
- 🔀 **Fluxo de Trabalho via Pull Request no GitHub**:
  - Cada agente cria seu próprio branch (`draft/trend-post-<slug>` ou `draft/ia-post-<slug>`) e commita o novo arquivo em `posts/`.
  - Abre automaticamente um **Pull Request no GitHub** com resumo do artigo e o selo de revisão do Agente Editor.
  - Ao aprovar e fazer o merge do PR, o Vercel realiza o **deploy automático** do novo post!
- 🚨 **Alerta de Falha**: se um cron falhar, ele abre uma Issue no GitHub com o erro (`lib/cronAlert.js`). Os logs do plano Hobby do Vercel duram ~30 minutos, então a Issue é o registro que sobra.
- 🔎 **SEO e GEO**: sitemap, RSS, robots, metadados Open Graph por post e página [`/sobre`](./pages/sobre.js) com currículo e sinais de autoria.

---

## 🏗️ Arquitetura do Sistema

```mermaid
flowchart TD
    A1[🕒 Vercel Cron - Seg/Qua às 08:00 BRT / 11:00 UTC] -->|Trigger HTTP| B1[⚡ /api/cron/generate-trend-post]
    A2[🕒 Vercel Cron - Sex às 08:00 BRT / 11:00 UTC] -->|Trigger HTTP| B2[⚡ /api/cron/generate-post]
    B1 -->|Verifica CRON_SECRET| C{Autenticado?}
    B2 -->|Verifica CRON_SECRET| C
    C -- Não --> D[❌ 401/500 Unauthorized]
    C -- Sim --> E[🐙 GitHub API: Busca títulos existentes em posts/]
    E --> N[📰 Tavily: notícias dos últimos 7 dias]
    N --> F1[🔎 Agente de Tendências: Gemini + notícias]
    E --> F2[🧠 Agente Gerador: Gemini]
    F1 --> G[✏️ Agente Editor: Revisa e corrige o rascunho]
    F2 --> G
    F1 -. "Gemini 503: retry + modelo reserva" .-> F1
    G --> H[🌿 GitHub API: Cria branch e commita posts/slug.md]
    H --> I[🔀 GitHub API: Abre Pull Request no repositório]
    I --> J[📱 Você recebe a notificação do PR no GitHub]
    J -->|Aprovar & Merge| K[🚀 Vercel Auto-Deploy do Blog Atualizado!]
    F1 -- Falha --> X[🚨 GitHub Issue cron-failure]
    F2 -- Falha --> X
    G -- Falha --> X
    H -- Falha --> X
```

---

## 📁 Estrutura do Projeto

```text
nextjs-blog/
├── components/          # Componentes React (Layout, Date, CommandPalette)
├── docs/
│   └── VERCEL_CRON_SETUP.md  # Instruções detalhadas de configuração do Cron
├── lib/
│   ├── posts.js               # Utilitários para ler e parsear Markdown da pasta posts/
│   ├── siteMeta.js            # Metadados do site e construtor do <title>
│   ├── resume.js              # Currículo exibido em /sobre
│   ├── cronAuth.js            # Autenticação compartilhada do CRON_SECRET
│   ├── cronAlert.js           # Abre/atualiza a Issue `cron-failure` quando um cron falha
│   ├── geminiRetry.js         # Retry com espera + modelo reserva para erros 500/503/504 do Gemini
│   ├── newsSearch.js          # Notícias dos últimos 7 dias via Tavily + escolha das fontes citadas
│   ├── resolveSources.js      # Insere a seção "Fontes" (e resolve links antigos de grounding)
│   ├── contentGuidelines.js   # Regras de escrita compartilhadas pelos geradores e pelo editor
│   ├── validatePostStructure.js # Barra posts com a estrutura Markdown colapsada
│   ├── githubPublisher.js     # Slugify + branch/commit/PR compartilhados entre os agentes
│   └── editorAgent.js         # Agente Editor: revisa e corrige o rascunho antes do PR
├── pages/
│   ├── _app.js          # Encapsulador global da aplicação
│   ├── index.js         # Página inicial listando os posts
│   ├── sobre.js         # Página "Sobre" (currículo e sinais de autoria)
│   ├── rss.xml.js       # Feed RSS
│   ├── sitemap.xml.js   # Sitemap
│   ├── robots.txt.js    # robots.txt
│   ├── api/
│   │   ├── hello.js
│   │   └── cron/
│   │       ├── generate-post.js       # Agente Gerador (Sex) + Gemini API + GitHub API
│   │       └── generate-trend-post.js # Agente de Tendências (Seg/Qua) + Tavily News
│   └── posts/
│       └── [id].js      # Rota dinâmica para exibição de artigos individuais
├── posts/               # Arquivos Markdown contendo as postagens do blog
│   ├── ia-ciberseguranca-ataque-defesa-automatizados.md
│   ├── ia-saude-diagnostico-clinico-inteligente.md
│   ├── governanca-regulacao-ia-ai-act-marco-legal-brasileiro.md
│   └── ...                # demais artigos gerados pelos agentes
├── public/              # Arquivos estáticos (imagens, favicons)
├── scripts/
│   ├── test-cron.js              # Testa o Agente Gerador (generate-post) localmente
│   ├── test-trend-cron.js        # Testa o Agente de Tendências (generate-trend-post) localmente
│   ├── test-direct.js            # Gera um post direto (sem passar pela rota da API)
│   ├── test-news-search.js       # Unitário: Tavily, escolha de fontes e alerta (sem rede)
│   ├── test-gemini-retry.js      # Unitário: retry e modelo reserva do Gemini (sem rede)
│   ├── test-resolve-sources.js   # Unitário: seção "Fontes"
│   ├── test-validate-structure.js # Unitário: validação da estrutura Markdown
│   ├── test-page-title.js        # Unitário: construção do <title>
│   ├── generate-og-image.js      # Gera as imagens Open Graph 1200x630 dos posts
│   └── backfill-sources.js       # Pontual: troca links de grounding antigos pelas URLs reais
├── styles/              # Estilos CSS (Global e Módulos)
├── vercel.json          # Configuração dos dois Vercel Schedules (crons)
├── .env.example         # Exemplo de variáveis de ambiente
├── package.json
└── README.md            # Documentação completa do projeto
```

---

## 🛠️ Tecnologias Utilizadas

- **Framework Web**: [Next.js 16](https://nextjs.org/) (Pages Router, React 18)
- **IA Generativa**: [@google/genai](https://www.npmjs.com/package/@google/genai) (Google Gemini API: `gemini-3.8-flash`, com `gemini-3.5-flash-lite` e `gemini-2.5-flash` como modelos reserva)
- **Notícias**: [Tavily](https://tavily.com/) (plano gratuito) alimenta o Agente de Tendências via `fetch`, sem dependência extra
- **Integração GitHub**: [@octokit/rest](https://www.npmjs.com/package/@octokit/rest) (GitHub REST API)
- **Parse de Markdown**: `gray-matter`, `remark`, `remark-html`
- **Imagens**: `sharp` (cartões Open Graph)
- **Datas**: `date-fns`
- **Hospedagem & Automação**: [Vercel](https://vercel.com/) (Vercel Cron & Deployments)

---

## 🔑 Variáveis de Ambiente

Crie um arquivo `.env.local` na raiz do projeto (utilize o [`.env.example`](./.env.example) como base):

```env
# Chave da API do Google Gemini (Gratuito em https://aistudio.google.com/)
GEMINI_API_KEY=sua_chave_gemini_aqui

# Chave da API Tavily (notícias do Agente de Tendências; gratuito em https://tavily.com)
TAVILY_API_KEY=sua_chave_tavily_aqui

# Token de Acesso Pessoal do GitHub (permissões: Contents, Pull Requests e Issues — Issues é usado para o alerta de falha dos crons)
GITHUB_TOKEN=seu_github_token_aqui

# Detalhes do Repositório GitHub
GITHUB_OWNER=<github name>
GITHUB_REPO=<github repository>
GITHUB_BRANCH=main

# Token de Segurança do Vercel Cron
CRON_SECRET=seu_segredo_cron_aqui
```

---

## 💻 Como Rodar Localmente

1. **Instalar dependências**:
   ```bash
   npm install
   ```

2. **Iniciar o servidor de desenvolvimento**:
   ```bash
   npm run dev
   ```
   Acesse a aplicação em `http://localhost:3000`.

3. **Verificar a build de produção**:
   ```bash
   npm run build
   ```

---

## 🧪 Testando o Gerador de IA Localmente

Você pode simular a execução do Vercel Cron na sua máquina local:

1. Certifique-se de que o servidor local está rodando em um terminal (`npm run dev`).
2. Preencha o arquivo `.env.local` com suas chaves reais (`GEMINI_API_KEY`, `GITHUB_TOKEN` e, para o Agente de Tendências, `TAVILY_API_KEY`).
3. Em outro terminal, execute o comando de teste do agente desejado:
   ```bash
   npm run test:cron        # Agente Gerador (mesmo fluxo de Sexta-feira)
   npm run test:trend-cron  # Agente de Tendências (mesmo fluxo de Seg/Qua)
   ```
4. O script enviará a requisição para a rota correspondente, que buscará as notícias (só no Agente de Tendências), chamará a IA do Gemini, o Agente Editor (que revisa e corrige o rascunho), gerará o post em Português e abrirá o Pull Request no seu GitHub!

> ⚠️ Isso cria um Pull Request **real** no repositório configurado em `GITHUB_OWNER`/`GITHUB_REPO` e consome cota do Gemini e do Tavily.

---

## ✅ Testes Unitários

Não precisam de rede, chaves nem do servidor rodando:

```bash
npm run test:news       # Tavily: janela de datas, escolha das fontes citadas e alerta de falha
npm run test:retry      # Gemini: retry em 503 e modelo reserva (429/4xx não são repetidos)
npm run test:sources    # Seção "Fontes"
npm run test:validate   # Validação da estrutura Markdown
npm run test:title      # Construção do <title>
```

---

## 🌐 Configuração de Deploy no Vercel

1. Suba as alterações para o seu repositório no **GitHub** (`git push origin main`).
2. Importe o projeto no [Vercel Dashboard](https://vercel.com/).
3. Vá em **`Settings > Environment Variables`** no Vercel e adicione (marcando o ambiente **Production**):
   - `GEMINI_API_KEY`
   - `TAVILY_API_KEY`
   - `GITHUB_TOKEN` (com permissão de **Issues**, para o alerta de falha)
   - `CRON_SECRET`

   > ⚠️ As variáveis de ambiente são vinculadas ao deploy no momento do build. Depois de
   > adicionar ou alterar qualquer uma delas, **refaça o deploy de produção** — caso contrário
   > a função continuará enxergando o valor antigo (ou `undefined`, o que resulta em `401`).
4. O Vercel detectará automaticamente o arquivo [`vercel.json`](./vercel.json) e agendará **dois** Cron Jobs (o máximo permitido no plano Hobby):
   - `/api/cron/generate-trend-post` — **Segunda e Quarta às 11:00 UTC (08:00 BRT)**: Agente de Tendências.
   - `/api/cron/generate-post` — **Sexta às 11:00 UTC (08:00 BRT)**: Agente Gerador.

   > ℹ️ No plano **Hobby**, o Vercel dispara o Cron em qualquer momento dentro da hora
   > agendada (11:00–11:59 UTC / 08:00–08:59 BRT) para distribuir a carga entre as contas.
5. Para testar em produção sem esperar o horário, use **Run** no schedule, no painel do Vercel. Esperado: resposta `200` e um Pull Request `draft/trend-post-*` ou `draft/ia-post-*`.

---

## 🚨 Alertas de Falha e Solução de Problemas

- **Alerta**: quando um cron falha, uma Issue `🚨 Cron failed: <job>` (rótulo `cron-failure`) é aberta com o erro. Falhas seguintes comentam nela. **Feche a Issue depois de corrigir** para rearmar o alerta.
- **Logs**: no plano Hobby duram só ~30 minutos. Leia logo após a falha: `vercel logs --since 30m --query 'level:error'`.
- **Erros comuns**: Gemini `429` (cota), Gemini `503` (repetido automaticamente), Tavily `401`/`432` (chave ou créditos).
- **Deploy**: não use **Redeploy** em deployments antigos, pois um deles pode assumir o domínio de produção e fazer o cron rodar código antigo. E `vercel env pull` devolve valores mascarados para variáveis do tipo Secret.

Tabela completa de erros e passos de correção em [`docs/VERCEL_CRON_SETUP.md`](./docs/VERCEL_CRON_SETUP.md).

---

## 📄 Licença

Este projeto está sob a licença MIT. Sinta-se à vontade para utilizar e adaptar.
