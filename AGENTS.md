# AGENTS — Guia de Contexto e Manutenção

Este documento orienta agentes de IA e desenvolvedores ao inspecionar ou modificar o projeto **PvP Livre**.

## 1. Stack e Estrutura
- **Stack**: HTML5 + CSS3 + JavaScript vanilla (ES6+) no cliente e Node.js nativo (ESM, `"type": "module"` em `package.json`, zero dependências externas) no servidor local (`api/` + `database/`).
- **Arquivos e pastas principais**:
  - `index.html`: splash screen + entrada PWA que redireciona para `pages/jogo.html` (com botão de instalação quando disponível).
  - `manifest.webmanifest`, `sw.js`, `icons/`: suporte a Web App instalável (PWA).
  - `pages/`: página principal do jogo (`pages/jogo.html`) e fragmentos HTML modulares (`hud.html`, `controles-mobile.html`, `caixa-de-texto.html`, `botoes.html`, `personagem.html`, `espada.html`, `escudo.html`, `configuracoes.html`, `telas-info.html`, `moeda.html`, `missoes.html`).
  - `css/style.css`: ponto de entrada dos 13 módulos CSS (`base.css`, `botoes.css`, `hud.css`, etc.).
  - `scripts/script.js`: motor estável carregado por `pages/jogo.html` (junto com `moeda.js`, `missoes.js`, `espada.js` e `escudo.js`).
  - `scripts/build-bundle.mjs` (`npm run build`): gera `dist/bundle.min.css` e `dist/bundle.min.js` para produção.
  - `scripts/firebase-auth.js`: cliente Firebase Authentication (`window.PvpFirebaseAuth`) para login com e-mail/senha e login social (Google/GitHub).
  - `scripts/supabase-client.js`: cliente front-end Supabase (`window.PvpNuvem`) preparado para ranking, amizades, chat em tempo real, nuvem e Storage.
  - `prisma/`: esquema do Prisma ORM (`schema.prisma`) conectado ao PostgreSQL do Supabase via `DATABASE_URL` e `DIRECT_URL` em `.env`.
  - `api/`: servidor HTTP/REST (`server.js`, `rotas-usuarios.js`) para desenvolvimento local e catálogo.
  - `database/`: persistência local em JSON (`db.js`, `usuarios.json`, `catalogo.json`) e script SQL do Supabase (`supabase-schema.sql`).

## 2. Regras Críticas de Consistência

### 2.1. Ordem de Carregamento e Contratos entre HTML, CSS e JS
- O jogo atualmente usa o script clássico `scripts/script.js` ao final do `<body>` para funcionar tanto via `file://` quanto via HTTP. Não carregue junto os módulos da refatoração em espera: eles usam `import`/`export` e possuem contratos ainda não compatíveis com o motor estável.
- Ao renomear IDs ou classes em `pages/*.html`, verifique `css/*.css` e `scripts/script.js`:
  - `.hidden`, `.btn-skin[data-skin="..."]`, `.sel`, `.mobile-btn`, `.press`, `.editando`, `#hp-p1`, `#hp-p2`, `#name-p1`, `#name-p2`, `#p1-s1`, `#p1-s2`, `#p2-s1`, `#p2-s2`, `#cfg-abas`, `#cfg-corpo`, `.btn-back`, `.btn-cancel-online`.
- O motor `scripts/script.js` manipula o layout e as variáveis CSS de `#game-container`.

### 2.2. Física e Protocolo de Rede (Não Quebrar Compatibilidade)
- A física roda em passo fixo a 60 Hz no motor `scripts/script.js`, sobre coordenadas virtuais 1920 × 1080.
- O protocolo online atual está no motor `scripts/script.js` e usa PieSocket. Não altere o formato das mensagens sem atualizar ambos os lados simultaneamente.

### 2.3. Persistência, API/Database e Segurança
- O motor estável persiste as configurações do jogador no `localStorage` sob `pvp_livre_v3`. A integração do cliente com `database/usuarios.json` está em espera junto com a refatoração modular.
- O combate padrão deve preservar `dano: 8` / `alcance: 155` para `espada_ferro` e `danoAtaque: 2` / bloqueio `100%` para `escudo_madeira` em `database/catalogo.json`.
- Códigos de resgate devem armazenar **apenas hashes SHA-256**, nunca o código em texto claro.
- Não remova a verificação de `skinLiberada()` ao carregar/selecionar skins.

### 2.4. Performance de Renderização
- Evite criar canvases ou gradientes dentro do loop por frame (`render()`). Utilize camadas pré-renderizadas e caches do motor.
- Respeite as flags de `C.video.*` (`bloom`, `grao`, `vinheta`, `sombras`, `particulas`, `chuva`, `nevoa`, `raiosLuz`, `nuvens`, `rastro`, `sangue`, `gore`).

## 3. Convenções de Código
- Idioma do domínio: **português** (nomes de variáveis, funções, comentários e textos de UI).
- Mantenha codificação **UTF-8 sem BOM** em todos os arquivos devido aos caracteres acentuados e emojis da UI (`⚔️`, `🛡️`, `◀`, `▶`, `▲`, `🔄`, `❚❚`, `✔️`).

## 4. Checklist de Verificação Pós-Edição
1. Executar `npm test` para verificar sintaxe, arquivos estáticos e endpoints básicos.
2. Testar `node api/server.js` e validar endpoints `/api/health`, `/api/catalogo` e `/api/usuarios`.
3. Abrir `index.html` (que redireciona para `pages/jogo.html`) no navegador via `http://localhost:3000` e confirmar ausência de erros no console.
4. Testar:
   - Cadastro de nick e seleção de skins no motor estável.
   - Partida contra o robô (movimento, pulo, ataque com espada, bloqueio com escudo, fim de partida/ragdoll).
   - Painel de configurações (abas, predefinições de vídeo, alteração de teclas/áudio) e modo retrato/mobile.
