# ARCHITECTURE — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [PRD](PRD.md) · [Design](DESIGN.md) · [API](API.md) · [Database](DATABASE.md)

## 1. Visão Arquitetural
O **PvP Livre** é dividido em dois pacotes independentes (`frontend/` e `backend/`), cada um com seu próprio `package.json`, `node_modules/`, `.env`, `.gitignore` e suíte de testes:

- **`frontend/`**: cliente web estático e PWA (HTML5/CSS3/JS vanilla) com splash screen em `index.html`, `manifest.webmanifest`, `sw.js`, página `pages/jogo.html` (montando os **15 fragmentos HTML** de `pages/*.html`), clientes **Firebase Auth** (`scripts/firebase-auth.js`) e **Supabase** (`scripts/supabase-client.js`), economia/progressão (`moeda.js`, `progressao-economia.js`, `missoes-dinamicas.js`, `missoes.js`, `patentes.js`, `privacidade.js`), loja cosmética (`espada.js`, `escudo.js`, `emotes.js`), **Relíquias Especiais** (`reliquias.js`), **Controles** (`controles.js`), **Sistema de Sangue 2D** (`bloodSystem.js`), **Rig Articulado 2D** (`fighterRigV2.js`), **VFX em Canvas** (`vfx-arena.js`), **Câmera Dinâmica** (`camera-dinamica.js`), **Replays Locais** (`replays-locais.js`), **Bot Humano** (`bot-humano.js`), **Denúncias** (`denuncia.js`), **IA Assistida** (`ia-acoes-ui.js`), **Assinatura do Criador** (`creator-badge.js`), camada de efeitos (`efeitos.js`), motor principal (`script.js`), gerador de bundle (`build-bundle.mjs`) e servidor local (`dev-server.mjs` servindo `/env.js` com variáveis públicas do `.env` e bloqueando dotfiles).
- **`backend/`**: API REST em **Node.js + Express** organizada em arquitetura de camadas dentro de `backend/src/` (`routes/`, `controllers/`, `services/`, `middlewares/`, `lib/`), conectada **100% ao Supabase** via **Prisma ORM** (`backend/prisma/`) e **`@supabase/supabase-js`** (`backend/src/lib/supabase.js`), protegida com **express-rate-limit**, **JWT** (`jsonwebtoken`), **bcrypt** e moderação anti-evasão.

```text
curso-js.prisma/
├── backend/
│   ├── package.json              # Express, express-rate-limit, jsonwebtoken, bcrypt, cors, dotenv, @supabase/supabase-js, Prisma
│   ├── node_modules/             # Dependências exclusivas do backend
│   ├── .env / .env.example       # PORT, JWT_SECRET, RATE_LIMIT_*, SUPABASE_*, DATABASE_URL, DIRECT_URL
│   ├── .gitignore                # Exclui node_modules/, .env*, prisma/generated/, logs
│   ├── prisma/
│   │   ├── schema.prisma         # 29 modelos Prisma ORM mapeados para o PostgreSQL do Supabase
│   │   ├── seed.js               # Seed idempotente (catálogo, recompensas e usuário inicial)
│   │   └── migrations/           # 23 migrations SQL aplicadas no Supabase
│   ├── database/                 # 10 scripts SQL de referência no Supabase (schema principal + módulos)
│   │   ├── supabase-schema.sql
│   │   ├── bot-humano-supabase.sql
│   │   ├── denuncias-supabase.sql
│   │   ├── ia-permissoes-supabase.sql
│   │   ├── missoes-dinamicas-supabase.sql
│   │   ├── progressao-economia-supabase.sql
│   │   ├── online-modos-replays-supabase.sql
│   │   ├── suporte-comunitario-supabase.sql
│   │   └── maestria-patentes-supabase.sql
│   ├── tests/                    # 7 suítes de testes automatizados do backend
│   │   ├── api.test.js
│   │   ├── firebase-sync.test.js
│   │   ├── moderacao.test.js
│   │   ├── online.test.js
│   │   ├── suporte-cotas.test.js
│   │   └── validacao.test.js
│   └── src/
│       ├── server.js             # Ponto de entrada HTTP Express (também serve frontend/ estaticamente)
│       ├── app.js                # CORS, JSON, limitadorGeral, /api/*, static de frontend/ e erros
│       ├── middlewares/          # rateLimit.middleware.js, auth.middleware.js, moderacao.middleware.js
│       ├── routes/               # index.js + 14 roteadores (health, auth, catalogo, usuarios, perfis, ranking, amizades, mensagens, punicoes, suporte, config, online, maestria-patentes, privacidade)
│       ├── controllers/          # 14 controllers HTTP finos (leem req, delegam ao service, retornam JSON)
│       ├── services/             # 14 services com regras de negócio e chamadas ao Supabase (Prisma/supabase-js)
│       └── lib/                  # env.js, prisma.js, supabase.js, jwt.js, senha.js, firebase-token.js, moderacao.js, conhecimento-comunitario.js, erros.js, validacao.js
├── frontend/
│   ├── package.json              # dotenv + scripts start/dev/build/test
│   ├── node_modules/             # Dependências exclusivas do frontend
│   ├── .env / .env.example       # PORT, API_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, FIREBASE_*
│   ├── .gitignore                # Exclui node_modules/, .env*, dist/, logs
│   ├── index.html                # Splash screen + PWA install prompt
│   ├── manifest.webmanifest      # Manifesto PWA
│   ├── sw.js                     # Service Worker (cache offline)
│   ├── icons/                    # Ícones PNG e SVG do PWA
│   ├── chat/                     # Suporte 24h (IA) modularizado (iframe em #painel-suporte-ia)
│   │   ├── suporte.html          # Interface principal do suporte
│   │   ├── css/suporte.css       # Estilo visual da arena e badges de cota/memória
│   │   ├── data/                 # base-conhecimento.js e dataset-treino.js
│   │   ├── engine/               # filtro-respeito.js, calculadora.js, rede-neural.js, memoria-contexto.js, motor-decisao.js
│   │   ├── services/             # cotas-suporte.js, base-conhecimento-supabase.js, acoes-interface.js
│   │   ├── supabase/             # supabase_chat_knowledge.sql e migrar-base-conhecimento.mjs
│   │   └── ui/                   # interface-chat.js (renderização segura e bloqueio por cota)
│   ├── pages/                    # jogo.html + 14 fragmentos HTML (hud, controles-mobile, caixa-de-texto, botoes, personagem, espada, escudo, reliquias, configuracoes, telas-info, moeda, missoes, patentes, nuvem)
│   ├── css/                      # style.css + 17 módulos CSS (base, botoes, caixa-de-texto, hud, controles-mobile, configuracoes, personagem, espada, escudo, reliquias, moeda, missoes, patentes, diversos, nuvem, efeitos, responsivo-mobile)
│   ├── scripts/
│   │   ├── config-nuvem.js       # Configuração pública carregada dinamicamente do Supabase/backend
│   │   ├── firebase-auth.js      # Firebase Auth (E-mail/Senha, Google, GitHub, Forgot Password, localStorage)
│   │   ├── supabase-client.js    # Cliente Supabase (perfis, ranking, amizades, chat realtime, punições, operador)
│   │   ├── moeda.js              # Carteira, Tickets Online e inventário LâminaCoins (pvp_livre_loja_v1)
│   │   ├── progressao-economia.js # Preços centralizados (CONFIG_ECONOMIA), escada linear de bots, aluguéis 24h e desbloqueios
│   │   ├── missoes-dinamicas.js  # Motor dos 10 modelos de missões dinâmicas (pvp_livre_missoes_dinamicas_v1)
│   │   ├── missoes.js            # Orquestração da UI de Missões da Arena, desafios fixos e sincronização em nuvem
│   │   ├── patentes.js           # Patentes de Maestria Individual (maestria_patentes, escudos SVG, Pirâmide/Régua, Onde estou, Histórico mensal)
│   │   ├── privacidade.js        # Privacidade da conta, regra anti-exposição e estatísticas acumuladas de arena
│   │   ├── espada.js             # Catálogo exclusivamente cosmético de skins de espadas (mesmo dano para todas)
│   │   ├── escudo.js             # Catálogo exclusivamente cosmético de skins de escudos (bloqueio 100% para todos)
│   │   ├── reliquias.js          # Relíquias Especiais (slots 1..5 e combate 60Hz; futuras relíquias darão dano/vida extras)
│   │   ├── controles.js          # Remapeamento primário + secundário (KeyboardEvent.code) e coletor de ações 60Hz
│   │   ├── efeitos.js            # Camada DOM/GPU de pulso de dano, faíscas direcionais e hitstop/tremor (window.PvpEfeitos)
│   │   ├── vfx-arena.js          # Motor VFX 60 FPS em canvas (motion ribbons, foice final, combo HUD, fogos de vitória)
│   │   ├── bloodSystem.js        # Sistema de sangue 2D 16+ (pool 750 gotas/56 névoas/12 jorros, bloodDecalCanvas)
│   │   ├── fighterRigV2.js       # Rig articulado 2D hierárquico a 60Hz (9 juntas, capa 5 nós, afterimage 80ms, getup 4 poses)
│   │   ├── camera-dinamica.js    # Câmera dinâmica com zoom por distância, shake direcional e foco no golpe final
│   │   ├── replays-locais.js     # Gravação e reprodução 100% local de partidas em IndexedDB
│   │   ├── bot-humano.js         # 5ª dificuldade "Humano" híbrida (baseline Supabase + adaptação em RAM)
│   │   ├── denuncia.js           # Modal e envio de denúncias ao Supabase (window.PvpDenuncia)
│   │   ├── ia-acoes-ui.js        # Driver real via DOM para ações assistidas da IA (window.PvpIaAcoesUi)
│   │   ├── creator-badge.js      # Assinatura singleton do criador (@tony_game8472) controlada pela máquina de estados
│   │   ├── script.js             # Motor principal (canvas, física 60Hz, pushbox, knockback, PieSocket, UI e nuvem)
│   │   ├── dev-server.mjs        # Servidor HTTP de dev + endpoint /env.js com variáveis públicas
│   │   └── build-bundle.mjs      # Empacotador CSS/JS sem dependências para frontend/dist/
│   ├── dist/                     # bundle.min.css e bundle.min.js gerados por `npm run build`
│   └── tests/                    # 17 suítes de testes automatizados do frontend
│       ├── frontend.test.js
│       ├── auth-persistencia.test.js
│       ├── bot-humano.test.js
│       ├── denuncia.test.js
│       ├── ia-acoes-ui.test.js
│       ├── missoes-dinamicas.test.js
│       ├── progressao-economia.test.js
│       ├── camera-replay-online.test.js
│       ├── vfx-arena.test.js
│       ├── ia-suporte-blindagem.test.js
│       ├── reliquias-controles.test.js
│       ├── fighter-rig-v2.test.js
│       └── blood-ribbons-finisher.test.js
├── docs/                         # README.md, REGRAS.md, COMBAT_VFX_RIG.md, ARCHITECTURE.md, API.md, DATABASE.md, DESIGN.md, PRD.md
├── index.html                    # Entrada raiz (redireciona para frontend/pages/jogo.html)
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
    R --> M2["middlewares (auth / limitadorAuth / moderacao)"]
    M2 --> CT["controllers/*.controller.js"]
    CT --> SV["services/*.service.js"]
    SV --> LIB["lib/ (prisma, supabase, jwt, senha, firebase-token, moderacao, validacao, erros)"]
    LIB --> SUPA["Supabase (PostgreSQL / RPC)"]
```

- **Routes**: definem os endpoints Express em 14 roteadores (`index.js`) e conectam middlewares específicos (`limitadorAuth`, `exigirAuth`, `authOpcional`, `moderarEntradaSuporte`, `limitadorComunitario`).
- **Middlewares**: aplicam proteção contra abuso (`express-rate-limit`), validação de tokens JWT (`Bearer`) e filtro de moderação anti-evasão.
- **Controllers**: camada HTTP enxuta com `asyncHandler`, responsável apenas por extrair parâmetros e retornar respostas JSON.
- **Services**: encapsulam regras de negócio, validações e chamadas ao Supabase via Prisma ORM ou `@supabase/supabase-js`.
- **Lib**: centraliza ambiente (`backend/.env`), cliente Prisma (`prisma.js`), cliente `@supabase/supabase-js` (`supabase.js`), validação de tokens Firebase (`firebase-token.js`), moderação (`moderacao.js`), JWT, hashing `bcrypt`, erros (`ErroApi`, `tratarErros`) e sanitização.

## 3. Fluxo de Inicialização do Frontend (`Boot`)
1. `index.html` e `frontend/index.html` redirecionam para `frontend/pages/jogo.html` após a splash screen (ou permitem instalar como PWA).
2. Quando servido por `dev-server.mjs`, `pages/jogo.html` recebe `<script src="../env.js"></script>` com as variáveis públicas do `frontend/.env` (`window.__PVP_ENV__`).
3. `frontend/pages/jogo.html` carrega `../css/style.css` no `<head>`, injeta os **15 fragmentos HTML** de `pages/` via `fetch()`, carrega opcionalmente as CDNs do Firebase (`app-compat`, `auth-compat`, `analytics-compat`) e Supabase (sem bloquear o modo offline), carrega e executa `config-nuvem.js` e em seguida carrega os scripts clássicos em ordem:
   `firebase-auth.js` → `supabase-client.js` → `moeda.js` → `progressao-economia.js` → `missoes-dinamicas.js` → `missoes.js` → `patentes.js` → `privacidade.js` → `espada.js` → `escudo.js` → `emotes.js` → `reliquias.js` → `controles.js` → `efeitos.js` → `vfx-arena.js` → `bloodSystem.js` → `fighterRigV2.js` → `camera-dinamica.js` → `replays-locais.js` → `bot-humano.js` → `denuncia.js` → `ia-acoes-ui.js` → `creator-badge.js` → `script.js`.
4. `firebase-auth.js` configura `Auth.Persistence.LOCAL`, processa `getRedirectResult()` e mantém cache imediato da sessão autenticada em `localStorage` (`pvp_livre_usuario_v1`).
5. `efeitos.js` cria o overlay `#efeitos-camada` (`z-index: 25`) sobre `#gameCanvas`, expondo `window.PvpEfeitos` sincronizado com a matriz da câmera (`PvpCamera`).
6. `script.js` carrega e mescla configurações de `localStorage` (`pvp_livre_v3`) sobre `CFG_PADRAO` via `fundir()`, restaura eventual sessão salva (`pvp_livre_usuario_v1`), inicia o loop de física fixa a 60 Hz (`PASSO = 1000 / 60`) e executa `inicializarServicosNuvem()`.

## 4. Loop Principal e Sincronização de Tempo (`frontend/scripts/script.js`)

```mermaid
flowchart TD
    A["requestAnimationFrame(loopPrincipal)"] --> B["Calcular dt (limitado a 250ms) e multiplicar por PvpEfeitos.obterFatorTempo()"]
    B --> C{"acumulador >= PASSO (16.67ms)?"}
    C -- Sim --> D["passoJogo(): clima, partículas, PvpVfxArena, fisica() + FighterRigV2 + PvpCamera a 60Hz"]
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
    screen_main --> screen_loja: LOJA (Personagem, Espada, Escudo, Relíquias)
    screen_main --> screen_conta: CONTA / Barra de conta
    screen_main --> screen_ranking: RANKING GLOBAL
    screen_main --> screen_amigos: AMIGOS & CHAT
    screen_main --> screen_config: CONFIGURAÇÕES
    screen_main --> screen_ajuda: COMO JOGAR
    screen_main --> screen_codigo: RESGATE DE CÓDIGO
    screen_main --> painel_missoes: Botão Missões
    screen_main --> painel_replays: Botão Replays Locais
    screen_main --> painel_suporte_ia: Botão Suporte 24h (IA)
    screen_conta --> screen_idade: Idade não definida após login

    screen_modes --> screen_bot_difficulty: JOGAR COM O ROBÔ
    screen_modes --> screen_online_lobby: JOGAR ONLINE (após tutorial)
    screen_bot_difficulty --> game: Selecionar dificuldade (incluindo Humano)
    screen_online_lobby --> screen_host_wait: CRIAR SALA (Host)
    screen_online_lobby --> screen_client_input: ENTRAR COM CÓDIGO / RÁDIO
    screen_online_lobby --> screen_online_matchmaking: MATCHMAKING ALEATÓRIO
    screen_amigos --> game: Convite de duelo via chat
    screen_ranking --> game: Desafio aberto no Ranking
    screen_host_wait --> game: Mensagem ready recebida
    screen_client_input --> game: Mensagem confirm_host recebida
    screen_host_wait --> screen_error: Erro/Fechamento WS
    screen_client_input --> screen_error: Erro/Fechamento WS
    game --> screen_pause: Pausar / ESC
    screen_pause --> game: Continuar
    screen_pause --> screen_config: Configurações
    screen_pause --> screen_main: Sair da partida
    game --> painel_pos_partida: Fim da partida (Revanche / Menu / Replay)
```

## 6. Módulos de Combate, Animação, Câmera e Efeitos

### 6.1. Rig Articulado 2D (`FighterRigV2` — `frontend/scripts/fighterRigV2.js`)
- **Substituição completa**: substitui as antigas rotinas procedurais e o antigo módulo de animação, expondo `window.FighterRigV2`.
- **9 juntas interpoladas com `lerp` a 60 Hz**: `pelvisY`, `torsoDeg`, `headDeg`, `frontThighDeg`, `frontShinDeg`, `backThighDeg`, `backShinDeg`, `armDeg`, `swordDeg` (espelhadas pelo `facing`).
- **Estados e poses-chave (ritmo ~0.75x para legibilidade)**: `IDLE`, `RUN`, `JUMP`, `AIR_SPIN_SLASH` (giro 360° em ~`333 ms` / `20` ticks com anel luminoso), `GROUND_SLASH` (`ANIM_ATAQUE_DUR = 17` ticks / ~`283 ms`, base baixa `+12px` com alternância de combo; `24` ticks no golpe forte), `BLOCK`, `DASH`, `HITSTUN_GROUND`, `HITSTUN_AIR`, `FINISHER_APEX` (`14` ticks / ~`233 ms`), `FINISHER_SLASH` (`8` ticks / ~`133 ms`), `KNOCKBACK_HORIZONTAL`, `DOWNED`, `VICTORY` e levantamento em 4 poses (`GETUP_SIT` → `GETUP_KNEEL` → `GETUP_STAND` → `GETUP_READY`).
- **Capa Verlet de 5 pontos**: comprimento máximo travado em `70%` da altura do tronco, evitando estiramento na morte ou cones rígidos.
- **Clone Fantasma (Afterimage)**: buffer circular pré-alocado de 6 quadros que projeta 1 silhueta na posição/pose de ~83 ms atrás (5 ticks) durante `AIR_SPIN_SLASH`, `DASH` ou combos `4x+`.
- **Passividade estrita**: `FighterRigV2` nunca altera `x`, `y`, `vx`, `vy` nem a gravidade da física; também fornece `obterPontosLaminaMundo()` para a *Blade Ribbon*.

### 6.2. VFX de Arena (`PvpVfxArena`), Sangue (`PvpBloodSystem`), Câmera (`PvpCamera`) e Overlay DOM (`PvpEfeitos`)
- **`PvpVfxArena` (`frontend/scripts/vfx-arena.js`)**: renderiza em camadas (`desenharFundoMundo` atrás dos lutadores e `desenharMundo` à frente) *motion ribbons* contínuos de corpo (até 14 frames, ~250 ms), `4` faixas horizontais no dash e *blade ribbons* (6–8 frames) nas cores oficiais P1 (`#e0f7ff`/`#00d4ff`/`#0066ff`) e P2 (`#ff8a80`/`#ff1744`/`#b71c1c`), com proteção `quebra` contra polígonos esticados; no finalizador `-999`, dispara arco em foice + **85 raios 360°** + **52 fagulhas flutuantes** + **14 detritos** (sem esfera azul nem anel laranja) e `desenharVitoriaBurst` travado em 60 Hz.
- **`PvpBloodSystem` (`frontend/scripts/bloodSystem.js`)**: sistema de sangue 2D em alto volume ("Banho de Sangue") com **Object Pooling** (`750` gotas, `56` névoas, `12` jorros arteriais pulsantes), paleta arterial multicamada, gotas esticadas por `Math.atan2(vy, vx)`, sprite offscreen `mistSpriteCanvas` em cache e manchas permanentes por partida em `bloodDecalCanvas`. Respeita **100%** a trava `16+` (`sanguePermitido()`).
- **`PvpCamera` (`frontend/scripts/camera-dinamica.js`)**: calcula ponto médio e zoom dinâmico (`1.0x–1.32x`) conforme distância entre os lutadores, aplica tremor direcional (`tremer()`) e foco breve no golpe final (`duracaoFocoTicks: 44`), respeitando limites estritos da arena `1920 × 1080`.
- **`PvpEfeitos` (`frontend/scripts/efeitos.js` + `frontend/css/efeitos.css`)**: controla `hitstopETremor()` via `performance.now()` (`45 ms` normal, `75 ms` forte/choque aéreo/combo `>= 4x`, `130 ms` finalizador `-999`), pulso de impacto (`danoRecebido`) e faíscas lineares (sem `.fx-clarao-radial`, `.fx-onda-choque` ou `.fx-foco-final`). Veja detalhes completos em [COMBAT_VFX_RIG.md](COMBAT_VFX_RIG.md).

### 6.3. Regra de Skins vs. Relíquias Especiais
- **Espadas (`espada.js`) e Escudos (`escudo.js`)**: são **exclusivamente skins cosméticas**. Em combate (`script.js` → `resolverAcertoAtaque()`), o dano base da espada é idêntico (`8` básico, `14` forte, `16` choque aéreo), o escudo é exclusivamente defensivo (`0` de dano, bloqueio `100%` apenas pela frente; ataques pelas costas furam a guarda) e a vida inicial é sempre `100` HP.
- **Relíquias Especiais (`reliquias.js`)**: sistema modular com slots `1..5`, medalhões pré-renderizados fora do loop de 60 Hz e estado de combate baseado em ticks inteiros. As 3 relíquias atuais concedem utilidade temporária (lentidão em área, barreira de absorção e overclock); **somente as próximas Relíquias Especiais futuras poderão conceder bônus de mais dano ou mais pontos de vida**.

## 7. Sistema de Missões Dinâmicas (`MissoesDinamicas` + `resumoPartida`)
- **Módulo desacoplado**: `frontend/scripts/missoes-dinamicas.js` (`window.MissoesDinamicas`) implementa os 10 templates combinatórios, controle de 5 vagas ativas (3 Diárias 24h + 2 Recicláveis), trava anti-repetição por vaga, filtro de inventário possuído (Modelo 3), controle de `streakAtual` e `melhorStreak` e resgate atômico validado via RPC `resgatar_missao_dinamica` no Supabase (`backend/database/missoes-dinamicas-supabase.sql`) com fallback offline em `localStorage`.
- **Contrato `resumoPartida`**: montado em `encerrarPartida()` a partir de `metricasPartida` (`ticksAtivos / 60`, `danoCausado`, `danoSofrido`, `usouEscudo`, `espadaId`, `escudoId`, `oponenteId`, `modo`, `dificuldade`, `venceu`, `vidaMax: 100`) com regra única de dano e escudo aplicada em `swapSlot()`, `resolverAcertoAtaque()` e `sync`.
