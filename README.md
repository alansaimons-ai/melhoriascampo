# V.tal · Registro de Atividades

Ferramenta web para os técnicos registrarem atividades de campo com fotos de **antes e depois**.
O técnico preenche três campos guiados (como estava, o que fez, como ficou); a ferramenta corrige termos, acentos e pontuação, sem custo, e gera o slide pronto no padrão da marca,
em **PowerPoint editável, PDF ou PNG**. Tudo fica salvo em uma biblioteca para baixar de novo depois.

- **Técnico:** cadastra atividades e visualiza/baixa todas as atividades.
- **Admin:** tudo do técnico + edita e exclui qualquer atividade + gerencia usuários.

**Regra dos slides:** até 2 fotos de antes e 2 de depois → 1 slide. Mais que isso → 3 slides (capa, antes, depois).
Máximo de 6 fotos por lado.

Tecnologia: React (Vite) · Supabase (login, banco, fotos, funções) · Vercel (hospedagem). IA opcional (Claude), desligada por padrão.

---

## 1. Criar o projeto no Supabase (≈10 min)

1. Acesse <https://supabase.com>, crie uma conta e clique em **New project** (região: *South America (São Paulo)*).
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
   Isso cria as tabelas, as regras de acesso (técnico x admin) e o bucket privado de fotos.
3. **Bloqueie o cadastro público:** *Authentication → Sign In / Providers → Email* → desative **Allow new users to sign up**.
   Assim só o admin cria contas.
4. **Crie o seu usuário admin:** *Authentication → Users → Add user → Create new user* (marque *Auto Confirm User*).
   Depois rode no SQL Editor, trocando o e-mail:

   ```sql
   update public.profiles set role = 'admin', nome = 'Seu Nome' where email = 'seu.email@vtal.com';
   ```

5. Anote em *Project Settings → API*: **Project URL** e **anon public key**.

## 2. Publicar as funções (gestão de usuários e IA opcional)

A função `admin-usuarios` é obrigatória. A `melhorar-texto` (IA) só é necessária se você ligar a IA:
cadastre `ANTHROPIC_API_KEY` no Supabase e crie a variável `VITE_IA_ATIVA=true` na Vercel. Sem isso, a ferramenta funciona 100% gratuita
com o organizador de texto embutido (`src/lib/texto.js`, onde dá para acrescentar termos e siglas).

Precisa da [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm install -g supabase`) e de uma chave da API da Anthropic
(<https://console.anthropic.com> → API Keys).

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF          # o código que aparece na URL do projeto
supabase functions deploy melhorar-texto
supabase functions deploy admin-usuarios
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
# opcional: trocar o modelo de IA (padrão claude-sonnet-5-5)
# supabase secrets set ANTHROPIC_MODEL=claude-haiku-5-5
```

A chave da IA fica só no servidor do Supabase; ela nunca vai para o navegador dos técnicos.

## 3. Rodar no seu computador (para testar)

```bash
npm install
cp .env.example .env.local      # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev                     # abre em http://localhost:5173
```

Sem o `.env.local`, a página <http://localhost:5173/demo> mostra os modelos de slide com fotos de exemplo
e permite testar os downloads, sem login.

## 4. Publicar no Vercel

1. Suba esta pasta para um repositório no GitHub (privado).
2. Em <https://vercel.com> → **Add New → Project** → importe o repositório (o Vercel detecta Vite sozinho).
3. Em **Environment Variables** adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. **Deploy.** Envie o link para os técnicos. O arquivo `vercel.json` já cuida das rotas.

## 5. Cadastrar os técnicos

**Autocadastro:** quem tem e-mail **@vtal.com** cria a própria conta na tela de login (aba *Criar conta*) e entra sempre como **Técnico**.
A regra fica na função `supabase/functions/cadastro` (`DOMINIOS_PERMITIDOS`) e em `src/lib/config.js` (`DOMINIO_AUTOCADASTRO`).
Outros e-mails (terceirizados) são cadastrados pelo admin:

Entre como admin → **Usuários** → *Novo usuário*: nome, e-mail, senha inicial e papel.
Envie e-mail e senha para a pessoa. Pelo mesmo painel você troca senhas, muda papéis e remove acessos.

---

## Personalização

| O que | Onde |
| --- | --- |
| **Logo oficial** | Coloque `logo-vtal-branco.png` (fundo escuro) e `logo-vtal-preto.png` (fundo claro) em `public/`, com fundo transparente e recortados rente ao logo. A ferramenta passa a usá-los na tela, no PDF, no PNG e no PowerPoint. Sem eles, usa um logo provisório desenhado em texto. |
| Tipos de atividade | `src/lib/config.js` → `TIPOS_ATIVIDADE` |
| Limite do slide único / máximo de fotos | `src/lib/config.js` → `LIMITE_SLIDE_UNICO`, `MAX_FOTOS_POR_LADO` |
| Cores dos temas escuro e claro | `src/lib/config.js` → `TEMAS` |
| Visual do slide | `src/components/Slide.jsx` e `slide.css` (PNG/PDF) · `src/lib/exportar.jsx` (PowerPoint) |
| Fontes do PowerPoint | `src/lib/exportar.jsx` → `PPT_FONTE_TITULO` / `PPT_FONTE_TEXTO` (Arial por padrão; troque se as máquinas tiverem Sharp Grotesk e Inter) |
| Instruções da IA (tom de voz) | `supabase/functions/melhorar-texto/index.ts` → `SISTEMA` |

**Fontes:** a Sharp Grotesk é licenciada, então a ferramenta usa **DM Sans** nos títulos (visual próximo) e **Inter**
no texto, que é a fonte oficial de texto do guia da marca.

## Como os dados ficam guardados

- **Tabela `atividades`:** texto, tipo, estação, data, autor, caminhos das fotos.
- **Bucket `fotos` (privado):** as fotos são reduzidas no celular para no máximo 2000 px (≈300–600 KB cada) antes do envio.
- **Biblioteca:** busca e filtros por tipo, técnico e período; baixa uma ou várias atividades juntas em um único PowerPoint, PDF ou ZIP de imagens;
  exporta a planilha (CSV) com todos os registros.
- **Backup:** no Supabase, *Database → Backups* (plano Pro faz backup diário automático).
  O plano gratuito tem 1 GB de armazenamento (≈2.000 fotos); para uso contínuo da equipe, o plano Pro é o recomendado.

## Segurança

- Regras no próprio banco (RLS): técnico só insere em seu nome e não consegue editar nem apagar, mesmo chamando a API direto.
- Fotos em bucket privado, acessadas por links temporários.
- Gestão de usuários feita por função no servidor que confere se quem chama é admin.

## Estrutura

```
supabase/schema.sql                    banco, regras de acesso e bucket
supabase/functions/melhorar-texto      IA que reescreve o relato
supabase/functions/admin-usuarios      criar/editar/excluir usuários
src/pages/                             Login, Biblioteca, Formulário, Detalhe, Usuários, Demo
src/components/Slide.jsx               o slide 1920x1080
src/lib/exportar.jsx                   PowerPoint, PDF e PNG
```
