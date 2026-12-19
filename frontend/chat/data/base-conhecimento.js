"use strict";

// =========================================================================
// 1. BASE DE CONHECIMENTO OFICIAL COMPLETA (COM PREÇOS DA LOJA PÚBLICA)
// =========================================================================
const BASE = {
  calculadora_info: {
    titulo: "Calculadora Integrada",
    resumos: [
      "Sim, tenho uma **calculadora integrada**! Sei resolver contas gerais (`+`, `-`, `*`, `/`, potências, raiz quadrada e porcentagem) e cálculos do **PVP Livre** — incluindo preços da **loja**, **Ticket do modo Online (`10` LâminaCoins)**, dano de Espada/Escudo, vitórias nos Bots (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`**) e soma das missões.",
      "Consigo fazer contas sim! Pode mandar expressões como `25 * 4 + 10`, `20% de 250`, ou contas do jogo como *\"tenho 5 moedas, quanto falta para o Mago?\"*, *\"tenho 4 moedas, quanto falta para 1 Ticket?\"*, *\"quantas vitórias no Bot Impossível para 60 moedas?\"* e *\"quanto de dano dão 5 golpes de espada?\"*."
    ],
    detalhados: [
      "**Calculadora Integrada do Assistente**\n" +
      "• **Loja e Tickets com preços oficiais:** pergunte o preço de qualquer item (ou do **Ticket** de **10 LâminaCoins**), some itens (ex.: *\"Mago + Lâmina Solar\"*) ou diga quantas moedas já tem (ex.: *\"tenho 5 moedas, quanto falta para o Mago?\"*) que eu calculo o saldo restante e as vitórias necessárias nos bots.\n" +
      "• **Contas gerais:** soma, subtração, multiplicação, divisão, parênteses, potências (`^`), raiz quadrada e porcentagem. Também aceita continuação com o último resultado (ex.: `mais 10`, `divide por 2`).\n" +
      "• **Combate, Bots e Missões:** calcula dano da **Espada (8 básico / 14 forte / 16 aéreo)** e **Escudo (0 — apenas defesa frontal)**, recompensas base dos bots (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`** + bônus de `+2` com vida `>= 70`, teto `10`), soma das **7 Missões permanentes (`250` LâminaCoins)** e recompensa da **Missão Reciclada (`+10` Tickets)**."
    ]
  },
  loja_precos: {
    titulo: "Preços da Loja",
    resumos: [
      "**Tabela de Preços da Loja (Total para comprar tudo: 315 LâminaCoins) + Tickets Online:**\n" +
      "• **Personagens:** Guerreiro de Armadura (**Grátis**), Robô Cibernético (**40**), Mago Sombrio (**60**).\n" +
      "• **Espadas:** Guerreiro (**Grátis**), Robô Cibernético (**30**), Mago Sombrio (**40**), Lâmina Solar (**55**).\n" +
      "• **Escudos:** Guerreiro (**Grátis**), Robô Cibernético (**15**), Mago Sombrio (**30**), Escudo de Cristal (**45**).\n" +
      "• **Ticket (Modo Online):** **10 LâminaCoins** cada (comprado no lobby **JOGAR ONLINE**).\n" +
      "*(Itens exclusivos de operador não têm preço na loja pública.)*",
      "Para comprar **todos os itens pagos da loja**, o total é **315 LâminaCoins** (`40 + 60 + 30 + 40 + 55 + 15 + 30 + 45`). Além disso, cada **Ticket** do modo Online custa **10 LâminaCoins** no lobby **JOGAR ONLINE**."
    ],
    detalhados: [
      "**Tabela Completa de Preços (LâminaCoins)**\n\n" +
      "• **Personagens:**\n" +
      "  – **Guerreiro de Armadura:** **Grátis** (`0`)\n" +
      "  – **Robô Cibernético:** **40 LâminaCoins**\n" +
      "  – **Mago Sombrio:** **60 LâminaCoins**\n" +
      "• **Espadas:**\n" +
      "  – **Espada do Guerreiro:** **Grátis** (`0`)\n" +
      "  – **Espada do Robô Cibernético:** **30 LâminaCoins**\n" +
      "  – **Espada do Mago Sombrio:** **40 LâminaCoins**\n" +
      "  – **Lâmina Solar:** **55 LâminaCoins**\n" +
      "• **Escudos:**\n" +
      "  – **Escudo do Guerreiro:** **Grátis** (`0`)\n" +
      "  – **Escudo do Robô Cibernético:** **15 LâminaCoins**\n" +
      "  – **Escudo do Mago Sombrio:** **30 LâminaCoins**\n" +
      "  – **Escudo de Cristal:** **45 LâminaCoins**\n" +
      "• **Modo Online:** **Ticket = 10 LâminaCoins** (comprado diretamente na tela **JOGAR ONLINE**).\n\n" +
      "• **Total para zerar a loja comum:** **315 LâminaCoins** (completando as 7 Missões permanentes que dão **250**, faltam apenas **65 LâminaCoins**!).\n" +
      "*(**Minecraft Azul**, **Espada de Diamante** e **Escudo Azul** são exclusivos de operador e não têm preço na loja pública.)*"
    ]
  },
  sobre_criador: {
    titulo: "Criador e Equipe",
    resumos: [
      "O criador do **PVP Livre** se chama **Tony** (**@tony_game8472**), apaixonado por jogos e programação! O projeto começou em **2025** só para se divertir com os amigos e vem crescendo cada vez mais. Página oficial: `https://tonyfae8472-lgtm.github.io/-tony_game8472/`.",
      "Quem criou o **PVP Livre** foi **Tony** (**@tony_game8472**). O jogo começou em **2025** para jogar com os amigos e hoje segue evoluindo! Você pode visitar a página do criador pelo selo **@tony_game8472** nos menus."
    ],
    detalhados: [
      "**Quem Criou o PVP Livre**\n" +
      "• **Criador:** **Tony** (**@tony_game8472**), que sempre foi fascinado por jogos e programação.\n" +
      "• **Como começou:** o jogo começou a ser criado em **2025** com a ideia de apenas se divertir com os amigos, mas foi crescendo tanto que hoje parece que vai se tornar algo grande!\n" +
      "• **Assinatura oficial:** o botão discreto **@tony_game8472** aparece em todos os menus, splash e rodapé do suporte (100% oculto durante o combate) e abre `https://tonyfae8472-lgtm.github.io/-tony_game8472/`."
    ]
  },
  historia_criacao: {
    titulo: "História e Ano de Criação",
    resumos: [
      "O **PVP Livre** começou a ser criado em **2025** por **Tony**, inicialmente só com a ideia de se divertir com os amigos — mas foi crescendo e parece estar a caminho de se tornar algo grande!",
      "O desenvolvimento do **PVP Livre** começou em **2025**! A ideia inicial de **Tony** era apenas se divertir com os amigos, porém o jogo cresceu muito e segue evoluindo."
    ],
    detalhados: [
      "**Quando e Como o PVP Livre Foi Criado**\n" +
      "• **Ano de início:** **2025**.\n" +
      "• **Criador:** **Tony** (sempre fascinado por jogos e programação).\n" +
      "• **Origem:** nasceu para apenas se divertir com os amigos, foi crescendo com novos modos e recursos e hoje parece que vai se tornar algo grande!"
    ]
  },
  precisa_login: {
    titulo: "Login e Primeiro Acesso",
    resumos: [
      "**Não!** O jogo **não precisa de login completo** para jogar offline — você só necessita de um **nome de exibição inicial**. Se quiser salvar na nuvem ou usar Amigos/Ranking, pode entrar em **CONTA & NUVEM** com **Google** ou **e-mail e senha**.",
      "**Não é obrigatório fazer login** para jogar o **PVP Livre**. Basta escolher um **nome de exibição inicial**. Quem quiser salvar progresso na nuvem, **Tickets** e amigos pode entrar com **Google** ou **e-mail e senha** em **CONTA & NUVEM** (com persistência local e opção *\"Esqueci minha senha\"*)."
    ],
    detalhados: [
      "**Precisa de Login para Jogar?**\n" +
      "• **Não precisa de login completo!** Você só informa um **nome de exibição inicial** para entrar e enfrentar o Robô.\n" +
      "• **Conta & Nuvem (opcional):** entre com **Google** ou **e-mail e senha** para salvar moedas, **Tickets**, itens, **Missões** e amigos na nuvem (com backup entre Firebase e Supabase e sessão salva no `localStorage`).\n" +
      "• **Recuperação:** caso esqueça a senha, clique em **Esqueci minha senha** na aba de login de **CONTA & NUVEM**."
    ]
  },
  jogo_gratuito: {
    titulo: "Gratuidade e Compras",
    resumos: [
      "**Não, o jogo não é pago** e, por enquanto, **não tem compras com dinheiro real**. Tudo na loja e os **Tickets do modo Online** são adquiridos com **LâminaCoins** ganhas jogando e em Missões.",
      "O **PVP Livre** é **gratuito** e atualmente **não tem compras com dinheiro real** — itens da loja e **Tickets** (`10` moedas) são obtidos com **LâminaCoins** e na **Missão Reciclada** (embora existam planos futuros de monetização)."
    ],
    detalhados: [
      "**O PVP Livre é Pago?**\n" +
      "• **Gratuito:** **não**, o jogo não é pago.\n" +
      "• **Compras:** por enquanto **não existem compras com dinheiro real** (todos os itens comuns da loja são comprados com **LâminaCoins**, somando **315** no total, e os **Tickets** do modo Online custam **10 LâminaCoins** ou vêm grátis na **Missão Reciclada**).\n" +
      "• **Futuro:** existem planos de gerar lucro de algum jeito conforme o jogo cresce."
    ]
  },
  config_sangue_gore: {
    titulo: "Sangue, Ragdoll e Gore",
    resumos: [
      "**Sim!** Em **CONFIGURAÇÕES → Gráficos → Efeitos** você pode ligar/desligar **Sangue e ragdoll**, **Gore (membros decepados)** e ajustar a barra **Quantidade de Sangue (`0%` a `100%`)** — o padrão é **`5%`** (recomendado para aparelhos mais fracos), `0%` mostra o mínimo possível anti-lag e `100%` libera o Banho de Sangue completo! Para menores de **16 anos**, tudo fica travado e desativado.",
      "Dá sim! Vá em **CONFIGURAÇÕES → Gráficos → Efeitos** para desligar **Sangue e ragdoll** / **Gore** ou ajustar a barra **Quantidade de Sangue** (padrão **`5%`**, recomendado para celulares mais fracos; `0%` mínimo visível até `100%`). Contas `< 16` anos têm a opção bloqueada."
    ],
    detalhados: [
      "**Como Configurar ou Desativar Sangue e Gore**\n" +
      "1. Abra **CONFIGURAÇÕES** no menu principal.\n" +
      "2. Entre na aba **Gráficos** e role até **Efeitos**.\n" +
      "3. Ligue ou desligue **Sangue e ragdoll** e/ou **Gore (membros decepados)**.\n" +
      "4. Ajuste a barra **Quantidade de Sangue (`0%` a `100%`)**:\n" +
      "   • **Padrão `5%`:** recomendado para aparelhos mais fracos.\n" +
      "   • **`0%`:** ainda exibe sangue mínimo para evitar lag (para desativar 100%, desligue **Sangue e ragdoll**).\n" +
      "   • **`100%`:** volume completo (\"Banho de Sangue\" com até `750` gotas e manchas permanentes na grama).\n" +
      "• **Trava Parental (`< 16` anos):** contas com idade menor que **16 anos** mantêm **Sangue**, **Gore** e a barra bloqueados e desativados automaticamente."
    ]
  },
  resumo_jogo: {
    titulo: "Resumo do Jogo",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um jogo **gratuito** criado por **Tony** desde **2025**, adaptado para **PC e celular** (navegador ou PWA instalável). Enfrente 5 bots (**Fácil**, **Médio**, **Difícil**, **Impossível** em escada linear + **Bot Humano** gratuito e adaptativo) ou jogue **Online** (Código 4 dígitos, **Aleatório Global**, **Sala Rádio por Número**, **Desafio no Ranking** e Amigos) usando **Tickets** (`10` LâminaCoins), com **Golpes Finais**, **Combos**, **Câmera Dinâmica**, **Loja** com aluguel 24h, **Missões Dinâmicas**, **Replays Locais** e **Suporte 24h com IA**.",
      "Em resumo, **PVP Livre** é uma arena de combate 2D gratuita para PC e celular criada por **Tony**. Tem **Bots** offline (incluindo o **Bot Humano** adaptativo grátis), **5 jeitos de jogar Online** com sistema de **Tickets** e **Revanche**, **Câmera Dinâmica**, **Golpe Final (`-999`)**, **Loja** combinável com **aluguel 24h**, **Missões Dinâmicas** (10 modelos), **Ranking Global**, **Replays Locais**, **Denúncia** e **Suporte 24h por IA**."
    ],
    detalhados: [
      "**Resumo Completo — PVP Livre (Arena de Duelo 2D)**\n" +
      "• **Origem e Acesso:** criado por **Tony** desde **2025**, **100% gratuito** (sem pay-to-win), adaptado para **PC e celular** (navegador ou PWA instalável), sem login obrigatório para jogar offline.\n" +
      "• **Combate e VFX:** `A`/`D` andam, `ESPAÇO` pula, mouse/`J` ataca, `Q` troca espada/escudo, `ESC` pausa (touch editável no celular). **Espada = 8**; **Escudo = 2** com **100% de bloqueio** (`BLOQUEOU!`), **Câmera Dinâmica 60Hz**, **Camera Shake**, contador de combos (**COMBO! / BRUTAL! / FINALIZADOR!**) e **Golpe Final** com freeze frame, câmera lenta e `-999`.\n" +
      "• **Bots e Escada:** **Bot Fácil** grátis + **Médio**, **Difícil** e **Impossível** em escada linear (compra ou aluguel 24h) + **Bot Humano** adaptativo gratuito.\n" +
      "• **Online (5 jeitos) e Pós-Partida:** libera ao vencer todos os 4 bots da escada. Aceita **Código de 4 caracteres**, **Convite de Amigos**, **Aleatório Global**, **Sala por Número (Rádio)** e **Desafio Aberto no Ranking**, usando **1 Ticket** (`10 🪙`), tela final de **10s** (**Pular** após 3s) e **Revanche**.\n" +
      "• **Economia, Replays e Suporte:** **Loja** (`315 🪙` ou aluguel 24h), **Missões da Arena** (fixas + **10 modelos dinâmicos** + **Missão Reciclada `+10 Tickets`**), **Replays 100% Locais**, **🚩 Denunciar** e **Suporte 24h** com interação real mediante permissões granulares."
    ]
  },
  detalhado_jogo: {
    titulo: "Descrição Detalhada",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um duelo 2D gratuito criado por Tony com Câmera Dinâmica 60Hz, combos, Golpe Final cinematográfico, 4 bots em escada linear + Bot Humano gratuito, 5 modos Online com Tickets e Revanche, Loja combinável com aluguel 24h, Missões Dinâmicas (10 modelos), Ranking Global, Amigos & Chat, Replays Locais, Denúncia e Suporte 24h interativo."
    ],
    detalhados: [
      "**Guia Detalhado — PVP Livre (Arena de Duelo 2D)**\n\n" +
      "1. **Origem e Acesso:** criado por **Tony** desde **2025**. É **gratuito**, sem pay-to-win, adaptado para **PC e celular** (retrato, paisagem, tela cheia e touch editável) e **não exige login** offline.\n" +
      "2. **Aba Inicial, Arena e VFX:** menu com **LâminaCoins + 🎟️ Tickets** no topo esquerdo, **💬 Suporte 24h** logo abaixo, **🎬 Replays** (quando ativado) e **MISSÕES** no topo direito. Na luta (**100 HP**): pôr do sol dinâmico, **Câmera Dinâmica 60Hz**, rastro de movimento, **COMBO!/BRUTAL!/FINALIZADOR!**, trava `<16` para sangue, **Golpe Final (`-999` + slow-motion)**, tela final de **10s** (**Pular** após 3s) e **Revanche**.\n" +
      "3. **Bots e Online:** **Bot Fácil** grátis → escada linear **Médio → Difícil → Impossível** (compra ou aluguel 24h) + **Bot Humano** gratuito e adaptativo. Ao vencer os 4 bots da escada, libera o **PvP Online** com 5 opções: **Código 4 caracteres**, **Convite de Amigos**, **Aleatório Global**, **Sala estilo Rádio por Número** e **Desafio Aberto no Ranking** (**1 Ticket** por jogador).\n" +
      "4. **Loja e Missões:** combine livremente **Personagem**, **Espada** e **Escudo** (`315 🪙` ou aluguel 24h baratinho). **Missões da Arena** (desbloqueio único) reúnem desafios fixos + **10 modelos dinâmicos** + **Missão Reciclada (`+10 Tickets` / 24h)**.\n" +
      "5. **Replays, Nuvem, Ranking, Denúncia e Suporte:** **Replays Locais** em IndexedDB (com envio 100% voluntário para tutorial), **CONTA & NUVEM** (Google/e-mail/Firebase + Supabase), **RANKING GLOBAL**, **AMIGOS & CHAT**, **🚩 Denunciar** e **Suporte 24h** (`10.000`/dia, `100.000`/semana)."
    ]
  },
  visao_geral: {
    titulo: "Visão Geral e Acesso",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é gratuito, não exige login completo offline e funciona no **navegador do PC ou celular** (com controles touch adaptados, rotação automática e opção de instalar como PWA).",
      "Você pode jogar **PVP Livre** de graça no **navegador** do PC ou celular — ou instalar o app (PWA) — enfrentando o robô offline ou amigos online com Tickets."
    ],
    detalhados: [
      "**Visão Geral e Acesso**\n" +
      "• **Nome:** PVP Livre — **Arena de Duelo 2D**.\n" +
      "• **PC e Celular:** layout adaptado em retrato e paisagem, botões táteis confortáveis, controles touch configuráveis e suporte a **tela cheia**.\n" +
      "• **Gratuito e direto:** offline só pede um nome inicial; na nuvem aceita **Google** ou **e-mail e senha**."
    ]
  },
  menu_principal: {
    titulo: "Aba Inicial (Menu Principal)",
    resumos: [
      "A **aba inicial** mostra o saldo de **LâminaCoin + 🎟️ Tickets** no topo esquerdo, o botão **💬 Suporte 24h** logo abaixo das moedas, o botão **MISSÕES** no topo direito e, no centro, o título **PVP LIVRE**, seu perfil e os botões **JOGAR**, **LOJA**, **CONTA**, **RANKING**, **AMIGOS**, **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO**.",
      "Visualmente, a **tela inicial** traz a arena desfocada ao fundo, **LâminaCoin + Tickets** à esquerda com **Suporte 24h** logo abaixo, **MISSÕES** à direita e o menu central com barra de conta, **JOGAR**, **LOJA**, **CONTA | RANKING | AMIGOS**, **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO**."
    ],
    detalhados: [
      "**Como é a Aba Inicial (Menu Principal)**\n" +
      "• **Topo esquerdo:** pílula dourada com **LâminaCoins** e contador de **🎟️ Tickets**, com o botão **💬 Suporte 24h** posicionado logo abaixo.\n" +
      "• **Topo direito:** botão **MISSÕES** com badge verde indicando missões prontas para resgate.\n" +
      "• **Centro:** título dourado **PVP LIVRE**, barra de conta/perfil (Google, e-mail ou convidado) e botões: **JOGAR**, **LOJA**, fileira **CONTA | RANKING | AMIGOS**, **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO**."
    ]
  },
  arena_partida: {
    titulo: "Arena em Partida e Interface",
    resumos: [
      "Na luta, a arena é um campo **2D** com pôr do sol em camadas, **Câmera Dinâmica** (zoom suave entre os lutadores e limites rígidos), HUD translúcido (**100 HP** verde vs laranja, Pausa `||`), **contador de combos** (`COMBO!`, `BRUTAL!`, `FINALIZADOR!`), popups `BLOQUEOU!` e `-999` no **Golpe Final**, seguido pela tela final de **10s** (**Pular** após 3s) e menu de **Revanche**.",
      "A batalha acontece em arena 2D com **Câmera Dinâmica 60Hz**, efeitos visuais de lâmina ciano/vermelha, contador de **Combos**, `BLOQUEOU!`, **Golpe Final** em câmera lenta (`-999`), tela de **Vitória/Derrota** (`10s` com `3s` iniciais travados + botão **Pular**) e opção de **Revanche**."
    ],
    detalhados: [
      "**Como é a Arena durante e ao Fim da Partida**\n" +
      "• **Cenário e Câmera:** arena 2D com pôr do sol quente, raios solares, montanhas, muros de tijolo e **Câmera Dinâmica (60 Hz)** que calcula o ponto médio e ajusta o zoom suavemente sem mostrar fora do campo.\n" +
      "• **HUD e Combate Visual:** painéis escuros translúcidos com **100 HP** (verde para você, laranja para o rival), ícones de Espada/Escudo, pausa central (`||`), contador de combo (**COMBO! / BRUTAL! / FINALIZADOR!**), **capa fluida**, brilho nas espadas e trava `<16` para sangue.\n" +
      "• **Golpe Final e Revanche:** o golpe decisivo ativa freeze frame, câmera lenta, tremor de câmera e `-999`. A tela final dura **10s** (`3s` bloqueados + botão **Pular**) e exibe o menu pós-partida com **Revanche**."
    ]
  },
  modo_online: {
    titulo: "Jogar Online (5 Jeitos e Regras)",
    resumos: [
      "Após vencer todos os 4 bots da escada para liberar o **PvP Online**, você tem **5 jeitos de jogar** em **JOGAR → JOGAR ONLINE**: **1) Código de Sala (4 caracteres)**, **2) Convite no Chat de Amigos**, **3) 🎲 Aleatório Online (Matchmaking Global)**, **4) 📻 Sala por Número (estilo Rádio)** e **5) ⚔️ Desafio Aberto no Ranking**! Cada duelo custa **1 Ticket** (`10 🪙`) de cada jogador ao iniciar.",
      "Em **JOGAR → JOGAR ONLINE** (liberado ao derrotar os 4 bots da escada), você escolhe entre **Código de 4 dígitos**, **Matchmaking Aleatório**, **Sala por Número estilo Rádio** (ex.: `8472`), **Desafio Aberto no Ranking** ou **Convite entre Amigos** — tudo com **1 Ticket** por jogador e **Revanche** com confirmação dupla."
    ],
    detalhados: [
      "**Todos os Jeitos de Jogar Online (Multiplayer)**\n" +
      "1. **Código de Sala (4 caracteres):** clique em **CRIAR SALA**, copie o código e envie ao rival (ou digite os 4 caracteres e aperte **CONECTAR**).\n" +
      "2. **Convite entre Amigos:** use o botão **CONVIDAR** dentro do chat de **AMIGOS & CHAT**.\n" +
      "3. **🎲 Jogar com Aleatório Online (Matchmaking Global):** entra na fila automática e pareia você com outro jogador procurando partida.\n" +
      "4. **📻 Sala por Número (Estilo Rádio):** digite uma frequência numérica (ex.: `8472`) e pareie automaticamente com quem digitar o mesmo número.\n" +
      "5. **⚔️ Desafio Aberto no Ranking:** publique um desafio visível para todo mundo que abrir o **Ranking Global** aceitar na hora.\n" +
      "• **Tickets e Liberação:** exige ter vencido os 4 bots da escada (`Fácil` → `Impossível`) e **1 Ticket** (`10 LâminaCoins`) de **ambos** os jogadores (só desconta ao iniciar)."
    ]
  },
  modo_bots: {
    titulo: "Jogar com o Robô (Bots)",
    resumos: [
      "Em **JOGAR** → **JOGAR COM O ROBÔ** (offline), há 4 níveis com recompensas base: **Fácil** (`+4`), **Médio** (`+6`), **Difícil** (`+8`) e **Impossível** (`+10`) — podendo ganhar `+2` de bônus se vencer com **70+ HP**, até o máximo de **10 LâminaCoins** por vitória.",
      "O modo **Bots** (`JOGAR COM O ROBÔ`) funciona sem internet com 4 níveis — **Fácil (+4)**, **Médio (+6)**, **Difícil (+8)** e **Impossível (+10)** — com bônus de `+2` por vitória limpa (`>= 70 HP`, teto de `10`)."
    ],
    detalhados: [
      "**Jogar com o Robô (Modo Bots)**\n" +
      "Funciona **sem internet**! Em **JOGAR** → **JOGAR COM O ROBÔ**, escolha:\n" +
      "• **Fácil** *(Bot 1)* — lento e previsível (**+4 LâminaCoins** base).\n" +
      "• **Médio** *(Bot 2)* — mais ágil, já pula e disputa bem de perto (**+6 LâminaCoins** base).\n" +
      "• **Difícil** *(Bot 3)* — salto grande de velocidade e combos rápidos (**+8 LâminaCoins** base).\n" +
      "• **Impossível** *(Bot 4)* — pressão máxima e rajadas pesadas (**+10 LâminaCoins**).\n" +
      "*(Vencer com **70+ HP** dá **+2 LâminaCoins** extras, respeitando o teto de **10 por partida**.)*"
    ]
  },
  bots_comportamento: {
    titulo: "Comportamento dos 4 Bots",
    resumos: [
      "A diferença entre os 4 bots está na **velocidade, agressividade, pulos e recompensa**:\n" +
      "• **Fácil (`+4`):** lento e direto, deixa muitas brechas.\n" +
      "• **Médio (`+6`):** mais ativo, pula e troca bem de perto.\n" +
      "• **Difícil (`+8`):** acelera muito, encadeia vários `-8` no chão e no ar.\n" +
      "• **Impossível (`+10`):** avança saltando na largada, cola sem descanso e empurra contra o muro.",
      "Do **Fácil (+4)** ao **Impossível (+10)**, o robô passa de avanço lento para pulos frequentes (**Médio**), combos agressivos no chão/ar (**Difícil**) e perseguição colada quase sem brechas (**Impossível**)."
    ],
    detalhados: [
      "**Como Cada Nível de Bot Reage na Partida**\n" +
      "• **1. Bot Fácil:** avança devagar pelo chão, reage lentamente e deixa boas aberturas (**+4 LâminaCoins** base).\n" +
      "• **2. Bot Médio:** acompanha melhor sua movimentação, salta para contra-atacar e cobra cuidado de perto (**+6 LâminaCoins** base).\n" +
      "• **3. Bot Difícil:** bem mais rápido e agressivo — encadeia ataques (`-8`) no chão e no ar e intercepta pulos (**+8 LâminaCoins** base).\n" +
      "• **4. Bot Impossível:** já larga avançando e pulando, cola com reflexo quase imediato e tende a encurralar você no muro (**+10 LâminaCoins**).\n" +
      "*(Derrotas não dão moedas; usar o **Escudo** (`Q`) ajuda muito contra Difícil e Impossível.)*"
    ]
  },
  bot_facil: {
    titulo: "Bot Fácil (Bot 1)",
    resumos: [
      "O **Bot Fácil (Bot 1)** anda de forma mais lenta e previsível pelo chão, reage devagar a pulos e combos e concede **+4 LâminaCoins** base ao vencer (`+6` com 70+ HP).",
      "**Bot Fácil** é ótimo para aquecer: deixa várias brechas entre golpes e paga **+4 LâminaCoins** base (`+2` bônus se terminar com 70+ HP)."
    ],
    detalhados: [
      "**Bot Fácil (Bot 1)**\n" +
      "• **Comportamento:** ritmo lento e direto, pouca variação de pulos e reação mais demorada.\n" +
      "• **Recompensa:** **+4 LâminaCoins** base (`+2` de vitória limpa se terminar com `>= 70 HP`).\n" +
      "• **Progressão:** conta para **Escada Gradual** e requisito **Bot 1** do **Ranking Global**."
    ]
  },
  bot_medio: {
    titulo: "Bot Médio (Bot 2)",
    resumos: [
      "O **Bot Médio (Bot 2)** é mais ágil que o Fácil, usa pulos durante a luta e machuca bem de perto, rendendo **+6 LâminaCoins** base (`+8` com 70+ HP).",
      "**Bot Médio** já pula e cobra cuidado na trocação, dando **+6 LâminaCoins** base por vitória (e conta para **Domínio do Bot Médio**, `+50`)."
    ],
    detalhados: [
      "**Bot Médio (Bot 2)**\n" +
      "• **Comportamento:** acompanha melhor a distância, salta para responder ataques e pressiona de perto, mas ainda deixa janelas.\n" +
      "• **Recompensa:** **+6 LâminaCoins** base (`+2` com `>= 70 HP`).\n" +
      "• **Missões e Ranking:** **Domínio do Bot Médio** (10 vitórias seguidas, `+50`), **Escada Gradual** (`+45`) e **Bot 2** do **Ranking Global**."
    ]
  },
  bot_dificil: {
    titulo: "Bot Difícil (Bot 3)",
    resumos: [
      "O **Bot Difícil (Bot 3)** fecha distância muito rápido, encadeia vários golpes (`-8`) no chão e no ar e rende **+8 LâminaCoins** base (`+10` com 70+ HP).",
      "No **Bot Difícil**, a agressividade dispara (**+8 LâminaCoins** base, `10` com vitória limpa): vencer 5 vezes libera **Caçador de Difícil** (`+30`)."
    ],
    detalhados: [
      "**Bot Difícil (Bot 3)**\n" +
      "• **Comportamento:** bem mais rápido e agressivo que o Médio; combate no chão e no ar com combos seguidos.\n" +
      "• **Recompensa:** **+8 LâminaCoins** base (sobe para **+10** com `>= 70 HP`).\n" +
      "• **Dica:** alterne para o **Escudo** (`Q`) para bloquear totalmente o dano na hora da pressão.\n" +
      "• **Missões e Ranking:** **Caçador de Difícil** (5 vitórias, `+30`), **Escada Gradual** (`+45`) e **Bot 3** do **Ranking Global**."
    ]
  },
  bot_impossivel: {
    titulo: "Bot Impossível (Bot 4)",
    resumos: [
      "O **Bot Impossível (Bot 4)** é o nível máximo: começa avançando e saltando logo na largada, cola com reflexos quase instantâneos e paga **+10 LâminaCoins** por vitória! Vencê-lo 1 vez libera **Desafio Impossível** (`+60`).",
      "**Bot Impossível** mantém pressão extrema desde o 1º segundo e concede **+10 LâminaCoins** por vitória — contando para **Desafio Impossível** (`+60`), **Escada Gradual** (`+45`) e **Bot 4** do Ranking."
    ],
    detalhados: [
      "**Bot Impossível (Bot 4)**\n" +
      "• **Onde fica:** **JOGAR** → **JOGAR COM O ROBÔ** → **IMPOSSÍVEL**.\n" +
      "• **Comportamento:** parte para cima saltando desde o início, persegue colado com resposta quase imediata e tende a encurralar no muro sob sequências rápidas de `-8`.\n" +
      "• **Recompensa:** **+10 LâminaCoins** (teto máximo por partida).\n" +
      "• **Dica:** evite o canto da arena e use bem o **Escudo** (`Q`) para bloquear 100% dos golpes **pela frente** (cuidado: ataques **por trás/costas** furam o escudo).\n" +
      "• **Missões e Ranking:** **Desafio Impossível** (1 vitória, `+60`), **Escada Gradual** (`+45`) e **Bot 4** do **Ranking Global**."
    ]
  },
  combate_controles: {
    titulo: "Como Jogar e Combate",
    resumos: [
      "Cada lutador começa com **100 HP**. No **PC**: `A`/`D` andam, `ESPAÇO` pula, clique/`J` ataque básico, `K` ataque forte, `Q` troca espada/escudo, `Shift` dá dash, `1`–`5` ativam Relíquias e `ESC` pausa. No **Celular**: botões `◀`/`▶`, `▲`, `🔄` e toque na arena ou `⚔️`. **Espada:** 8 de dano (14 forte / 16 aéreo). **Escudo:** exclusivamente defensivo (0 de dano, bloqueia 100% pela frente; vulnerável pelas costas).",
      "Na arena (**100 HP**): no PC use `A`/`D` (andar), `ESPAÇO` (pular), clique/`J` (atacar), `K` (ataque forte), `Q` (espada/escudo), `Shift` (dash), `1`–`5` (Relíquias) e `ESC` (pausa); no celular use `◀`/`▶`, `▲`, `🔄` e `⚔️`. **Espada = 8/14/16**, **Escudo = apenas defesa frontal (0 de dano; atacando por trás fura a guarda)**."
    ],
    detalhados: [
      "**Como Jogar e Combate (PC e Celular)**\n" +
      "• **Vida:** cada jogador tem **100 HP**.\n" +
      "• **No PC:** **Andar** (`A` e `D`) | **Pular** (`ESPAÇO`) | **Ataque Básico** (mouse ou `J`) | **Ataque Forte** (`K`) | **Trocar/Bloquear com Escudo** (`Q`) | **Dash** (`Shift`) | **Relíquias** (`1`–`5`) | **Pausar** (`ESC`). *(Todas as teclas podem ser remapeadas com slot primário e secundário em **Configurações → Controles**.)*\n" +
      "• **No Celular (Touch):** D-pad deslizante `◀` e `▶`, pulo `▲`, troca `🔄`, toque em qualquer área da arena (ou `⚔️`) para atacar e barra inferior tátil para ativar suas **Relíquias**.\n" +
      "• **Dano e Defesa:** **Espada** causa **8 de dano** (básico), **14** (forte) e **16** (choque aéreo). O **Escudo** serve **apenas para defender** (não ataca, **0 de dano**), cobre o corpo inteiro na vertical com **bloqueio `100%` pela frente** — para furar o escudo, é preciso atacar **por trás (costas)**."
    ]
  },
  reliquias_combate: {
    titulo: "Relíquias Especiais em Combate",
    resumos: [
      "As **Relíquias Especiais** dão poderes ativos na arena! Você começa com **1 slot** (expansível até **5** na **Loja → Relíquias**) e ativa durante a luta pelas teclas **`1` a `5`** (configuráveis) ou tocando/clicando direto nos medalhões da barra de relíquias na tela:\n" +
      "• **Orbe de Éter (Mago):** cria uma aura ao seu redor que desacelera o oponente próximo.\n" +
      "• **Sigilo de Ferro (Guerreiro):** concede escudo temporário de absorção de dano (reforçado após bloqueio/parry).\n" +
      "• **Núcleo de Sobrecarga (Robô):** aplica overclock aumentando velocidade de movimento e ataque por alguns segundos.",
      "Em combate, ative suas **Relíquias Especiais** equipadas usando as teclas **`1`–`5`** ou clicando/tocando na barra da HUD (cada uma tem tempo de recarga próprio): **Orbe de Éter** (aura de lentidão), **Sigilo de Ferro** (absorção de dano) e **Núcleo de Sobrecarga** (overclock de velocidade e ataque)."
    ],
    detalhados: [
      "**Como Funcionam as Relíquias Especiais na Arena**\n" +
      "• **Ativação:** aperte as teclas **`1` a `5`** (ou sua tecla secundária em **Configurações → Controles**) ou toque/clique nos medalhões na barra inferior da luta. Cada slot mostra o indicador de recarga (cooldown).\n" +
      "• **3 Relíquias Base:**\n" +
      "  – **Orbe de Éter:** aura mágica temporária que desacelera o rival próximo.\n" +
      "  – **Sigilo de Ferro:** proteção temporária que absorve dano (ainda mais forte após bloqueio/parry).\n" +
      "  – **Núcleo de Sobrecarga:** acelera seu movimento e seus ataques por alguns segundos.\n" +
      "• **Slots:** todo jogador começa com **1 slot** liberado e pode expandir até **5 slots** em **Loja → Relíquias**."
    ]
  },
  loja_geral: {
    titulo: "Loja",
    resumos: [
      "Na **LOJA**, você combina livremente **Personagem**, **Espada** e **Escudo** usando **LâminaCoins** (o total de todos os itens pagos é **315 LâminaCoins**). Itens de operador ficam fora do catálogo comum.",
      "A **LOJA** tem 3 abas (**PERSONAGEM**, **ESPADA** e **ESCUDO**) com o kit do Guerreiro grátis e os demais custando de **15** a **60 LâminaCoins** (somando **315** no total)."
    ],
    detalhados: [
      "**Loja do PVP Livre** (*Combine livremente personagem, espada e escudo*)\n" +
      "• **Personagens:** **Guerreiro de Armadura** (Grátis), **Robô Cibernético** (40) e **Mago Sombrio** (60).\n" +
      "• **Espadas:** **Espada do Guerreiro** (Grátis), **Espada do Robô Cibernético** (30), **Espada do Mago Sombrio** (40) e **Lâmina Solar** (55).\n" +
      "• **Escudos:** **Escudo do Guerreiro** (Grátis), **Escudo do Robô Cibernético** (15), **Escudo do Mago Sombrio** (30) e **Escudo de Cristal** (45).\n" +
      "• **Total para comprar tudo:** **315 LâminaCoins**.\n" +
      "• **Exclusivos de operador (sem preço na loja pública):** **Minecraft Azul**, **Espada de Diamante** e **Escudo Azul**."
    ]
  },
  loja_personagens: {
    titulo: "Loja — Personagens",
    resumos: [
      "Existem **4 personagens**: **Guerreiro de Armadura** (Grátis), **Robô Cibernético** (40 LâminaCoins), **Mago Sombrio** (60 LâminaCoins) e **Minecraft Azul** (exclusiva de operador).",
      "A aba **PERSONAGEM** traz **Guerreiro de Armadura** (0), **Robô Cibernético** (40), **Mago Sombrio** (60) e **Minecraft Azul** (exclusiva de operador)."
    ],
    detalhados: [
      "**Aba Personagem (4 Personagens)**\n" +
      "• **Guerreiro de Armadura:** *Aço polido e manto de guerra* — **Grátis** (`0`)\n" +
      "• **Robô Cibernético:** *Liga escura e núcleo luminoso* — **40 LâminaCoins**\n" +
      "• **Mago Sombrio:** *Vestes pesadas e olhar aceso* — **60 LâminaCoins**\n" +
      "• **Minecraft Azul:** *Exclusiva de operador* (fora do catálogo comum)"
    ]
  },
  loja_espadas: {
    titulo: "Loja — Espadas",
    resumos: [
      "A aba **ESPADA** tem **Espada do Guerreiro** (Grátis), **Espada do Robô Cibernético** (30), **Espada do Mago Sombrio** (40), **Lâmina Solar** (55) e **Espada de Diamante** (exclusiva de operador).",
      "Espadas na loja: **Guerreiro** (0), **Robô Cibernético** (30), **Mago Sombrio** (40), **Lâmina Solar** (55 LâminaCoins) e **Espada de Diamante** (operador)."
    ],
    detalhados: [
      "**Aba Espada — Loja**\n" +
      "• **Espada do Guerreiro:** *Aço polido com guarda dourada* — **Grátis** (`0`)\n" +
      "• **Espada do Robô Cibernético:** *Lâmina com núcleo de energia* — **30 LâminaCoins**\n" +
      "• **Espada do Mago Sombrio:** *Brilho violeta encantado* — **40 LâminaCoins**\n" +
      "• **Lâmina Solar:** *Forjada com a luz do amanhecer* — **55 LâminaCoins**\n" +
      "• **Espada de Diamante:** *Exclusiva de operador*"
    ]
  },
  loja_escudos: {
    titulo: "Loja — Escudos",
    resumos: [
      "A aba **ESCUDO** tem **Escudo do Guerreiro** (Grátis), **Escudo do Robô Cibernético** (15), **Escudo do Mago Sombrio** (30), **Escudo de Cristal** (45) e **Escudo Azul** (exclusivo de operador).",
      "Escudos na loja: **Guerreiro** (0), **Robô Cibernético** (15), **Mago Sombrio** (30), **Escudo de Cristal** (45 LâminaCoins) e **Escudo Azul** (operador)."
    ],
    detalhados: [
      "**Aba Escudo — Loja**\n" +
      "• **Escudo do Guerreiro:** *Aço resistente com emblema vermelho* — **Grátis** (`0`)\n" +
      "• **Escudo do Robô Cibernético:** *Liga escura com bordas de energia* — **15 LâminaCoins**\n" +
      "• **Escudo do Mago Sombrio:** *Placas violetas com runas* — **30 LâminaCoins**\n" +
      "• **Escudo de Cristal:** *Transparente como gelo* — **45 LâminaCoins**\n" +
      "• **Escudo Azul:** *Exclusivo de operador*"
    ]
  },
  itens_operador: {
    titulo: "Itens e Selo de Operador",
    resumos: [
      "Exclusivos de operador (sem preço na loja pública): **Minecraft Azul**, **Espada de Diamante** e **Escudo Azul**, além da opção **Selo de operador ✓ no nome** em **Configurações → Jogo**.",
      "Operadores têm acesso aos itens exclusivos **Minecraft Azul**, **Espada de Diamante**, **Escudo Azul** e ao **Selo de operador ✓ no nome**."
    ],
    detalhados: [
      "**Itens e Recursos de Operador**\n" +
      "• **Personagem:** **Minecraft Azul** | **Espada:** **Espada de Diamante** | **Escudo:** **Escudo Azul** (exclusivos de operador, fora do catálogo comum).\n" +
      "• **Configurações → Jogo:** **Selo de operador ✓ no nome** (`LIGADO` / desligado)."
    ]
  },
  missoes: {
    titulo: "Missões da Arena",
    resumos: [
      "O painel **Missões da Arena** começa bloqueado e abre permanentemente com um **pagamento único em LâminaCoins** (sem aluguel). Lá você encontra os desafios fixos (**250 🪙**), a **Missão Reciclada: Vitória Online (`+10 Tickets`, reset 24h)** e **5 vagas de Missões Dinâmicas** (3 Diárias + 2 Recicláveis) sorteadas entre **10 modelos**!",
      "Em **MISSÕES** (desbloqueio único com LâminaCoins), você combina **missões fixas** (**250 🪙**), **10 modelos de Missões Dinâmicas** (Diárias 24h + Recicláveis automáticas) e a **Missão Reciclada de Vitória Online (`+10 Tickets`)**.",
      "Para usar **Missões da Arena**, desbloqueie o painel uma única vez com LâminaCoins. Depois disso, você ganha moedas e Tickets continuamente com **3 missões Diárias (24h)**, **2 Recicláveis** que trocam na hora do resgate, os desafios fixos e a **Vitória Online (+10 Tickets)**."
    ],
    detalhados: [
      "**Missões da Arena (Painel Fixo + Dinâmicas + Reciclada)**\n" +
      "• **Desbloqueio do Menu:** exige uma compra única em **LâminaCoins** (não há aluguel para Missões). Enquanto bloqueado, não acumula progresso.\n" +
      "• **♻️ Missão Reciclada — Vitória Online (`+10 Tickets`):** vencer 1 partida Online (cooldown individual de **24h**).\n" +
      "• **🎯 Missões Dinâmicas (10 modelos):** **3 Diárias (24h)** + **2 Recicláveis** que trocam automaticamente ao resgatar (*Caçador de Bots*, *Gladiador Online*, *Maestria* só com itens que você possui, *Golpe Relâmpago*, *Armadura Intacta*, *Imbatível*, *Lâmina Brutal*, *Sobrevivente*, *Veterano da Arena* e *Desafio Supremo*).\n" +
      "• **🏆 Desafios Fixos (`250 🪙`):** *Aquecimento (`+15`)*, *Mistura Louca (`+15`)*, *Caçador de Difícil (`+30`)*, *Rei da Sala (`+35`)*, *Escada Gradual (`+45`)*, *Domínio do Bot Médio (`+50`)* e *Desafio Impossível (`+60`)*."
    ]
  },
  conta_nuvem: {
    titulo: "Conta & Nuvem",
    resumos: [
      "Em **CONTA & NUVEM**, entre com **Google** ou **e-mail e senha** (Firebase + backup automático no Supabase e sessão salva no `localStorage`). Também tem **Esqueci minha senha**, foto (**ALTERAR FOTO**), verificação de idade (`<16`), estatísticas, **Tickets** e **SINCRONIZAR NUVEM**.",
      "Na tela **CONTA & NUVEM** você faz login com **Google** ou **e-mail e senha**, recupera senha em **Esqueci minha senha**, define idade, altera foto e sincroniza moedas, **Tickets**, itens e missões na nuvem."
    ],
    detalhados: [
      "**Conta & Nuvem**\n" +
      "• **Login e Persistência:** aceita **Google** e **e-mail e senha** via Firebase Auth com backup automático no **Supabase** e persistência local no `localStorage`.\n" +
      "• **Esqueci minha senha:** envia e-mail de redefinição direto pela aba de recuperação.\n" +
      "• **Perfil e Dados:** avatar (**ALTERAR FOTO**), `@identificador`, verificação de idade (trava sangue/gore para `< 16` anos), estatísticas, **Tickets** e **Missão Reciclada** salvos com fallback local.\n" +
      "• **Ações:** **SINCRONIZAR NUVEM**, **SAIR DA CONTA** e **VOLTAR**."
    ]
  },
  ranking: {
    titulo: "Ranking Global",
    resumos: [
      "No **RANKING GLOBAL**, a **pontuação justa** sobe apenas quando **TODOS os 7 requisitos sobem juntos**: **Moedas**, **Online**, **Bot 1**, **Bot 2**, **Bot 3**, **Bot 4** e **Missões**. O pódio tem prêmios (ex.: 500 moedas no 1º e 300 no 2º).",
      "Para subir pontos no **RANKING GLOBAL**, você precisa evoluir **os 7 requisitos juntos**: Moedas, Online, Bot 1, Bot 2, Bot 3, Bot 4 e Missões."
    ],
    detalhados: [
      "**Ranking Global (Pontuação Justa)**\n" +
      "• **Regra:** *\"A pontuação sobe apenas quando TODOS os 7 requisitos sobem juntos\"*: **Moedas**, **Online**, **Bot 1 (Fácil)**, **Bot 2 (Médio)**, **Bot 3 (Difícil)**, **Bot 4 (Impossível)** e **Missões**.\n" +
      "• **Pódio e lista:** exibe posições, medalhas, pontos (`pts`), moedas, vitórias, prêmios (como **500 moedas** no 1º e **300 moedas** no 2º) e botões **ATUALIZAR** e **VOLTAR**."
    ]
  },
  amigos_chat: {
    titulo: "Amigos & Chat",
    resumos: [
      "Em **AMIGOS & CHAT**, adicione via `@identificador` (abas **AMIGOS**, **RECEBIDOS** e **ENVIADOS**, botões **CHAT**, **REMOVER** e **ATUALIZAR**). O chat tem botão **CONVIDAR** para sala e aceita **somente texto simples até 300 caracteres, sem links**.",
      "Adicione amigos pelo `@identificador` e use o chat para conversar (somente texto simples até 300 caracteres, sem links ou mídia) ou mandar convite de sala no botão **CONVIDAR**."
    ],
    detalhados: [
      "**Amigos & Chat**\n" +
      "• **Adicionar:** digite o `@identificador` e clique em **ADICIONAR**.\n" +
      "• **Abas:** **AMIGOS** (botões **CHAT** e **REMOVER**), **RECEBIDOS** e **ENVIADOS**, mais **ATUALIZAR** e **VOLTAR**.\n" +
      "• **Chat:** botão **CONVIDAR** (envia convite da sala), mensagens com horário e limite de **somente texto simples até 300 caracteres (sem links ou mídia)**."
    ]
  },
  config_geral: {
    titulo: "Configurações",
    resumos: [
      "**CONFIGURAÇÕES** tem 4 abas: **Gráficos** (Desempenho, Cenário/Clima e 11 Efeitos), **Controles**, **Áudio** (mudo, volumes graduais e Testar som) e **Jogo** (nick, selo de operador, rede online e restaurar).",
      "As **CONFIGURAÇÕES** dividem-se em **Gráficos**, **Controles**, **Áudio** e **Jogo**."
    ],
    detalhados: [
      "**Configurações (4 Abas)**\n" +
      "• **Gráficos:** Desempenho (Predefinição, Resolução %, Limite FPS, Contador FPS), Cenário (Clima, Chuva, Névoa, Nuvens, Raios de luz) e Efeitos (Sombras, Partículas, Brilho/bloom, Granulação, Vinheta, Rastro da lâmina, Tremor, Números de dano, Sangue/ragdoll, Gore e Suavizar imagem).\n" +
      "• **Controles:** Tipo de controle (*Detectar sozinho*), teclas (`A`, `D`, `ESPAÇO`, `Q`, `J`) e **Atacar com clique do mouse**.\n" +
      "• **Áudio:** Mudo, barras de Volume geral, Efeitos, Som ambiente (`0%`–`100%`) e **Testar som** (`TOCAR`).\n" +
      "• **Jogo:** Conta e nuvem, Idade, Mudar o nick, Loja, Selo de operador ✓, Dificuldade do robô, Envios por segundo, Suavizar rival e **Apagar tudo e recomeçar** (`RESTAURAR`)."
    ]
  },
  config_clima: {
    titulo: "Clima e Cenário (Gráficos)",
    resumos: [
      "Para escolher um clima específico, vá em **CONFIGURAÇÕES** → **Gráficos** → **Cenário** → seletor **Clima** (ex.: *Névoa da manhã*). Lá você também liga/desliga **Chuva e tempestade**, **Névoa**, **Nuvens** e **Raios de luz**.",
      "O clima fica em **CONFIGURAÇÕES → Gráficos → Cenário**: escolha no seletor **Clima** e ajuste **Chuva e tempestade**, **Névoa**, **Nuvens** e **Raios de luz**."
    ],
    detalhados: [
      "**Como Colocar um Clima Específico**\n" +
      "1. Abra **CONFIGURAÇÕES** → aba **Gráficos** → seção **Cenário**.\n" +
      "2. Escolha no seletor **Clima** (ex.: *Névoa da manhã*).\n" +
      "3. Ative ou desative **Chuva e tempestade**, **Névoa**, **Nuvens** e **Raios de luz**."
    ]
  },
  config_graficos: {
    titulo: "Configurações — Gráficos",
    resumos: [
      "Em **Gráficos**, há **Desempenho** (Predefinição automática/personalizada, Resolução %, Limite FPS, Contador FPS), **Cenário** (Clima, Chuva, Névoa, Nuvens, Raios de luz) e **Efeitos** (Sombras, Partículas, Brilho/bloom, Granulação, Vinheta, Rastro da lâmina, Tremor, Números de dano, Sangue/ragdoll, Gore e Suavizar imagem).",
      "A aba **Gráficos** reúne ajustes de **Desempenho**, **Cenário/Clima** e 11 **Efeitos** visuais para personalizar o jogo ou ganhar FPS."
    ],
    detalhados: [
      "**Configurações → Gráficos**\n" +
      "• **Desempenho:** Predefinição (automática ajusta os efeitos sozinha), Resolução da imagem (`%`), Limite de FPS e Mostrar contador de FPS.\n" +
      "• **Cenário:** Clima (*Névoa da manhã*, etc.), Chuva e tempestade, Névoa, Nuvens e Raios de luz.\n" +
      "• **Efeitos:** Sombras, Partículas, Brilho (bloom), Granulação de filme, Vinheta, Rastro da lâmina, Tremor de tela, Números de dano, Sangue e ragdoll, Gore (membros decepados) e Suavizar imagem."
    ]
  },
  config_controles: {
    titulo: "Configurações — Controles",
    resumos: [
      "Em **Controles**, você alterna **Tipo de controle** (*Detectar sozinho*, Teclado ou Toque), edita teclas no PC (`A`, `D`, `ESPAÇO`, `Q`, `J`) e no celular personaliza tamanho, opacidade, botão de ataque `⚔️` e posição dos botões touch no **Modo de Edição**.",
      "A aba **Controles** traz **Tipo de controle**, mapeamento do teclado, **Atacar com clique do mouse** e, no celular, personalização completa dos botões na tela."
    ],
    detalhados: [
      "**Configurações → Controles**\n" +
      "• **Entrada:** **Tipo de controle** (*Detectar sozinho* — alterna automaticamente entre teclado/mouse e toque).\n" +
      "• **No Celular (Touch):** ajustar tamanho e opacidade dos botões, exibir botão `⚔️` e abrir o editor arrastável para posicionar cada botão onde preferir.\n" +
      "• **Teclado:** Andar esquerda (`A`), Andar direita (`D`), Pular (`ESPAÇO`), Trocar espada/escudo (`Q`), Atacar (`J`) e **Atacar com clique do mouse**."
    ]
  },
  config_audio: {
    titulo: "Configurações — Áudio",
    resumos: [
      "Em **Áudio**, você liga/desliga **Mudo**, ajusta barras graduais de **Volume geral**, **Efeitos** e **Som ambiente** (`0%`–`100%`) e testa no botão **TOCAR**.",
      "Sim, tem ajuste gradual de volume em **CONFIGURAÇÕES → Áudio**: **Mudo**, **Volume geral**, **Efeitos**, **Som ambiente** e **Testar som** (`TOCAR`)."
    ],
    detalhados: [
      "**Configurações → Áudio**\n" +
      "• **Mudo** (`LIGADO`/`DESLIGADO`)\n" +
      "• **Volume geral**, **Efeitos** e **Som ambiente** (barras deslizantes de `0%` a `100%`)\n" +
      "• **Testar som** (botão **TOCAR**)."
    ]
  },
  config_jogo: {
    titulo: "Configurações — Jogo",
    resumos: [
      "Em **Jogo**, há **Perfil** (Conta e nuvem, Verificação de idade, **Mudar o nick**, Loja, **Selo de operador ✓**, Dificuldade do robô e **Telemetria do Bot Humano**), **Assistente IA** (**Permitir que a IA interaja com minha conta** + **Gravação de Partidas Locais**), **Partida online** (Envios/s e Suavizar rival) e **Dados** (`RESTAURAR`).",
      "A aba **Jogo** reúne conta/nuvem, idade, nick, **Permitir que a IA interaja com minha conta** (e permissões salvas), **Gravação de Partidas Locais**, **Telemetria do Bot Humano**, rede online e botão **RESTAURAR**."
    ],
    detalhados: [
      "**Configurações → Jogo**\n" +
      "• **Perfil:** Conta e nuvem (`GERENCIAR`), Verificação de idade, Mudar o nick (`ALTERAR`), Loja (`ABRIR`), Selo de operador ✓ no nome, Dificuldade do robô e **Telemetria anônima do Bot Humano**.\n" +
      "• **Assistente IA & Replays:** **Permitir que a IA interaja com minha conta** (desativada por padrão + lista para revogar permissões por menu/subaba) e **Gravação de Partidas Locais** (salva replays em IndexedDB no seu dispositivo).\n" +
      "• **Partida online & Dados:** Envios por segundo (`15`–`60`), Suavizar movimento do rival e **Apagar tudo e recomeçar** (`RESTAURAR`)."
    ]
  },
  resgate_codigo: {
    titulo: "Resgate de Código",
    resumos: [
      "Em **RESGATE DE CÓDIGO**, digite no campo **CÓDIGO** e clique em **RESGATAR** para liberar novidades, conteúdos exclusivos, personagens ou eventos. Para remover um código, escreva `<off` no final dele.",
      "Use **RESGATE DE CÓDIGO** para ativar códigos de novidades/eventos e adicione `<off` no final quando quiser remover um código."
    ],
    detalhados: [
      "**Resgate de Código**\n" +
      "*\"Digite um código para liberar novidades. Para remover um código, escreva `<off` no final dele.\"*\n" +
      "• Preencha **CÓDIGO** e aperte **RESGATAR** (botão **VOLTAR** logo abaixo). Para desativar/remover, adicione `<off` ao final."
    ]
  },
  tickets_online: {
    titulo: "Tickets (Modo Online)",
    resumos: [
      "Cada partida no modo **Online** custa **1 Ticket** (`1 Ticket = 10 LâminaCoins`), e **ambos os jogadores** precisam ter pelo menos 1 Ticket. Você pode comprar Tickets no lobby **JOGAR ONLINE** ou ganhar **+10 Tickets** na **Missão Reciclada** (Vitória Online). Se cancelar ou cair antes da partida começar, nenhum Ticket é descontado!",
      "Os **Tickets** servem para jogar Online (`1` Ticket por jogador em cada partida). Custam **10 LâminaCoins** no lobby **JOGAR ONLINE** (que avisa quantas moedas faltam se você não tiver saldo) e só são descontados quando a luta realmente começa."
    ],
    detalhados: [
      "**Sistema de Tickets do Modo Online**\n" +
      "• **Preço:** cada **Ticket** custa **10 LâminaCoins** e pode ser comprado direto no painel de Tickets da tela **JOGAR ONLINE** (o jogo valida se há saldo e informa quantas moedas faltam).\n" +
      "• **Regra da Sala:** cada partida Online custa **1 Ticket**, e **ambos os jogadores** precisam ter `>= 1` Ticket para criar ou entrar em salas.\n" +
      "• **Desconto Seguro:** os Tickets só são descontados **quando os dois jogadores estão prontos e a partida inicia**. Cancelar a sala ou cair antes do início não desconta nada!\n" +
      "• **Onde aparece e como salvar:** visível ao lado das LâminaCoins no HUD, no lobby Online e em Missões, sincronizado no **Supabase** com fallback no `localStorage`."
    ]
  },
  missao_reciclada: {
    titulo: "Missão Reciclada (+10 Tickets)",
    resumos: [
      "A **Missão Reciclada (Vitória Online)** pede para jogar e **vencer 1 partida no modo Online** e recompensa com **+10 Tickets**! Após resgatar, entra em **cooldown individual de 24 horas** (mostrando *\"Restaura em Xh Ym\"*) e reseta automaticamente ao completar 24h.",
      "Em **MISSÕES**, a **Missão Reciclada** dá **10 Tickets** quando você **vence 1 partida Online** (perder não conta!). Depois de concluída, bloqueia progresso e resgate por **24 horas** e volta automaticamente após esse prazo."
    ],
    detalhados: [
      "**Missão Reciclada — Vitória Online (+10 Tickets)**\n" +
      "• **Objetivo:** jogar e **vencer 1 partida no modo Online** (derrotas propositais ou partidas contra o Robô não contam).\n" +
      "• **Recompensa:** **+10 Tickets** para usar no modo Online.\n" +
      "• **Cooldown Individual de 24h:** contado a partir do momento exato da conclusão (`ultimaConclusao + 24h`). Enquanto estiver em recarga, exibe o tempo restante (ex.: *\"Restaura em 23h 45m\"*) e bloqueia novo progresso ou resgate duplicado.\n" +
      "• **Persistência:** salva no **Supabase** junto aos dados da conta (com fallback local)."
    ]
  },
  tela_final_partida: {
    titulo: "Tela Final (10s e Botão Pular)",
    resumos: [
      "Ao vencer ou perder em qualquer modo, a **tela final dura 10 segundos**. Os **3 primeiros segundos são bloqueados** (cliques e teclas não fecham a tela) para evitar sair sem querer; do 3º ao 10º segundo aparece o botão **Pular** no canto com contagem regressiva.",
      "Na tela de **Vitória/Derrota** (duração de **10s**), os primeiros **3s** ignoram spam de mouse/toques. Depois dos 3s, surge o botão **Pular** no canto inferior direito até completar os 10 segundos."
    ],
    detalhados: [
      "**Tela Final de Partida (Proteção Contra Clique Acidental)**\n" +
      "• **Duração total:** **10 segundos** em todos os modos (Robô e Online).\n" +
      "• **Bloqueio inicial (0s a 3s):** qualquer clique, toque ou tecla é ignorado nos **3 primeiros segundos**, e o botão **Pular** fica oculto.\n" +
      "• **Botão Pular (3s a 10s):** após 3 segundos, aparece o botão **Pular (Xs)** no canto para voltar ao menu na hora — clicar fora do botão não fecha a tela. Ao completar **10 segundos**, retorna automaticamente."
    ]
  },
  suporte_24h_cotas: {
    titulo: "Suporte 24h (IA) e Limite de Tokens",
    resumos: [
      "O botão **💬 Suporte 24h** fica logo abaixo do visor de **LâminaCoins/Tickets** no menu principal e na loja. A cota é controlada no **Supabase**: **10.000 tokens/dia** e **100.000 tokens/semana**; se bater 100.000 antes dos 7 dias, restaura na semana seguinte.",
      "Você acessa este chat pelo botão **💬 Suporte 24h** abaixo das moedas. Cada jogador tem **10.000 tokens por dia** e até **100.000 por semana**, validados no **Supabase** (restaurando ambos na virada da semana de 7 dias)."
    ],
    detalhados: [
      "**Suporte 24h com IA e Sistema de Cotas**\n" +
      "• **Acesso:** botão **💬 Suporte 24h** logo abaixo das moedas no menu principal e na Loja.\n" +
      "• **Limites:** **10.000 tokens por dia** e **100.000 tokens na semana**.\n" +
      "• **Restauração semanal:** se atingir **100.000 tokens** antes de fechar **7 dias**, o uso pausa até completar a semana — quando restaura novamente os **10.000 diários** e os **100.000 semanais**.\n" +
      "• **Segurança e Base:** as cotas são controladas no **Supabase** e a base de conhecimento tem sincronização em nuvem com fallback local."
    ]
  },
  controles_mobile: {
    titulo: "Controles e Adaptação Mobile",
    resumos: [
      "O **PVP Livre** foi totalmente adaptado para **celular** (em pé ou deitado): tem **D-pad deslizante (`◀` / `▶`)**, pulo (`▲`), troca (`🔄`), ataque por **toque na arena ou botão `⚔️`**, **tela cheia** com rotação para paisagem e **Modo de Edição** em **CONFIGURAÇÕES → Controles**.",
      "No celular, você joga com controles touch confortáveis (`◀`/`▶`, `▲`, `🔄`, toque na arena ou `⚔️`), tela cheia automática e **editor arrastável** em **CONFIGURAÇÕES → Controles** para mover, redimensionar e mudar a transparência dos botões."
    ],
    detalhados: [
      "**Experiência e Controles no Celular (Mobile)**\n" +
      "• **Botões na arena:** **Andar (`◀` / `▶`)** com deslize contínuo no D-pad, **Pular (`▲`)**, **Trocar espada/escudo (`🔄`)** e **Atacar** (tocando na arena ou usando o botão `⚔️`).\n" +
      "• **Layout e Tela Cheia:** menus responsivos em retrato e paisagem, respeito a notch/safe-area e botão de **Tela Cheia** com trava de rotação em paisagem durante a partida.\n" +
      "• **Personalização:** em **CONFIGURAÇÕES → Controles**, ajuste tamanho, opacidade, ligar/desligar botão `⚔️` e posicione cada botão arrastando na tela."
    ]
  },
  recuperar_senha: {
    titulo: "Esqueci Minha Senha e Login Social",
    resumos: [
      "Para recuperar sua senha, entre em **CONTA & NUVEM** e clique em **Esqueci minha senha**: informe seu e-mail para receber o link de redefinição. A tela de conta também aceita login com **Google** ou **e-mail e senha**!",
      "Esqueceu a senha? Vá em **CONTA & NUVEM → Esqueci minha senha**, digite o e-mail da conta e siga o link enviado para definir uma nova senha."
    ],
    detalhados: [
      "**Como Recuperar a Senha ou Entrar com Google**\n" +
      "1. No menu principal, toque na barra de conta ou em **👤 CONTA**.\n" +
      "2. Clique em **Esqueci minha senha**, preencha seu e-mail e envie para receber as instruções de redefinição.\n" +
      "3. Você também pode entrar direto com **Google** ou **e-mail e senha** (Firebase + backup no Supabase), mantendo o login salvo no `localStorage`."
    ]
  },
  bot_humano: {
    titulo: "Bot Humano (Gratuito • 5ª Dificuldade Adaptativa)",
    resumos: [
      "**Não! O Bot Humano é 100% GRATUITO** e já vem liberado fora da escada linear paga! Ele é a 5ª dificuldade contra o robô: simula tempo de reação humano (`180–340 ms`), erros naturais (*whiffs*), fadiga/foco e se adapta ao seu estilo em **RAM** (salvando no `localStorage` ao terminar).",
      "**Grátis!** Você não precisa pagar nem alugar o **Bot Humano** — só os bots **Médio, Difícil e Impossível** seguem a escada paga. O Bot Humano usa baseline na nuvem + adaptação local ao seu estilo de luta a 60 Hz.",
      "O **Bot Humano** não é pago: ele fica disponível gratuitamente como 5ª dificuldade extra, alternando posturas táticas (*footsies*, pressão, escudo, hesitação) e aprendendo seu ritmo de ataque e pulo em tempo real.",
      "Livre na escada sem gastar LâminaCoins, o **Bot Humano** combina atraso de percepção humano, curva senoidal de atenção e aprendizado individual local — mantendo telemetria anônima opcional (sempre bloqueada para `<16`)."
    ],
    detalhados: [
      "**O Bot Humano é Pago? Como Funciona?**\n" +
      "• **Preço:** **Gratuito (`0` LâminaCoins)**! Ele fica fora da escada linear paga (**Fácil** grátis → **Médio** → **Difícil** → **Impossível**), portanto você não precisa comprar nem alugar o Bot Humano.\n" +
      "• **Percepção Realista:** usa fila de percepção atrasada (`180–340 ms`), estados táticos (*aproximar, espaçar/footsies, pressionar, defender, recuar, hesitar*), pequenos erros de alcance e curva senoidal de foco/fadiga.\n" +
      "• **Aprendizado Híbrido:** baixa o baseline global do Supabase no início (com fallback offline) e adapta pesos por média móvel exponencial em **RAM** a 60 Hz, salvando localmente no `localStorage` só em `encerrarPartida()`.\n" +
      "• **Telemetria Opcional:** pode ser ativada/desativada em **CONFIGURAÇÕES → Jogo** (sempre bloqueada automaticamente para contas com `<16` anos).",
      "**Arquitetura e Dicas Contra o Bot Humano**\n" +
      "1. **Grátis e Adaptativo:** não custa LâminaCoins e ajusta os pesos de distância, ataque, escudo e pulo conforme você joga contra ele.\n" +
      "2. **Como Vencer:** varie seu tempo de entrada, puna quando ele errar ataques curtos (*whiff*) ou entrar em *hesitação*, e não pule sempre no mesmo ritmo.\n" +
      "3. **Privacidade:** nenhuma leitura de rede ou `localStorage` acontece durante os ticks de 60 Hz."
    ]
  },
  sistema_denuncia: {
    titulo: "Sistema de Denúncia de Jogadores",
    resumos: [
      "Você pode denunciar jogadores usando o botão **🚩 Denunciar** no cabeçalho do Suporte 24h, na tela de Pausa, na tela de Fim de Partida ou no Chat entre Amigos. Basta descrever o ocorrido (mínimo 5 caracteres) com cooldown de 30s entre envios.",
      "O **PVP Livre** possui denúncia direta via botão **🚩 Denunciar**: informe o motivo detalhado (mín. 5 caracteres) e o sistema registra o relato com o contexto da partida no Supabase para análise.",
      "Encontrou comportamento abusivo no chat ou em duelo online? Clique em **🚩 Denunciar**, escreva o motivo claro (mínimo 5 caracteres) e envie para a fila de moderação.",
      "O sistema **Denunciar** captura automaticamente o contexto básico da sessão (modo, timestamp e mensagens recentes no chat) e protege contra spam com trava de 30 segundos."
    ],
    detalhados: [
      "**Como Fazer uma Denúncia no PVP Livre**\n" +
      "• **Onde encontrar:** botão **🚩 Denunciar** no Suporte 24h, no menu de Pausa, na tela final da partida ou no Chat entre Amigos.\n" +
      "• **Como enviar:** preencha o campo *\"Especifique sua denúncia\"* com pelo menos 5 caracteres (descrições vazias são recusadas por falta de informação) e clique em **Enviar denúncia**.\n" +
      "• **Proteção:** o sistema registra automaticamente o contexto básico (modo, timestamp e nick/mensagens recentes quando aplicável) no Supabase e aplica cooldown de **30 segundos** contra envios acidentais.",
      "**Onde o Botão 🚩 Denunciar Aparece**\n" +
      "1. No topo do modal **Suporte 24h**;\n" +
      "2. No menu de **Pausa** e na **Tela Final** em partidas elegíveis;\n" +
      "3. Na janela de **Chat entre Amigos** (anexando contexto básico da conversa).\n" +
      "• Lembre-se de especificar detalhes claros — textos curtos demais ou vazios são recusados antes do envio.",
      "**Segurança e Privacidade das Denúncias**\n" +
      "• O registro vai para a tabela protegida `denuncias` no Supabase (jogadores não veem relatos de terceiros).\n" +
      "• Há um intervalo mínimo de **30 segundos** entre denúncias para evitar envios repetidos acidentais."
    ]
  },
  progressao_alugueis: {
    titulo: "Escada de Bots, Aluguéis 24h e Liberações",
    resumos: [
      "A progressão funciona 100% com **LâminaCoins** ganhas jogando: os bots seguem **escada linear cega** (**Fácil** grátis → **Médio** → **Difícil** → **Impossível**), equipamentos e bots têm **aluguel de 24h**, o **PvP Online** libera ao derrotar todos os 4 bots da escada e **Missões**/**Suporte Completo** têm desbloqueio único.",
      "Novas contas começam com o **Bot Fácil** grátis e o **Suporte Básico** liberado. Você pode alugar bots e itens por **24 horas** para testar, comprar em definitivo e liberar o **PvP Online** completando o tutorial dos 4 bots.",
      "Sem pay-to-win: tudo é desbloqueado com **LâminaCoins** das partidas! Você pode testar skins, espadas, escudos e o próximo bot da escada por **24h** pagando pouco antes de decidir pela compra definitiva.",
      "O modo **PvP Online** só abre quando você desbloqueia e vence pelo menos 1 vez todos os **4 bots da escada** (**Fácil**, **Médio**, **Difícil** e **Impossível**). Já o painel de **Missões** e o **Suporte Completo** possuem compra única permanente."
    ],
    detalhados: [
      "**Progressão Econômica e Desbloqueios Graduais**\n" +
      "• **Escada Linear de Bots:** **Fácil** é gratuito; **Médio**, **Difícil** e **Impossível** desbloqueiam em ordem estrita (você só vê o preço do próximo degrau) por compra definitiva ou **aluguel 24h**.\n" +
      "• **Aluguel 24h na Loja:** personagens, espadas e escudos podem ser alugados por **24h (UTC)** por um valor baixo antes da compra definitiva; ao expirar, voltam ao kit padrão **Guerreiro**.\n" +
      "• **PvP Online:** libera após desbloquear e derrotar ao menos 1 vez todos os 4 bots da escada (incluindo o Impossível).\n" +
      "• **Missões e Suporte:** o painel **Missões da Arena** tem desbloqueio fixo único em LâminaCoins; o **Suporte 24h** é grátis no modo **Básico** e libera todos os recursos no **Completo**.",
      "**Como Funciona o Aluguel de 24 Horas (UTC)**\n" +
      "• **Na Loja:** você pode alugar um personagem, espada ou escudo por **24 horas** para experimentar antes de comprar em definitivo. Quando o tempo acaba, a conta reverte automaticamente para o item inicial **Guerreiro**.\n" +
      "• **Nos Bots:** você pode alugar o próximo degrau ainda não comprado por **24h**; se o prazo expirar, ele volta a travar até novo aluguel ou compra definitiva.",
      "**Roteiro Rápido de Progressão para Contas Novas**\n" +
      "1. Vença o **Bot Fácil** (grátis) para juntar suas primeiras **LâminaCoins**.\n" +
      "2. Avance comprando ou alugando **Médio → Difícil → Impossível** na escada linear.\n" +
      "3. Ao derrotar todos os 4 bots da escada, o banner **Tutorial Completo** aparece e libera o **PvP Online**!"
    ]
  },
  missoes_dinamicas: {
    titulo: "Missões Dinâmicas (10 Modelos)",
    resumos: [
      "Além dos desafios fixos, a Arena gera **5 missões dinâmicas** (**3 Diárias** que resetam em **24h** e **2 Recicláveis** que trocam ao resgatar) sorteadas entre **10 modelos** (Bots, Online, Maestria com seus itens, Vitória Rápida, Defesa Sólida, Streak, Dano Total, Sobrevivência, Engajamento e Desafio Extremo).",
      "As **Missões Dinâmicas** sorteiam 5 desafios entre 10 modelos combinatórios sem repetir o mesmo modelo na vaga nem sortear itens que você ainda não possui.",
      "No painel **Missões da Arena**, você tem sempre **3 missões Diárias (24h)** e **2 Recicláveis** que se renovam na hora ao resgatar — garantindo LâminaCoins e Tickets continuamente.",
      "Para manter tudo justo, duelos com menos de **15 segundos** não contam para Online/Engajamento e bloqueios totais no escudo não contam como dano sofrido nas missões!"
    ],
    detalhados: [
      "**Como Funcionam os 10 Modelos de Missões Dinâmicas**\n" +
      "• **Vagas ativas:** **3 diárias (24h)** e **2 recicláveis** substituídas automaticamente ao resgatar (a reciclável Online tem cooldown individual de 24h).\n" +
      "• **Os 10 modelos:** *Caçador de Bots*, *Gladiador da Arena Online* (`+10 Tickets`), *Maestria* (apenas equipamentos que você possui), *Golpe Relâmpago* (tempo), *Armadura Intacta* (pouca perda de vida), *Imbatível* (streak), *Lâmina Brutal* (dano acumulado), *Sobrevivente* (Difícil/Impossível), *Veterano da Arena* (engajamento) e *Desafio Supremo*.\n" +
      "• **Regras justas:** partidas abaixo de **15s** não contam para Online/Engajamento e dano bloqueado 100% no escudo não conta como perda de vida.",
      "**Ciclos Diário vs. Reciclável nas Missões Dinâmicas**\n" +
      "• **3 Vagas Diárias:** renovam a cada **24h** automaticamente.\n" +
      "• **2 Vagas Recicláveis:** ao clicar em **RESGATAR**, um novo desafio é sorteado na hora para aquela vaga (sem repetir o mesmo modelo seguido); a reciclável de Online possui cooldown individual de **24h**.",
      "**Dicas para Completar Rápido**\n" +
      "• Combine várias missões numa mesma luta (ex.: use seu item da missão *Maestria* enquanto enfrenta o bot exigido por *Caçador de Bots* ou *Golpe Relâmpago*).\n" +
      "• No *Desafio Supremo* sem usar escudo, lembre que trocar para o escudo (`Q`) ou bloquear marca `usouEscudo = true`!"
    ]
  },
  ia_acoes_interface: {
    titulo: "Ações da IA na Interface com Permissões",
    resumos: [
      "Com o **Suporte Completo** e a chave **\"Permitir que a IA interaja com minha conta\"** ativada em **CONFIGURAÇÕES → Jogo**, posso navegar pelos menus reais mediante sua permissão granular: equipar/combinar/comprar/alugar na **Loja**, consultar/resgatar **Missões**, ver **Rankings**, alugar/comprar **Bots**, comprar **Tickets** e ajustar **Configurações**.",
      "Eu consigo interagir pela **interface real** se o **Suporte Completo** estiver liberado e você ativar **\"Permitir que a IA interaja com minha conta\"** em **CONFIGURAÇÕES → Jogo** — sempre pedindo permissão granular antes de abrir cada menu ou aba!",
      "Você pode pedir ações em linguagem natural (inclusive combinações aleatórias na loja, otimização gráfica, checar se é Top 1, contagem de bots/missões e compra de tickets) e acompanhar cada passo em tempo real com total controle de permissões.",
      "Todas as ações na interface são 100% seguras e transparentes: você autoriza cada menu e subaba antes da execução, pode revogar permissões salvas nas Configurações e eu nunca altero senha, nick, idade ou chave mestre."
    ],
    detalhados: [
      "**Como Funcionam as Ações da IA na Interface**\n" +
      "1. Requer o **Suporte Completo** desbloqueado e a chave **\"Permitir que a IA interaja com minha conta\"** ligada em **CONFIGURAÇÕES → Jogo → Assistente IA**.\n" +
      "2. Antes de abrir qualquer menu ou subaba (**Loja > Personagem/Espada/Escudo**, **Missões**, **Rankings**, **Conta**, **Amigos**, **Bots**, **Online** ou **Configurações**), exibo um card de confirmação com opção *\"Não perguntar novamente\"* estritamente para aquele escopo.\n" +
      "3. Você pode pedir em linguagem natural: fazer uma combinação maluca na loja, equipar itens/kits, consultar ou resgatar missões, ver o Top 50, checar se é #1, otimizar gráficos, ativar modo família ou comprar tickets.",
      "**Exemplos de Pedidos que Você Pode Fazer Aqui**\n" +
      "• **Loja:** *\"faça uma combinação maluca misturando os itens\"*, *\"troque meu personagem para o Mago Sombrio\"*, *\"eu tenho todos os itens da loja?\"*\n" +
      "• **Rankings & Progresso:** *\"quantas pessoas tem na tabela?\"*, *\"eu sou o top um?\"*, *\"quantos bots eu já desbloqueei?\"*, *\"estou pronto pro online?\"*\n" +
      "• **Missões & Tickets:** *\"quantas missões eu já desbloqueei?\"*, *\"resgate minhas missões prontas\"*, *\"compre 1 ticket online\"*\n" +
      "• **Gráficos & Áudio:** *\"otimize meu jogo no máximo\"*, *\"mude o clima para noite estrelada\"*, *\"deixe o jogo silencioso\"*",
      "**Segurança e Permissões Granulares**\n" +
      "• Marcar *\"Não perguntar novamente\"* em uma subaba libera **apenas aquela subaba** (não libera outras abas nem menus diferentes).\n" +
      "• Durante a execução o chat mantém progresso ao vivo com botão **Cancelar** e histórico completo de autorizações visível em **CONFIGURAÇÕES → Jogo**."
    ]
  },
  combinacao_mistura_louca: {
    titulo: "Combinação Livre de Personagem, Espada e Escudo",
    resumos: [
      "Na **Loja** do PVP Livre, **Personagem**, **Espada** e **Escudo** são independentes! Você pode misturar livremente itens de conjuntos diferentes (como na missão **Mistura Louca**) e inclusive me pedir *\"faça uma combinação maluca na loja\"* para eu montar um visual misturado com o que você já possui!",
      "Você não precisa usar o conjunto inteiro igual: dá para combinar qualquer personagem com qualquer espada e escudo liberados — e lembre que todos os equipamentos são cosméticos/combináveis sem mudar o dano da luta.",
      "Para montar um estilo único (ou cumprir a missão **Mistura Louca**), equipe personagem, espada e escudo de conjuntos diferentes nas 3 abas da Loja. Se quiser, eu mesmo sorteio uma combinação diferente para você pela interface!"
    ],
    detalhados: [
      "**Como Funciona a Combinação Livre na Loja**\n" +
      "• A Loja possui **3 abas independentes**: **PERSONAGEM**, **ESPADA** e **ESCUDO**.\n" +
      "• Você pode misturar itens livres ou alugados por **24h** — por exemplo: personagem **Guerreiro**, **Lâmina Solar** e **Escudo de Cristal**.\n" +
      "• **Dica extra:** com a interação da IA ativada nas Configurações, você pode simplesmente mandar *\"faça uma combinação maluca na loja\"* que eu sorteio e equipo 3 itens diferentes para você!",
      "**Vantagem de Misturar na Arena**\n" +
      "• Além do visual personalizado, vencer 1 partida com personagem, espada e escudo de conjuntos diferentes completa a missão fixa **Mistura Louca (+15 LâminaCoins)**!\n" +
      "• Para voltar ao estilo original a qualquer momento, você pode pedir *\"coloque meu kit padrão\"* ou selecionar o **Guerreiro** manualmente."
    ]
  },
  otimizacao_desempenho: {
    titulo: "Otimização de Desempenho e FPS",
    resumos: [
      "Para deixar o **PVP Livre** ultra leve e sem travamentos: em **CONFIGURAÇÕES → Gráficos**, use a predefinição **Baixa** (ou peça *\"otimize meu jogo no máximo\"* para eu reduzir resolução para **40%**, desligar sombras, partículas, bloom, chuva, névoa, rastro e liberar o **Limite de FPS**).",
      "Se o jogo estiver pesado no seu PC ou celular, reduza **Resolução da imagem**, desligue **Sombras**, **Partículas**, **Clima** e **Brilho (bloom)** em **CONFIGURAÇÕES → Gráficos** — ou deixe em **Automática** para o jogo se ajustar sozinho.",
      "Quer FPS máximo sem lag? Desative os efeitos pesados em **Gráficos** (ou diga *\"otimize meu jogo no máximo\"* com a interação ativa para que eu aplique todos os ajustes leves automaticamente)."
    ],
    detalhados: [
      "**Guia Completo para Tirar Lag e Aumentar FPS**\n" +
      "1. **Atalho rápido:** use **Predefinição: Baixa** (ou **Automática**, que mede o tempo por quadro e se adapta sozinha).\n" +
      "2. **Ajuste manual máximo:** baixe **Resolução da imagem** para **40%–60%**, coloque **Sombras: Nenhuma**, **Partículas: Desligadas** e desative **Chuva**, **Névoa**, **Raios de luz**, **Brilho (bloom)**, **Granulação** e **Rastro da lâmina**.\n" +
      "3. **Dica:** peça aqui no chat *\"otimize meu jogo no máximo\"* ou *\"coloque o gráfico automático\"* para eu ajustar pela interface com sua permissão.",
      "**E se Você Preferir Máxima Beleza Visual?**\n" +
      "• Basta escolher **Predefinição: Ultra**, **Resolução: 100%**, **Sombras: Suaves** e **Partículas: Muitas** (ou pedir *\"coloque os gráficos no máximo\"*)."
    ]
  },
  dicas_combate_estrategia: {
    titulo: "Dicas e Estratégias de Combate na Arena",
    resumos: [
      "As melhores **estratégias de luta** no **PVP Livre** giram em torno da troca rápida entre **Espada (`Q` / `🔄`)** e **Escudo**: o escudo garante **100% de bloqueio** (`BLOQUEOU!`) e causa **2 de dano** com empurrão leve — apare a investida do rival e troque na hora para punir com **8 de dano** da espada!",
      "Domine os **footsies (controle de distância)**: a espada tem alcance de ~**155 px**, então não aperte ataque longe sem necessidade. Use recuos curtos e pulos (`ESPAÇO` / `▲`) para provocar o erro (*whiff*) do adversário e contra-atacar em sequência!",
      "Quer subir combo (`COMBO! → BRUTAL! → FINALIZADOR!`) e levar **+2 LâminaCoins bônus** por vitória limpa (`>= 70 HP`)? Defenda rajadas no **Escudo**, evite ficar encurralado no muro e garanta o **Golpe Final**!"
    ],
    detalhados: [
      "**Estratégias de Luta e Combate na Arena**\n" +
      "• **1. Defesa + Punição (`Q` / `🔄`):** equipe o **Escudo** para neutralizar **100% do dano** de um golpe (`BLOQUEOU!`) e imediatamente troque para a **Espada (`8` de dano)** durante a recuperação do rival.\n" +
      "• **2. Espaçamento (Footsies):** o alcance padrão da espada é **155 px** — entre e saia dessa zona para forçar bots ou jogadores a bater no vazio e punir em seguida.\n" +
      "• **3. Controle de Arena e Combos:** evite recuar até o muro! Encadeie acertos seguidos sem tomar golpe para ativar **2x–4x COMBO!**, **5x–9x BRUTAL!** e **10x+ FINALIZADOR!**.\n" +
      "• **4. Vitória Limpa:** contra bots, terminar com `>= 70 HP` rende **+2 LâminaCoins extras** (até o teto de 10).",
      "**Táticas Contra Bots Difíceis e No Online**\n" +
      "• **Bot Difícil / Impossível:** não pule direto em linha reta; bloqueie o primeiro ataque no **Escudo** e revide no chão.\n" +
      "• **Bot Humano:** varie seu padrão de ataque e recuo, pois ele observa seus hábitos e se adapta em tempo real.\n" +
      "• **Online:** observe a distância da câmera dinâmica e economize pulos previsíveis perto do oponente."
    ]
  },
  farm_moedas_tickets: {
    titulo: "Como Ganhar LâminaCoins e Tickets Rápido",
    resumos: [
      "Os jeitos mais rápidos de farmar **LâminaCoins** e **Tickets** são: completar as **Missões da Arena** (fixas rendem `250 🪙` + **Missões Dinâmicas Diárias/Recicláveis**), vencer bots com **>= 70 HP** para bônus (`+2 🪙`), alcançar o **Top 2 do Ranking** e concluir a **Missão Reciclada Online (`+10 Tickets`)**!",
      "Cada partida contra o Bot rende até `10 🪙` (dependendo da dificuldade e HP restante), mas o maior impulso vem combinando vitórias com **Missões Dinâmicas** recicláveis — e cada **Ticket Online** custa apenas `10 🪙`!",
      "Quer crescer sem gastar errado? Use o **aluguel 24h** só quando quiser testar ou vencer um degrau da escada, e priorize desbloquear as **Missões da Arena** para multiplicar seus ganhos diários."
    ],
    detalhados: [
      "**Melhores Fontes de LâminaCoins e Tickets**\n" +
      "1. **Missões da Arena:** as **7 fixas** somam `250 LâminaCoins`; depois de desbloquear o painel, as **5 missões dinâmicas** (3 diárias 24h + 2 recicláveis) geram moedas e tickets o tempo todo.\n" +
      "2. **Bots da Escada:** **Fácil** (`4` / `+2` c/ 70+ HP), **Médio** (`6` / `+2`), **Difícil** (`8` / `+2`), **Impossível** (`10` base); partidas Online dão `6 🪙` na vitória ou `2 🪙` na derrota.\n" +
      "3. **Tickets Online:** cada Ticket custa `10 🪙` no lobby Online, e você ganha **+10 Tickets grátis** na **Missão Reciclada** ao vencer no Online (cooldown de 24h) + tickets extras nas dinâmicas."
    ]
  },
  golpes_finais_vfx: {
    titulo: "Golpes Finais, Combos e Câmera Dinâmica",
    resumos: [
      "O **Golpe Final** é o ataque decisivo que derruba a vida do rival a zero: ele dispara **freeze frame**, **câmera lenta (slow-motion)**, **zoom dramático**, **tremor de câmera direcional**, um **arco de corte gigante** com explosão radial azul-ciano, knockback derrubando o oponente, o popup **`-999`** em destaque e o anúncio **`VITÓRIA!`** com raios dourados!",
      "Durante a luta, acertos seguidos ativam o contador estilizado (**2x–4x COMBO!**, **5x–9x BRUTAL!**, **10x+ FINALIZADOR!**), bloqueios exibem **`BLOQUEOU!`**, as espadas brilham (**ciano P1 vs vermelho-laranja P2**) e a **Câmera Dinâmica 60Hz** faz zoom suave entre os dois lutadores sem mostrar fora da arena — fechando com o **Golpe Final** cinematográfico!",
      "Nos **Golpes Finais**, tempo e câmera mudam por instantes: congelamento no impacto, slow-motion, zoom no ponto do golpe, tremor intenso, **`-999`** na tela e chuva de faíscas (com sangue/gore apenas se a conta for `16+` e estiver ligado — em contas `<16`, tudo vira faísca metálica e poeira)."
    ],
    detalhados: [
      "**Como Funcionam os Golpes Finais, Combos e Efeitos Visuais**\n" +
      "• **Golpe Final (Finalizador):** quando um golpe zera o HP do oponente, acontecem **freeze frame** curto no impacto, **slow-motion**, zoom dramático da **Câmera Dinâmica**, **Camera Shake direcional**, arco de corte gigante, explosão radial de faíscas ciano, queda com knockback, número **`-999`** gigante e banner **`VITÓRIA!`**.\n" +
      "• **Combos e Feedback:** acertos encadeados mostram no canto esquerdo **`2x–4x COMBO!`**, **`5x–9x BRUTAL!`** e **`10x+ FINALIZADOR!`**. Golpes defendidos exibem **`BLOQUEOU!`**.\n" +
      "• **Câmera Dinâmica (60 Hz) e VFX:** calcula o ponto médio entre P1 e P2, ajusta zoom suavemente por interpolação (*lerp*) respeitando as bordas da arena, e anima **capa fluida**, brilho das lâminas (ciano P1 / vermelho-laranja P2) e rastros de velocidade.\n" +
      "• **Segurança (`< 16` anos):** sangue e membros só aparecem com modo `16+` habilitado; caso contrário, são substituídos por faíscas metálicas e poeira.",
      "**Ajustando Efeitos, Golpe Final e Tremor nas Configurações**\n" +
      "• **O Golpe Final:** acontece quando você zera a vida do rival, ativando **freeze frame**, **câmera lenta**, zoom cinematográfico, **tremor direcional de câmera**, explosão azul-ciano, `-999`, derrubada do oponente e anúncio **`VITÓRIA!`**.\n" +
      "• **Combos e Câmera Dinâmica:** a **Câmera Dinâmica 60Hz** centraliza e ajusta o zoom entre os dois lutadores, enquanto sequências de golpes ativam **COMBO!**, **BRUTAL!** e **FINALIZADOR!**.\n" +
      "• **Personalização:** em **CONFIGURAÇÕES → Gráficos → Efeitos**, você pode ligar/desligar **Tremor de tela**, **Números de dano**, **Rastro da lâmina**, **Partículas**, **Brilho (bloom)**, **Sangue e ragdoll** e **Gore**."
    ]
  },
  revanche_pos_partida: {
    titulo: "Menu Pós-Partida e Revanche",
    resumos: [
      "Logo depois da tela final de **10 segundos** (3s iniciais bloqueados + botão **Pular**), abre o **Menu Pós-Partida** com o botão **⚔️ Revanche**! Contra **Bots**, o reinício é imediato na hora; no **Modo Online**, exige **confirmação dupla** (só recomeça quando os dois clicarem em Revanche).",
      "Terminou uma luta e quer ir de novo? No menu pós-partida clique em **Revanche**: contra **Robô** a arena zera e começa na hora; no **Online**, mostra *\"Aguardando oponente...\"* até o outro jogador aceitar também (ou avisa se o rival desconectar/der timeout)."
    ],
    detalhados: [
      "**Como Funciona o Menu Pós-Partida e a Revanche**\n" +
      "• **Fluxo:** Golpe Final → Tela Final de 10s (3s protegidos contra clique acidental + **Pular** entre 3s e 10s) → **Menu Pós-Partida** com **⚔️ Revanche** e retorno ao menu.\n" +
      "• **Contra Bots (todas as dificuldades):** ao clicar em **Revanche**, reseta posições, vidas (`100 HP`), câmera e arena instantaneamente.\n" +
      "• **No Modo Online:** usa **confirmação dupla** pela rede — ao clicar em **Revanche**, exibe *\"Aguardando oponente...\"* e reinicia somente quando ambos confirmarem (tratando desconexão ou timeout de forma limpa).",
      "**Revanche Rápida (Bots) vs. Confirmação Dupla (Online)**\n" +
      "• **No modo Robô:** clicou em **⚔️ Revanche**, a luta recomeça no mesmo segundo com `100 HP` e arena zerada.\n" +
      "• **No multiplayer Online:** os **dois jogadores** precisam aceitar a **Revanche** — se o rival sair da sala ou demorar demais, a interface avisa de forma limpa sem travar sua conta."
    ]
  },
  modos_online_novos: {
    titulo: "Todos os Jeitos de Jogar Online",
    resumos: [
      "Existem **5 jeitos de jogar Online** em **JOGAR → JOGAR ONLINE** (liberado após derrotar os 4 bots da escada):\n" +
      "1. **Código de Sala (4 caracteres)** — crie e compartilhe ou digite para conectar;\n" +
      "2. **Convite no Chat de Amigos** — botão **CONVIDAR**;\n" +
      "3. **🎲 Aleatório Online (Matchmaking Global)** — busca automática na fila;\n" +
      "4. **📻 Sala por Número (estilo Rádio)** — digite o mesmo número (ex.: `8472`) para parear;\n" +
      "5. **⚔️ Desafio Aberto no Ranking** — lance um desafio público visível no **Ranking Global**.",
      "No **PVP Livre**, você pode jogar Online de **5 maneiras**: **Código de 4 letras/números**, **Convite para Amigos**, **🎲 Matchmaking Global Aleatório**, **📻 Frequência/Número estilo Rádio** e **⚔️ Desafio Aberto no Ranking**! Todas exigem **1 Ticket** (`10 🪙`) de cada jogador ao começar a luta.",
      "Quer variar além da sala de 4 dígitos? Entre em **JOGAR → JOGAR ONLINE** e escolha entre **Aleatório Online**, **Sala estilo Rádio por Número**, **Desafio Aberto no Ranking**, **Código de Sala** ou **Convite em Amigos** — sempre descontando **1 Ticket** só quando os dois estiverem prontos."
    ],
    detalhados: [
      "**Os 5 Modos de Conexão Online do PVP Livre**\n" +
      "• **Prerequisito:** vença todos os 4 bots da escada linear (**Fácil → Impossível**) e tenha ao menos **1 Ticket** (`10 LâminaCoins` no lobby ou `+10` na **Missão Reciclada**).\n" +
      "• **1. Código de Sala (4 caracteres):** **CRIAR SALA** + **COPIAR CÓDIGO**, ou **ENTRAR** digitando os 4 caracteres.\n" +
      "• **2. Convite em Amigos & Chat:** clique em **CONVIDAR** no chat de um amigo.\n" +
      "• **3. 🎲 Jogar com Aleatório Online:** entra no **Matchmaking Global** e emparelha você automaticamente com outro jogador da fila.\n" +
      "• **4. 📻 Rede / Sala por Número (Estilo Rádio):** digite um número/frequência (ex.: `8472`); o próximo jogador que colocar o mesmo número entra direto na partida.\n" +
      "• **5. ⚔️ Desafio Aberto no Ranking:** publica um convite aberto na tabela do **Ranking Global** para qualquer pessoa clicar e enfrentar você!",
      "**Guia dos 5 Jeitos de Jogar Online (Tickets e Matchmaking)**\n" +
      "• **Salas privadas:** use **Código de 4 caracteres**, **Convite no Chat de Amigos** ou **📻 Sala por Número estilo Rádio** (combine o mesmo número com quem quiser).\n" +
      "• **Partidas abertas:** clique em **🎲 Jogar com Aleatório Online** para parear automaticamente na fila global ou envie um **⚔️ Desafio Aberto no Ranking** para aparecer a todos no placar.\n" +
      "• **Regras:** exige os **4 bots da escada** derrotados e **1 Ticket** (`10 🪙`) de cada participante (descontado só quando a luta inicia)."
    ]
  },
  replays_locais: {
    titulo: "Replays Locais e Envio para Tutorial",
    resumos: [
      "As gravações de partidas no **PVP Livre** são **100% locais** no seu dispositivo (via IndexedDB, com **zero upload automático**)! Para ativar, ligue **Gravação de Partidas Locais** em **CONFIGURAÇÕES → Jogo** (ou peça para mim se a interação com a interface estiver ligada). Quando ativa, aparece o botão **🎬 Replays** na barra superior ao lado de **Missões**.",
      "Com **Gravação de Partidas Locais** ativada em **Configurações → Jogo**, cada duelo é salvo só no seu navegador. Toque em **🎬 Replays** (ao lado de **Missões**) para ver quantos replays você tem, assistir com controle de velocidade (`0.5x / 1x / 2x`), apagar ou enviar voluntariamente um replay como tutorial para o Suporte.",
      "Seus **Replays** nunca saem do aparelho sem sua autorização! No gerenciador **🎬 Replays**, você lista, assiste, apaga gravações ou clica em **📤 Enviar para Tutorial do Suporte** — que abre um modal de consentimento explícito antes de enviar."
    ],
    detalhados: [
      "**Como Funcionam os Replays Locais (100% no Cliente)**\n" +
      "1. **Como ativar:** vá em **CONFIGURAÇÕES → Jogo** e ative **Gravação de Partidas Locais** (desativada por padrão, com aviso de privacidade).\n" +
      "2. **Onde assistir e contar:** o botão **🎬 Replays** aparece na barra superior ao lado de **MISSÕES** mostrando um contador com quantos replays existem salvos em **IndexedDB**.\n" +
      "3. **Player de Replay:** permite reproduzir/pausar, escolher velocidade (**0.5x, 1x, 2x**), navegar na barra de tempo, mostrar você e o rival normalmente e apagar individualmente ou limpar tudo.\n" +
      "4. **Envio Voluntário para Tutorial:** o botão **📤 Enviar Replay para Tutorial do Suporte** (no gerenciador ou pós-partida) é **estritamente manual** e pede consentimento explícito antes do envio.",
      "**Privacidade, Armazenamento e Player de Replays**\n" +
      "• **Zero envio automático:** todas as partidas gravadas ficam apenas no **IndexedDB** do seu próprio navegador/celular quando **Gravação de Partidas Locais** está ativa.\n" +
      "• **Gerenciamento:** pelo botão **🎬 Replays** no topo (ou em **CONFIGURAÇÕES → Jogo → ABRIR REPLAYS**), você vê quantos tem, assiste em `0.5x / 1x / 2x`, apaga gravações ou envia voluntariamente um replay como tutorial mediante confirmação explícita."
    ]
  },
  economia_jogo: {
    titulo: "Economia e Progressão do Jogo",
    resumos: [
      "A economia do **PVP Livre** é **100% gratuita (sem pay-to-win)**: tudo é comprado com **LâminaCoins** ganhas jogando e em missões! **Resumo:** **Bot Fácil** e kit **Guerreiro** são grátis; **Médio → Difícil → Impossível** seguem uma escada cega (compra ou aluguel **24h**); o **Bot Humano** é grátis; equipamentos da Loja têm compra barata ou aluguel **24h**; cada **Ticket Online** custa `10 🪙`; e **Missões**/**Suporte Completo** têm desbloqueio fixo único.",
      "Como funciona a economia aqui: você ganha **LâminaCoins** enfrentando Bots, Online e Missões, e gasta em:\n" +
      "• **Escada de Bots:** Fácil grátis → Médio → Difícil → Impossível (compra ou **aluguel 24h**; **Bot Humano** grátis).\n" +
      "• **Loja (`315 🪙` total):** skins, espadas e escudos baratos, também com opção de **alugar por 24h**.\n" +
      "• **Tickets Online:** `10 🪙` cada (1 por jogador/luta) ou **+10 grátis** a cada 24h na **Missão Reciclada**.\n" +
      "• **Desbloqueios únicos:** painel **Missões da Arena** e **Suporte Completo 24h** (sem aluguel).",
      "No **PVP Livre**, nada custa dinheiro real! Todas as LâminaCoins vêm de **Bots (`+4` a `+10` + bônus `+2` se `>= 70 HP`)**, **Online (`+6` vitória / `+2` derrota)** e **Missões** (`250 🪙` fixas + **10 modelos dinâmicos**). Você decide se quer testar itens/bots alugando por **24h** ou comprando em definitivo — sabendo que itens de Loja são cosméticos, sem vantagem de dano!"
    ],
    detalhados: [
      "**Economia Completa do PVP Livre (Zero Pay-to-Win)**\n" +
      "1. **Moeda Principal (`LâminaCoins`):** ganha vencendo Bots (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`**, com `+2` bônus se terminar com `>= 70 HP`, teto `10`), partidas Online (`+6` vitória / `+2` derrota) e **Missões da Arena**.\n" +
      "2. **Escada Linear Cega de Bots:** **Bot Fácil** e **Bot Humano** são **gratuitos**. **Médio → Difícil → Impossível** exigem ordem linear (só mostra o preço do próximo degrau) com **compra definitiva** ou **aluguel 24h**.\n" +
      "3. **Loja Cosmética (`315 🪙` no total):** **Personagem**, **Espada** e **Escudo** não aumentam o dano (Espada sempre `8`, Escudo `2` + bloqueio `100%`). Você pode **comprar em definitivo** ou **alugar por 24h** bem baratinho (quando vence, volta para o kit **Guerreiro**).\n" +
      "4. **Tickets Online:** cada partida Online consome **1 Ticket** (`10 🪙` cada no lobby Online, ou **+10 Tickets** a cada 24h vencendo 1 Online na **Missão Reciclada**).\n" +
      "5. **Desbloqueios Fixos Únicos:** **PvP Online** libera gratuitamente ao derrotar todos os 4 bots da escada; **Missões da Arena** e **Suporte Completo 24h** têm compra única permanente com LâminaCoins (sem aluguel).",
      "**Resumo Prático da Economia e Onde Investir Suas LâminaCoins**\n" +
      "• **Como ganhar moedas:** enfrente Bots (`+4` a `+10` + bônus de vida `>= 70`), vença partidas Online (`+6`), avance nas **Missões da Arena** (fixas + dinâmicas) ou pegue prêmios do pódio no **Ranking Global**.\n" +
      "• **Aluguel 24h vs. Compra Definitiva:** dá para alugar tanto itens da Loja quanto o próximo Bot da escada por **24 horas (UTC)** antes de investir na compra permanente. **Missões** e **Suporte Completo** são compras únicas.\n" +
      "• **Equilíbrio justo:** nenhum item pago aumenta dano ou vida (`Espada = 8`, `Escudo = 2`), e o **Bot Humano** + **Bot Fácil** são sempre gratuitos."
    ]
  },
  guia_iniciantes: {
    titulo: "Guia Para Iniciantes (Por Onde Começar)",
    resumos: [
      "Fica tranquilo, é super simples! Comece assim no **PVP Livre**:\n" +
      "1. **Entenda a luta:** você e o rival têm **100 HP**. Use `A`/`D` (andar), `ESPAÇO` (pular), clique/`J` (atacar) e `Q` (trocar **Espada `8` de dano** ↔ **Escudo `100%` bloqueio**).\n" +
      "2. **Comece no Bot Fácil:** em **JOGAR → JOGAR COM O ROBÔ**, o **Fácil** e o **Bot Humano** já são grátis! Jogue para treinar e juntar **LâminaCoins**.\n" +
      "3. **Suba a escada:** use suas moedas para comprar (ou alugar por 24h) **Médio → Difícil → Impossível**.\n" +
      "4. **Libere o Online:** ao vencer todos os 4 bots da escada, o **PvP Online** (com **Tickets** de `10 🪙`) abre automaticamente!\n" +
      "5. **Personalize e evolua:** teste itens na **Loja** e desbloqueie as **Missões da Arena** para farmar muito mais rápido!",
      "Sem confusão! O **PVP Livre** funciona em um ciclo direto:\n" +
      "• **1º passo — Aprenda os controles:** ande (`A`/`D` ou `◀`/`▶`), pule (`ESPAÇO` ou `▲`), ataque (clique/`J` ou `⚔️`) e use `Q`/`🔄` para alternar **Espada (dano 8)** e **Escudo (bloqueia 100% do dano)**.\n" +
      "• **2º passo — Jogue contra o Bot Fácil (grátis):** cada vitória dá **LâminaCoins**.\n" +
      "• **3º passo — Avance na escada:** compre ou alugue 24h os bots **Médio → Difícil → Impossível** e derrote cada um para liberar o **Modo Online**.\n" +
      "• **4º passo — Loja e Missões:** compre ou alugue visuais na **Loja** (tudo cosmético!) e desbloqueie **Missões da Arena** para ganhar moedas e **Tickets** mais rápido.",
      "Explicando do zero de forma bem clara: no **PVP Livre** você duela 1v1 em uma arena 2D até zerar os **100 HP** do oponente. Todo mundo começa com o mesmo dano (**Espada `8`**, **Escudo `2` + bloqueio total**). Jogue contra o **Bot Fácil** (grátis) para juntar **LâminaCoins**, suba a escada (**Médio, Difícil e Impossível**) para desbloquear o **PvP Online**, e use a **Loja**, **Missões** e este **Suporte 24h** para tirar dúvidas ou até pedir ações na sua interface!"
    ],
    detalhados: [
      "**Explicação Passo a Passo Para Entender o PVP Livre do Zero**\n\n" +
      "• **O que é o jogo?** Um duelo 2D de Espada e Escudo (cada um com **100 HP**). Todo item da loja é visual — ninguém compra dano maior com dinheiro real.\n" +
      "• **Como lutar (PC / Celular):** no PC use `A`/`D` para andar, `ESPAÇO` para pular, clique/`J` para atacar e `Q` para trocar entre **Espada** (`8` de dano) e **Escudo** (`2` de dano + **proteção total** contra ataques). No celular há botões táteis `◀`/`▶`, `▲`, `🔄` e `⚔️`.\n" +
      "• **Progressão recomendada:**\n" +
      "  1. Entre em **JOGAR → JOGAR COM O ROBÔ → Fácil** (grátis) e vença algumas lutas para ganhar suas primeiras **LâminaCoins**.\n" +
      "  2. Desbloqueie ou alugue por 24h **Médio → Difícil → Impossível** em ordem.\n" +
      "  3. Derrote todos os 4 bots da escada ao menos 1 vez para liberar o **PvP Online** (que usa **1 Ticket = 10 LâminaCoins**).\n" +
      "  4. Desbloqueie as **Missões da Arena** e confira o **Ranking Global**, **Amigos** e **Replays Locais**!",
      "**Roteiro Simples Para Quem Acabou de Entrar no PVP Livre**\n" +
      "1. **Objetivo:** vencer o duelo zerando os **100 HP** do oponente (`A`/`D`, `ESPAÇO`, clique/`J`, `Q` para Espada/Escudo).\n" +
      "2. **Treino lucrativo:** o **Bot Fácil** e o **Bot Humano** são grátis — comece por eles para juntar **LâminaCoins**.\n" +
      "3. **Escada de Bots & Online:** avance por **Médio → Difícil → Impossível** (comprando ou alugando 24h). Ao vencer os 4, o **Modo Online** (5 modos de conexão usando Tickets de `10 🪙`) abre para sua conta.\n" +
      "4. **Extras:** personalize na **Loja**, desbloqueie **Missões da Arena**, ative **Replays Locais** se quiser gravar suas lutas e conte com este **Suporte 24h**!"
    ]
  },
  maestria_patentes: {
    titulo: "Patentes de Maestria Individual",
    resumos: [
      "As **Patentes de Maestria Individual** ficam no botão **PATENTES** no topo do menu e são **100% isoladas do Ranking Global**! São **5 patentes piramidais (15 degraus)**: **Recruta** (`R1–R5`), **Soldado** (`S1–S4`), **Veterano** (`V1–V3`), **Campeão** (`C1–C2`) e **Soberano** (`SB`).",
      "No botão **PATENTES** você sobe **15 degraus sequenciais** (sem pular nível): meta inicial de **`100` pts**, vitória **`+25`**, derrota com luta real **`+10`**, bônus de combate **`+5` a `+15`** (teto **`+40`/partida**), transbordo automático (`115 → R2 + 15 pts`) e **Histórico Mensal** (`YYYY-MM`) com reset parcial de **`-5` subníveis**."
    ],
    detalhados: [
      "**Patentes de Maestria Individual (Isoladas do Ranking Global)**\n" +
      "• **Escada piramidal (15 degraus obrigatórios em ordem):** **Recruta** (`I–V`), **Soldado** (`I–IV`), **Veterano** (`I–III`), **Campeão** (`I–II`) e **Soberano** (`SB`).\n" +
      "• **Pontuação por partida:** base inicial **`100` pts** (`R1 → R2`), vitória (bot ou online) **`+25`**, derrota com luta real **`+10`**, bônus por dano/tempo **`+5` a `+15`**, **teto máximo `+40` pts/partida**.\n" +
      "• **Transbordo e anti-farm:** sobras passam para o próximo subnível (`115 → +15` no próximo); partidas curtas (`< 8s`), inatividade ou zero dano dão **`0` pts**.\n" +
      "• **Visualizações e Histórico:** botões **Anterior/Próximo** para inspecionar escudos, alternância **Pirâmide / Régua**, submenu **Onde estou** e aba **Histórico de Temporadas (`YYYY-MM`)** com registro do pico, pontos obtidos e reset parcial de **`-5` subníveis** (sem zerar o histórico)."
    ]
  },
  privacidade_inspecao: {
    titulo: "Privacidade e Inspeção no Ranking",
    resumos: [
      "Em **CONFIGURAÇÕES → Privacidade** você controla o que terceiros veem: botão **Tudo privado**, **9 controles individuais** (patente, histórico mensal, ranking, LâminaCoins, partidas, online, bots por dificuldade, amigos e métricas extras) e **Ocultar para amigos dos amigos** (validado direto no Supabase).",
      "No **Ranking Global**, clique em um jogador para abrir **Ver detalhes sobre este jogador** — campos privados mostram **Privado/cadeado** sem vazar números reais! Também dá para usar **Tampar específico** ou **Tampar tudo** localmente."
    ],
    detalhados: [
      "**Privacidade da Conta e Inspeção no Ranking**\n" +
      "• **Configurações → Privacidade:**\n" +
      "  - **Tudo privado:** oculta todos os blocos de terceiros mantendo apenas o mínimo da linha do ranking.\n" +
      "  - **9 controles individuais:** patente atual, histórico mensal, posição/pontos do ranking, saldo de LâminaCoins, totais, online, vitórias/derrotas por dificuldade de bot, total de amigos e métricas extras (sequência máx., dano, tempo e taxa).\n" +
      "  - **Ocultar para amigos dos amigos:** impede que sua conta apareça na lista de amigos visível para terceiros através de um amigo em comum (aplicado no frontend e na RPC do Supabase).\n" +
      "• **Modal \"Ver detalhes sobre este jogador\":** consulta o perfil público permitido (campos ocultos aparecem com cadeado e **nunca** vazam números no payload). Há também **Tampar específico** (esconde emote/detalhe de um jogador) e **Tampar tudo** (oculta todos localmente)."
    ]
  },
  emotes_pos_luta: {
    titulo: "Emotes Automáticos Pós-Luta",
    resumos: [
      "A aba **EMOTES** da **Loja** traz **3 emotes 100% cosméticos**: **Emote do Guerreiro**, **Emote do Mago** e **Emote do Robô / Cyber**. O emote equipado dispara **automaticamente** na tela de vitória (contra bots e online via PieSocket) com janela anti-skip!",
      "Você pode comprar e equipar seu emote de provocação (**Guerreiro**, **Mago** ou **Robô/Cyber**) na Loja — ele é exibido automaticamente ao vencer, aparece nos detalhes do **Ranking** e pode ser ocultado com **Tampar específico** ou **Tampar tudo**."
    ],
    detalhados: [
      "**Emotes de Provocação (Farpa) Pós-Luta**\n" +
      "• **Catálogo inicial (100% cosmético):** **Emote do Guerreiro**, **Emote do Mago** e **Emote do Robô / Cyber** (sem impacto em dano, alcance, velocidade ou hitboxes e compatíveis com a trava `< 16`).\n" +
      "• **Gatilho automático:** assim que o golpe final conclui, o vencedor executa automaticamente o emote equipado (tanto contra **bots** quanto no **online** via pacote `fim_emote` validado por whitelist e cooldown anti-spam no PieSocket).\n" +
      "• **Anti-skip e Ranking:** há uma janela curta antes de liberar o botão **Pular**, e o emote equipado também aparece ao inspecionar jogadores no **Ranking** (com controles **Tampar específico** e **Tampar tudo**)."
    ]
  }
};

// =========================================================================
// 2. RESPOSTAS VARIÁVEIS (BOAS-VINDAS, RELÓGIO, NOME, FALLBACK E LIMITES)
// =========================================================================
const RESPOSTAS_VARIAVEIS = {
  boas_vindas: [
    "{saudacao}! Sou o seu assistente focado no jogo **PVP Livre**. Ainda estou desenvolvendo minhas habilidades, mas já consigo responder muitas coisas — com alguns errinhos, é claro! Pode mandar que vou dar o meu melhor!",
    "{saudacao}! Eu sou o assistente focado no **PVP Livre**. Ainda estou evoluindo e aprendendo cada vez mais, então pode escapar um errinho aqui ou ali, mas já sei responder bastante coisa. Pode mandar sua pergunta que vou dar o meu melhor!",
    "{saudacao}! Sou o seu assistente do **PVP Livre**. Ainda estou aprimorando minhas habilidades — com alguns errinhos no caminho, é claro —, mas já dou conta de muita coisa por aqui. Pode mandar que vou fazer o meu melhor!",
    "{saudacao}! Sou o assistente focado no jogo **PVP Livre**. Ainda estou em desenvolvimento, então às vezes posso dar uma escorregadinha, mas já consigo te ajudar em bastante assunto. Manda aí que vou dar o meu melhor!",
    "{saudacao}! Eu sou o assistente do **PVP Livre**. Ainda estou treinando minhas habilidades e, claro, posso cometer alguns errinhos, mas já consigo responder várias dúvidas. Pode mandar que vou dar o meu melhor!"
  ],
  filtro_desrespeito: [
    "Não posso continuar esta conversa! Por favor, verifique seu jeito de ser respeitoso e suas intenções.",
    "Não posso continuar esta conversa com essa postura! Por favor, verifique seu jeito de ser respeitoso e suas intenções.",
    "Não posso continuar esta conversa sem respeito! Por favor, verifique seu jeito de ser respeitoso e suas intenções antes de enviar novas mensagens."
  ],
  desculpa_usuario: [
    "Tudo bem{nome_virgula}, desculpas aceitas! Vamos manter o respeito por aqui. Em que posso te ajudar sobre o **PVP Livre** agora?",
    "Sem problemas{nome_virgula}! Fico feliz em retomar a conversa de forma respeitosa. O que você deseja saber sobre o **PVP Livre**?",
    "Tranquilo{nome_virgula}, tá tudo certo! Seguimos por aqui. Qual dúvida você tem sobre o **PVP Livre**?"
  ],
  quem_e_voce: [
    "Sou um assistente básico do jogo **PVP Livre** com o objetivo de te ensinar o que sei sobre ele! O que deseja saber{nome_virgula}?",
    "Eu sou o assistente do **PVP Livre (Arena de Duelo 2D)**, feito com o objetivo de te ajudar no jogo — ainda estou evoluindo minhas habilidades e não sou 100% atualizado, mas já sei responder bastante coisa e até fazer contas! O que você quer saber primeiro?",
    "Sou o assistente virtual do **PVP Livre**! Estou aqui para te ajudar e te ensinar o básico sobre como o jogo funciona. Sobre qual parte do **PVP Livre** você deseja saber agora?"
  ],
  reacao_positiva_com_contexto: [
    "Que bom que gostou do que vimos sobre **{contexto}**{nome_virgula}! Sempre gosto de ajudar os outros. Se quiser saber mais sobre nossa equipe ou sobre o jogo, é só chamar!",
    "Fico feliz que tenha curtido as informações sobre **{contexto}**{nome_virgula}! Sempre gosto de ajudar quem passa por aqui. Se quiser saber mais sobre nossa equipe ou explorar outro detalhe do **PVP Livre**, é só chamar!",
    "Que massa que você gostou{nome_virgula}! Sempre gosto de ajudar os jogadores por aqui. Se quiser aprofundar em **{contexto}**, perguntar outra coisa do jogo ou saber mais sobre nossa equipe, é só chamar!"
  ],
  reacao_positiva_geral: [
    "Que bom que gostou{nome_virgula}! Sempre gosto de ajudar os outros. Se quiser saber mais sobre nossa equipe ou sobre o **PVP Livre**, é só chamar!",
    "Fico feliz que tenha curtido{nome_virgula}! Sempre gosto de ajudar quem passa por aqui. Se quiser saber mais sobre nossa equipe ou tirar qualquer dúvida do jogo, é só chamar!",
    "Show{nome_virgula}! Fico contente em ajudar. Qualquer outra dúvida sobre o **PVP Livre** ou alguma conta, é só mandar!"
  ],
  saudacao_certa: [
    "{saudacao}{nome_virgula}! Sou o assistente focado no **PVP Livre**. Ainda estou desenvolvendo minhas habilidades, mas pode mandar sua dúvida que vou dar o meu melhor!",
    "{saudacao}{nome_virgula}! Tudo certo por aqui? Sou o assistente do **PVP Livre** — pode mandar sua pergunta sobre o jogo ou alguma conta que vou fazer o meu melhor!",
    "{saudacao}{nome_virgula}! Bem-vindo ao suporte do **PVP Livre**. Manda aí o que você quer saber sobre o jogo!"
  ],
  saudacao_corrigida: [
    "Haha, aqui no relógio do seu aparelho já é **{periodo_atual}** ({hora_str}), então **{saudacao_certa}**{nome_virgula}! Sou o assistente do **PVP Livre** — pode mandar sua dúvida que vou dar o meu melhor!",
    "Olhei no relógio do dispositivo e já são **{hora_str}**, então **{saudacao_certa}**{nome_virgula}! 😄 Em que posso te ajudar no **PVP Livre** agora?",
    "Pelo horário do seu dispositivo ({hora_str}), o certo é **{saudacao_certa}**{nome_virgula}! Mas tranquilo — manda aí sua dúvida sobre o **PVP Livre** que eu te ajudo!"
  ],
  agradecimento: [
    "Por nada{nome_virgula}! Sempre gosto de ajudar os outros. Se quiser saber mais sobre o **PVP Livre** ou sobre nossa equipe, é só chamar!",
    "Disponha{nome_virgula}! Fico sempre por aqui para ajudar. Se surgir qualquer outra dúvida sobre o **PVP Livre**, pode mandar!",
    "Tamo junto{nome_virgula}! Qualquer coisa sobre o **PVP Livre**, é só chamar."
  ],
  perguntar_nome_extra: [
    "\n\n*(A propósito, qual é o seu nome para eu te chamar pelo nome aqui?)*",
    "\n\n*(Aliás, como você se chama? Assim já respondo usando o seu nome!)*",
    "\n\n*(Antes de continuar: qual é o seu nome? Gosto de saber com quem estou conversando!)*"
  ],
  nome_registrado: [
    "Prazer em te conhecer, **{nome}**! Já guardei seu nome aqui na memória desta conversa. Pode mandar sua dúvida sobre o **PVP Livre**!",
    "Boa, **{nome}**! Agora sim fica mais pessoal. Em que posso te ajudar no **PVP Livre** agora?",
    "Anotado, **{nome}**! Vou te chamar assim por aqui. Qual é a sua próxima pergunta sobre o jogo?"
  ],
  madrugada_aviso: [
    "\n\n🌙 *Psst: já passa das {hora_str} da madrugada por aí — depois dessa, é melhor você ir dormir e descansar para amanhã!*",
    "\n\n😴 *Dica de amigo: pelo relógio já são {hora_str} da madrugada. Dá uma pausa e vai dormir logo mais!*",
    "\n\n🛌 *Olhando o relógio ({hora_str}), já tá bem tarde na madrugada! Não esquece de ir dormir para recarregar as energias.*"
  ],
  fallback_natural_com_termo: [
    "O jogo não possui esse **{termo}** — pelo menos não que eu saiba, não sou 100% atualizado!",
    "Pelo que eu sei, o **PVP Livre** não possui esse **{termo}** (ou ainda não chegou na minha base, já que não sou 100% atualizado!).",
    "Hmm, acho que o jogo não possui esse **{termo}** — pelo menos não que eu saiba, ainda estou aprendendo e não sou 100% atualizado!",
    "Não encontrei nada sobre esse **{termo}** por aqui. O jogo provavelmente não possui isso — pelo menos não que eu saiba, não sou 100% atualizado!"
  ],
  fallback_natural_geral: [
    "Ainda não encontrei uma resposta exata para isso na minha base! Tenta reformular ou me pergunte sobre **modos de jogo (Online/Bots)**, **economia**, **estratégias de combate**, **golpes finais**, **loja**, **missões**, **replays** ou **sua conta**.",
    "Essa eu ainda não tenho mapeada certinho — ainda estou aprendendo! Pode me perguntar sobre **controles**, **estratégias**, **Bot Humano**, **modos Online**, **economia**, **replays**, **loja** ou pedir algo pela **interface**.",
    "Não reconheci esse pedido exato ainda, mas consigo te ajudar com **todos os modos do PVP Livre**, **preços e contas**, **regras de combate/golpe final**, **replays locais** e **ações na sua conta**!"
  ],
  limite_jogar: [
    "Sou apenas um modelo focado em te ajudar por texto{nome_virgula}. Não posso interagir com sua conta, ativar funções para você ou jogar com você através do multiplayer — mas posso te explicar como criar ou entrar em uma sala online!",
    "Eu sou apenas um assistente de texto{nome_virgula}, então não consigo entrar em partidas nem jogar com você no multiplayer. Se quiser jogar agora, você pode enfrentar o **Robô** (**Fácil**, **Médio**, **Difícil** ou **Impossível**) ou criar uma sala em **JOGAR ONLINE** e compartilhar o código de **4 caracteres**."
  ],
  limite_config: [
    "Por segurança, não modifico configurações diretamente por código. Porém, com o **Suporte Completo** e a opção **\"Permitir que a IA interaja com minha conta\"** ativada em **Configurações → Jogo**, posso navegar até **CONFIGURAÇÕES** (**Gráficos**, **Controles**, **Áudio** ou **Jogo**) e ajustar opções permitidas na interface após sua autorização.",
    "Não tenho acesso oculto para mudar configurações sem sua autorização. Me diga qual opção você quer ajustar (ou ative **\"Permitir que a IA interaja com minha conta\"** em **Configurações → Jogo** para que eu faça pela interface com sua permissão)."
  ],
  limite_conta: [
    "Não posso executar ações proibidas ou alterar saldos, códigos e credenciais diretamente na sua conta. Porém, com o **Suporte Completo** e a opção **\"Permitir que a IA interaja com minha conta\"** ativada em **Configurações → Jogo**, posso abrir menus como **CONTA**, **RANKINGS**, **AMIGOS**, **LOJA** e **CONFIGURAÇÕES** pela interface real mediante sua permissão granular.",
    "Não consigo resgatar códigos, apagar dados ou alterar saldo no seu lugar. Para ações visíveis de leitura e ajustes na interface, ative **\"Permitir que a IA interaja com minha conta\"** em **Configurações → Jogo** (no **Suporte Completo**) e me peça o que deseja consultar."
  ],
  limite_acesso: [
    "Sou apenas um modelo focado em te ajudar por texto. Não posso interagir com sua conta, ativar funções para você ou jogar com você através do multiplayer — meu papel é te ensinar o básico sobre o **PVP Livre** usando a documentação oficial.",
    "Atuo exclusivamente por texto e não tenho acesso direto ao seu jogo, às salas multiplayer nem à sua conta. Mas posso te explicar cada menu, modo e comando do **PVP Livre**!"
  ]
};

// =========================================================================
// 3. TÓPICOS QUE AINDA NÃO FORAM DEFINIDOS NA DOCUMENTAÇÃO
// =========================================================================
const INDEFINIDOS = {
  indef_economia_extra: {
    titulo: "Ainda não definido",
    respostas: [
      "Já temos os preços da loja (**315 LâminaCoins**), o **Ticket Online** (**10 LâminaCoins**), as **7 Missões permanentes (`250` LâminaCoins)**, a **Missão Reciclada (`+10 Tickets` / 24h)** e os ganhos base dos bots (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`**, com `+2` por vitória `>= 70 HP`, teto `10`). Só vale lembrar que os itens da loja são cosméticos/combináveis sem alterar atributos de dano."
    ]
  },
  indef_operador: {
    titulo: "Ainda não definido",
    respostas: [
      "A documentação lista os itens exclusivos de operador (**Minecraft Azul**, **Espada de Diamante**, **Escudo Azul**) e o **Selo de operador ✓ no nome**, mas ainda **não define** os critérios públicos para se tornar operador."
    ]
  },
  indef_regras: {
    titulo: "Regras Gerais e Limites de Tempo",
    respostas: [
      "Cada personagem começa com **100 HP** (Espada: **8** básico, **14** forte e **16** choque aéreo; Escudo: **0** de dano, apenas defensivo com bloqueio `100%` frontal e vulnerável por trás), há **Replays Locais**, **Golpes Finais (`-999`)**, **Revanche** e **5 jeitos de jogar Online** (Código 4 caracteres, Amigos, **Matchmaking Aleatório Global**, **Sala estilo Rádio por Número** e **Desafio Aberto no Ranking**). Apenas **tempo limite fixo por partida** não é imposto na arena!",
      "As partidas do **PVP Livre** não possuem cronômetro de derrota por tempo (vencem quando o HP zera com o **Golpe Final**), e o Online já conta com **Matchmaking Aleatório Global**, **Sala por Número (Rádio)**, **Desafio no Ranking**, **Código de 4 dígitos** e **Convite de Amigos**."
    ]
  },
  indef_codigos: {
    titulo: "Ainda não definido",
    respostas: [
      "Ainda **não há lista de códigos promocionais ativos**, validade ou limite de resgates cadastrados nesta base — apenas o funcionamento da tela **RESGATE DE CÓDIGO** e do comando `<off`."
    ]
  },
  indef_conta_senha: {
    titulo: "Conta, Senha e E-mail",
    respostas: [
      "Já temos **alterar foto**, **mudar nick**, **restaurar dados** e recuperação em **Esqueci minha senha** na aba **CONTA & NUVEM** (além de login com Google ou e-mail/senha). Apenas **troca de e-mail cadastrado** ou **exclusão definitiva de conta na nuvem** ainda não possuem botão dedicado na interface."
    ]
  },
  indef_instalacao: {
    titulo: "Ainda não definido",
    respostas: [
      "O jogo roda no navegador (PC, Android e iOS) e possui suporte a **PWA instalável** pela tela de entrada ou menu do navegador (*Adicionar à Tela de Início* no iOS / *Instalar App* no Android/PC), mas ainda não listamos requisitos mínimos formais de hardware."
    ]
  },
  indef_chat_extras: {
    titulo: "Chat, Amigos e Moderação",
    respostas: [
      "O chat entre amigos aceita **somente texto simples até 300 caracteres** sem links e já possui botão **🚩 Denunciar** (anexando contexto automático no Supabase) — apenas um **limite numérico máximo de amigos** ou **bloqueio individual silencioso** ainda não foram definidos na documentação."
    ]
  }
};
