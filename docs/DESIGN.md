# DESIGN — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [Arquitetura](ARCHITECTURE.md) · [PRD](PRD.md) · [API](API.md) · [Database](DATABASE.md)

## 1. Identidade Visual e Paleta
Definida em [frontend/css/style.css](../frontend/css/style.css) (que importa os **18 módulos CSS** da pasta `frontend/css/`), a interface adota estética **dark fantasy atmosférica** com alto contraste:
- **Fundo base**: `#05070a`.
- **Superfícies de menu (`.screen`)**: gradiente radial escuro translúcido (`rgba(6,10,16,.62)` a `rgba(3,5,9,.92)`) com `backdrop-filter: blur(7px) saturate(.75)`.
- **Tipografia**: `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif`, com monospace (`ui-monospace, Menlo, Consolas, monospace`) para FPS, tabelas numéricas e chaves técnicas.
- **Cores de destaque**:
  - Ouro / Títulos: `#f6e3b0`, `#f0c97a`, `#ffcf74`.
  - Sucesso / Código de sala / FPS: `#7dffa8`, `#8effc4`, `#9affc0`.
  - Erro / Derrota: `#ff6b5e`.
  - **Jogador 1 (Esquerda — HUD & Ribbons)**: `#7ec2ff` (HUD), núcleo `#e0f7ff`, faixa principal `#00d4ff`, glow externo `#0066ff`.
  - **Oponente / Bot (Direita — HUD & Ribbons)**: `#ff8a7a` (HUD), núcleo `#ff8a80`, faixa principal `#ff1744`, glow externo `#b71c1c`.
  - **Sangue Arterial Realista (`16+`, nunca neon)**: arterial fresco `#a8080c` / `#c91218`, coagulado `#5c0305` / `#3b0102`, micro-brilho úmido `#e33939`, manchas na grama `#7a0608` sobre `#4a0203`.

## 2. Sistema de Palco e Escala Responsiva (`frontend/scripts/script.js`)
Toda a interface e o canvas residem dentro de `#game-container`:
- **Resolução lógica da arena**: `1920 × 1080` (`V_WIDTH × V_HEIGHT`).
- **Ajuste sem distorção**: `redimensionar()` calcula `fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT)` e atualiza variáveis CSS no container (`--jx`, `--jy`, `--jw`, `--jh`, `--ui`).
- **Modo retrato em celulares**: quando `usarToque()` é verdadeiro e `innerHeight > innerWidth`, `aplicarLayout()` rotaciona `#game-container` em `90deg` (`data-girado="1"`).

## 3. Interface de Usuário (UI)

### 3.1. Menus, Loja, Conta e Navegação (`frontend/pages/` + `frontend/css/` + `frontend/scripts/script.js`)
- Os 15 fragmentos HTML em `frontend/pages/` alternam visibilidade via `.hidden`.
- Pseudo-elementos `::before` e `::after` centralizam verticalmente mantendo rolagem segura até o topo em telas baixas.
- Painel de configurações (`#screen-config`, `configuracoes.css`) com abas fixas (`#cfg-abas`), incluindo remapeamento primário + secundário (`KeyboardEvent.code`), vídeo (com seletor **`Sangue e ragdoll`** e barrinha **`Quantidade de sangue`** de `0%` mínimo anti-lag a `100%`, bloqueada se `< 16` ou sangue desligado), áudio, rede e permissões granulares de interação da IA (`iaInteracao`).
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
- **Poses-chave exatas (ritmo ~0.75x)**:
  - `IDLE` (guarda com respiração leve de 2 px), `RUN` (corrida inclinada a `28°` com passada `-55°` a `+45°` e joelho até `+75°`), `JUMP` (tesoura recolhida no ar), `AIR_SPIN_SLASH` (giro `360°` em ~`333 ms` / `20` ticks com anel luminoso fino), `GROUND_SLASH` (`283 ms` / `17` ticks, base baixa `+12px`, lunge horizontal e alternância de combo), `BLOCK` (tronco firme `+4°`, braço `+8°`, escudo vertical cobrindo todo o corpo à frente — nunca levantado sobre a cabeça — e espada embainhada limpa nas costas; bloqueio `100%` frontal, vulnerável pelas costas), `landingTicks = 5` (~`85 ms` de squash), `CAPA` (cadeia Verlet de 5 nós travada em `70%` do tronco), `afterimage` de ~83 ms atrás, queda visível de costas na grama (`DOWNED`) com espada caída horizontal ao lado e levantamento em 4 poses na revanche (`GETUP_SIT` → `GETUP_KNEEL` → `GETUP_STAND` → `GETUP_READY`).
- **Espadas e Escudos na Loja**: trocam apenas a paleta e o desenho da lâmina/escudo (`desenharEspadaDe()` / `desenharEscudoDe()`), preservando exatamente o mesmo balanceamento de combate.

### 4.3. Efeitos Visuais, Sangue 2D, Câmera e Pós-Processamento (`vfx-arena.js`, `bloodSystem.js`, `camera-dinamica.js`, `efeitos.js`, `script.js`)
- **`PvpVfxArena` (`frontend/scripts/vfx-arena.js`)**: *motion ribbons* contínuos de salto/corpo (14 frames, ~250 ms), 4 faixas afiladas no dash e *blade ribbons* (6–8 frames) com afinamento suave até `0px` na cauda; faíscas metálicas + clarão estelar em bloqueios e choques aéreos; números de dano e `"BLOQUEOU!"`; no finalizador `-999`, arco gigante em foice + **85 raios 360°** + **52 fagulhas flutuantes** + **14 detritos quicantes** (sem esfera azul nem anel laranja) e fogos dourados no banner `"VITÓRIA!"` travados em 60 Hz.
- **`PvpBloodSystem` (`frontend/scripts/bloodSystem.js`)**: sistema de sangue em alto volume ("Banho de Sangue") com **Object Pooling** (`750` gotas, `56` névoas via `mistSpriteCanvas` em cache, `12` jorros arteriais pulsantes), gotas esticadas pelo vetor velocidade (`Math.atan2(vy, vx)`), respingos verticais em combos `>= 2x`, trilha arterial durante a queda e manchas permanentes na grama em `bloodDecalCanvas`.
- **`PvpCamera` (`frontend/scripts/camera-dinamica.js`)**: zoom dinâmico por distância, tremor direcional e enquadramento breve no golpe final antes de abrir para mostrar vencedor em pé e derrotado caído na grama.
- **Trava `< 16` anos**: quando `sanguePermitido()` é falso (`menor16` ou opção desligada), todo o `PvpBloodSystem`, manchas, jorros e ragdoll são desativados e substituídos por faíscas metálicas claras, ondas de choque (`emitirOndaChoque`) e poeira limpa.
- **`PvpEfeitos` (`frontend/scripts/efeitos.js`)**: pulso de dano, faíscas lineares direcionais e `hitstopETremor()` (`45 ms` normal, `75 ms` forte/choque aéreo/combo `>= 4x`, `130 ms` no finalizador `-999`). Veja detalhes completos em [COMBAT_VFX_RIG.md](COMBAT_VFX_RIG.md).

## 5. Design Sonoro Procedural (`frontend/scripts/script.js`)
Síntese em tempo real via Web Audio API (`OscillatorNode` + ruído branco filtrado em `gSfx` e `gAmb`), sem arquivos de áudio externos.

## 6. Tela de Patentes de Maestria Individual (`patentes.html`, `patentes.css`, `patentes.js`)
- **Acesso na barra superior**: botão `#btn-patentes` (`PATENTES` + selo de código curto `R1..SB`) posicionado em `.topo-acoes-dir` ao lado de `REPLAYS` e `MISSÕES`.
- **Escada piramidal (15 degraus)**: 5 patentes medievais (`Recruta` 5, `Soldado` 4, `Veterano` 3, `Campeão` 2, `Soberano` 1) renderizadas com escudos SVG procedurais de grande porte no palco central (`#patentes-escudo-palco`), cada subnível com moldura, gemas/pinos, ornamentos e código curto próprios (`R1..R5`, `S1..S4`, `V1..V3`, `C1..C2`, `SB`).
- **Controles e visualizações**:
  - `Anterior` / `Próximo` (`#btn-patente-anterior`, `#btn-patente-proximo`) para inspecionar sem alterar o progresso real.
  - Alternância entre **Pirâmide** (5 fileiras afuniladas) e **Régua** (escada linear ascendente de 15 degraus).
  - Submenu secundário **Onde estou** (`#patentes-submenu-onde-estou`) com mini escudo, barra de progresso, pontos restantes, próximo degrau e botão para centralizar no degrau atual.

## 7. Assinatura Discreta do Criador (`@tony_game8472`)
- **Componente centralizado:** `frontend/scripts/creator-badge.js` (`window.PvpCreatorBadge`), estilizado em `frontend/css/diversos.css` e adaptado em `frontend/css/responsivo-mobile.css`.
- **Visual dark fantasy discreto:** pílula translúcida escura com borda dourada suave (`#creator-badge-tony`), tipografia proporcional a `--ui`, posicionada no canto inferior esquerdo com safe-areas (`--sal`, `--sab`). Na tela final (`data-fase="fim"`), acomoda-se abaixo de `.btn-fim-denunciar` sem bloquear cliques.
- **Cobertura e exceção absoluta:** presente em todos os menus, submenus, loja, ranking, configurações, pausa, tela final, splash (`frontend/index.html`) e rodapé do Suporte 24h (`frontend/chat/suporte.html`). Quando o painel de Suporte está aberto no jogo, o badge global desmonta para evitar duplicação com o rodapé do iframe. Durante a **partida ativa** (`tela === 'game' && !pausado && !fim`, incluindo combate 60 Hz, hitstop e replay na arena), o elemento é **100% removido do DOM**.
- **Logo das redes sociais (opcional):** coloque o arquivo em `frontend/icons/creator-logo.png` (quadrado, ideal `128×128` ou `256×256`, PNG com fundo transparente). Se existir, substitui o selo `✦` no badge do jogo, na splash (`frontend/index.html` e `index.html` raiz) e no rodapé do Suporte 24h; se não existir, o `✦` permanece automaticamente (sem erro).
- **Interação:** clicar/tocar fora de combate abre `https://tonyfae8472-lgtm.github.io/-tony_game8472/` em nova aba segura (`target="_blank" rel="noopener noreferrer"`).
