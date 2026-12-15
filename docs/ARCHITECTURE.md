# ARCHITECTURE — PvP Livre

## 1. Visão Arquitetural
O **PvP Livre** é dividido em dois pacotes independentes (`frontend/` e `backend/`), cada um com seu próprio `package.json`, `node_modules/`, `.env`, `.gitignore` e suíte de testes:

- **`frontend/`**: cliente web estático e PWA (HTML5/CSS3/JS vanilla) com splash screen em `index.html`, `manifest.webmanifest`, `sw.js`, página `pages/jogo.html` (montando os 12 fragmentos HTML de `pages/*.html`), clientes **Firebase Auth** (`scripts/firebase-auth.js`) e **Supabase** (`scripts/supabase-client.js`) e servidor local opcional (`scripts/dev-server.mjs`).
- **`backend/`**: API REST em **Node.js + Express** organizada em arquitetura de camadas dentro de `backend/src/` (`routes/`, `controllers/`, `services/`, `middlewares/`, `lib/`), conectada **100% ao Supabase** via **Prisma ORM** (`backend/prisma/`) e **`@supabase/supabase-js`** (`backend/src/lib/supabase.js`), protegida com **express-rate-limit**, **JWT** (`jsonwebtoken`) e **bcrypt**.

```text
curso-js.prisma/
├── backend/
│   ├── package.json              # Express, express-rate-limit, jsonwebtoken, bcrypt, cors, dotenv, @supabase/supabase-js, Prisma
│   ├── node_modules/             # Dependências exclusivas do backend
│   ├── .env / .env.example       # PORT, JWT_SECRET, RATE_LIMIT_*, SUPABASE_*, DATABASE_URL, DIRECT_URL
│   ├── .gitignore                # Exclui node_modules/, .env*, prisma/generated/, logs
│   ├── prisma/
│   │   ├── schema.prisma         # Modelos Prisma ORM mapeados para o PostgreSQL do Supabase
│   │   ├── seed.js               # Seed idempotente (catálogo, recompensas e usuário inicial)
│   │   └── migrations/           # Migrations SQL aplicadas no Supabase
│   ├── database/
│   │   └── supabase-schema.sql   # DDL completo de referência para o Supabase
│   ├── tests/
│   │   └── api.test.js           # Testes automatizados da API (sintaxe, rate limit, JWT/bcrypt, Supabase/Prisma)
│   └── src/
│       ├── server.js             # Ponto de entrada HTTP Express
│       ├── app.js                # Configuração CORS, JSON, limitadorGeral, /api/*, static de frontend/ e erros
│       ├── middlewares/
│       │   ├── rateLimit.middleware.js # limitadorGeral (/api) e limitadorAuth (/api/auth)
│       │   └── auth.middleware.js      # exigirAuth e authOpcional (Bearer JWT)
│       ├── routes/               # Roteadores Express por domínio (health, auth, catalogo, usuarios, perfis, ranking, amizades, mensagens, punicoes)
│       ├── controllers/          # Camada HTTP fina (lê req, delega ao service, envia JSON)
│       ├── services/             # Regras de negócio e consultas ao Supabase (Prisma e supabase-js)
│       └── lib/                  # env.js, prisma.js, supabase.js, jwt.js, senha.js, erros.js, validacao.js
├── frontend/
│   ├── package.json              # dotenv + scripts start/dev/build/test
│   ├── node_modules/             # Dependências exclusivas do frontend
│   ├── .env / .env.example       # PORT, API_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY
│   ├── .gitignore                # Exclui node_modules/, .env*, dist/, logs
│   ├── index.html                # Splash screen + PWA install prompt
│   ├── manifest.webmanifest      # Manifesto PWA
│   ├── sw.js                     # Service Worker (cache offline)
│   ├── icons/                    # Ícones PNG e SVG do PWA
│   ├── pages/                    # jogo.html e 12 fragmentos HTML modulares
│   ├── css/                      # style.css, efeitos.css (camada isolada de efeitos) e módulos CSS
│   ├── scripts/                  # script.js (motor estável), efeitos.js, firebase-auth.js, supabase-client.js, dev-server.mjs, build-bundle.mjs
│   ├── dist/                     # Bundles gerados por `npm run build`
│   └── tests/
│       └── frontend.test.js      # Testes automatizados do frontend
├── docs/                         # Documentação técnica
├── package.json                  # Orquestrador raiz (sem dependências/node_modules na raiz)
├── .gitignore
├── README.md
└── AGENTS.md
```

## 2. Arquitetura em Camadas do Backend (`backend/src/`)

```mermaid
flowchart LR
    C["Cliente / Frontend"] --> M1["CORS + JSON + limitadorGeral"]
    M1 --> R["routes/*.routes.js"]
    R --> M2["middlewares (auth / limitadorAuth)"]
    M2 --> CT["controllers/*.controller.js"]
    CT --> SV["services/*.service.js"]
    SV --> LIB["lib/ (prisma, supabase, jwt, senha, validacao, erros)"]
    LIB --> SUPA["Supabase (PostgreSQL / RPC)"]
```

- **Routes**: definem os endpoints Express e conectam middlewares específicos (`limitadorAuth`, `exigirAuth`).
- **Middlewares**: aplicam proteção contra abuso (`express-rate-limit`) e validação de tokens JWT (`Bearer`).
- **Controllers**: camada HTTP enxuta com `asyncHandler`, responsável apenas por extrair parâmetros e retornar respostas JSON.
- **Services**: encapsulam regras de negócio, validações e chamadas ao Supabase via Prisma ORM ou `@supabase/supabase-js`.
- **Lib**: centraliza ambiente (`backend/.env`), cliente Prisma (`prisma.js`), cliente `@supabase/supabase-js` (`supabase.js`), JWT, hashing `bcrypt`, erros (`ErroApi`, `tratarErros`) e sanitização.

## 3. Fluxo de Inicialização do Frontend (`Boot`)
1. `frontend/index.html` redireciona para `frontend/pages/jogo.html` após a splash screen (ou permite instalar como PWA).
2. `frontend/pages/jogo.html` carrega `../css/style.css` no `<head>`, injeta os 12 fragmentos HTML de `pages/` via `fetch()`, carrega opcionalmente as CDNs do Firebase e Supabase (sem bloquear offline) e executa os scripts clássicos em ordem (`firebase-auth.js`, `supabase-client.js`, `moeda.js`, `missoes.js`, `espada.js`, `escudo.js`, `efeitos.js` e `script.js`).
3. A camada visual isolada (`css/efeitos.css` + `scripts/efeitos.js`) cria o overlay `#efeitos-camada` (`z-index: 25`) sobre `#gameCanvas`, expondo `window.PvpEfeitos` com aceleração de hardware (`transform`, `opacity`, `filter`) e remoção automática dos nós temporários no `animationend`.
4. `script.js` carrega e mescla configurações de `localStorage` (`pvp_livre_v3`) sobre `CFG_PADRAO` via `fundir()` e inicia o loop de física fixa a 60 Hz (`PASSO = 1000 / 60`).

## 4. Loop Principal e Sincronização de Tempo (`frontend/scripts/script.js`)

```mermaid
flowchart TD
    A["requestAnimationFrame(loopPrincipal)"] --> B["Calcular dt (limitado a 250ms)"]
    B --> C{"acumulador >= PASSO (16.67ms)?"}
    C -- Sim --> D["passoJogo(): clima, partículas, ragdoll, fisica() a 60Hz"]
    D --> C
    C -- Não --> E{"Atingiu intervalo de C.video.fps?"}
    E -- Não --> A
    E -- Sim --> F["render() + renderPreviews()"]
    F --> G["Atualizar custoMs e autoQualidade()"]
    G --> H["Atualizar contador FPS"]
    H --> A
```

## 5. Máquina de Estados das Telas

```mermaid
stateDiagram-v2
    [*] --> screen_name: Sem nick salvo
    [*] --> screen_main: Nick salvo
    screen_name --> screen_main: Salvar nick
    screen_main --> screen_modes: JOGAR
    screen_main --> screen_loja: LOJA
    screen_main --> screen_config: CONFIGURAÇÕES
    screen_main --> screen_ajuda: COMO JOGAR
    screen_main --> screen_codigo: RESGATE DE CÓDIGO

    screen_modes --> screen_bot_difficulty: JOGAR COM O ROBÔ
    screen_modes --> screen_online_lobby: JOGAR ONLINE
    screen_bot_difficulty --> game: Selecionar dificuldade
    screen_online_lobby --> screen_host_wait: CRIAR SALA (Host)
    screen_online_lobby --> screen_client_input: ENTRAR COM CÓDIGO
    screen_host_wait --> game: Mensagem ready recebida
    screen_client_input --> game: Mensagem confirm_host recebida
    screen_host_wait --> screen_error: Erro/Fechamento WS
    screen_client_input --> screen_error: Erro/Fechamento WS
    game --> screen_pause: Pausar / ESC
    screen_pause --> game: Continuar
    screen_pause --> screen_config: Configurações
    screen_pause --> screen_main: Sair da partida
    game --> screen_main: Fim da partida
```

## 6. Camada Isolada de Efeitos Visuais de Combate (`PvpEfeitos`)
- **Arquivos dedicados**: `frontend/css/efeitos.css` e `frontend/scripts/efeitos.js` (expondo `window.PvpEfeitos`).
- **Isolamento arquitetural**: os efeitos renderizam em `#efeitos-camada` (`z-index: 25`, acima do `#gameCanvas` e abaixo do `#hud` e das telas `.screen`), sem alterar hitboxes, dano, gravidade, cooldowns ou protocolo PieSocket de `frontend/scripts/script.js`.
- **Otimização (60–165 FPS)**: animações utilizam exclusivamente `transform`, `opacity` e `filter`, com arcos crescentes SVG de espada, limpeza automática de nós temporários via `animationend` + timeout de segurança e limite máximo de nós simultâneos (`MAX_NOS_TEMP`).
- **Pontos de gatilho conectados no frontend**:
  - `frontend/css/style.css`, `frontend/pages/jogo.html`, `frontend/scripts/build-bundle.mjs` e `frontend/sw.js`: importação de `efeitos.css`, carregamento de `../scripts/efeitos.js` antes de `../scripts/script.js` e inclusão no bundle/cache PWA.
  - `frontend/scripts/script.js`:
    - `executarAtaque()` / `setupSocketEvents()` (`sync`): `PvpEfeitos.rastroEspada(...)`, `PvpEfeitos.danoRecebido(...)` e, no golpe finalizador, `PvpEfeitos.impactoFinal(...)` + `PvpEfeitos.hitstopETremor(...)`.
    - `fisica()` / `processarBotIA()`: `PvpEfeitos.propulsaoDash(...)` em saltos/impulsos horizontais.
    - `encerrarPartida()` / `voltarDoFim()` / `startGame()` / `loopPrincipal()` / `showScreen()` / `redimensionar()`: `PvpEfeitos.impactoFinal(...)`, `PvpEfeitos.obterFatorTempo()`, `PvpEfeitos.atualizarDimensoes()` e `PvpEfeitos.limpar()`.
  - A capa vermelha em DOM e a tela de vitória cinemática foram removidas; a vitória usa apenas a tela original desenhada no canvas (`desenharFim()`).
