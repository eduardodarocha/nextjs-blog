# Configuração do Gerador Autônomo de Blog de IA no Vercel

Este projeto está equipado com duas rotas de API de Cron do Vercel, cada uma acionando um agente diferente:

- **`/api/cron/generate-trend-post`** (Segunda e Quarta) — Agente de Tendências: busca no Tavily as notícias dos últimos 7 dias do ecossistema de IA e escreve um artigo sobre elas, citando apenas as notícias que de fato usou.
- **`/api/cron/generate-post`** (Sexta) — Agente Gerador: escreve um artigo aprofundado e didático sobre um tema atemporal do ecossistema de IA.

Ambas as rotas seguem o mesmo fluxo:
1. Geram um novo artigo em **Português do Brasil** sobre **Inteligência Artificial (IA)** usando o Google Gemini API.
2. Evitam tópicos duplicados lendo os artigos já existentes na pasta `posts/`.
3. Passam o rascunho pelo **Agente Editor**, que revisa e corrige gramática, estrutura e consistência factual.
4. Criam um novo branch e abrem automaticamente um **Pull Request no GitHub**.
5. Quando você aprova/funde o Pull Request, o Vercel faz o deploy automático do artigo publicado!

---

## 🔑 Variáveis de Ambiente Necessárias no Vercel

Acesse o painel do seu projeto no **Vercel** (`Settings > Environment Variables`) e adicione as seguintes variáveis:

| Nome da Variável | Descrição | Exemplo / Onde Obter |
| :--- | :--- | :--- |
| **`GEMINI_API_KEY`** | Chave gratuita de API do Google Gemini | Obtenha em [Google AI Studio](https://aistudio.google.com/) |
| **`TAVILY_API_KEY`** | Chave da API Tavily (notícias do Agente de Tendências) | Crie grátis em [tavily.com](https://tavily.com) |
| **`GITHUB_TOKEN`** | Token de acesso pessoal do GitHub | Crie em [GitHub Settings > Developer Settings > Personal Access Tokens](https://github.com/settings/tokens) com permissão `repo` (leitura/escrita de conteúdo, Pull Requests e Issues — as Issues recebem o alerta de falha dos crons) |
| **`CRON_SECRET`** | Token aleatório de segurança para proteger a rota de Cron | Uma string aleatória (ex: `meusegredocron123`) |
| **`GITHUB_OWNER`** *(Opcional)* | Usuário/Organização do GitHub | Padrão: `eduardodarocha` |
| **`GITHUB_REPO`** *(Opcional)* | Nome do Repositório | Padrão: `nextjs-blog` |

---

## ⏰ Horário de Execução do Vercel Cron

O agendamento configurado no [`vercel.json`](../vercel.json) é:
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "schedules": {
    "generate-trend-post": {
      "schedule": "0 11 * * 1,3",
      "path": "/api/cron/generate-trend-post",
      "requestMethod": "GET"
    },
    "generate-post": {
      "schedule": "0 11 * * 5",
      "path": "/api/cron/generate-post",
      "requestMethod": "GET"
    }
  }
}
```
Isso aciona o Agente de Tendências toda **Segunda e Quarta**, e o Agente Gerador toda **Sexta-feira**, sempre às **11:00 UTC (08:00 da manhã no horário de Brasília - BRT)**. São dois Cron Jobs no total — o máximo permitido no plano **Hobby**.

---

## 🧪 Como Testar Localmente

1. Crie o arquivo `.env.local` na raiz do projeto preenchendo as variáveis:
   ```env
   GEMINI_API_KEY=sua_chave_gemini
   TAVILY_API_KEY=sua_chave_tavily
   GITHUB_TOKEN=seu_github_token
   CRON_SECRET=seu_segredo
   ```
2. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
3. Em outro terminal, execute o teste local do agente desejado:
   ```bash
   npm run test:cron        # Agente Gerador
   npm run test:trend-cron  # Agente de Tendências
   ```
4. Verifique a notificação de Pull Request criado no seu GitHub!

---

## 🛠️ Solução de Problemas

### Como saber que um cron falhou
Quando qualquer cron falha, ele abre uma Issue no GitHub com o rótulo `cron-failure` e o título `🚨 Cron failed: <job>`, contendo o erro. Falhas seguintes do mesmo job comentam na Issue aberta em vez de criar outra. **Feche a Issue depois de corrigir** para rearmar o alerta. Isso exige que o `GITHUB_TOKEN` tenha permissão de **Issues (leitura e escrita)**; sem ela o alerta só registra um 403 nos logs.

No plano **Hobby** os logs de execução do Vercel duram só ~30 minutos. Leia o erro logo após a falha (aba **Compute** no detalhe da requisição, ou `vercel logs --since 30m --query 'level:error'`); depois disso, a Issue é o único registro.

### Erros comuns

| Sintoma nos logs | Causa | O que fazer |
| :--- | :--- | :--- |
| `429 RESOURCE_EXHAUSTED` do Gemini | Cota da API Gemini esgotada. A busca do Google (grounding) tem cota própria e muito menor, por isso o Agente de Tendências **não a usa mais**. | Verifique o plano/cobrança do projeto no Google AI Studio. Não há retry no mesmo modelo: a chamada passa direto para o modelo reserva, e a Issue só abre se ele também falhar. |
| `503 UNAVAILABLE` ("high demand") do Gemini | Pico de demanda temporário. | Nada: a chamada tenta 3x em cada modelo (esperas de 3s e 8s), na ordem `gemini-2.5-flash` → `gemini-3.5-flash-lite`. A Issue só abre se tudo falhar. |
| `Task timed out after 300 seconds` nos logs, sem Issue de alerta | O Gemini aceitou a chamada e travou em vez de responder 503; sem limite, as tentativas estouram os 300s e a função é morta antes de abrir a Issue. | Já tratado em `lib/geminiRetry.js`: cada chamada tem timeout de 45s (ao estourar, passa direto para o modelo reserva) e cada geração tem orçamento total de 100s; esgotado, o erro sobe e o alerta é aberto. |
| `Tavily search failed: 401` | `TAVILY_API_KEY` ausente ou inválida. | Atualize a variável no Vercel e faça um novo deploy de produção. |
| `Tavily search failed: 432/429` | Créditos do plano gratuito do Tavily esgotados. | Confira o uso em [tavily.com](https://tavily.com). O job gasta 3 buscas por execução (~24 por mês). |
| `No dated news results in the last 7 days` | O Tavily não retornou notícia datada na janela. O job se recusa a escrever um post sem fontes. | Tente de novo mais tarde; se persistir, revise as queries em `lib/newsSearch.js`. |

### Cuidados ao testar e fazer deploy
- **Variáveis do tipo Secret não podem ser lidas de volta.** `vercel env pull` devolve um valor mascarado (~11 caracteres) para elas, então um teste local com esse arquivo falha com "API key not valid" mesmo com a chave correta no Vercel. Para testar uma chave, rode o comando localmente com a chave real inline.
- **Variáveis de ambiente só valem para novos deploys.** Depois de alterar uma variável, faça um novo deploy de produção.
- **Não use "Redeploy" em deployments antigos.** Um redeploy de um deployment de outro commit/branch pode assumir o domínio de produção e **fazer o cron rodar código antigo**. Se suspeitar disso, compare o commit do deployment que atendeu a requisição (`vercel api /v13/deployments/<id>`, campo `gitSource.sha`) com o `main` e use `vercel promote <deployment-id>` no deployment correto.
- **Teste de ponta a ponta:** use **Run** no schedule do painel do Vercel (a rota exige `CRON_SECRET`, que não dá para ler de volta). Esperado: resposta 200 e um Pull Request `draft/trend-post-*` com uma seção "Fontes" cujos links correspondem ao conteúdo do artigo.
