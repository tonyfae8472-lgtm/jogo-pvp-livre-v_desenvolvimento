# Documentação Oficial — PvP Livre

Bem-vindo ao índice mestre da documentação técnica e funcional do projeto **PvP Livre**. Toda a arquitetura, regras de negócio, contratos de dados, estética visual e especificações de combate estão organizados aqui dentro de `docs/` em conjunto com os guias da raiz ([AGENTS.md](../AGENTS.md) e [README.md](../README.md)).

---

## Mapa da Documentação

| Documento | Finalidade | Público-Alvo | Quando Consultar |
| :--- | :--- | :--- | :--- |
| **[REGRAS.md](REGRAS.md)** | **Bíblia de Regras e Contratos Invioláveis** (arquitetura, combate 60 Hz, Skins vs. Relíquias, Rig V2, VFX, Sangue/16+, Economia, Segurança, Checklist) | Devs e Agentes de IA | **Sempre antes e depois** de qualquer alteração de código ou regra |
| **[COMBAT_VFX_RIG.md](COMBAT_VFX_RIG.md)** | **Manual Técnico de Combate, Rig, VFX e Sangue** (`FighterRigV2`, `PvpVfxArena`, `PvpBloodSystem`, `PvpCamera`, `PvpEfeitos`, fluxo do `-999`) | Devs de Gameplay / VFX | Ao ajustar animações, ribbons, sangue, hitstop, câmera ou finalizador |
| **[ARCHITECTURE.md](ARCHITECTURE.md)** | **Arquitetura Geral** (estrutura completa de `frontend/`, `backend/` e `chat/`, fluxo de boot, loop de 60 Hz, máquina de estados de tela) | Devs Full-Stack e Agentes | Para entender como os módulos se conectam e em que ordem carregam |
| **[PRD.md](PRD.md)** | **Requisitos do Produto** (visão, personas, contas, loja, relíquias, progressão, missões, suporte 24h, modos online, replays e combate) | Produto / Devs | Ao validar comportamento funcional esperado de qualquer recurso |
| **[DESIGN.md](DESIGN.md)** | **Design Visual, UI e Pipeline 2D** (paleta dark fantasy, escala `1920×1080`, HUD, camadas do cenário, ribbons, sangue e áudio procedural) | UI / VFX / Design | Ao mexer em HTML, CSS, cores, partículas ou layout responsivo |
| **[API.md](API.md)** | **Contratos de API, Auth, PieSocket e Persistência Local** (rotas Express, Firebase Auth, Supabase RPCs, protocolo WebSocket e `localStorage`/`IndexedDB`) | Devs Backend / Rede | Ao criar ou alterar endpoints, mensagens `sync`/revanche ou chaves locais |
| **[DATABASE.md](DATABASE.md)** | **Banco de Dados Supabase & Prisma ORM** (29 modelos Prisma, 24 migrations, 11 SQLs, catálogo seed e segurança RLS) | Devs Backend / DB | Ao criar migrations, alterar tabelas/RPCs ou consultar regras de RLS |
| **[EVOLUCAO_AGENTE_IA.md](EVOLUCAO_AGENTE_IA.md)** | **Log e Roadmap de Evolução do Agente IA** (métricas da rede neural TF-IDF/MLP, ciclos concluídos e melhorias diárias planejadas) | Devs IA / Produto | Ao evoluir rede neural, base de conhecimento, busca ou Supabase |

---

## Ordem Recomendada de Leitura

1. **Início rápido e regras de ouro:** leia [AGENTS.md](../AGENTS.md) e [REGRAS.md](REGRAS.md).
2. **Visão macro e pastas:** leia [ARCHITECTURE.md](ARCHITECTURE.md) e [PRD.md](PRD.md).
3. **Gameplay, Rig, Ribbons, Sangue e Finalizador:** leia [COMBAT_VFX_RIG.md](COMBAT_VFX_RIG.md) e [DESIGN.md](DESIGN.md).
4. **Backend, Rede, Auth e Banco:** leia [API.md](API.md) e [DATABASE.md](DATABASE.md).

---

## Inventário Real do Repositório (Resumo)

- **Raiz:** orquestradora (`package.json` sem `dependencies` e sem `node_modules/`), com [README.md](../README.md), [AGENTS.md](../AGENTS.md), [index.html](../index.html) e `.gitignore`.
- **Frontend (`frontend/`):**
  - Entrada PWA: `index.html`, `manifest.webmanifest`, `sw.js`, `icons/`.
  - Interface modular: `pages/jogo.html` + **15 fragmentos HTML** + `css/style.css` + **18 módulos CSS**.
  - Motor e sistemas (`frontend/scripts/`): **27 arquivos JS/MJS** (`config-nuvem.js`, `firebase-auth.js`, `supabase-client.js`, `moeda.js`, `progressao-economia.js`, `missoes-dinamicas.js`, `missoes.js`, `patentes.js`, `privacidade.js`, `espada.js`, `escudo.js`, `emotes.js`, `reliquias.js`, `controles.js`, `efeitos.js`, `vfx-arena.js`, `bloodSystem.js`, `fighterRigV2.js`, `camera-dinamica.js`, `replays-locais.js`, `bot-humano.js`, `denuncia.js`, `ia-acoes-ui.js`, `creator-badge.js`, `script.js`, `dev-server.mjs`, `build-bundle.mjs`).
  - Suporte 24h (IA): `frontend/chat/` (`suporte.html`, `engine/`, `services/`, `data/`, `ui/`, `supabase/`).
  - Testes: **17 suítes** em `frontend/tests/` (**81 testes** via `npm --prefix frontend test`).
- **Backend (`backend/`):**
  - API Express em camadas (`backend/src/`): `server.js`, `app.js`, `middlewares/` (3), `routes/` (**14 roteadores** + `index.js`), `controllers/` (**14 controllers**), `services/` (**14 services**) e `lib/` (**10 utilitários**).
  - Banco Supabase PostgreSQL (`backend/prisma/` e `backend/database/`): **29 modelos Prisma**, **24 migrations**, `seed.js` e **11 scripts SQL** de referência.
  - Testes: **8 suítes** em `backend/tests/` (**35 testes** via `npm --prefix backend test`).
