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
│   │   ├── routes/              # Roteadores Express (health, auth, catalogo, usuarios, perfis, ranking, amizades, mensagens, punicoes)
│   │   ├── controllers/         # Camada HTTP fina
│   │   ├── services/            # Regras de negócio conectadas 100% ao Supabase
│   │   └── lib/                 # env.js, prisma.js, supabase.js, jwt.js, senha.js (bcrypt), erros.js, validacao.js
│   ├── database/                # Esquema SQL de referência (supabase-schema.sql) — sem arquivos JSON locais
│   ├── prisma/                  # Schema Prisma ORM, migrations/ e seed.js para PostgreSQL do Supabase
│   └── tests/
│       └── api.test.js          # Testes automatizados do backend
├── frontend/                    # Cliente web estático e PWA
│   ├── package.json             # dotenv + scripts start/dev/build/test
│   ├── node_modules/            # Dependências isoladas do frontend (ignorado pelo git)
│   ├── .env / .env.example      # PORT, API_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY
│   ├── .gitignore               # Ignora node_modules/, .env*, dist/, logs
│   ├── index.html               # Splash screen + entrada PWA
│   ├── manifest.webmanifest     # Manifesto Web App instalável (PWA)
│   ├── sw.js                    # Service Worker para cache offline
│   ├── icons/                   # Ícones do PWA
│   ├── pages/                   # jogo.html e 12 fragmentos HTML modulares
│   ├── css/                     # style.css e módulos CSS
│   ├── scripts/                 # script.js, firebase-auth.js, supabase-client.js, dev-server.mjs, build-bundle.mjs
│   ├── dist/                    # Bundles gerados por `npm run build`
│   └── tests/
│       └── frontend.test.js     # Testes automatizados do frontend
├── docs/                        # Documentação técnica (ARCHITECTURE.md, API.md, DATABASE.md, PRD.md, DESIGN.md, RULES.md)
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
  - **Espada (`⚔️`)**: dano base `8` (`espada_ferro`, alcance `155`).
  - **Escudo (`🛡️`)**: dano base `2` ao atacar (`escudo_madeira`) e bloqueio `100%`.
  - Cada duelista inicia com `100` de HP.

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
