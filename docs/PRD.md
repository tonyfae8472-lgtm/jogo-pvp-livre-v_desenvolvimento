# PRD — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [Arquitetura](ARCHITECTURE.md) · [Design](DESIGN.md) · [API](API.md) · [Database](DATABASE.md)

## 1. Visão Geral do Produto
**PvP Livre** é um jogo de duelo 2D em tempo real executado diretamente no navegador, projetado para funcionar de forma unificada em **computadores** (teclado e mouse) e **dispositivos móveis** (controles por toque e rotação automática para modo paisagem). Toda a experiência visual e sonora é gerada proceduralmente em código no cliente (`frontend/`), contando com uma API em **Node.js + Express** conectada **100% ao Supabase** (via Prisma ORM e `@supabase/supabase-js`) em `backend/` e autenticação integrada com **Firebase Auth** e **Supabase Auth**.

## 2. Objetivos e Proposta de Valor
- **Acesso imediato e PWA**: splash screen em `frontend/index.html` com suporte a instalação como Web App no celular (`manifest.webmanifest` + `sw.js`), redirecionando para `frontend/pages/jogo.html`.
- **Autenticação e Nuvem**: login com **e-mail e senha**, **Google**, **GitHub** e **redefinição de senha (forgot password)** via **Firebase Auth** (`frontend/scripts/firebase-auth.js`) integrado ao **Supabase Auth / PostgreSQL** (`frontend/scripts/supabase-client.js`), com persistência local do usuário logado em `localStorage` (`pvp_livre_usuario_v1`).
- **Paridade e justiça competitiva**: mesma física a 60 Hz e mesmas regras de combate entre celular e PC. **Espadas, escudos e personagens diferentes são apenas skins cosméticas** (não alteram dano, alcance ou vida); **a única mecânica futura que poderá conceder mais dano ou mais vida a um jogador serão as próximas Relíquias Especiais** (ainda não adicionadas).
- **Progressão, economia e missões**: moedas **LâminaCoins** (`frontend/scripts/moeda.js`), **Tickets Online** (`10 LâminaCoins` por ticket), **Progressão Econômica e Aluguéis 24h** (`frontend/scripts/progressao-economia.js`), **Relíquias Especiais** (`frontend/scripts/reliquias.js`), **10 Modelos de Missões Dinâmicas** (`frontend/scripts/missoes-dinamicas.js`) + desafios fixos (`frontend/scripts/missoes.js`), **Patentes de Maestria Individual** (`frontend/scripts/patentes.js`, tabela `maestria_patentes` + `maestria_patentes_historico_mensal`, 5 patentes piramidais / 15 degraus, histórico mensal `YYYY-MM` com reset parcial `-5` subníveis, base `100` pts, vitória `+25`, derrota com luta real `+10`, bônus de combate `+5..+15`, teto `+40`/partida, anti-farm `0 pts` e transbordo automático — 100% independentes do Ranking Global), **Privacidade da Conta** (`frontend/scripts/privacidade.js`, `Tudo privado`, 9 controles individuais e `Ocultar para amigos dos amigos`) e inspeção segura **"Ver detalhes sobre este jogador"** no Ranking Global via RPC no Supabase.
- **Recursos sociais, suporte e moderação**: Ranking Global por pontuação justa em 7 pilares (`moedas`, `vitorias_multiplayer`, `vitorias_bot_1..4`, `missoes_concluidas`) com premiação para Top 1/2/3 (`500`/`300`/`150` moedas), amizades, chat em tempo real (texto simples até `300 caracteres`, sem links), **Suporte 24h (IA)** com cotas anti-burla e opt-in granular de ações na interface, sistema de **Denúncias** (`frontend/scripts/denuncia.js`), verificação de idade (`< 16` anos) e punições por conta/dispositivo/IP.
- **Personalização avançada**: gráficos adaptativos, remapeamento primário + secundário de teclas (`KeyboardEvent.code`), editor visual de botões touch, áudio e taxa de rede.

## 3. Personas e Casos de Uso
- **Jogador Casual (Mobile/PC)**: escolhe seu nick, personaliza seu lutador com skins e enfrenta bots em progressão linear (`fácil`, `médio`, `difícil`, `impossível`) ou o **Bot "Humano" Híbrido**.
- **Jogador Competitivo / Amigos**: conecta sua conta, completa o tutorial dos 4 bots para liberar o **PvP Online**, adiciona amigos por `@identificador`, conversa no chat, usa matchmaking aleatório, sala por código, Rádio/Frequência, Desafios no Ranking e revanche online.
- **Operador Autorizado**: contas com flag `operador = true` no Supabase carregam dinamicamente o pacote exclusivo de operador via política RLS (`pacotes_operador`) e exibem o selo verificado (`✔️`) quando ativo.

## 4. Requisitos Funcionais

### 4.1. Conta, Persistência Local (`localStorage`) e Nuvem (`Firebase` + `Supabase`)
- Na primeira execução sem nick salvo, o jogador informa seu nome em `#screen-name` (ou carrega automaticamente da sessão salva/nuvem).
- A sessão do usuário autenticado é persistida em `localStorage` na chave `pvp_livre_usuario_v1` (além de `Auth.Persistence.LOCAL` no Firebase e sessão do `supabase-js`), mantendo os dados do usuário logado entre recarregamentos e offline.
- A tela **Conta & Nuvem** (`#screen-conta`) oferece:
  - Login com **e-mail e senha** (Firebase + Supabase), **Google** e **GitHub** (Firebase).
  - Cadastro de conta com nome, `@identificador` único (`[a-z0-9_]{3,20}`), e-mail e senha (salvo no Firebase e no Supabase).
  - Fluxo de **Esqueci minha senha** (`#conta-painel-recuperar` / `sendPasswordResetEmail` no Firebase e `resetPasswordForEmail` no Supabase).
  - Verificação única de idade (`#screen-idade`): menores de 16 anos têm `sangue`, `gore` e telemetria do bot desativados e travados no cliente e no banco (`menor_16 = true`).
- O backend em `backend/src/` oferece API REST protegida por **rate limit**, **JWT** e **bcrypt**, conectada ao **Supabase PostgreSQL** via Prisma ORM e `@supabase/supabase-js`.

### 4.2. Loja, Skins Cosméticas e Aluguéis 24h (`#screen-loja`)
> **Regra fundamental de equilíbrio:** todos os personagens, espadas e escudos da loja são **exclusivamente skins cosméticas**. Trocar de espada ou escudo altera apenas a aparência visual e o brilho na arena — o dano, o alcance e os 100 pontos de vida iniciais permanecem idênticos para todos os lutadores.

Os itens cosméticos podem ser comprados permanentemente ou alugados por **24 horas (UTC)** com reversão automática ao expirar (`CONFIG_ECONOMIA` em `frontend/scripts/progressao-economia.js`):
1. **Personagens (`script.js`)**: `guerreiro` (Guerreiro de Armadura — grátis), `cyber` (Robô Cibernético — compra `40` / aluguel `8` LâminaCoins) e `mago` (Mago Sombrio — compra `60` / aluguel `12` LâminaCoins).
2. **Espadas — apenas skins visuais (`frontend/scripts/espada.js`)**: `guerreiro` (grátis), `cyber` (compra `30` / aluguel `6`), `mago` (compra `40` / aluguel `8`) e `solar` (Lâmina Solar — compra `55` / aluguel `10`).
3. **Escudos — apenas skins visuais (`frontend/scripts/escudo.js`)**: `guerreiro` (grátis), `cyber` (compra `15` / aluguel `4`), `mago` (compra `30` / aluguel `6`) e `cristal` (Escudo de Cristal — compra `45` / aluguel `9`).
4. **Pacote Exclusivo de Operador**: carregado dinamicamente do Supabase (`pacotes_operador`) apenas para perfis autorizados via RLS (`operador = true`).

### 4.3. Relíquias Especiais (`frontend/scripts/reliquias.js`)
> **Regra de evolução de atributos:** **espadas e escudos são apenas skins**. A **única** mecânica do jogo planejada para poder conceder **mais dano ou mais vida** a um jogador serão as **próximas Relíquias Especiais** que ainda serão adicionadas em atualizações futuras (não agora).

- **Slots expansíveis (1 a 5)**: todo jogador começa com o **Slot 1** liberado gratuitamente e pode desbloquear os demais com LâminaCoins (`Slot 2`: `45`, `Slot 3`: `85`, `Slot 4`: `140`, `Slot 5`: `210`).
- **3 Relíquias Especiais atuais (táticas/utilitárias, sem aumento permanente de dano base nem de vida máxima)**:
  1. **Orbe de Éter (`orbe_eter`, Mago — 50 LâminaCoins)**: emite aura arcana de `310 px` por `4,5s` (`270` ticks) que desacelera o oponente em `-44%` (recarga `14s`).
  2. **Sigilo de Ferro (`sigilo_ferro`, Guerreiro — 45 LâminaCoins)**: concede escudo temporário de absorção de `24 HP` por `5s` (`36 HP` + pulso repelente quando ativado após parry recente, recarga `13s`).
  3. **Núcleo de Sobrecarga (`nucleo_sobrecarga`, Cyber — 55 LâminaCoins)**: aplica overclock por `4s` (`+38%` velocidade de movimento e redução no cooldown de ataque, recarga `15s`).
- A estrutura (`CATALOGO` + `PvpReliquias.registrarReliquia()`) já suporta expansão nos slots 4 e 5 para as próximas relíquias futuras que poderão conceder mais dano ou mais vida.

### 4.4. Progressão Econômica, Missões e Suporte 24h (`IA`)
- **Economia e Bots**: vitórias concedem de **4 a 10 LâminaCoins** conforme a dificuldade ou duelo online (`+2` ao vencer com `HP >= 70`).
  - **Escada linear de Bots (`CONFIG_ECONOMIA.bots`)**: `fácil` (grátis) → `médio` (compra `80` / aluguel 24h `25`) → `difícil` (compra `140` / aluguel 24h `45`) → `impossível` (compra `220` / aluguel 24h `70`), com visibilidade cega dos degraus futuros.
  - **PvP Online**: desbloqueado somente após completar o tutorial (liberar e derrotar os 4 bots da escada) e exige `>= 1 Ticket Online` (`10 LâminaCoins`) por jogador.
  - **Desbloqueios fixos**: **Missões da Arena** (`65 LâminaCoins`, sem acúmulo prévio antes da compra) e **Suporte 24h Completo** (`90 LâminaCoins`).
- **10 Modelos de Missões Dinâmicas (`frontend/scripts/missoes-dinamicas.js`)**: 5 missões ativas (3 Diárias 24h + 2 Recicláveis), trava anti-repetição, filtro de itens possuídos no Modelo 3 (`maestria_equipamento`), `streakAtual` e resgate atômico validado pela RPC `resgatar_missao_dinamica` no Supabase.
- **Contrato `resumoPartida`**: o escudo é **exclusivamente defensivo** (`0` de dano, nunca ataca), cobre o corpo inteiro na vertical pela frente e **bloqueia `100%` apenas ataques frontais** (ataques pelas costas furam a guarda); ataques bloqueados não contam como `danoSofrido`, mas registram `usouEscudo = true`.
- **Suporte 24h (IA) (`frontend/chat/`, `backend/src/routes/suporte.routes.js`)**:
  - **Plano Básico (gratuito)**: cota de `1.000` tokens/dia e `10.000` tokens/semana, com escopo básico da base de conhecimento.
  - **Plano Completo (`suporteCompletoDesbloqueado`)**: cota de `10.000` tokens/dia e `100.000` tokens/semana (reset semanal após 7 dias completos), validação anti-burla server-side por conta/dispositivo/IP, moderação estrita de entrada e saída (`moderacao.js`) e opt-in granular para ações assistidas na UI (`PvpIaAcoesUi`).

### 4.5. Modos de Jogo e Replays Locais
- **Jogar com o Robô (`bot`)**: 4 dificuldades progressivas (`fácil`, `médio`, `difícil`, `impossível`) + 5ª dificuldade extra gratuita **Bot "Humano" Híbrido** (`frontend/scripts/bot-humano.js`), que combina baseline calibrado no Supabase (`bot_humano_baseline`) com adaptação local em RAM/localStorage (`pvp_livre_bot_perfil_v1_*`), atraso humano de reação (FIFO) e telemetria anônima opt-in (bloqueada para `< 16`).
- **Jogar Online (`online`)**:
  - **Criar / Entrar por Código**: salas 1v1 com código de 4 caracteres (`A-Z0-9`) via WebSocket (PieSocket).
  - **Matchmaking Aleatório**: fila global em PostgreSQL (`fila_matchmaking`) com pareamento atômico via RPC.
  - **Rádio / Frequência**: conexão por número/canal compartilhado (`radio_ping`).
  - **Desafios Abertos no Ranking & Convites via Chat**: publicação e aceite direto de sala pelo Ranking Global ou chat de amigos.
  - **Revanche Online**: confirmação dupla (`revanche_pronto` / `revanche_iniciar` / `revanche_sair`) com verificação de Ticket e levantamento animado em 4 poses.
- **Replays Locais (`frontend/scripts/replays-locais.js`)**: gravação 100% local em **IndexedDB** (`pvp_livre_replays_v1`, fallback `localStorage`, até 20 partidas), barra de reprodução com Play/Pause, barra de progresso e velocidade (`1x`, etc.), e envio voluntário ao tutorial do suporte exclusivamente após consentimento explícito do jogador (`POST /api/online/replays-tutorial`).
- **Denúncias (`frontend/scripts/denuncia.js`)**: disponível no menu de pausa, tela pós-partida, chat e suporte; envia contexto automático da partida para a tabela `denuncias` com cooldown de `30s`.

### 4.6. Mecânicas de Combate, Rig 2D (`FighterRigV2`) e Efeitos
- Arena virtual fixa de `1920 × 1080`, passo de física determinístico a **60 Hz** (`PASSO = 1000 / 60`).
- **Pontos de Vida e HUD**: cada jogador inicia com **100 pontos de vida** (`jogador.hp = 100`, `oponente.hp = 100`), exibidos na barra superior juntamente com a pontuação numérica (`100 / 100` em `#hp-txt-p1` e `#hp-txt-p2`).
- **Combate com Espaçamento Real**:
  - **Pushbox de separação (`BODY_PUSH_MIN_DIST = 56`)**: impede que os lutadores fiquem colados sobre o mesmo X.
  - **Knockback real e cadência limpa**: cada golpe tem janela de `antecipação -> ativo -> recuperação` e empurra o oponente criando espaço real para dash ou salto.
  - **Balanceamento clássico de dano**: **Espada (Slot 1)** causa **`8`** (ataque básico), **`14`** (ataque forte) e **`16`** (choque aéreo); **Escudo (Slot 2)** causa **`2`** / **`5`** ao atacar e **anula 100% do dano** ao defender (empurrando ambos os lutadores para trás com faísca estrelada, texto `"BLOQUEOU!"` e janela de **Parry** de 14 ticks).
  - **Regra Anti-Voo e Arena**: atacar no ar nunca altera `vy` nem anula a gravidade do atacante; limite superior em `TETO_ARENA_Y = 72`.
- **Rig Articulado 2D (`frontend/scripts/fighterRigV2.js`), Motion Ribbons (`vfx-arena.js`) e Sangue 2D (`bloodSystem.js`)**:
  - Interpolação por `lerp` a 60 Hz de 9 juntas, ritmo ~`0.75x` para legibilidade (`ANIM_ATAQUE_DUR = 17` / ~`283 ms` no chão, `24` ticks no golpe forte, `spinDuracao = 20` / ~`333 ms` no giro `360°` aéreo `AIR_SPIN_SLASH`, `landingTicks = 5` / ~`85 ms`, hitstop `45 / 75 / 130 ms`), capa Verlet de 5 nós travada em `70%` do tronco e clone fantasma (~`83 ms` atrás).
  - Faixas luminosas contínuas (*polygon ribbons*) azul/ciano (J1) e vermelho/carmesim (Oponente) no salto/ar, dash (`4` faixas) e espada (*blade ribbon*).
  - Sistema de sangue realista em alto volume ("Banho de Sangue", `PvpBloodSystem` com pool `750` gotas / `56` névoas / `12` jorros arteriais e acúmulo permanente por partida na grama em `bloodDecalCanvas`), estritamente condicionado à trava `16+`.
  - Finalizador `-999` em 4 fases: Ápice (`14` ticks / ~`233 ms`) → Corte em Foice (`8` ticks / ~`133 ms`) → Impacto no tick `23` (`hitstop` de `130 ms`, explosão radial 360° com **85 raios** + **52 fagulhas flutuantes** + **14 detritos** + erupção massiva de `220` gotas se `16+`, sem esfera azul) → Queda visível dentro de `MARGEM_DERROTA_X = LARG_BARREIRA + 90` + fogos dourados de vitória e levantamento em 4 poses na revanche (`72` ticks).
- **Controles (`frontend/scripts/controles.js`)**: primário + secundário por `KeyboardEvent.code`, troca/substituição segura de conflitos e slots `1..5` de relíquias, além de botões touch configuráveis.
- **Tela Final**: exibição por `10s` (`FIM_DURACAO_MS = 10000`), botão `#btn-pular-fim` liberado após `3s` (`FIM_BLOQUEIO_MS = 3000`) e painel pós-partida com botão de Revanche.
- **Trava `< 16` anos, Climas e Códigos**: 7 climas procedurais, respeito estrito à trava `16+` (troca sangue/gore por faíscas metálicas, ondas de choque claras e poeira limpa) e resgate de códigos por SHA-256 (`pvp|<CODIGO>`). Veja regras detalhadas em [REGRAS.md](REGRAS.md).

## 5. Requisitos Não Funcionais
- **Separação Frontend/Backend**: cliente isolado em `frontend/` e servidor Express em camadas dentro de `backend/src/`, cada qual com seu `package.json`, `node_modules/`, `.env`, `.gitignore` e suíte de testes própria.
- **Segurança**: proteção contra abuso de requisições (`express-rate-limit`), senhas armazenadas com `bcrypt`, rotas protegidas por `JWT`, moderação anti-evasão no chat/suporte, isolamento RLS no Supabase e ausência de senhas/segredos em `localStorage` ou respostas HTTP.
- **Compatibilidade offline**: funciona em modo local contra bots e replays sem conexão com a internet utilizando `localStorage`, IndexedDB e Service Worker (`sw.js`).
