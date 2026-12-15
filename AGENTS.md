# AGENTS — Guia de Contexto e Manutenção

Este documento orienta agentes de IA e desenvolvedores ao inspecionar ou modificar o projeto **PvP Livre**.

## 1. Stack e Estrutura
- **Stack**:
  - **Frontend (`frontend/`)**: HTML5 + CSS3 + JavaScript vanilla (ES6+), PWA, `dev-server.mjs` (`dotenv`) e `build-bundle.mjs`. Possui `package.json`, `node_modules/`, `.env`, `.gitignore` e `tests/frontend.test.js` próprios.
  - **Backend (`backend/`)**: Node.js + Express (ESM, `"type": "module"`) em arquitetura de camadas dentro de `backend/src/`, conectado **100% ao Supabase PostgreSQL** via Prisma ORM (`@prisma/client`) e `@supabase/supabase-js`, protegido por `express-rate-limit`, `jsonwebtoken` (JWT) e `bcrypt`. Possui `package.json`, `node_modules/`, `.env`, `.gitignore`, `prisma/` (`schema.prisma`, `migrations/`, `seed.js`), `database/supabase-schema.sql` e `tests/api.test.js` próprios.
  - **Raiz**: apenas orquestradora (`package.json` sem `dependencies` e sem `node_modules/` na raiz).
- **Arquivos e pastas principais**:
  - `frontend/index.html`, `frontend/manifest.webmanifest`, `frontend/sw.js`, `frontend/icons/`: entrada PWA e cache offline.
  - `frontend/pages/`: página principal (`jogo.html`) e 12 fragmentos HTML modulares.
  - `frontend/css/style.css`: ponto de entrada dos módulos CSS.
  - `frontend/scripts/script.js`: motor estável carregado por `frontend/pages/jogo.html` (junto com `firebase-auth.js`, `supabase-client.js`, `moeda.js`, `missoes.js`, `espada.js` e `escudo.js`).
  - `frontend/scripts/dev-server.mjs` e `frontend/scripts/build-bundle.mjs`: servidor local de desenvolvimento e gerador de bundle em `frontend/dist/`.
  - `backend/src/server.js` e `backend/src/app.js`: inicialização do Express, CORS, JSON, rate limit geral, rotas `/api/*`, entrega estática de `frontend/` e tratamento de erros.
  - `backend/src/middlewares/`: `rateLimit.middleware.js` (`limitadorGeral`, `limitadorAuth`) e `auth.middleware.js` (`exigirAuth`, `authOpcional`).
  - `backend/src/routes/`: roteadores Express (`index.js`, `health.routes.js`, `auth.routes.js`, `catalogo.routes.js`, `usuarios.routes.js`, `perfis.routes.js`, `ranking.routes.js`, `amizades.routes.js`, `mensagens.routes.js`, `punicoes.routes.js`).
  - `backend/src/controllers/`: camada HTTP fina (`*.controller.js`).
  - `backend/src/services/`: regras de negócio e chamadas ao Supabase via Prisma / `@supabase/supabase-js` (`*.service.js`).
  - `backend/src/lib/`: utilitários compartilhados (`env.js`, `prisma.js`, `supabase.js`, `jwt.js`, `senha.js`, `erros.js`, `validacao.js`).
  - `backend/database/`: esquema SQL de referência do Supabase (`supabase-schema.sql`) — sem persistência local em JSON.
  - `backend/prisma/`: `schema.prisma`, `migrations/` e `seed.js` conectados ao PostgreSQL do Supabase via `backend/.env`.

## 2. Regras Críticas de Consistência

### 2.1. Ordem de Carregamento e Contratos entre HTML, CSS e JS
- O jogo atualmente usa o script clássico `frontend/scripts/script.js` ao final do `<body>` para funcionar tanto via `file://` quanto via HTTP. Não carregue junto módulos ESM incompatíveis com o motor estável.
- Ao renomear IDs ou classes em `frontend/pages/*.html`, verifique `frontend/css/*.css` e `frontend/scripts/script.js`:
  - `.hidden`, `.btn-skin[data-skin="..."]`, `.sel`, `.mobile-btn`, `.press`, `.editando`, `#hp-p1`, `#hp-p2`, `#name-p1`, `#name-p2`, `#p1-s1`, `#p1-s2`, `#p2-s1`, `#p2-s2`, `#cfg-abas`, `#cfg-corpo`, `.btn-back`, `.btn-cancel-online`.
- O motor `frontend/scripts/script.js` manipula o layout e as variáveis CSS de `#game-container`.

### 2.2. Física e Protocolo de Rede (Não Quebrar Compatibilidade)
- A física roda em passo fixo a 60 Hz no motor `frontend/scripts/script.js`, sobre coordenadas virtuais 1920 × 1080.
- O protocolo online atual está no motor `frontend/scripts/script.js` e usa PieSocket. Não altere o formato das mensagens sem atualizar ambos os lados simultaneamente.

### 2.3. Persistência, API/Database e Segurança
- O motor estável persiste as configurações do jogador no `localStorage` sob `pvp_livre_v3`.
- O combate padrão deve preservar `dano: 8` / `alcance: 155` para `espada_ferro` e `danoAtaque: 2` / bloqueio `100%` para `escudo_madeira` em `catalogo_itens` no Supabase (`backend/prisma/seed.js`).
- Códigos de resgate devem armazenar **apenas hashes SHA-256**, nunca o código em texto claro.
- Não remova a verificação de `skinLiberada()` ao carregar/selecionar skins.
- Nunca exponha `senhaHash` nem variáveis de `backend/.env` em respostas HTTP.

### 2.4. Performance de Renderização
- Evite criar canvases ou gradientes dentro do loop por frame (`render()`). Utilize camadas pré-renderizadas e caches do motor.
- Respeite as flags de `C.video.*` (`bloom`, `grao`, `vinheta`, `sombras`, `particulas`, `chuva`, `nevoa`, `raiosLuz`, `nuvens`, `rastro`, `sangue`, `gore`).

## 3. Convenções de Código
- Idioma do domínio: **português** (nomes de variáveis, funções, comentários e textos de UI).
- Mantenha codificação **UTF-8 sem BOM** em todos os arquivos devido aos caracteres acentuados e emojis da UI (`⚔️`, `🛡️`, `◀`, `▶`, `▲`, `🔄`, `❚❚`, `✔️`).

## 4. Checklist de Verificação Pós-Edição
1. Executar `npm --prefix backend test` e `npm --prefix frontend test` (ou `npm test` na raiz) para validar sintaxe, contratos, autenticação JWT/bcrypt, rate limit e endpoints.
2. Testar `node backend/src/server.js` e validar `/api/health?db=true`, `/api/auth/*`, `/api/catalogo`, `/api/usuarios` e `/api/perfis/...`.
3. Abrir `http://localhost:3000` (ou `npm run dev:front` em `http://localhost:5173`) no navegador e confirmar ausência de erros no console.
