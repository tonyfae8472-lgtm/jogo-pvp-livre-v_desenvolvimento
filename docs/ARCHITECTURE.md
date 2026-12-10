# ARCHITECTURE — PvP Livre

## 1. Visão Arquitetural
O **PvP Livre** combina um cliente HTML5/CSS3/JS vanilla (com splash screen PWA em `index.html`, `manifest.webmanifest`, `sw.js` e `pages/jogo.html`, onde os fragmentos HTML de `pages/*.html` são montados dinamicamente) a uma camada local de servidor/API REST (`api/server.js`) e integração preparada para **Firebase Auth** (`scripts/firebase-auth.js`), **Supabase** (`scripts/supabase-client.js`) e **Prisma ORM** (`prisma/schema.prisma`).

```text
curso-js.prisma/
├── index.html              # Splash screen + PWA install prompt (redireciona para pages/jogo.html)
├── manifest.webmanifest    # Manifesto PWA (standalone, ícones)
├── sw.js                   # Service Worker (cache offline do app shell)
├── icons/                  # Ícones PNG e SVG do PWA
├── package.json            # Metadados, build de bundle, API local e comandos Prisma
├── .env / .env.example     # Strings de conexão PostgreSQL/Supabase (DATABASE_URL e DIRECT_URL)
├── .gitignore              # Regras de exclusão do Git (.env, node_modules, logs)
├── pages/                  # Página principal e fragmentos HTML modulares
│   ├── jogo.html           # Monta fragmentos HTML e carrega css/style.css + scripts em ordem
│   ├── hud.html            # HUD de HP, nomes e slots de equipamento
│   ├── controles-mobile.html # Botões virtuais de toque
│   ├── botoes.html         # Menus principais e telas de modo/lobby
│   ├── configuracoes.html  # Painel de configurações
│   ├── personagem.html     # Seleção de aparência/skins
│   ├── espada.html / escudo.html # Painéis da loja
│   ├── moeda.html / missoes.html # Moedas e missões
│   ├── caixa-de-texto.html # Cadastro inicial / resgate
│   └── telas-info.html     # Como jogar, pausa e erros
├── css/
│   ├── style.css           # Ponto de entrada dos 13 arquivos CSS modulares
│   └── *.css               # Estilos por tela e componente
├── scripts/
│   ├── script.js           # Motor estável carregado por pages/jogo.html
│   ├── moeda.js / missoes.js / espada.js / escudo.js # Catálogos e UI auxiliares carregados no boot
│   ├── firebase-auth.js    # Autenticação Firebase (E-mail/Senha e Login Social)
│   ├── supabase-client.js  # Cliente Supabase (window.PvpNuvem) para Ranking, Amigos, Chat e Storage
│   └── build-bundle.mjs    # Gera dist/bundle.min.css e dist/bundle.min.js
├── dist/                   # Bundles finais de CSS e JS para distribuição
├── prisma/
│   └── schema.prisma       # Schema Prisma ORM mapeado para as tabelas do Supabase
├── api/
│   ├── server.js           # Servidor HTTP estático + roteador /api/*
│   └── rotas-usuarios.js   # Handlers REST de usuários e inventário (armas/escudos)
├── database/
│   ├── db.js               # Leitura/escrita atômica em JSON e regras de inventário
│   ├── usuarios.json       # Usuários locais
│   ├── catalogo.json       # Catálogo oficial de armas e escudos
│   └── supabase-schema.sql # DDL completo do Supabase (tabelas, triggers, RLS, Storage e Realtime)
└── docs/                   # Documentação do projeto
```

## 2. Fluxo de Inicialização (`Boot`)
1. `index.html` redireciona imediatamente para `pages/jogo.html`.
2. `pages/jogo.html` carrega `../css/style.css` no `<head>`, busca e injeta os 11 fragmentos HTML de `pages/` via `fetch()` e carrega os scripts clássicos em ordem (`moeda.js`, `missoes.js`, `espada.js`, `escudo.js` e `script.js`).
2. `scripts/config.js` carrega e mescla configurações de `localStorage` (`pvp_livre_v3`) sobre `CFG_PADRAO` via `fundir()`.
3. Quando o DOM está pronto, `scripts/main.js` executa `iniciar()`:
   - Escolhe o clima inicial (`escolherClima`) e direção da luz (`luzDir`).
   - Inicializa palco e buffers (`aplicarLayout` → `redimensionar` → `atualizarEscala` → `criarCamadas`).
   - Gera efeitos climáticos (`gerarGotas`, `gerarNuvens`, `gerarPocas`, `gerarAmbientes`).
   - Monta abas de configurações (`construirConfig`) e ajuda (`atualizarAjuda`).
   - Carrega catálogo de armas/escudos via `PvpAPI.carregarCatalogo()`.
   - Se `C.nome` já existe, sincroniza o perfil via `PvpAPI.registrarUsuario()` e abre `#screen-main`; caso contrário, abre `#screen-name` para cadastro.
   - Inicia `requestAnimationFrame(loopPrincipal)`.

## 3. Loop Principal e Sincronização de Tempo (`scripts/loop.js`)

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

- **Física determinística**: `passoJogo()` executa em incrementos fixos de `PASSO = 1000 / 60` ms (máximo 6 sub-passos por quadro).
- **Renderização desacoplada**: limitada por `C.video.fps` e monitorada por `custoMs` para ajuste automático no preset `auto`.

## 4. Persistência Híbrida (`api/` + `database/`)

```mermaid
flowchart LR
    UI["Menus / Combate (scripts/*.js)"] --> API["window.PvpAPI (api/cliente.js)"]
    API --> LS["localStorage (pvp_livre_db_v1)"]
    API -- "Se http(s):// e server.js ativo" --> REST["api/server.js -> api/rotas-usuarios.js"]
    REST --> DB["database/db.js"]
    DB --> JSON1["database/usuarios.json"]
    DB --> JSON2["database/catalogo.json"]
```

- **Servidor local recomendado**: como `pages/jogo.html` utiliza `fetch()` para montar os fragmentos HTML de `pages/`, inicie com `npm start` (`node api/server.js`) ou outro servidor HTTP para abrir o jogo sem restrições de CORS em `file://`.
- **Persistência real em arquivo e nuvem**: `api/server.js` grava em `database/usuarios.json`; o esquema em `database/supabase-schema.sql` e `prisma/schema.prisma` prepara a migração completa para PostgreSQL no Supabase.

## 5. Máquina de Estados das Telas

```mermaid
stateDiagram-v2
    [*] --> screen_name: Sem nick salvo
    [*] --> screen_main: Nick salvo
    screen_name --> screen_main: Salvar nick (registra em PvpAPI)
    screen_main --> screen_modes: JOGAR
    screen_main --> screen_skins: SUA APARÊNCIA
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
    game --> screen_main: Fim da partida (registra em PvpAPI)
```
