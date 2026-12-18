# ARCHITECTURE — PvP Livre

## 1. Visão Arquitetural
O **PvP Livre** é dividido em dois pacotes independentes (`frontend/` e `backend/`), cada um com seu próprio `package.json`, `node_modules/`, `.env`, `.gitignore` e suíte de testes:

- **`frontend/`**: cliente web estático e PWA (HTML5/CSS3/JS vanilla) com splash screen em `index.html`, `manifest.webmanifest`, `sw.js`, página `pages/jogo.html` (montando os 12 fragmentos HTML de `pages/*.html`), clientes **Firebase Auth** (`scripts/firebase-auth.js`) e **Supabase** (`scripts/supabase-client.js`), loja/missões (`moeda.js`, `missoes.js`, `espada.js`, `escudo.js`), efeitos (`efeitos.js`), motor principal (`script.js`), gerador de bundle (`build-bundle.mjs`) e servidor local (`dev-server.mjs` servindo `/env.js` com variáveis públicas do `.env`).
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
│   │   └── migrations/           # 5 migrations SQL aplicadas no Supabase (inclui suporte_ia_cotas)
│   ├── database/
│   │   └── supabase-schema.sql   # DDL completo de referência para o Supabase (inclui RLS e Storage)
│   ├── tests/
│   │   └── api.test.js           # Testes automatizados da API (sintaxe, rate limit, JWT/bcrypt, Supabase/Prisma, RLS)
│   └── src/
│       ├── server.js             # Ponto de entrada HTTP Express (também serve frontend/ estaticamente)
│       ├── app.js                # Configuração CORS, JSON, limitadorGeral, /api/*, static de frontend/ e erros
│       ├── middlewares/
│       │   ├── rateLimit.middleware.js # limitadorGeral (/api) e limitadorAuth (/api/auth)
│       │   └── auth.middleware.js      # exigirAuth e authOpcional (Bearer JWT)
│       ├── routes/               # health, auth, catalogo, usuarios, perfis, ranking, amizades, mensagens, punicoes
│       ├── controllers/          # Camada HTTP fina (lê req, delega ao service, envia JSON)
│       ├── services/             # Regras de negócio e consultas ao Supabase (Prisma e supabase-js)
│       └── lib/                  # env.js, prisma.js, supabase.js, jwt.js, senha.js, erros.js, validacao.js
├── frontend/
│   ├── package.json              # dotenv + scripts start/dev/build/test
│   ├── node_modules/             # Dependências exclusivas do frontend
│   ├── .env / .env.example       # PORT, API_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, FIREBASE_*
│   ├── .gitignore                # Exclui node_modules/, .env*, dist/, logs
│   ├── index.html                # Splash screen + PWA install prompt
│   ├── manifest.webmanifest      # Manifesto PWA
│   ├── sw.js                     # Service Worker (cache offline)
│   ├── icons/                    # Ícones PNG e SVG do PWA
│   ├── chat/                     # Suporte 24h (IA) modularizado (acessado pelo botão abaixo das moedas)
│   │   ├── suporte.html          # Interface principal do suporte (injetada via iframe em #painel-suporte-ia)
│   │   ├── css/suporte.css       # Estilo visual da arena e badges de cota/memória
│   │   ├── data/                 # base-conhecimento.js e dataset-treino.js
│   │   ├── engine/               # filtro-respeito.js, calculadora.js, rede-neural.js, memoria-contexto.js, motor-decisao.js
│   │   ├── services/             # cotas-suporte.js (validação anti-burla no Supabase: 10k/dia e 100k/semana)
│   │   └── ui/                   # interface-chat.js (renderização segura e bloqueio por cota)
│   ├── pages/                    # jogo.html + 12 fragmentos HTML modulares (hud, botoes, loja, config, nuvem, etc.)
│   ├── css/                      # style.css + 15 módulos CSS (base, botoes, hud, nuvem, efeitos, moeda, missoes, responsivo-mobile, etc.)
│   ├── scripts/
│   │   ├── firebase-auth.js      # Firebase Auth (E-mail/Senha, Google, GitHub, Forgot Password, localStorage)
│   │   ├── supabase-client.js    # Cliente Supabase (perfis, ranking, amizades, chat realtime, punições, operador)
│   │   ├── moeda.js              # Carteira, Tickets Online e inventário LâminaCoins (localStorage pvp_livre_loja_v1)
│   │   ├── progressao-economia.js # Preços centralizados (CONFIG_ECONOMIA), escada linear de bots, aluguéis 24h e desbloqueios
│   │   ├── missoes-dinamicas.js  # Motor desacoplado dos 10 modelos de missões dinâmicas (pvp_livre_missoes_dinamicas_v1)
│   │   ├── missoes.js            # Orquestração da UI de Missões da Arena, desafios fixos e sincronização em nuvem
│   │   ├── espada.js             # Catálogo visual de espadas
│   │   ├── escudo.js             # Catálogo visual de escudos
│   │   ├── efeitos.js            # Camada isolada DOM/GPU de efeitos de combate (window.PvpEfeitos)
│   │   ├── bot-humano.js         # 5ª dificuldade "Humano" híbrida (baseline Supabase + adaptação em RAM)
│   │   ├── denuncia.js           # Modal e envio de denúncias de jogadores ao Supabase (window.PvpDenuncia)
│   │   ├── ia-acoes-ui.js        # Driver real via DOM para ações assistidas da IA (window.PvpIaAcoesUi)
│   │   ├── script.js             # Motor principal (canvas, física 60Hz, resumoPartida, IA, PieSocket, UI e nuvem)
│   │   ├── dev-server.mjs        # Servidor HTTP de dev + endpoint /env.js com variáveis públicas
│   │   └── build-bundle.mjs      # Empacotador CSS/JS sem dependências para frontend/dist/
│   ├── dist/                     # bundle.min.css e bundle.min.js gerados por `npm run build`
│   └── tests/
│       └── frontend.test.js      # Testes automatizados do frontend (sintaxe, rotas, contratos, /env.js)
├── docs/                         # API.md, ARCHITECTURE.md, DATABASE.md, DESIGN.md, PRD.md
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

- **Routes**: definem os endpoints Express e conectam middlewares específicos (`limitadorAuth`, `exigirAuth`, `authOpcional`).
- **Middlewares**: aplicam proteção contra abuso (`express-rate-limit`) e validação de tokens JWT (`Bearer`).
- **Controllers**: camada HTTP enxuta com `asyncHandler`, responsável apenas por extrair parâmetros e retornar respostas JSON.
- **Services**: encapsulam regras de negócio, validações e chamadas ao Supabase via Prisma ORM ou `@supabase/supabase-js`.
- **Lib**: centraliza ambiente (`backend/.env`), cliente Prisma (`prisma.js`), cliente `@supabase/supabase-js` (`supabase.js`), JWT, hashing `bcrypt`, erros (`ErroApi`, `tratarErros`) e sanitização.

## 3. Fluxo de Inicialização do Frontend (`Boot`)
1. `frontend/index.html` redireciona para `frontend/pages/jogo.html` após a splash screen (ou permite instalar como PWA).
2. Quando servido por `dev-server.mjs`, `pages/jogo.html` recebe `<script src="../env.js"></script>` com as variáveis públicas do `frontend/.env` (`window.__PVP_ENV__`).
3. `frontend/pages/jogo.html` carrega `../css/style.css` no `<head>`, injeta os 12 fragmentos HTML de `pages/` via `fetch()`, carrega opcionalmente as CDNs do Firebase (`app-compat`, `auth-compat`, `analytics-compat`) e Supabase (sem bloquear o modo offline) e executa os scripts clássicos em ordem: `firebase-auth.js`, `supabase-client.js`, `moeda.js`, `missoes-dinamicas.js`, `missoes.js`, `espada.js`, `escudo.js`, `efeitos.js`, `bot-humano.js`, `denuncia.js`, `ia-acoes-ui.js` e `script.js`.
4. `firebase-auth.js` configura `Auth.Persistence.LOCAL`, processa `getRedirectResult()` e mantém cache imediato da sessão autenticada em `localStorage` (`pvp_livre_usuario_v1`).
5. A camada visual isolada (`css/efeitos.css` + `scripts/efeitos.js`) cria o overlay `#efeitos-camada` (`z-index: 25`) sobre `#gameCanvas`, expondo `window.PvpEfeitos` com aceleração de hardware (`transform`, `opacity`, `filter`) e remoção automática dos nós temporários no `animationend`.
6. `script.js` carrega e mescla configurações de `localStorage` (`pvp_livre_v3`) sobre `CFG_PADRAO` via `fundir()`, restaura eventual nome de sessão salva (`pvp_livre_usuario_v1`), inicia o loop de física fixa a 60 Hz (`PASSO = 1000 / 60`) e executa `inicializarServicosNuvem()`.

## 4. Loop Principal e Sincronização de Tempo (`frontend/scripts/script.js`)

```mermaid
flowchart TD
    A["requestAnimationFrame(loopPrincipal)"] --> B["Calcular dt (limitado a 250ms) e multiplicar por PvpEfeitos.obterFatorTempo()"]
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
    [*] --> screen_name: Sem nick nem sessão local
    [*] --> screen_main: Nick ou sessão local salvos
    screen_name --> screen_main: Salvar nick
    screen_main --> screen_modes: JOGAR
    screen_main --> screen_loja: LOJA (LâminaCoins)
    screen_main --> screen_conta: CONTA / Barra de conta
    screen_main --> screen_ranking: RANKING GLOBAL
    screen_main --> screen_amigos: AMIGOS & CHAT
    screen_main --> screen_config: CONFIGURAÇÕES
    screen_main --> screen_ajuda: COMO JOGAR
    screen_main --> screen_codigo: RESGATE DE CÓDIGO
    screen_main --> painel_missoes: Botão Missões
    screen_conta --> screen_idade: Idade não definida após login

    screen_modes --> screen_bot_difficulty: JOGAR COM O ROBÔ
    screen_modes --> screen_online_lobby: JOGAR ONLINE
    screen_bot_difficulty --> game: Selecionar dificuldade
    screen_online_lobby --> screen_host_wait: CRIAR SALA (Host)
    screen_online_lobby --> screen_client_input: ENTRAR COM CÓDIGO
    screen_amigos --> game: Convite de duelo via chat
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
- **Isolamento arquitetural**: os efeitos renderizam em `#efeitos-camada` (`z-index: 25`, acima do `#gameCanvas` e abaixo do `#hud` e das telas `.screen`), sem alterar hitboxes, dano, gravidade, `cooldownAtaque` (`9`) ou protocolo PieSocket de `frontend/scripts/script.js`.
- **Otimização (60–165 FPS)**: animações utilizam exclusivamente `transform`, `opacity` e `filter`, com arcos crescentes SVG de espada, limpeza automática de nós temporários via `animationend` + timeout de segurança (`MAX_NOS_TEMP = 96`) e durações calibradas (~400–920 ms) para leitura clara dos golpes e impactos.
- **Pontos de gatilho conectados no frontend**:
  - `frontend/css/style.css`, `frontend/pages/jogo.html`, `frontend/scripts/build-bundle.mjs` e `frontend/sw.js`: importação de `efeitos.css`, carregamento de `../scripts/efeitos.js` antes de `../scripts/script.js` e inclusão no bundle/cache PWA.
  - `frontend/scripts/script.js`:
    - `executarAtaque()` / `setupSocketEvents()` (`sync`): `PvpEfeitos.rastroEspada(...)`, `PvpEfeitos.danoRecebido(...)` e, no golpe finalizador, `PvpEfeitos.impactoFinal(...)` + `PvpEfeitos.hitstopETremor(...)`.
    - `fisica()` / `processarBotIA()`: `PvpEfeitos.propulsaoDash(...)` em saltos/impulsos horizontais.
    - `encerrarPartida()` / `voltarDoFim()` / `startGame()` / `loopPrincipal()` / `showScreen()` / `redimensionar()`: `PvpEfeitos.impactoFinal(...)`, `PvpEfeitos.obterFatorTempo()`, `PvpEfeitos.atualizarDimensoes()` e `PvpEfeitos.limpar()`.

## 7. Sistema de Missões Dinâmicas (`MissoesDinamicas` + `resumoPartida`)
- **Módulo desacoplado**: `frontend/scripts/missoes-dinamicas.js` (`window.MissoesDinamicas`) implementa os 10 templates combinatórios, controle de 5 vagas ativas (3 Diárias 24h + 2 Recicláveis), trava anti-repetição por vaga, filtro de inventário possuído (Modelo 3), controle de `streakAtual` e `melhorStreak` e resgate atômico validado via RPC `resgatar_missao_dinamica` no Supabase (`backend/database/missoes-dinamicas-supabase.sql`) com fallback offline em `localStorage`.
- **Contrato `resumoPartida`**: montado em `encerrarPartida()` a partir de `metricasPartida` (`ticksAtivos / 60`, `danoCausado`, `danoSofrido`, `usouEscudo`, `espadaId`, `escudoId`, `oponenteId`, `modo`, `dificuldade`, `venceu`, `vidaMax: 100`) com regra única de dano e escudo aplicada em `swapSlot()`, `executarAtaque()` e `sync`.
