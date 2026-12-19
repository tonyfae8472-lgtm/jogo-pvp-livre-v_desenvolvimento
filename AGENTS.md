# AGENTS — Guia Completo de Contexto, Regras e Manutenção

Este documento orienta agentes de IA e desenvolvedores ao inspecionar, manter ou evoluir o projeto **PvP Livre**.
Toda a documentação detalhada foi organizada na pasta [`docs/`](docs/README.md), sendo [`docs/REGRAS.md`](docs/REGRAS.md) a especificação normativa completa e [`docs/COMBAT_VFX_RIG.md`](docs/COMBAT_VFX_RIG.md) o manual técnico de combate, rig, ribbons, sangue e finalizador `-999`.

---

## 1. Stack e Estrutura Real do Repositório

- **Raiz**: apenas orquestradora (`package.json` sem `dependencies` e sem `node_modules/` na raiz; nunca instale dependências na raiz).
- **Frontend (`frontend/`)**: HTML5 + CSS3 + JavaScript vanilla (scripts clássicos), PWA (`index.html`, `manifest.webmanifest`, `sw.js`, `icons/`), servidor local `dev-server.mjs` (`dotenv` + `/env.js`) e gerador de bundle `build-bundle.mjs` (`frontend/dist/`). Possui `package.json`, `node_modules/`, `.env`, `.gitignore` e **17 suítes** em `frontend/tests/` (**81 testes**).
  - `frontend/pages/`: `jogo.html` + **15 fragmentos HTML modulares** (`hud.html`, `controles-mobile.html`, `caixa-de-texto.html`, `botoes.html`, `personagem.html`, `espada.html`, `escudo.html`, `emote.html`, `reliquias.html`, `configuracoes.html`, `telas-info.html`, `moeda.html`, `missoes.html`, `patentes.html`, `nuvem.html`).
  - `frontend/css/`: `style.css` + **18 módulos CSS** (`base.css`, `botoes.css`, `caixa-de-texto.css`, `configuracoes.css`, `controles-mobile.css`, `diversos.css`, `efeitos.css`, `emotes.css`, `escudo.css`, `espada.css`, `hud.css`, `missoes.css`, `moeda.css`, `nuvem.css`, `patentes.css`, `personagem.css`, `reliquias.css`, `responsivo-mobile.css`).
  - `frontend/scripts/` (**27 arquivos**):
    - Nuvem/Auth/Economia: `config-nuvem.js`, `firebase-auth.js`, `supabase-client.js`, `moeda.js`, `progressao-economia.js`, `missoes-dinamicas.js`, `missoes.js`, `patentes.js`, `privacidade.js`, `espada.js`, `escudo.js`, `emotes.js`, `reliquias.js`, `controles.js`.
    - Combate, Rig, VFX e Sangue: `efeitos.js` (`window.PvpEfeitos`), `vfx-arena.js` (`window.PvpVfxArena`), `bloodSystem.js` (`window.PvpBloodSystem`), `fighterRigV2.js` (`window.FighterRigV2`), `camera-dinamica.js` (`window.PvpCamera`), `replays-locais.js` (`window.PvpReplays`).
    - IA, Moderação, Assinatura e Motor: `bot-humano.js` (`window.PvpBotHumano`), `denuncia.js` (`window.PvpDenuncia`), `ia-acoes-ui.js` (`window.PvpIaAcoesUi`), `creator-badge.js` (`window.PvpCreatorBadge`), `script.js`.
    - Tooling: `dev-server.mjs`, `build-bundle.mjs`.
  - `frontend/chat/`: Suporte 24h (IA) modularizado (`suporte.html`, `engine/`, `services/`, `data/`, `ui/`, `supabase/`).
- **Backend (`backend/`)**: Node.js + Express (ESM, `"type": "module"`) em arquitetura de camadas dentro de `backend/src/`, conectado **100% ao Supabase PostgreSQL** via **Prisma ORM** (`@prisma/client`) e **`@supabase/supabase-js`**, protegido por `express-rate-limit`, `jsonwebtoken` (JWT), `bcrypt` e moderação anti-evasão. Possui `package.json`, `node_modules/`, `.env`, `.gitignore`, `prisma/` (`schema.prisma` com **29 modelos**, **24 migrations** e `seed.js`), `database/` (**11 scripts SQL** de referência) e **8 suítes** em `backend/tests/`.
  - `backend/src/routes/`: `index.js` + **14 roteadores** (`health`, `auth`, `catalogo`, `usuarios`, `perfis`, `ranking`, `amizades`, `mensagens`, `punicoes`, `suporte`, `config`, `online`, `maestria-patentes`, `privacidade`).
  - `backend/src/controllers/`, `services/`, `middlewares/`, `lib/`.
- **Documentação (`docs/`)**: [`README.md`](docs/README.md), [`REGRAS.md`](docs/REGRAS.md), [`COMBAT_VFX_RIG.md`](docs/COMBAT_VFX_RIG.md), [`ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`PRD.md`](docs/PRD.md), [`DESIGN.md`](docs/DESIGN.md), [`API.md`](docs/API.md) e [`DATABASE.md`](docs/DATABASE.md).

---

## 2. Regras Críticas de Consistência (Resumo Normativo)

> A especificação completa com todas as constantes e fluxos encontra-se em [`docs/REGRAS.md`](docs/REGRAS.md) e [`docs/COMBAT_VFX_RIG.md`](docs/COMBAT_VFX_RIG.md).

### 2.1. Ordem de Carregamento e Contratos HTML / CSS / JS
- O motor usa scripts clássicos em `frontend/pages/jogo.html` para funcionar tanto via `file://` quanto via HTTP. **Não carregue módulos ESM incompatíveis.**
- **Ordem estrita em `jogo.html` (também espelhada em `build-bundle.mjs`, `sw.js` e `frontend.test.js`):**
  `firebase-auth.js` → `supabase-client.js` → `moeda.js` → `progressao-economia.js` → `missoes-dinamicas.js` → `missoes.js` → `patentes.js` → `privacidade.js` → `espada.js` → `escudo.js` → `emotes.js` → `reliquias.js` → `controles.js` → `efeitos.js` → `vfx-arena.js` → `bloodSystem.js` → `fighterRigV2.js` → `camera-dinamica.js` → `replays-locais.js` → `bot-humano.js` → `denuncia.js` → `ia-acoes-ui.js` → `creator-badge.js` → `script.js` (após `config-nuvem.js`).
- Preserve os seletores e IDs críticos: `.hidden`, `.btn-skin[data-skin="..."]`, `.sel`, `.mobile-btn`, `.press`, `.editando`, `#hp-p1`, `#hp-p2`, `#hp-txt-p1`, `#hp-txt-p2`, `#name-p1`, `#name-p2`, `#p1-s1`, `#p1-s2`, `#p2-s1`, `#p2-s2`, `#p1-absorcao`, `#p2-absorcao`, `#reliquias-hud`, `#combo-hud`, `#cfg-abas`, `#cfg-corpo`, `.btn-back`, `.btn-cancel-online`.
- `script.js` gerencia `--jx`, `--jy`, `--jw`, `--jh`, `--ui` e `data-girado="1"` em `#game-container`.

### 2.2. Física 60 Hz, Combate, Skins vs. Relíquias e Protocolo Online
- Física determinística a **60 Hz** (`PASSO = 1000 / 60`) em coordenadas virtuais **`1920 × 1080`** (`GRAVIDADE = 1.16`, `TETO_ARENA_Y = 72`, `BODY_PUSH_MIN_DIST = 56`, `MARGEM_DERROTA_X = LARG_BARREIRA + 90`).
- **Regra Anti-Voo:** `executarAtaque()` **nunca** altera `vy` nem reduz a gravidade durante ataques no ar.
- **Equilíbrio de Dano e Vida:** ambos começam com `100 HP`. Espada causa `8` (básico), `14` (forte) e `16` (choque aéreo). Escudo é **exclusivamente defensivo** (`0` de dano, não ataca): em `BLOCK` fica vertical à frente cobrindo todo o corpo, **bloqueia 100% apenas pela frente** (ataques **por trás/costas** furam a guarda e exibem `COSTAS!`), com janela de parry de `14` ticks.
- **Skins Cosméticas vs. Relíquias Especiais:** personagens, espadas (`espada.js`) e escudos (`escudo.js`) são **100% cosméticos**. Apenas futuras Relíquias Especiais (slots `4` e `5` em `reliquias.js`) poderão conceder bônus de dano ou vida.
- **Protocolo PieSocket:** não altere o formato das mensagens (`ready`, `confirm_host`, `sync`, `revanche_*`, `radio_ping`) sem atualizar ambos os lados simultaneamente.

### 2.3. Rig Articulado (`FighterRigV2`), Ribbons (`PvpVfxArena`) e Sangue (`PvpBloodSystem`)
- **Rig (`fighterRigV2.js`):** nunca apague ou reverta `FighterRigV2`, nem reintroduza funções legadas (`desenharCorpo`, `capsula`, `membro`, `ik(`, `cabeca(`, `tronco(`, `capa(`, `PvpAnimacao`) ou esferas/anéis antigos em `efeitos.js`/`efeitos.css`.
- **Ritmo ~0.75x e Hitstop:** `ANIM_ATAQUE_DUR = 17` (~`283 ms`), ataque forte `24` ticks, `spinDuracao = 20` (~`333 ms` para giro 360° aéreo, inclusive online), `landingTicks = 5` (~`85 ms`), hitstop `45 ms` (normal), `75 ms` (forte/choque aéreo/combo `>= 4x`) e `130 ms` (finalizador `-999`). Capa Verlet de 5 nós travada em `<= 70%` do tronco.
- **Motion Ribbons (`vfx-arena.js`):** paletas P1 (`#e0f7ff` / `#00d4ff` -> `#0066ff`) e P2 (`#ff8a80` / `#ff1744` -> `#b71c1c`), `desenharFundoMundo` atrás dos personagens e `desenharMundo` à frente, com proteção `quebra` contra segmentos esticados; `desenharVitoriaBurst` travado em 60 Hz.
- **Sangue 2D ("Banho de Sangue" 0%–100% com Trava 16+ em `bloodSystem.js`):** Object Pooling pré-alocado (`MAX_GOTAS = 750`, `MIN_GOTAS_0PCT = 48`, `MAX_NEVOAS = 56`, `MAX_JORROS = 12`), paleta arterial multicamada (`#a8080c`, `#c91218`, `#5c0305`, `#3b0102`, `#e33939`), gotas esticadas por `Math.atan2(vy, vx)`, sprite offscreen `mistSpriteCanvas` em cache e manchas permanentes por partida em `bloodDecalCanvas` (`#7a0608` -> `#4a0203`). O slider `C.video.quantidadeSangue` (padrão `5%`, recomendado para aparelhos mais fracos; `0%` mínimo anti-lag ainda visível até `100%` completo) fica **desativado** quando `!sanguePermitido()` (conta `< 16` ou `Sangue e ragdoll` desligado). **Obrigatório:** quando `sanguePermitido()` (`!ehMenor16() && C.video.sangue !== false`) for `false`, `PvpBloodSystem` não cria/desenha nada e o jogo substitui por faíscas metálicas, ondas de choque claras e poeira.

### 2.4. Performance de Renderização
- **Proibido** criar canvases ou `createRadialGradient`/`createLinearGradient` por partícula dentro de `render()` ou `desenharParticulas()`. Use camadas pré-renderizadas e caches (`cSky`, `cMont`, `cArv`, `cChao`, `cGram`, `cFore`, `bloodDecalCanvas`, `mistSpriteCanvas`).
- Respeite todas as flags de `C.video.*` (`bloom`, `grao`, `vinheta`, `sombras`, `particulas`, `chuva`, `nevoa`, `raiosLuz`, `nuvens`, `rastro`, `sangue`, `gore`).

### 2.5. Persistência, API/Database e Segurança
- Chaves de navegador: `pvp_livre_v3`, `pvp_livre_usuario_v1`, `pvp_livre_loja_v1`, `pvp_livre_progressao_v1`, `pvp_livre_reliquias_v1`, `pvp_livre_missoes_v1`, `pvp_livre_missoes_dinamicas_v1`, `pvp_livre_bot_perfil_v1_<uid>`, `pvp_device_id`, IndexedDB `pvp_livre_replays_v1`.
- Combate/seed de referência no Supabase (`backend/prisma/seed.js`): `espada_ferro` (`dano: 8`, `alcance: 155`) e `escudo_madeira` (`danoAtaque: 0`, bloqueio `100%` frontal) em `catalogo_itens`.
- Códigos de resgate armazenam apenas hashes SHA-256 (`pvp|<CODIGO>`).
- Nunca remova `skinLiberada()`, nunca exponha `senhaHash` ou `.env` em respostas HTTP, e preserve RLS em `pacotes_operador`, `usuarios` e `suporte_ia_*`.

---

## 3. Convenções de Código
- **Idioma do domínio:** português (variáveis, funções, comentários e textos de UI).
- **Codificação:** UTF-8 sem BOM em todos os arquivos.

---

## 4. Checklist de Verificação Pós-Edição
1. Executar `npm --prefix frontend test` (**81 testes** no frontend) e `npm --prefix backend test` (**35 testes** no backend), ou `npm test` na raiz.
2. Executar `npm --prefix frontend run build` e confirmar geração limpa de `frontend/dist/`.
3. Executar `git diff --check` para validar ausência de conflitos ou espaços sobrando.
4. Quando subir o servidor (`node backend/src/server.js`), validar `/api/health?db=true` e `http://localhost:3000` sem erros no console.
5. Manter [`docs/`](docs/README.md) atualizado caso altere módulos, rotas, tabelas ou regras.
