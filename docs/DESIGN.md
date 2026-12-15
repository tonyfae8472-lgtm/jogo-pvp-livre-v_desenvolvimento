# DESIGN — PvP Livre

## 1. Identidade Visual e Paleta
Definida em [frontend/css/style.css](../frontend/css/style.css), a interface adota estética **dark fantasy atmosférica** com alto contraste:
- **Fundo base**: `#05070a`.
- **Superfícies de menu (`.screen`)**: gradiente radial escuro translúcido (`rgba(6,10,16,.62)` a `rgba(3,5,9,.92)`) com `backdrop-filter: blur(7px) saturate(.75)`.
- **Tipografia**: `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif`, com monospace (`ui-monospace, Menlo, Consolas, monospace`) para FPS e chave PIX.
- **Cores de destaque**:
  - Ouro / Títulos: `#f6e3b0`, `#f0c97a`, `#ffcf74`.
  - Sucesso / Código de sala / FPS: `#7dffa8`, `#8effc4`, `#9affc0`.
  - Erro / Derrota: `#ff6b5e`.
  - Jogadores no HUD: `#7ec2ff` (Você / P1) e `#ff8a7a` (Oponente / P2).

## 2. Sistema de Palco e Escala Responsiva (`frontend/scripts/script.js`)
Toda a interface e o canvas residem dentro de `#game-container`:
- **Resolução lógica da arena**: `1920 × 1080` (`V_WIDTH × V_HEIGHT`).
- **Ajuste sem distorção**: `redimensionar()` calcula `fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT)` e atualiza variáveis CSS no container (`--jx`, `--jy`, `--jw`, `--jh`, `--ui`).
- **Modo retrato em celulares**: quando `usarToque()` é verdadeiro e `innerHeight > innerWidth`, `aplicarLayout()` rotaciona `#game-container` em `90deg` (`data-girado="1"`).

## 3. Interface de Usuário (UI)

### 3.1. Menus e Navegação (`scripts/ui-config.js`)
- Todas as telas usam `.screen` e alternam visibilidade via `.hidden`.
- Pseudo-elementos `::before` e `::after` centralizam verticalmente mantendo rolagem segura até o topo em telas baixas.
- Painel de configurações (`#screen-config`) com abas fixas (`#cfg-abas`) e construção declarativa a partir do array `OPC`.

### 3.2. HUD em Partida (`scripts/estado.js`)
- Cards `.player-info` com nome do jogador (e selo `✔️` quando validado), barra de HP com gradiente dinâmico (`corVida()`: verde `> 60%`, dourado `> 30%`, vermelho `<= 30%`) e slots `⚔️` / `🛡️` (`.slot.active`).
- Botão central de pausa (`#btn-pausa`) e contador `#fps` opcional.

### 3.3. Controles Virtuais e Editor de Layout (`scripts/controles.js`)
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

### 4.2. Personagens e Animação (`frontend/scripts/script.js`)
- Renderizados em buffers individuais (`SPR_W = 400`, `SPR_H = 340`) antes de serem compostos na cena (`blitPersonagem()`).
- **Cinemática Inversa (`ik()`)** para pernas e braços, cápsulas cilíndricas (`membro()`), capa dinâmica, rastro de lâmina (`trail`), sombra projetada suavizada (`cSilhueta`) e brilho emissivo aditivo.
- **Pacote Exclusivo de Operador**: carregado dinamicamente do **Supabase** apenas para contas autorizadas via RLS (`operador = true`).

### 4.3. Efeitos Visuais, Gore e Pós-Processamento (`frontend/css/efeitos.css`, `frontend/scripts/efeitos.js` e `frontend/scripts/script.js`)
- **Canvas procedural (`script.js`)**: faíscas com cache `glow()`, arcos de impacto, textos flutuantes, manchas assadas em `cSangue`, ragdoll Verlet com desmembramento opcional (`gore`), chuva/poças/névoa/raios, vinheta, granulação (`cGrao`) e bloom (`cBloom`).
- **Camada isolada DOM/GPU (`efeitos.css` + `efeitos.js`, API `window.PvpEfeitos`)**:
  1. **Rastros de espada (`.fx-rastro-espada`, `.fx-rastro-svg`)**: arcos crescentes afunilados em SVG com núcleo branco brilhante — ciano elétrico para ataques normais e branco/dourado amplo para golpes fortes (`mix-blend-mode: screen`).
  2. **Propulsão / Dash (`.fx-dash-cone`, `.fx-dash-particula`)**: jato cônico ciano-branco fino saindo abaixo dos pés ao pular ou atrás do corpo no impulso horizontal, acompanhado de partículas rápidas.
  3. **Onda de choque e faíscas finais (`.fx-clarao-radial`, `.fx-onda-choque`, `.fx-faisca`)**: clarão radial azul e branco + dupla onda de choque acompanhados de 30 a 40 faíscas longas (brancas, ciano e dourado-âmbar) no golpe decisivo.
  4. **Hitstop e Screen Shake (`hitstopETremor()`, `.fx-shake-ativo`)**: câmera lenta dramática temporizada via `performance.now()` seguida de tremor rápido aplicado a `#gameCanvas` e `#efeitos-camada`.
  - A capa vermelha em DOM e a tela de vitória cinemática foram removidas; a vitória continua sendo a tela original desenhada no canvas (`desenharFim()`).
- **Orçamento de frame (60–165 FPS)**: animações exclusivamente baseadas em `transform`, `opacity` e `filter`, sem alterar `transform` de rotação do `#game-container` em modo retrato e com remoção determinística de elementos temporários via `animationend`.

## 5. Design Sonoro Procedural (`scripts/audio.js`)
Síntese em tempo real via Web Audio API (`OscillatorNode` + ruído branco filtrado em `gSfx` e `gAmb`), sem arquivos de áudio externos.
