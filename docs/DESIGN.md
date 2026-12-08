# DESIGN — PvP Livre

## 1. Identidade Visual e Paleta
Definida em [css/style.css](file:///c:/Users/faeto/OneDrive/Arquivos%20de%20Microsoft%20Copilot%20Chat/Documentos/progama%C3%A7%C3%A3o/projetos%20wab/curso-js.prisma/css/style.css), a interface adota estética **dark fantasy atmosférica** com alto contraste:
- **Fundo base**: `#05070a`.
- **Superfícies de menu (`.screen`)**: gradiente radial escuro translúcido (`rgba(6,10,16,.62)` a `rgba(3,5,9,.92)`) com `backdrop-filter: blur(7px) saturate(.75)`.
- **Tipografia**: `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif`, com monospace (`ui-monospace, Menlo, Consolas, monospace`) para FPS e chave PIX.
- **Cores de destaque**:
  - Ouro / Títulos: `#f6e3b0`, `#f0c97a`, `#ffcf74`.
  - Sucesso / Código de sala / FPS: `#7dffa8`, `#8effc4`, `#9affc0`.
  - Erro / Derrota: `#ff6b5e`.
  - Jogadores no HUD: `#7ec2ff` (Você / P1) e `#ff8a7a` (Oponente / P2).

## 2. Sistema de Palco e Escala Responsiva (`scripts/canvas-layout.js`)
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

### 4.1. Camadas do Cenário (`scripts/clima.js`)
Buffers offscreen pré-renderizados apenas ao sortear clima ou alterar resolução:
1. `cSky`: céu, estrelas/Via Láctea, sol/lua e névoa de horizonte.
2. `cMont`: três planos de montanhas procedurais com neve e pinheiros.
3. `cArv`: árvores recursivas com copas sombreadas (oscilam com o vento).
4. `cChao`: grama, terra, pedras e muralhas laterais de pedra.
5. `cGram`: tufos de grama e flores silvestres com balanço de vento.
6. `cFore`: vegetação desfocada (`blur(5px)`) em primeiro plano.

### 4.2. Personagens e Animação (`scripts/personagens.js`)
- Renderizados em buffers individuais (`SPR_W = 400`, `SPR_H = 340`) antes de serem compostos na cena (`blitPersonagem()`).
- **Cinemática Inversa (`ik()`)** para pernas e braços, cápsulas cilíndricas (`membro()`), capa dinâmica, rastro de lâmina (`trail`), sombra projetada suavizada (`cSilhueta`) e brilho emissivo aditivo.
- **Skin `minecraft_azul`**: textura pixel-art 64x64 (`MC_TEX`, `MC_PAL`) desenhada com `imageSmoothingEnabled = false`.

### 4.3. Efeitos, Gore e Pós-Processamento (`scripts/efeitos.js` e `scripts/loop.js`)
- Faíscas com cache `glow()`, arcos de impacto, textos flutuantes, manchas assadas em `cSangue`, ragdoll Verlet com desmembramento opcional (`gore`), chuva/poças/névoa/raios, vinheta, granulação (`cGrao`) e bloom (`cBloom`).

## 5. Design Sonoro Procedural (`scripts/audio.js`)
Síntese em tempo real via Web Audio API (`OscillatorNode` + ruído branco filtrado em `gSfx` e `gAmb`), sem arquivos de áudio externos.
