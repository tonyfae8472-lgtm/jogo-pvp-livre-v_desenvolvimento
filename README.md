# PvP Livre

Jogo de duelo 2D em tempo real para navegador, compatível com **PC** (teclado e mouse) e **celular** (controles por toque com rotação automática para modo paisagem). Todos os gráficos, animações de personagens, climas, partículas e efeitos sonoros são gerados diretamente em código via HTML5 Canvas 2D e Web Audio API.

- **Repositório oficial**: `https://github.com/tonyfae8472-lgtm/jogo-pvp-livre-v_desenvolvimento.git`

## Estrutura do Projeto

O repositório separa **frontend** e **backend** como pacotes independentes (sem `node_modules` na raiz), cada um com seu `package.json`, `node_modules/`, `.env`, `.gitignore` e suíte de testes:

```text
curso-js.prisma/
├── backend/                     # API Node.js + Express em camadas (conectada ao Supabase)
│   ├── package.json             # express, express-rate-limit, jsonwebtoken, bcrypt, cors, dotenv, @supabase/supabase-js, prisma
│   ├── node_modules/            # Dependências isoladas do backend (ignorado pelo git)
│   ├── .env / .env.example      # PORT, JWT_SECRET, RATE_LIMIT_*, SUPABASE_*, DATABASE_URL, DIRECT_URL
│   ├── .gitignore               # Ignora node_modules/, .env*, prisma/generated/, logs
│   ├── src/
│   │   ├── server.js            # Inicialização HTTP Express
│   │   ├── app.js               # CORS, express.json, limitadorGeral, rotas /api/*, static de frontend/ e erros
│   │   ├── middlewares/         # rateLimit.middleware.js (rate limit), auth.middleware.js (JWT)
│   │   ├── routes/              # index.js + 14 roteadores (health, auth, catalogo, usuarios, perfis, ranking, amizades, mensagens, punicoes, suporte, config, online, maestria-patentes, privacidade)
│   │   ├── controllers/         # Camada HTTP fina (14 controllers)
│   │   ├── services/            # Regras de negócio conectadas 100% ao Supabase (14 services)
│   │   └── lib/                 # env.js, prisma.js, supabase.js, jwt.js, senha.js (bcrypt), erros.js, validacao.js, firebase-token.js, moderacao.js, conhecimento-comunitario.js
│   ├── database/                # 11 scripts SQL de referência — sem arquivos JSON locais
│   ├── prisma/                  # Schema Prisma ORM (29 modelos), 24 migrations e seed.js para PostgreSQL do Supabase
│   └── tests/                   # 8 suítes de testes automatizados do backend
├── frontend/                    # Cliente web estático e PWA
│   ├── package.json             # dotenv + scripts start/dev/build/test
│   ├── node_modules/            # Dependências isoladas do frontend (ignorado pelo git)
│   ├── .env / .env.example      # PORT, API_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY
│   ├── .gitignore               # Ignora node_modules/, .env*, dist/, logs
│   ├── index.html               # Splash screen + entrada PWA
│   ├── manifest.webmanifest     # Manifesto Web App instalável (PWA)
│   ├── sw.js                    # Service Worker para cache offline
│   ├── icons/                   # Ícones do PWA
│   ├── pages/                   # jogo.html e 15 fragmentos HTML modulares
│   ├── css/                     # style.css e 18 módulos CSS
│   ├── scripts/                 # 27 arquivos (script.js, fighterRigV2.js, vfx-arena.js, bloodSystem.js, patentes.js, privacidade.js, emotes.js, creator-badge.js, ...)
│   ├── chat/                    # Suporte 24h (IA) modularizado
│   ├── dist/                    # Bundles gerados por `npm run build`
│   └── tests/                   # 17 suítes de testes automatizados do frontend
├── docs/                        # Documentação completa e organizada:
│   ├── README.md                # Índice mestre da documentação
│   ├── REGRAS.md                # Bíblia de regras e contratos invioláveis
│   ├── COMBAT_VFX_RIG.md        # Manual técnico de combate, Rig V2, ribbons, sangue e -999
│   ├── ARCHITECTURE.md          # Arquitetura em camadas, fluxo de boot e loop 60 Hz
│   ├── PRD.md                   # Requisitos funcionais e não funcionais
│   ├── DESIGN.md                # Paleta, UI, HUD e pipeline gráfico 2D
│   ├── API.md                   # Endpoints Express, Firebase, Supabase e PieSocket
│   └── DATABASE.md              # Prisma ORM (29 modelos), 24 migrations e 11 scripts SQL
├── package.json                 # Orquestrador raiz (sem node_modules na raiz)
├── .gitignore                   # Regras globais do Git
├── README.md                    # Guia principal
└── AGENTS.md                    # Guia de contexto e manutenção
```

## Como Executar

### 1. Instalar dependências em cada pasta
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configurar variáveis de ambiente
- Copie `backend/.env.example` para `backend/.env` e preencha `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DATABASE_URL` e `DIRECT_URL`.
- Copie `frontend/.env.example` para `frontend/.env` e ajuste `PORT` / `API_BASE_URL` se necessário.

### 3. Subir o Backend (API Express + Supabase + Frontend integrado)
```bash
npm start
# ou dentro de backend/:
cd backend && npm run dev
```
Acesse `http://localhost:3000`. O Express serve a API REST em `/api/*` e os arquivos estáticos de `frontend/` na raiz `/`.

### 4. Subir apenas o Frontend (servidor estático isolado)
```bash
npm run dev:front
# ou dentro de frontend/:
cd frontend && npm start
```
Acesse `http://localhost:5173`.

### 5. Build do Bundle Final (`frontend/dist/`)
```bash
npm run build
```

### 6. Prisma ORM: Migrations e Seed no Supabase (dentro de `backend/`)
```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

> **Nota**: o modo **Jogar Online** requer acesso à internet para conectar ao WebSocket público do PieSocket (`wss://free.blr2.piesocket.com`). O modo **Jogar com o Robô** funciona 100% offline.

## Documentação Completa (`docs/`)

Toda a documentação técnica e normativa está organizada em [`docs/`](docs/README.md):
- **[docs/README.md](docs/README.md)** — Índice mestre da documentação
- **[docs/REGRAS.md](docs/REGRAS.md)** — Todas as regras de arquitetura, combate, skins vs. relíquias, sangue 16+, segurança e verificação
- **[docs/COMBAT_VFX_RIG.md](docs/COMBAT_VFX_RIG.md)** — Manual técnico de `FighterRigV2`, `PvpVfxArena`, `PvpBloodSystem` e finalizador `-999`
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** · **[docs/PRD.md](docs/PRD.md)** · **[docs/DESIGN.md](docs/DESIGN.md)** · **[docs/API.md](docs/API.md)** · **[docs/DATABASE.md](docs/DATABASE.md)**

## Testes
Execute todas as suítes ou rode separadamente por pasta:
```bash
npm test          # roda backend e frontend
npm run test:back # ou: cd backend && npm test
npm run test:front # ou: cd frontend && npm test
```

## Modos de Jogo e Regras
- **Jogar com o Robô**: enfrente a IA em 4 dificuldades (`Fácil`, `Médio`, `Difícil`, `Impossível`).
- **Jogar Online**: um jogador cria a sala e compartilha o código de 4 caracteres; o outro entra com esse código.
- **Combate**:
  - **Espada (`⚔️`)**: dano `8` (básico), `14` (forte) e `16` (choque aéreo) (`espada_ferro`, alcance `155`).
  - **Escudo (`🛡️`)**: exclusivamente defensivo (`0` de dano, não ataca); bloqueia `100%` apenas pela frente (ataques por trás furam a guarda e exibem `COSTAS!`).
  - Cada duelista inicia com `100` de HP.

## Segurança e Execução Pública
- Nunca publique ou commite arquivos `.env`, chaves privadas (`*.pem`, `*.key`), dumps ou pastas `backup_*/` (todos bloqueados em `.gitignore`).
- Os servidores (`backend/src/app.js` e `frontend/scripts/dev-server.mjs`) bloqueiam dotfiles (`/.env`, `/.gitignore`), `package.json`, `node_modules/` e `tests/` com `403`.
- Rotas privadas de perfil/maestria (`/api/maestria-patentes/:userId*`, `/api/privacidade/*`) exigem `Authorization: Bearer <token>` com verificação estrita de titularidade (`401`/`403`).
- Em `NODE_ENV=production`, `JWT_SECRET` forte (>= 24 caracteres) é obrigatório e erros `500` não expõem detalhes internos.

## Controles Padrão

### PC (Teclado e Mouse)
- **Andar**: `A` / `D`
- **Pular**: `Espaço`
- **Trocar Espada / Escudo**: `Q`
- **Atacar**: `J` ou clique na arena
- **Pausar / Voltar**: `ESC`

*(Todas as teclas podem ser remapeadas em **Configurações → Controles**.)*

### Celular / Tablet (Toque)
- **◀ / ▶**: andar
- **▲**: pular
- **🔄**: alternar espada / escudo
- **Atacar**: tocar em qualquer ponto da arena (ou ativar o botão dedicado `⚔️` nas configurações)
