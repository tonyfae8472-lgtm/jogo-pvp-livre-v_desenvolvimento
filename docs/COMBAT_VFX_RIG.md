# COMBAT, RIG, VFX & BLOOD — Manual Técnico Completo

Este documento detalha a arquitetura interna, as constantes exatas, as máquinas de estado e os contratos entre os quatro módulos centrais de gameplay visual do **PvP Livre**:

- [script.js](../frontend/scripts/script.js) — Física determinística 60 Hz, detecção de acerto, danos, knockback, finalizador, online e replays.
- [fighterRigV2.js](../frontend/scripts/fighterRigV2.js) — Rig articulado 2D hierárquico (`window.FighterRigV2`).
- [vfx-arena.js](../frontend/scripts/vfx-arena.js) — Motion Ribbons, explosão `-999`, fogos de vitória e HUD de combo (`window.PvpVfxArena`).
- [bloodSystem.js](../frontend/scripts/bloodSystem.js) — Sistema de sangue multicamada 2D com object pooling e trava `16+` (`window.PvpBloodSystem`).

> Consulte também [REGRAS.md](REGRAS.md) para os contratos invioláveis de equilíbrio e segurança.

---

## 1. Pipeline de Execução por Frame (60 Hz Fixo + Render)

```text
passoJogo() [60 Hz fixo]
 ├── Clima, nuvens, chuva, poças, partículas simples e ragdoll
 ├── PvpBloodSystem.atualizar(Y_CHAO, sanguePermitido())   <-- jorros, gotas, névoas e manchas no offscreen
 ├── PvpVfxArena.atualizar(1)                              <-- ribbons, raios, fagulhas, detritos, combo HUD
 ├── fisica()                                              <-- gravidade, movimento, pushbox, relíquias, ataques
 ├── atualizarAnim(jogador) & atualizarAnim(oponente)      <-- FighterRigV2.atualizar + feed de ribbons + puff/trilha
 ├── atualizarFinisherLetal()                              <-- quando fim.finisherAtivo === true
 └── PvpCamera.atualizar(...)                              <-- zoom lerp e tremor direcional

render() [a cada quadro de exibição]
 ├── PvpCamera.obterTransformacao()                        <-- aplica pan/zoom no contexto
 ├── Camadas pré-renderizadas: cSky, cMont, cArv, cChao, cGram
 ├── PvpBloodSystem.desenharManchas(c, sanguePermitido())  <-- blita bloodDecalCanvas sobre a grama
 ├── PvpReliquias.desenharAuraArena(...)
 ├── PvpVfxArena.desenharFundoMundo(c)                     <-- faixas de corpo (pulo/queda) + faixas de dash ATRÁS
 ├── renderPersonagem() + blitPersonagem()                 <-- FighterRigV2.desenharOverlayMundo + sprite
 ├── desenharParticulas(c)
 ├── PvpBloodSystem.desenharParticulas(c, sanguePermitido()) <-- névoas + gotas esticadas pela velocidade
 ├── PvpVfxArena.desenharMundo(c)                          <-- blade ribbons, ondas, arcos, raios, fagulhas, detritos, popups
 ├── cFore (vegetação em primeiro plano) + restaura câmera
 └── desenharIntro(c) -> desenharFim(c) [desenharVitoriaBurst] -> posProcessar(c)
```

---

## 2. Constantes de Combate e Timing (`script.js`)

| Constante / Parâmetro | Valor | Descrição |
| :--- | :--- | :--- |
| `V_WIDTH × V_HEIGHT` | `1920 × 1080` | Resolução lógica virtual da arena |
| `PASSO` | `1000 / 60` (`16.67 ms`) | Passo fixo determinístico de física e animação |
| `GRAVIDADE` | `1.16` | Aceleração vertical por tick |
| `VEL_ANDAR` | `17.0` | Velocidade horizontal padrão no chão |
| `FORCA_PULO` | `-21` | Impulso vertical inicial do salto |
| `TETO_ARENA_Y` | `72` | Limite superior visível abaixo do HUD |
| `Y_CHAO` | `907.2` | Linha base do solo (`V_HEIGHT * 0.84`) |
| `BODY_PUSH_MIN_DIST` | `56` | Distância horizontal mínima da pushbox |
| `MARGEM_DERROTA_X` | `LARG_BARREIRA + 90` | Margem que mantém o derrotado visível na tela |
| `ANIM_ATAQUE_DUR` | `17` ticks (~`283 ms`) | Duração do corte básico no chão (~0.75x legível) |
| Ataque Forte (`chão`) | `24` ticks (`400 ms`) | Antecipação `7`, ativo `7..14`, alcance `185` |
| Corte Aéreo (`AIR_SPIN_SLASH`) | `20` ticks (~`333 ms`) | Giro 360° completo no ar (`inicioAtivo: 4`, `fimAtivo: 14`) |
| `landingTicks` | `5` ticks (~`85 ms`) | Compressão (*squash*) ao tocar o solo |
| Hitstop normal / forte / final | `45 ms` / `75 ms` / `130 ms` | Forte: ataque forte, choque aéreo ou combo `>= 4x` |

### Tabela de Danos e Knockback (`resolverAcertoAtaque`)
- **Espada (`slotAtivo === 1`):** Básico = `8` (`kbForca: 11.5`), Forte = `14` (`kbForca: 15.5`), Choque aéreo = `16` (`kbForca: 17.5`).
- **Escudo (`slotAtivo !== 1`):** Básico = `2`, Forte = `5` (`kbForca: 9.5`).
- **Escudo Defendendo (`alvo.slotAtivo === 2`):** `0` de dano (`100%` absorvido), recuo `9.5` nos dois lutadores, `"BLOQUEOU!"` (ou `"PARRY!"` na janela de 14 ticks com recuo `16` no atacante).

---

## 3. Rig Articulado 2D (`FighterRigV2`)

### 3.1. Estados Canônicos (`FighterRigV2.ESTADOS`)
`IDLE`, `RUN`, `JUMP`, `AIR_SPIN_SLASH`, `GROUND_SLASH`, `BLOCK`, `DASH`, `HITSTUN_GROUND`, `HITSTUN_AIR`, `FINISHER_APEX`, `FINISHER_SLASH`, `KNOCKBACK_HORIZONTAL`, `DOWNED`, `GETUP_SIT`, `GETUP_KNEEL`, `GETUP_STAND`, `GETUP_READY`, `VICTORY`.

### 3.2. As 9 Juntas Interpoladas por `lerp`
- `pelvisY` (deslocamento vertical do quadril — base baixa `+12 px` em `GROUND_SLASH`, `+14 px` em `DASH`)
- `torsoDeg` (inclinação do tronco)
- `headDeg` (inclinação compensatória da cabeça)
- `frontThighDeg` / `frontShinDeg` (coxa e canela dianteiras)
- `backThighDeg` / `backShinDeg` (coxa e canela traseiras)
- `armDeg` / `swordDeg` (braço da arma e ângulo da lâmina)

### 3.3. Sub-sistemas do Rig
- **Capa Verlet de 5 nós (`atualizarCapa`):** 5 iterações rígidas travando o comprimento total em `h * 0.48 * 0.70` (70% da altura do tronco). Em `VICTORY` cai reta atrás das costas; em `DOWNED` repousa compacta no chão.
- **Clone Fantasma (`TICKS_AFTERIMAGE = 5`):** buffer circular pré-alocado de 6 quadros que projeta 1 silhueta translúcida de ~83 ms atrás em `AIR_SPIN_SLASH`, `DASH` e combos `4x+`.
- **Pontos da Lâmina no Mundo (`obterPontosLaminaMundo(entidade)`):** calcula `(bx, by)` e `(tx, ty)` exatos da espada considerando `pelvisY`, `torsoDeg`, `armDeg`, `swordDeg`, `bodySpinDeg`, `squash` e `direcao`, retornando `null` se a espada estiver caída (`espadaDropada`) ou o lutador estiver usando escudo.
- **Postura `BLOCK` de Corpo Inteiro (Escudo Vertical Frontal):** quando `slotAtivo === 2`, `ESTADOS.BLOCK` tem prioridade sobre cortes/giros, posiciona o tronco firme (`torsoDeg = 4°`, `armDeg = 8°`, `swordDeg = 0°`), mantém o escudo **vertical cobrindo todo o corpo à frente** (nunca erguido sobre a cabeça) e guarda a espada embainhada limpa nas costas (`-0.52 rad`). O escudo não ataca e bloqueia `100%` apenas golpes frontais (ataques pelas costas exibem `COSTAS!`).

---

## 4. Motion Ribbons e Explosão `-999` (`PvpVfxArena`)

### 4.1. Paletas Oficiais
| Lado | Núcleo | Faixa Principal | Halo / Glow Externo |
| :--- | :--- | :--- | :--- |
| **Jogador 1 (`'p1'`)** | `#e0f7ff` (`224, 247, 255`) | `#00d4ff` (`0, 212, 255`) | `#0066ff` (`0, 102, 255`) |
| **Oponente / Bot (`'p2'`)** | `#ff8a80` (`255, 138, 128`) | `#ff1744` (`255, 23, 68`) | `#b71c1c` (`183, 28, 28`) |

### 4.2. Tipos de Faixas e Proteção de Continuidade
1. **Faixa de Salto / Movimento Aéreo (`atualizarFaixaCorpo`):** até `14` nós suavizados, duração ~`250 ms` (`dec: 0.068`), renderizada em `desenharFundoMundo(c)` com largura e opacidade afinando progressivamente até `0px` na cauda.
2. **Faixas de Dash (`emitirFaixasDash`):** `4` raios horizontais afilados saindo atrás das costas e da espada no tick inicial do dash (`st.tempoEstado === 1`) e a cada 2 ticks.
3. **Faixa da Espada (`atualizarFaixaEspada`):** até `8` nós `(bx, by, tx, ty)` desenhados em `desenharMundo(c)` em 3 camadas aditivas; dissipa suavemente (`dec: 0.032`) após o golpe final.
4. **Quebra de Continuidade (`quebra`):** quando um ribbon reativa após um período inativo ou quando há salto espacial (`> 220 px` no corpo, `> 360 px` na lâmina), o nó recebe `quebra: true` para iniciar um novo sub-segmento sem conectar polígonos entre ações separadas.

### 4.3. Fluxo do Golpe Finalizador (`-999`)
1. **Fase 1 — Ápice (`t = 1..14`, ~`233 ms`):** atacante em `FINISHER_APEX`, arco semicircular brilhante envolvendo a espada erguida atrás da cabeça.
2. **Fase 2 — Corte Descendente (`t = 15..22`, ~`133 ms`):** atacante em `FINISHER_SLASH`; no tick `18`, `emitirArcoFoice` gera o arco gigante em foice (`raio: 275`, `esp: 42`).
3. **Impacto (`t = 23`):**
   - `PvpEfeitos.golpeFinalCinematografico` com `congelamentoMs: 130`, `recuperacaoMs: 340`.
   - `PvpVfxArena.dispararExplosaoFinal`: **85 raios/estilhaços 360°** (`comp: 110–320 px`, `dec: 0.030–0.048`), **52 fagulhas flutuantes** (`drag ~0.93`), **32 faíscas cinéticas** e **14 detritos quicantes** (`emitirDetritos`).
   - Popup `-999` em destaque + tremor de câmera + `PvpCamera.iniciarGolpeFinal`.
   - Se `sanguePermitido()`: `PvpBloodSystem.emitirErupcaoFinal` (`220` gotas + `8` névoas + `2` jorros); caso contrário: `emitirOndaChoque` + `emitirFaiscasMetalicas`.
4. **Queda e Vitória:** derrotado voa na horizontal deixando `5` gotas/tick (se `16+`) até cair de costas (`DOWNED`) dentro de `MARGEM_DERROTA_X`, gerando poça/puff na grama; no topo do banner `VITÓRIA!`, `desenharVitoriaBurst` anima `64` raios/fagulhas douradas travadas a 60 Hz.

---

## 5. Sistema de Sangue 2D (`PvpBloodSystem`)

### 5.1. Trava `16+`
- Controlada por `sanguePermitido()` em `script.js` (`!ehMenor16() && C.video.sangue !== false`).
- Passada explicitamente como `permitido` para todas as funções de `PvpBloodSystem`. Se `false`, nenhuma partícula, névoa, jorro ou mancha é alocada ou renderizada.

### 5.2. Object Pools, Intensidade 0%–100%, Paleta e Cache Offscreen
- **Capacidades pré-alocadas (zero GC):** `MAX_GOTAS = 750` (`MIN_GOTAS_0PCT = 48`), `MAX_NEVOAS = 56`, `MAX_JORROS = 12`.
- **Escala de Quantidade (`definirIntensidade(pct)` / `C.video.quantidadeSangue`):**
  - `5%` = padrão recomendado para aparelhos mais fracos (baixo custo de CPU/GPU).
  - `100%` = Banho de Sangue completo (teto de `750` gotas, `56` névoas, `12` jorros).
  - `0%` = mínimo anti-lag **ainda exibindo sangue** (teto de `48` gotas, `10%` do volume de emissão, sem jorros contínuos, manchas reduzidas e sem lag em dispositivos fracos).
  - Desativado em definitivo via `Sangue e ragdoll` (`C.video.sangue = false`) ou trava `< 16`, que também desabilitam (`disabled`) o controle deslizante nas Configurações.
- **Paleta arterial realista:**
  - Núcleo arterial fresco: `#a8080c`, `#c91218`.
  - Sombra / coagulado: `#5c0305`, `#3b0102`.
  - Micro-brilho úmido especular (gotas `>= 3.2`): `#e33939` (`globalAlpha * 0.36`).
  - Manchas na grama (`bloodDecalCanvas`): `#7a0608` sobre `#4a0203` com 3 a 6 micro-respingos.
- **Zero gradientes por frame:** a névoa de corte (*Blood Mist*) usa o sprite `mistSpriteCanvas` (`128×128`) pré-renderizado uma única vez por `assegurarMistSprite()`.
- **Gotas esticadas pela velocidade:** `ang = Math.atan2(vy, vx)` e `stretch = clamp(speed * 0.45, 1, 7)`.

### 5.3. Pontos de Emissão ("Banho de Sangue")
- `emitirImpacto`: `22..115` gotas (40% jato pesado, 40% cone direcional, 20% chafariz ascendente) + `2..4` névoas + `1` jorro pulsante (quando `forca >= 0.85`).
- `emitirRespingoCombo`: `28..65` gotas verticais/em leque + `2` névoas + `1` jorro pulsante (acionado em combos `>= 2x`, golpes fortes, choques aéreos e golpes aéreos).
- `emitirErupcaoFinal`: `220` gotas + `8` névoas densas + `2` jorros pulsantes no `-999`.
- `emitirPuffQueda`: `7` poças largas no solo + `4` névoas + `48` gotas ao derrotado parar na grama.
- `emitirGota`: gota unitária sem névoa usada em ferimentos (`gotejar`), HP `<= 55` (a cada 8 ticks) e na trilha aérea do derrotado durante o knockback (`5` gotas/tick).
