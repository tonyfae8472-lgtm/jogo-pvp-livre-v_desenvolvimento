# DESIGN — PvP Livre

## 1. Identidade Visual e Paleta
Definida em [frontend/css/style.css](../frontend/css/style.css) (que importa os 14 módulos CSS da pasta `frontend/css/`), a interface adota estética **dark fantasy atmosférica** com alto contraste:
- **Fundo base**: `#05070a`.
- **Superfícies de menu (`.screen`)**: gradiente radial escuro translúcido (`rgba(6,10,16,.62)` a `rgba(3,5,9,.92)`) com `backdrop-filter: blur(7px) saturate(.75)`.
- **Tipografia**: `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif`, com monospace (`ui-monospace, Menlo, Consolas, monospace`) para FPS e chaves técnicas.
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

### 3.1. Menus, Loja, Conta e Navegação (`frontend/pages/` + `frontend/css/` + `frontend/scripts/script.js`)
- Todas as telas usam `.screen` e alternam visibilidade via `.hidden`.
- Pseudo-elementos `::before` e `::after` centralizam verticalmente mantendo rolagem segura até o topo em telas baixas.
- Painel de configurações (`#screen-config`, `configuracoes.css`) com abas fixas (`#cfg-abas`) e construção declarativa a partir do array `OPC`.
- Loja (`#screen-loja`, `personagem.css`, `espada.css`, `escudo.css`) com previews em canvas e visor fixo de LâminaCoins/Tickets (`moeda.css`, `#moeda-hud`) + botão e modal de missões (`missoes.css`, `#btn-missoes`, `#painel-missoes`, incluindo `#missoes-status-bar` com sequência e contagem para reset diário, além de cards das 5 missões dinâmicas com tags Diária 24h / Reciclável e recompensas combinadas em LâminaCoins + Tickets).
- Barra de conta no menu principal (`#conta-barra`) e telas sociais/nuvem (`nuvem.css`, `pages/nuvem.html`): `#screen-conta` (abas Entrar / Criar Conta / Esqueci a Senha), `#screen-idade`, `#screen-ranking`, `#screen-amigos`, `#painel-chat` e `#screen-punicao`.

### 3.2. HUD em Partida (`frontend/pages/hud.html`, `frontend/css/hud.css`, `frontend/scripts/script.js`)
- Cards `.player-info` com nome do jogador (e selo `✔️` quando validado), barra de HP com gradiente dinâmico (`corVida()`: verde `> 60%`, dourado `> 30%`, vermelho `<= 30%`) e slots `⚔️` / `🛡️` (`.slot.active`).
- Botão central de pausa (`#btn-pausa`) e contador `#fps` opcional.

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

### 4.2. Personagens e Animação (`frontend/scripts/script.js`)
- Renderizados em buffers individuais (`SPR_W = 400`, `SPR_H = 340`) antes de serem compostos na cena (`blitPersonagem()`).
- **Cinemática Inversa (`ik()`)** para pernas e braços, cápsulas cilíndricas (`membro()`), capa dinâmica, golpe visual desacoplado do cooldown (`ANIM_ATAQUE_DUR = 18` ticks), rastro de lâmina (`trail`), sombra projetada suavizada (`cSilhueta`) e brilho emissivo aditivo.
- **Pacote Exclusivo de Operador**: carregado dinamicamente do **Supabase** apenas para contas autorizadas via RLS (`operador = true`).

### 4.3. Efeitos Visuais, Gore e Pós-Processamento (`frontend/css/efeitos.css`, `frontend/scripts/efeitos.js` e `frontend/scripts/script.js`)
- **Canvas procedural (`script.js`)**: faíscas com cache `glow()`, arcos de impacto, anéis (`anel()`), textos flutuantes, manchas assadas em `cSangue`, ragdoll Verlet com desmembramento opcional (`gore`), chuva/poças/névoa/raios, vinheta, granulação (`cGrao`) e bloom (`cBloom`).
- **Camada isolada DOM/GPU (`efeitos.css` + `efeitos.js`, API `window.PvpEfeitos`)**:
  1. **Rastros de espada (`.fx-rastro-espada`, `.fx-rastro-svg`)**: arcos crescentes afunilados em SVG com núcleo branco brilhante (`0.42s` normal e `0.54s` forte, com `mix-blend-mode: screen`).
  2. **Propulsão / Dash (`.fx-dash-cone`, `.fx-dash-particula`)**: jato cônico ciano-branco ao pular (`0.48s`) ou no impulso horizontal (`0.44s`), acompanhado de anel e partículas (`0.36s–0.54s`).
  3. **Dano, onda de choque e faíscas finais (`.fx-dano-pulso`, `.fx-clarao-radial`, `.fx-onda-choque`, `.fx-faisca`)**: pulso de dano (`0.4s`), clarão radial (`0.72s`) + dupla onda de choque (`0.78s` / `0.62s`) e 30 a 40 faíscas longas (`0.58s–0.92s`) no golpe decisivo.
  4. **Hitstop e Screen Shake (`hitstopETremor()`, `.fx-shake-ativo`, `.fx-shake-forte`)**: câmera lenta dramática temporizada via `performance.now()` (`160ms` de congelamento + `420ms` de recuperação) seguida de tremor (`0.44s` / `0.56s`) aplicado a `#gameCanvas` e `#efeitos-camada`.
- **Orçamento de frame (60–165 FPS)**: animações exclusivamente baseadas em `transform`, `opacity` e `filter`, sem alterar `transform` de rotação do `#game-container` em modo retrato e com remoção determinística de elementos temporários via `animationend`.

## 5. Design Sonoro Procedural (`frontend/scripts/script.js`)
Síntese em tempo real via Web Audio API (`OscillatorNode` + ruído branco filtrado em `gSfx` e `gAmb`), sem arquivos de áudio externos.
