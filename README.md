# PvP Livre

Jogo de duelo 2D em tempo real para navegador, compatível com **PC** (teclado e mouse) e **celular** (controles por toque com rotação automática para modo paisagem). Todos os gráficos, animações de personagens, climas, partículas e efeitos sonoros são gerados diretamente em código via HTML5 Canvas 2D e Web Audio API.

- **Repositório oficial**: git remote add origin [https://github.com/tonyfae8472-lgtm/jogo-pvp-livre-v_desenvolvimento.git](git remote add origin https://github.com/tonyfae8472-lgtm/jogo-pvp-livre-v_desenvolvimento.git)

## Estrutura do Projeto

```text
curso-js.prisma/
├── index.html              # Splash screen + entrada PWA (redireciona para pages/jogo.html)
├── manifest.webmanifest    # Manifesto Web App instalável (PWA)
├── sw.js                   # Service Worker para cache offline do shell
├── icons/                  # Ícones do PWA (icon.svg, icon-192.png, icon-512.png)
├── package.json            # Metadados do projeto, build de bundle, scripts Prisma e API local
├── .env / .env.example     # URLs de conexão PostgreSQL/Supabase
├── .gitignore              # Arquivos ignorados pelo Git (.env, node_modules, logs)
├── README.md               # Guia principal do projeto
├── AGENTS.md               # Orientações e contratos para agentes e contribuidores
├── pages/                  # Página do jogo e fragmentos HTML modulares
│   ├── jogo.html           # Página principal que monta os fragmentos e scripts
│   └── *.html              # HUD, menus, lojas, configurações, missões e moedas
├── css/
│   ├── style.css           # Importador central dos 13 módulos CSS
│   └── *.css               # Estilos modulares por tela e componente
├── scripts/
│   ├── script.js           # Motor estável carregado por pages/jogo.html
│   ├── moeda.js / missoes.js / espada.js / escudo.js # Módulos carregados no boot
│   ├── firebase-auth.js    # Autenticação Firebase (E-mail/Senha + Login Social)
│   ├── supabase-client.js  # Cliente front-end Supabase (window.PvpNuvem)
│   └── build-bundle.mjs    # Gerador do bundle final CSS/JS em dist/
├── dist/                   # Bundles finais gerados por `npm run build`
│   ├── bundle.min.css      # CSS consolidado e minificado
│   └── bundle.min.js       # JS consolidado em ordem de execução
├── prisma/
│   └── schema.prisma       # Modelos Prisma ORM mapeados para o PostgreSQL do Supabase
├── api/                    # Servidor HTTP local para desenvolvimento e catálogo
│   ├── server.js           # Servidor Node.js nativo (arquivos estáticos + /api/*)
│   └── rotas-usuarios.js   # Rotas REST de usuários, catálogo e inventário
├── database/               # Persistência local JSON e esquema SQL do Supabase
│   ├── db.js               # Camada de acesso a dados em arquivos JSON
│   ├── usuarios.json       # Dados dos usuários locais
│   ├── catalogo.json       # Catálogo de armas e escudos disponíveis/adquiríveis
│   └── supabase-schema.sql # Script SQL completo para tabelas, RLS, triggers e Storage
└── docs/                   # Documentação detalhada
    ├── PRD.md              # Requisitos e escopo do produto
    ├── DESIGN.md           # Sistema visual, HUD, renderização procedural e áudio
    ├── ARCHITECTURE.md     # Arquitetura técnica, PWA, autenticação e fluxo de estado
    ├── API.md              # Endpoints REST, protocolo WebSocket, Firebase e Supabase
    ├── DATABASE.md         # Modelo de dados (JSON local, Supabase e Prisma ORM)
    └── RULES.md            # Regras de jogo e moderação
```

## Como Executar

### 1. Servidor local (página e API REST)
Requer apenas Node.js instalado (sem `npm install`, zero dependências externas):
```bash
npm start
# ou: node api/server.js
```
Acesse `http://localhost:3000`. O motor estável funciona no navegador; a integração do jogo com o banco da API está em espera até a refatoração modular ser concluída.

### 2. Modo estático / servidor local
Como `pages/jogo.html` carrega os fragmentos HTML via `fetch()`, utilize um servidor HTTP local (`npm start`, `npx serve`, Live Server ou `python -m http.server`) e acesse `http://localhost:3000` (que redireciona para `pages/jogo.html`). As configurações do motor são salvas no `localStorage`.

### 3. Build do Bundle Final (CSS e JS)
Para gerar os arquivos consolidados em `dist/bundle.min.css` e `dist/bundle.min.js`:
```bash
npm run build
```

### 4. Prisma ORM (Supabase PostgreSQL)
1. Preencha `[YOUR-PASSWORD]` em `.env` (`DATABASE_URL` e `DIRECT_URL`).
2. Instale `prisma` e `@prisma/client` e gere o cliente:
```bash
npm install -D prisma
npm install @prisma/client
npm run db:generate
```
3. Para sincronizar/inspecionar com o Supabase: `npm run db:pull` ou `npm run db:studio`.

> **Nota**: o modo **Jogar Online** requer acesso à internet para conectar ao WebSocket público do PieSocket (`wss://free.blr2.piesocket.com`). O modo **Jogar com o Robô** funciona 100% offline.

### Testes
Execute os testes automatizados, sem instalar dependências:
```bash
npm test
```
Os testes verificam a sintaxe JavaScript, o carregamento dos arquivos estáticos e os endpoints básicos da API local.

### GitHub Pages
O jogo estático pode ser publicado a partir da raiz do repositório. O GitHub Pages não executa `api/server.js` nem grava em `database/`; o jogo publicado funciona offline e guarda configurações no `localStorage`. A integração com a API permanece desativada no motor estável.

## Modos de Jogo e Regras
- **Jogar com o Robô**: enfrente a IA em 4 dificuldades (`Fácil`, `Médio`, `Difícil`, `Impossível`).
- **Jogar Online**: um jogador cria a sala e compartilha o código de 4 caracteres; o outro entra com esse código.
- **Combate**:
  - **Espada (`⚔️`)**: dano base `8`.
  - **Escudo (`🛡️`)**: dano base `2` ao atacar e bloqueio conforme as regras do motor.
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
- Em **Configurações → Controles**, é possível ajustar tamanho, opacidade e arrastar os botões pela tela.
