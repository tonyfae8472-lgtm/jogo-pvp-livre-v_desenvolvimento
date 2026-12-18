# DESIGN — PvP Livre

## 1. Identidade Visual e Paleta
Definida em [frontend/css/style.css](../frontend/css/style.css) (que importa os **16 módulos CSS** da pasta `frontend/css/`), a interface adota estética **dark fantasy atmosférica** com alto contraste:
- **Fundo base**: `#05070a`.
- **Superfícies de menu (`.screen`)**: gradiente radial escuro translúcido (`rgba(6,10,16,.62)` a `rgba(3,5,9,.92)`) com `backdrop-filter: blur(7px) saturate(.75)`.
- **Tipografia**: `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif`, com monospace (`ui-monospace, Menlo, Consolas, monospace`) para FPS, tabelas numéricas e chaves técnicas.
- **Cores de destaque**:
  - Ouro / Títulos: `#f6e3b0`, `#f0c97a`, `#ffcf74`.
  - Sucesso / Código de sala / FPS: `#7dffa8`, `#8effc4`, `#9affc0`.
  - Erro / Derrota: `#ff6b5e`.
  - Jogadores no HUD e VFX: `#7ec2ff` / ciano `#00e5ff` (Você / P1) e `#ff8a7a` / vermelho `#ff3024` (Oponente / P2).

## 2. Sistema de Palco e Escala Responsiva (`frontend/scripts/script.js`)
Toda a interface e o canvas residem dentro de `#game-container`:
- **Resolução lógica da arena**: `1920 × 1080` (`V_WIDTH × V_HEIGHT`).
- **Ajuste sem distorção**: `redimensionar()` calcula `fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT)` e atualiza variáveis CSS no container (`--jx`, `--jy`, `--jw`, `--jh`, `--ui`).
- **Modo retrato em celulares**: quando `usarToque()` é verdadeiro e `innerHeight > innerWidth`, `aplicarLayout()` rotaciona `#game-container` em `90deg` (`data-girado="1"`).

## 3. Interface de Usuário (UI)

### 3.1. Menus, Loja, Conta e Navegação (`frontend/pages/` + `frontend/css/` + `frontend/scripts/script.js`)
- Os 13 fragmentos HTML em `frontend/pages/` alternam visibilidade via `.hidden`.
- Pseudo-elementos `::before` e `::after` centralizam verticalmente mantendo rolagem segura até o topo em telas baixas.
- Painel de configurações (`#screen-config`, `configuracoes.css`) com abas fixas (`#cfg-abas`), incluindo remapeamento primário + secundário (`KeyboardEvent.code`), vídeo, áudio, rede e permissões granulares de interação da IA (`iaInteracao`).
- **Loja (`#screen-loja`, `personagem.css`, `espada.css`, `escudo.css`, `reliquias.css`)**:
  - Abas **Personagem**, **Espada** e **Escudo**: itens **exclusivamente cosméticos (skins)** com opção de compra permanente ou aluguel por 24h (UTC), previews em canvas ao vivo e visor fixo de LâminaCoins/Tickets (`moeda.css`, `#moeda-hud`).
  - Aba **Relíquias Especiais (`reliquias.html`)**: medalhões medievais pré-renderizados, desbloqueio progressivo dos slots `1..5` e compra/equipamento de relíquias táticas (com reserva estrutural nos slots 4 e 5 para futuras relíquias de dano ou vida extra).
- **Missões, Replays, Suporte e Nuvem**: modal de missões (`missoes.css`, `#painel-missoes`, `#missoes-status-bar`), gerenciador de replays locais (`#painel-replays`, `#modal-consentimento-replay`), painel de Suporte 24h (`#painel-suporte-ia`, `chat/suporte.html`), barra de conta (`#conta-barra`) e telas sociais (`nuvem.css`, `pages/nuvem.html`: `#screen-conta`, `#screen-idade`, `#screen-ranking`, `#screen-amigos`, `#painel-chat`, `#painel-denuncia`, `#screen-punicao`).

### 3.2. HUD em Partida (`frontend/pages/hud.html`, `frontend/css/hud.css`, `frontend/scripts/script.js`)
- Cards `.player-info` com estilo glassmorphism (`backdrop-filter: blur(10px)`):
  - Nome do jogador (com selo `✔️` quando validado).
  - Barra de HP (`#hp-p1` verde para P1, `#hp-p2` laranja para P2) exibindo a **pontuação numérica centralizada** (`#hp-txt-p1` e `#hp-txt-p2`, iniciando em `100 / 100`).
  - Badge de absorção do Sigilo de Ferro (`#p1-absorcao` e `#p2-absorcao`).
  - Slots de arma/escudo `⚔️` / `🛡️` (`.slot.active`).
- Barra inferior de **Relíquias Especiais (`#reliquias-hud`)** com até 5 medalhões ativos, indicador de recarga radial e atalho de tecla (`1..5`).
- Contador estilizado de combo (`#combo-hud` — `COMBO!`, `BRUTAL!`, `IMBATÍVEL!`, `FINALIZADOR!`).
- Botão central de pausa (`#btn-pausa`), alternância de tela cheia (`#btn-tela-cheia`), contador `#fps` opcional, botão de denúncia pós-partida (`#btn-fim-denunciar`), botão `#btn-pular-fim` (liberado após `3s` durante a tela final de `10s`), painel pós-partida (`#painel-pos-partida` com botão de Revanche e envio voluntário de replay) e barra de controles do player de replay (`#replay-controles-barra`).

### 3.3. Controles Virtuais e Editor de Layout (`frontend/pages/controles-mobile.html`, `frontend/css/controles-mobile.css`, `frontend/scripts/script.js`)
- Botões circulares `.mobile-btn` (`◀`, `▶`, `▲`, `🔄` e opcionalmente `⚔️`) com estado `.press` e vibração opcional (`navigator.vibrate`).
- No modo de edição (`entrarEdicao()`), recebem `.editando` e podem ser reposicionados por drag-and-drop compensando a rotação de `90deg`.

## 4. Pipeline Gráfico Procedural (Canvas 2D)

### 4.1. Camadas do Cenário (`frontend/scripts/script.js`)
Buffers offscreen pré-renderizados apenas ao sortear clima ou alterar resolução:
1. `cSky`: céu, estrelas/Via Láctea, sol/lua e névoa de horizonte.
2. `cMont`: três planos de montanhas procedurais com neve e pinheiros.
3. `cArv`: árvores recursivas com copas sombreadas (oscilam com o vento).
4. `cChao`: grama, terra, pedras e muralhas laterais de pedra.
5. `cGram`: tufos de grama e flores silvestres com balanço de vento.
6. `cFore`: vegetação desfocada (`blur(5px)`) em primeiro plano.

### 4.2. Personagens e Rig Articulado 2D (`frontend/scripts/fighterRigV2.js`)
- Renderizados em buffers individuais (`SPR_W = 400`, `SPR_H = 340`) por `FighterRigV2.desenharLutador()` (ou por `RENDERIZADORES_SKIN` no caso de pacote de operador carregado do Supabase via RLS) e compostos na cena via `blitPersonagem()` + `FighterRigV2.desenharOverlayMundo()`.
- **9 juntas interpoladas por `lerp` a 60 Hz**: `pelvisY`, `torsoDeg`, `headDeg`, `frontThighDeg`, `frontShinDeg`, `backThighDeg`, `backShinDeg`, `armDeg`, `swordDeg`.
- **Poses-chave exatas**:
  - `IDLE` (guarda com respiração leve de 2 px), `RUN` (corrida inclinada a `28°` com passada `-55°` a `+45°` e joelho até `+75°`), `JUMP` (tesoura recolhida no ar), `AIR_SPIN_SLASH` (giro `360°` em ~220 ms com anel luminoso fino), `GROUND_SLASH` (base baixa `+12px`, lunge horizontal e alternância de combo), `BLOCK` (tronco `-12°`, espada vertical à frente do peito), `CAPA` (cadeia Verlet de 5 nós travada em `70%` do tronco), `afterimage` de ~80 ms atrás, queda visível de costas na grama (`DOWNED`) com espada caída horizontal ao lado e levantamento em 4 poses na revanche (`GETUP_SIT` → `GETUP_KNEEL` → `GETUP_STAND` → `GETUP_READY`).
- **Espadas e Escudos na Loja**: trocam apenas a paleta e o desenho da lâmina/escudo (`desenharEspadaDe()` / `desenharEscudoDe()`), preservando exatamente o mesmo balanceamento de combate.

### 4.3. Efeitos Visuais, Câmera e Pós-Processamento (`vfx-arena.js`, `camera-dinamica.js`, `efeitos.js`, `script.js`)
- **`PvpVfxArena` (`frontend/scripts/vfx-arena.js`)**: fita diagonal curta de salto (~180 ms, ciano J1 / vermelho P2), cone de velocidade no dash, faíscas metálicas + clarão estelar em bloqueios e choques aéreos, números de dano e `"BLOQUEOU!"`, arco gigante em foice + raios lineares + detritos no finalizador `-999` (sem esfera azul nem anel laranja) e fogos dourados no banner `"VITÓRIA!"`.
- **`PvpCamera` (`frontend/scripts/camera-dinamica.js`)**: zoom dinâmico por distância, tremor direcional e enquadramento breve no golpe final antes de abrir para mostrar vencedor em pé e derrotado caído na grama.
- **Trava `< 16` anos**: quando `sanguePermitido()` é falso (`menor16` ou opção desligada), manchas de sangue, jorros e ragdoll são desativados e substituídos por faíscas claras metálicas e poeira.
- **`PvpEfeitos` (`frontend/scripts/efeitos.js`)**: pulso de dano, faíscas lineares direcionais e `hitstopETremor()` (`90 ms` no finalizador `-999`).

## 5. Design Sonoro Procedural (`frontend/scripts/script.js`)
Síntese em tempo real via Web Audio API (`OscillatorNode` + ruído branco filtrado em `gSfx` e `gAmb`), sem arquivos de áudio externos.
