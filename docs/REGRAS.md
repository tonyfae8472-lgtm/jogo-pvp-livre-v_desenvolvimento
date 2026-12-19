# REGRAS — Especificação Completa e Inviolável do PvP Livre

> **Documento normativo:** este arquivo reúne **todas as regras arquiteturais, mecânicas, visuais, econômicas, de segurança e de verificação** do projeto **PvP Livre**. Qualquer alteração de código ou novo recurso deve respeitar integralmente os contratos abaixo para evitar regressões no futuro.
>
> Navegação: [Índice Docs](README.md) · [Arquitetura](ARCHITECTURE.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [PRD](PRD.md) · [Design](DESIGN.md) · [API](API.md) · [Database](DATABASE.md)

---

## 1. Regras de Estrutura, Pacotes e Codificação

1. **Separação estrita entre Raiz, `frontend/` e `backend/`:**
   - A **raiz** (`package.json`) é apenas orquestradora: **nunca** instale dependências nem crie `node_modules/` na raiz.
   - O **`frontend/`** possui `package.json`, `node_modules/`, `.env`, `.gitignore`, `dist/` e `tests/` próprios.
   - O **`backend/`** possui `package.json`, `node_modules/`, `.env`, `.gitignore`, `prisma/`, `database/` e `tests/` próprios.
   - Não misture dependências de servidor dentro de `frontend/` nem código de UI dentro de `backend/`.
2. **Codificação e Idioma do Domínio:**
   - **UTF-8 sem BOM** obrigatório em todos os arquivos devido a acentuação em português e emojis da interface (`⚔️`, `🛡️`, `◀`, `▶`, `▲`, `🔄`, `❚❚`, `✔️`).
   - **Idioma padrão:** português nos nomes de variáveis, funções, comentários, mensagens de UI e documentação.
3. **Carregamento Clássico no Frontend (`frontend/pages/jogo.html`):**
   - O jogo funciona tanto via HTTP quanto via `file://`. Todos os scripts de runtime em `frontend/pages/jogo.html` são **scripts clássicos IIFE/globais**, **nunca** carregue módulos ESM (`type="module"`) incompatíveis com o motor estável.
   - **Ordem obrigatória de carregamento** (tanto em `frontend/pages/jogo.html` quanto em `frontend/scripts/build-bundle.mjs`, `frontend/sw.js` e `frontend/tests/frontend.test.js`):
     1. CDNs opcionais com timeout (`4500 ms`): Firebase (`app-compat`, `auth-compat`, `analytics-compat`) e Supabase JS (`@supabase/supabase-js@2`). Falha/offline **nunca** pode travar o boot.
     2. `config-nuvem.js` (carregado e resolvido via `window.PvpConfigNuvem.carregar()` antes do restante).
     3. Scripts do jogo em ordem exata:
        `firebase-auth.js` → `supabase-client.js` → `moeda.js` → `progressao-economia.js` → `missoes-dinamicas.js` → `missoes.js` → `patentes.js` → `privacidade.js` → `espada.js` → `escudo.js` → `emotes.js` → `reliquias.js` → `controles.js` → `efeitos.js` → `vfx-arena.js` → `bloodSystem.js` → `fighterRigV2.js` → `camera-dinamica.js` → `replays-locais.js` → `bot-humano.js` → `denuncia.js` → `ia-acoes-ui.js` → `creator-badge.js` → `script.js`.
- **Assinatura do criador (`@tony_game8472`):** gerenciada centralizadamente por `creator-badge.js` (`window.PvpCreatorBadge`) via `sincronizarBadgeCriador()`. Deve permanecer visível em todos os menus, submenus, loja, ranking, configurações, pausa, tela final, splash (`index.html`) e Suporte 24h (`chat/suporte.html`), porém **100% oculta e desmontada do DOM durante a partida ativa** (`telaAtual === 'game' && !pausado && !fim`, incluindo combate ao vivo, hitstop e replay na arena). Clique abre `https://tonyfae8472-lgtm.github.io/-tony_game8472/` em nova aba (`target="_blank" rel="noopener noreferrer"`).
   - Sempre que criar ou remover um script em `frontend/scripts/`, atualize simultaneamente os 4 pontos: `frontend/pages/jogo.html`, `frontend/scripts/build-bundle.mjs`, `frontend/sw.js` (incrementando `CACHE_NAME`) e `frontend/tests/frontend.test.js`.
4. **Contratos de Seletores HTML / CSS / JS:**
   - Nunca renomeie ou remova sem varrer `frontend/pages/*.html`, `frontend/css/*.css`, `frontend/scripts/*.js` e `frontend/tests/*.js`:
     - `.hidden`, `.btn-skin[data-skin="..."]`, `.sel`, `.mobile-btn`, `.press`, `.editando`, `#game-container`, `#gameCanvas`, `#hp-p1`, `#hp-p2`, `#hp-txt-p1`, `#hp-txt-p2`, `#name-p1`, `#name-p2`, `#p1-s1`, `#p1-s2`, `#p2-s1`, `#p2-s2`, `#p1-absorcao`, `#p2-absorcao`, `#reliquias-hud`, `#combo-hud`, `#combo-num`, `#combo-label`, `#cfg-abas`, `#cfg-corpo`, `.btn-back`, `.btn-cancel-online`.
   - `frontend/scripts/script.js` controla `--jx`, `--jy`, `--jw`, `--jh`, `--ui` e `data-girado="1"` em `#game-container`. Não sobrescreva essas variáveis no CSS com valores fixos.

---

## 2. Regras de Física 60 Hz, Arena e Combate

1. **Coordenadas e Passo Determinístico:**
   - Arena lógica fixa: `V_WIDTH = 1920`, `V_HEIGHT = 1080`.
   - Limites físicos: `LARG_BARREIRA = V_WIDTH * 0.07` (`134.4`), `Y_CHAO = V_HEIGHT - (V_HEIGHT * 0.16)` (`907.2`), `TETO_ARENA_Y = 72` (abaixo do HUD superior), `MARGEM_DERROTA_X = LARG_BARREIRA + 90` (`224.4`).
   - Passo fixo obrigatório: `PASSO = 1000 / 60` (60 Hz), com `GRAVIDADE = 1.16`, `VEL_ANDAR = 17.0`, `FORCA_PULO = -21`.
   - Monitores de alta taxa (120 Hz, 144 Hz, 165 Hz) **não** podem acelerar a física nem efeitos de canvas: o acumulador limita a simulação em `PASSO` e efeitos no `render()` como `desenharVitoriaBurst` devem travar seu avanço pelo tick 60 Hz (`ultimoTempoVitoria`).
2. **Separação de Corpos (Pushbox):**
   - `BODY_PUSH_MIN_DIST = 56` px (`aplicarSeparacaoCorpos()`). Os lutadores nunca podem ficar colados sobre o mesmo `x`.
3. **Regra Absoluta Anti-Voo:**
   - `executarAtaque()` **jamais** pode modificar `entidade.vy` / `jogador.vy` nem zerar/reduzir a gravidade durante ataques no ar (`noAr === true`).
   - Lunge horizontal (`lungeVx`) é permitido **apenas quando no chão** (`!noAr`).
   - `aplicarKnockbackGolpe()` aplica recuo horizontal (`kbVx`) e eventual impulso no **alvo**, nunca no atacante.
4. **Vida Inicial, Danos Base e Bloqueio:**
   - Ambos os lutadores iniciam sempre com `hp = 100` (`100 / 100` visível no HUD).
   - **Espada (`slotAtivo === 1`):**
     - Ataque básico (`tipo === 'basico'`): **`8`** de dano, alcance `155`.
     - Ataque forte (`tipo === 'forte'`): **`14`** de dano, alcance `185`, cooldown forte `90` ticks.
     - Choque aéreo (`choqueAereo === true`): **`16`** de dano.
   - **Escudo (`slotAtivo === 2`):**
     - **Exclusivamente defensivo (`0` de dano):** `executarAtaque()` e `resolverAcertoAtaque()` impedem qualquer ataque enquanto o escudo estiver equipado.
     - **Guarda vertical de corpo inteiro:** em `ESTADOS.BLOCK`, o escudo fica vertical à frente cobrindo todo o corpo (visor até pernas, nunca levantado acima da cabeça) com a espada embainhada nas costas.
     - **Bloqueio estritamente frontal (`escudoBloqueiaAtaque`):** **bloqueia 100% apenas golpes vindos pela frente** (`(atacanteCx - alvoCx) * dirAlvo >= 0`), aplica knockback em ambos, dispara faíscas + clarão estelar + popup `"BLOQUEOU!"`. Ataques **por trás (costas)** atravessam a defesa e aplicam o dano normal da espada com popup `"COSTAS!"`.
     - **Parry:** se o defensor ativou o escudo dentro da janela `parryJanelaTicks > 0` (`14` ticks), aplica recuo pesado no atacante (`16`), cooldown extra (`26`), som/faísca e popup `"PARRY!"`, além de reforçar o Sigilo de Ferro (quando ativo) para `36 HP`.
5. **Revanche, Margem de Derrota e Preservação de Corpo:**
   - O derrotado é arremessado dentro da área visível (`MARGEM_DERROTA_X` até `V_WIDTH - MARGEM_DERROTA_X - width`), preservando seu corpo inteiro na grama (`DOWNED`) com a espada caída ao lado.
   - O vencedor permanece de pé (`VICTORY`) com capa reta atrás das costas.
   - Na revanche, o perdedor executa obrigatoriamente o levantamento animado em 4 poses (`GETUP_SIT` → `GETUP_KNEEL` → `GETUP_STAND` → `GETUP_READY`) com duração total de `72` ticks (~`1,2 s`) antes de liberar novos ataques.

---

## 3. Regra Sagrada: Skins Cosméticas vs. Relíquias Especiais

1. **Skins são 100% Cosméticas:**
   - Todos os personagens (`guerreiro`, `cyber`, `mago`), todas as espadas (`espada.js`) e todos os escudos (`escudo.js`) da loja são **exclusivamente visuais**.
   - É **proibido** diferenciar dano, alcance, velocidade ou HP máximo por skin de personagem, espada ou escudo no motor de combate (`script.js`).
   - O registro de catálogo no banco (`catalogo_itens` em `backend/prisma/seed.js`) deve preservar `espada_ferro` (`dano: 8`, `alcance: 155`) e `escudo_madeira` (`danoAtaque: 0`, redução frontal `100%`) como contrato da API REST.
2. **Única Exceção Futura para Dano / Vida Extra:**
   - A **única** mecânica do jogo autorizada a conceder **mais dano ou mais pontos de vida** em futuras atualizações serão as **próximas Relíquias Especiais** (a serem registradas nos slots `4` e `5` de `reliquias.js`).
   - As **3 relíquias atuais** permanecem puramente táticas/utilitárias:
     - `orbe_eter` (50 LC): aura `310 px` por `270` ticks (`4,5 s`), lentidão `-44%` (`fatorLentidao: 0.56`), cooldown `840` ticks (`14 s`).
     - `sigilo_ferro` (45 LC): escudo de absorção `24 HP` (`36 HP` com parry recente) por `300` ticks (`5 s`), cooldown `780` ticks (`13 s`).
     - `nucleo_sobrecarga` (55 LC): overclock por `240` ticks (`4 s`) com `+38%` velocidade (`multVelocidade: 1.38`) e redução de cooldown, cooldown `900` ticks (`15 s`).
   - Expansão de slots: Slot 1 grátis, Slot 2 (`45`), Slot 3 (`85`), Slot 4 (`140`), Slot 5 (`210`).

---

## 4. Regras do Rig Articulado 2D (`FighterRigV2`) e Ritmo ~0.75x

1. **Preservação do Rig Atual:**
   - **Nunca** apague, substitua ou regrida `frontend/scripts/fighterRigV2.js` nem reintroduza as funções legadas removidas (`desenharCorpo`, `capsula`, `membro`, `ik(`, `cabeca(`, `tronco(`, `capa(`, `PvpAnimacao`).
   - `FighterRigV2` é **100% passivo** sobre a física: **nunca** altera `x`, `y`, `vx`, `vy` ou `GRAVIDADE`.
2. **9 Juntas Obrigatórias (Interpoladas por `lerp` a 60 Hz):**
   - `pelvisY`, `torsoDeg`, `headDeg`, `frontThighDeg`, `frontShinDeg`, `backThighDeg`, `backShinDeg`, `armDeg`, `swordDeg`.
3. **Ritmo de Animação (~0.75x para Legibilidade):**
   - **Corte básico no chão (`GROUND_SLASH`):** `ANIM_ATAQUE_DUR = 17` ticks (~`283 ms`), com antecipação curta (~`20%`), golpe rápido (~`34%`) e *follow-through* (~`46%`), janela ativa `inicioAtivo: 4`, `fimAtivo: 10`.
   - **Corte forte no chão:** `duracao = 24` ticks (`400 ms`), `inicioAtivo: 7`, `fimAtivo: 14`.
   - **Giro/Corte aéreo (`AIR_SPIN_SLASH`):** `duracao = 20` ticks (~`333 ms` para giro 360° nítido), `inicioAtivo: 4`, `fimAtivo: 14`, `spinDuracao = 20` (inclusive no modo online).
   - **Aterrissagem (*landing squash*):** `landingTicks = 5` (~`85 ms`).
   - **Hitstop de leitura (`PvpEfeitos.hitstopETremor`):**
     - Golpe normal: `45 ms`.
     - Golpe forte / choque aéreo / combo `>= 4x`: `75 ms`.
     - Golpe finalizador (`-999`): `130 ms`.
4. **Capa Verlet e Clone Fantasma:**
   - Cadeia de `5` nós com comprimento máximo estritamente travado em **`<= 70%` da altura do tronco** (`h * 0.48 * 0.70`). Nunca pode esticar na morte nem formar cone rígido.
   - Clone fantasma (*afterimage*): buffer circular de 6 quadros exibindo a pose de `5` ticks (~`83 ms`) atrás durante `AIR_SPIN_SLASH`, `DASH` e `GROUND_SLASH` em combos `>= 4x`.

---

## 5. Regras de Motion Ribbons, VFX (`PvpVfxArena`) e Finalizador `-999`

1. **Paletas Luminosas Oficiais (Aditivo `'lighter'`):**
   - **Jogador 1 (Esquerda, `'p1'`):** núcleo `#e0f7ff` (`224, 247, 255`), faixa principal `#00d4ff` (`0, 212, 255`), halo `#0066ff` (`0, 102, 255`).
   - **Oponente / Bot (Direita, `'p2'`):** núcleo `#ff8a80` (`255, 138, 128`), faixa principal `#ff1744` (`255, 23, 68`), halo `#b71c1c` (`183, 28, 28`).
2. **Faixas Contínuas (*Polygon Ribbons*):**
   - **Salto/Ar (`atualizarFaixaCorpo`):** histórico suavizado de até `14` frames, largura afinando até `0px` na cauda e dissipação em ~`250 ms` (`dec: 0.068`).
   - **Dash rasteiro (`emitirFaixasDash`):** `4` faixas horizontais afiladas atrás das costas/espada, disparando já no primeiro tick do dash (`st.tempoEstado === 1 || tempo % 2 === 0`).
   - **Espada (`atualizarFaixaEspada`):** histórico de `6–8` frames com `(bx, by)` e `(tx, ty)` fornecidos por `FighterRigV2.obterPontosLaminaMundo(e)`. Ativa em `GROUND_SLASH`, `AIR_SPIN_SLASH`, `FINISHER_APEX` e `FINISHER_SLASH` (nunca use o enum inexistente `ESTADOS.FINISHER`). Dissipa lentamente (`dec: 0.032`) ao vencer a luta.
   - **Descontinuidade (`quebra`) e Camadas:** sempre marcar `quebra: true` ao reiniciar rastro ou detectar salto/teleporte para evitar faixas ligando pontos distantes; desenhar `desenharFundoMundo(c)` atrás dos personagens e `desenharMundo(c)` à frente. Desabilitar o rastro local duplicado de `FighterRigV2` durante partidas/replays.
3. **Proibição de Esfera Azul e Anel Laranja:**
   - É **estritamente proibido** reintroduzir as antigas classes `.fx-clarao-radial`, `.fx-onda-choque`, `.fx-onda-choque-interna` ou `.fx-foco-final` em `efeitos.js` ou `efeitos.css`.
4. **Sequência Cinematográfica do Finalizador (`-999`):**
   - **Ticks `1..14` (`FINISHER_APEX`, ~`233 ms`):** atacante sobe arqueado com arco semicircular branco + cor do atacante.
   - **Ticks `15..22` (`FINISHER_SLASH`, ~`133 ms`):** corte descendente + arco gigante em foice no tick `18` (`emitirArcoFoice`).
   - **Tick `23` (Impacto `-999`):** hitstop `130 ms`, tremor de câmera (`shake >= 30`), popup `-999`, `dispararExplosaoFinal` (**85** raios 360° de `110–320 px` + **52** fagulhas flutuantes + **32** faíscas + **14** detritos quicantes), erupção de sangue (`220` gotas + `8` névoas + `2` jorros se `16+`) e foco de câmera (`duracaoFocoTicks: 44`).
   - **Banner `VITÓRIA!` (a partir do tick `23`):** explosão radial de `64` raios/fagulhas douradas em `desenharVitoriaBurst` com passo travado a 60 Hz.

---

## 6. Regras do Sistema de Sangue ("Banho de Sangue") e Trava Absoluta `16+`

1. **Regra de Segurança `16+` (Inviolável):**
   - O sangue e o gore **só** são executados quando `sanguePermitido()` (`!ehMenor16() && C.video.sangue !== false`) for `true`.
   - Toda função pública de `window.PvpBloodSystem` (`emitirGota`, `emitirImpacto`, `emitirRespingoCombo`, `emitirErupcaoFinal`, `emitirPuffQueda`, `atualizar`, `desenharManchas`, `desenharParticulas`) recebe o booleano `permitido` e **não cria, atualiza nem desenha nada** quando `permitido === false` (zerando pools em `atualizar(_, false)`).
   - Quando o sangue estiver desligado ou bloqueado para `< 16`, o motor substitui **automaticamente** por faíscas metálicas (`emitirFaiscasMetalicas`), ondas de choque claras (`emitirOndaChoque`) e poeira limpa (`poeira`).
   - A trava `< 16` é persistida também no servidor (`perfis.menor_16 = true`) e na verificação de idade (`#screen-idade` só pode ser definida uma vez).
2. **Qualidade Visual e Alto Volume ("Banho de Sangue" Realista):**
   - **Proibido** desenhar bolinhas vermelhas chapadas de cor única ou tons neon.
   - **Paleta multicamada realista:** arterial fresco (`#a8080c`, `#c91218`), escuro/coagulado (`#5c0305`, `#3b0102`) e micro-brilho úmido (`#e33939` nas gotas maiores); manchas na grama em `#7a0608` sobre `#4a0203`.
   - **Gotas esticadas pela velocidade:** rotacionadas por `Math.atan2(vy, vx)` com `stretch = clamp(speed * 0.45, 1, 7)`.
   - **Object Pooling sem GC por quadro:** `MAX_GOTAS = 750` (teto dinâmico escalável de `MIN_GOTAS_0PCT = 48` em `0%` até `750` em `100%`), `MAX_NEVOAS = 56`, `MAX_JORROS = 12`.
   - **Controle Anti-Lag (`C.video.quantidadeSangue`, `0%` a `100%`, passo `5%`, padrão `5%`):**
     - `5%` é o padrão recomendado para aparelhos mais fracos.
     - `100%` entrega o "Banho de Sangue" completo.
     - `0%` (`0% (Mín.)`) **ainda exibe sangue** (volume mínimo de `48` gotas no pool e zero jorros contínuos para controlar lag em dispositivos fracos). Desativar o sangue completamente é feito apenas desligando **`Sangue e ragdoll`** (`C.video.sangue = false`).
     - A barrinha deslizante fica **obrigatoriamente desativada (`disabled`)** quando a conta for `< 16` anos (`🔒 <16`) ou quando `Sangue e ragdoll` estiver desligado (`DESATIVADO`).
   - **4+ camadas em cada acerto:** jatos arteriais pesados (`40%`), cone direcional amplo (`40%`), chafariz ascendente (`20%`), névoa `Blood Mist` (2–4 nuvens via `mistSpriteCanvas`) e jorro arterial pulsante (para `forca >= 0.85`).
   - **Combos e quedas:** `emitirRespingoCombo` dispara a partir de `comboHit >= 2`, golpes fortes, choques aéreos ou golpes no ar; `emitirErupcaoFinal` no `-999` dispara `220` gotas + `8` névoas + `2` jorros; durante o arremesso final do derrotado são emitidas `5` gotas/tick para manchar todo o trajeto na grama; `emitirPuffQueda` estampa `7` poças largas no ponto de queda; ferimentos/HP `<= 55` gotejam continuamente a cada `8` ticks.
   - **Acúmulo permanente por partida:** `bloodDecalCanvas` (resolução `0.5x`) sobreposto à grama, limpo apenas ao iniciar/encerrar partida ou sair do replay (`limpar()`).

---

## 7. Regras de Performance no Loop de Renderização (Canvas 2D)

1. **Zero Criação de Canvases ou Gradientes por Frame em Efeitos:**
   - **Nunca** instancie `<canvas>` nem `createRadialGradient`/`createLinearGradient` para cada partícula dentro de `render()` ou `desenharParticulas()`.
   - Use sprites e buffers offscreen em cache criados uma única vez (ex.: `cSky`, `cMont`, `cArv`, `cChao`, `cGram`, `cFore`, `bloodDecalCanvas`, `mistSpriteCanvas` e cache de medalhões em `reliquias.js`).
2. **Respeito às Flags de Vídeo (`C.video.*`):**
   - Respeite `bloom`, `grao`, `vinheta`, `sombras`, `particulas`, `chuva`, `nevoa`, `raiosLuz`, `nuvens`, `rastro`, `sangue` e `gore`, além de `autoQualidade()`.
3. **Alocações Controladas:**
   - Mantenha `Object Pooling` pré-alocado em sistemas de partículas densas (`PvpBloodSystem`), histórico circular fixo em `FighterRigV2` e limites máximos nas listas de `PvpVfxArena`.

---

## 8. Regras de Economia, Modos, IA e Controles

1. **Economia (`CONFIG_ECONOMIA` em `progressao-economia.js`):**
   - **Escada linear de bots com visibilidade cega:** `fácil` (grátis) → `médio` (80 / aluguel 25) → `difícil` (140 / aluguel 45) → `impossível` (220 / aluguel 70). Degraus futuros permanecem ocultos/bloqueados até desbloquear e derrotar o anterior.
   - **Aluguéis 24h:** expiram em UTC (`expiresAt`) e revertem automaticamente sem perder itens comprados.
   - **Desbloqueios fixos:** Missões da Arena (`65 LC`, sem acúmulo prévio antes da compra) e Suporte 24h Completo (`90 LC`).
   - **PvP Online:** exige tutorial completo (`4` bots liberados e derrotados) e `>= 1` Ticket Online (`10 LC`) por jogador.
2. **Missões Dinâmicas (`missoes-dinamicas.js`) e `resumoPartida`:**
   - 5 vagas (3 Diárias 24h + 2 Recicláveis), 10 modelos, trava anti-repetição por vaga, Modelo 3 filtrado apenas por itens possuídos.
   - Ataques bloqueados 100% pelo escudo não somam `danoSofrido`, mas marcam `usouEscudo = true`.
   - Quando conectado ao Supabase, o resgate passa obrigatoriamente pela RPC transacional `resgatar_missao_dinamica`.
3. **Bot "Humano" Híbrido (`bot-humano.js`):**
   - Executa 100% em RAM a 60 Hz (sem I/O no loop de combate), com validação estrita por `schemaVersion` + clamping e **bloqueio de telemetria para `menor_16 = true`** (além de remoção de PII quando opt-in ativo).
4. **Protocolo Online (PieSocket) e Replays Locais:**
   - Não altere o formato das mensagens (`ready`, `confirm_host`, `sync`, `fim_emote`, `revanche_pronto`, `revanche_iniciar`, `revanche_sair`, `sem_ticket`, `radio_ping`) sem atualizar ambos os lados simultaneamente.
   - Replays são salvos 100% localmente em IndexedDB (`pvp_livre_replays_v1`, máx. 20); envio ao servidor exige consentimento explícito (`consentimentoConfirmado === true`).
5. **Suporte 24h (IA), Base Secundária Comunitária Anônima e Permissões na UI:**
   - Cotas verificadas e debitadas no servidor (`Básico`: `1.000/dia`, `10.000/semana`; `Completo`: `10.000/dia`, `100.000/semana`), com proteção anti-burla por conta, dispositivo e hash de IP.
   - **Conhecimento Comunitário 100% Anônimo (`public.suporte_conhecimento_comunitario`):**
     - Proibido salvar `user_id`, `uid`, `@identificador`, e-mail, IP ou qualquer vínculo com o autor.
     - Funil obrigatório em 3 etapas antes da gravação (`backend/src/lib/conhecimento-comunitario.js`): **Sanitização/Remoção de PII e nomes** → **Filtro de Respeito (`moderacao.js`)** → **Filtro de Relevância do Jogo (termos de `docs/` e da base oficial)**.
     - Deduplicação por `hash_conteudo` (SHA-256 canônico) incrementando `confirmacoes`.
     - RLS: leitura pública **exclusivamente** para `status = 'aprovado'`; escrita restrita ao backend/`service_role`.
   - **Hierarquia Estrita de Resposta (`frontend/chat/engine/motor-decisao.js`):**
     1. **Nível 1 (Base Primária Oficial):** responde normalmente sem aviso extra.
     2. **Nível 2 (Base Secundária Comunitária):** apenas quando o Nível 1 não encontra match confiante e apenas com registros `status = 'aprovado'`, anexando **obrigatoriamente** ao final da mensagem: *"Esta informação foi feita pela comunidade e não tem nada oficial nem verificado por pessoas ou operadores."*
     3. **Nível 3 (Sem Resposta):** fallback limpo (`fora_mapeamento`), sem inventar informações.
   - Ações da IA na interface (`PvpIaAcoesUi`) exigem chave mestre ligada **e** permissão granular por subaba/menu.
6. **Controles (`controles.js`):**
   - Remapeamento primário + secundário por `KeyboardEvent.code`, resolução explícita de conflito (`Trocar` / `Substituir`), além de slots `1..5` para relíquias e editor visual de toque.
7. **Patentes de Maestria Individual (`maestria_patentes`):**
   - 100% isolada de `perfis.pontuacao` e do Ranking Global competitivo (nunca soma ou tira pontos do rank).
   - 5 patentes piramidais (15 degraus): `Recruta` (5: `R1..R5`), `Soldado` (4: `S1..S4`), `Veterano` (3: `V1..V3`), `Campeão` (2: `C1..C2`) e `Soberano` (1: `SB`), em avanço estritamente sequencial (sem pular subníveis).
   - **Pontuação oficial:** base inicial `100` pts (`Recruta I → Recruta II`), vitória (bot ou online) `+25`, derrota com luta real `+10`, bônus de combate (dano causado + tempo de duelo) `+5` a `+15`, **teto máximo `+40` pts por partida**.
   - **Transbordo:** pontos excedentes passam automaticamente para o próximo subnível (ex.: `115` em meta `100` → `Recruta II` com `15` pts).
   - **Regra anti-farm (`0` pts):** partida muito curta (`duracaoSeg < 8`), inatividade (`inativo === true` ou `ticksComAcaoJogador < 18`) ou zero dano causado (`danoCausado <= 0`) concedem `0` pontos.

---

## 9. Regras de Segurança, Banco e Privacidade

1. **Banco 100% Supabase PostgreSQL:** zero persistência local em JSON no backend.
2. **Senhas, JWT e Respostas HTTP:** senhas sempre com `bcrypt` (10 rounds); **nunca** exponha `senhaHash` nem variáveis de `backend/.env` em respostas HTTP ou código público do frontend.
3. **Códigos de Resgate:** armazenar apenas hashes SHA-256 (`pvp|<CODIGO>`), nunca texto claro.
4. **Verificação de Skin e Operador:** nunca remova `skinLiberada()` ao carregar/selecionar skins; `pacotes_operador` deve permanecer restrito por RLS (`operador = true`) e ausente do bundle público.
5. **Chat e Moderação:** mensagens limitadas a `300` caracteres em texto simples, sem links; filtro anti-evasão obrigatório no suporte (`moderacao.js`).
6. **Segurança para Repositório Público:**
   - **Higiene de `.env` e Segredos:** `.gitignore` bloqueia `.env`, `.env.*` (preservando apenas `*.env.example`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.sqlite`, `*.db`, `*.dump`, `*.bak` e `backup_*/`.
   - **Bloqueio de Dotfiles e Path Traversal:** `express.static` usa `{ dotfiles: 'deny' }` e `frontend/scripts/dev-server.mjs` valida `RAIZ_FRONTEND + sep`, bloqueando dotfiles (`/.env`, `/.gitignore`), `package.json`, `package-lock.json`, `node_modules/` e `tests/` com `403`.
   - **Proteção contra IDOR:** rotas privadas de `/api/maestria-patentes/:userId*` e `/api/privacidade/*` exigem `exigirAuth` e titularidade (`sub`/`perfilId === userId`); `GET /api/privacidade/detalhes/:alvoId` deriva `solicitanteId` exclusivamente do JWT.
   - **Erros 500 Sanitizados:** em `NODE_ENV=production`, `tratarErros` (`backend/src/lib/erros.js`) oculta mensagens internas/stacktraces de erros `>= 500`.
   - **Histórico Git Limpo e Rotação:** antes de tornar o repositório público, garantir que commits antigos não contenham credenciais reais (rotacionar chaves expostas no passado e, se necessário, publicar a partir de uma branch/repositório com histórico limpo).

---

## 10. Checklist Obrigatório Após Qualquer Edição

1. Executar `npm --prefix frontend test` — confirmar **todos** os **81** testes passando (sem `skip` ou falhas).
2. Executar `npm --prefix backend test` — confirmar **todos** os **35** testes passando contra o Supabase/Prisma e Express.
3. Executar `npm --prefix frontend run build` — confirmar geração limpa de `frontend/dist/bundle.min.css` e `frontend/dist/bundle.min.js`.
4. Executar `git diff --check` e revisar `git status` para confirmar ausência de conflitos ou espaços inválidos.
5. Quando testar manualmente em runtime (`node backend/src/server.js`), validar `/api/health?db=true` e `http://localhost:3000` sem erros no console.
6. Atualizar a documentação correspondente em `docs/` e `AGENTS.md` sempre que alterar contratos, módulos, constantes ou fluxos.
