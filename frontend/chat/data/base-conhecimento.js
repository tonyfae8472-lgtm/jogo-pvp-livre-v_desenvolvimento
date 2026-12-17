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
      "• **Combate, Bots e Missões:** calcula dano da **Espada (8)** e **Escudo (2)**, recompensas base dos bots (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`** + bônus de `+2` com vida `>= 70`, teto `10`), soma das **7 Missões permanentes (`250` LâminaCoins)** e recompensa da **Missão Reciclada (`+10` Tickets)**."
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
      "O criador do **PVP Livre** se chama **Tony**, que sempre foi fascinado por jogos e programação! O projeto começou em **2025** só para se divertir com os amigos e vem crescendo cada vez mais.",
      "Quem criou o **PVP Livre** foi **Tony**, um apaixonado por jogos e programação. O jogo começou em **2025** para jogar com os amigos e hoje parece que vai se tornar algo grande!"
    ],
    detalhados: [
      "**Quem Criou o PVP Livre**\n" +
      "• **Criador:** **Tony**, que sempre foi fascinado por jogos e programação.\n" +
      "• **Como começou:** o jogo começou a ser criado em **2025** com a ideia de apenas se divertir com os amigos, mas foi crescendo tanto que hoje parece que vai se tornar algo grande!"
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
      "**Sim!** Para desativar o sangue, abra **CONFIGURAÇÕES** → aba **Gráficos** → seção **Efeitos** e desligue **Sangue e ragdoll** e/ou **Gore (membros decepados)**. Para menores de **16 anos**, ambos ficam travados e desativados automaticamente!",
      "Dá sim! Vá em **CONFIGURAÇÕES → Gráficos → Efeitos** e desligue **Sangue e ragdoll** e **Gore (membros decepados)** (jogadores menores de **16 anos** têm essa proteção travada como desligada)."
    ],
    detalhados: [
      "**Como Desativar Sangue e Gore**\n" +
      "1. Abra **CONFIGURAÇÕES** no menu principal.\n" +
      "2. Entre na aba **Gráficos** e role até **Efeitos**.\n" +
      "3. Desligue **Sangue e ragdoll** e/ou **Gore (membros decepados)**.\n" +
      "• **Trava Parental (`< 16` anos):** contas com idade informada menor que **16 anos** mantêm **Sangue** e **Gore** desligados e bloqueados por segurança."
    ]
  },
  resumo_jogo: {
    titulo: "Resumo do Jogo",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um jogo **gratuito** criado por **Tony** desde **2025**, adaptado para **PC e celular** (navegador ou PWA instalável). Enfrente o **Robô** offline (**Fácil**, **Médio**, **Difícil**, **Impossível**) ou jogue **Online** usando **Tickets** (`1` por partida, `10` LâminaCoins cada ou `+10` na **Missão Reciclada** de **24h**), com **Espada** (`8`), **Escudo** (`2` + proteção total), **Loja** (`315` moedas), **7 Missões + Reciclada**, **Ranking Global**, **Amigos & Chat**, **Suporte 24h por IA**, **Conta & Nuvem** (Google/e-mail) e tela final de **10s** com botão **Pular** após 3s.",
      "Em resumo, **PVP Livre** é uma arena de combate 2D gratuita para PC e celular criada por **Tony**. Tem **Robô** offline (4 níveis), **Multiplayer Online** (salas de 4 caracteres com sistema de **Tickets**), **Loja** combinável (`315` LâminaCoins), **7 Missões permanentes + Missão Reciclada (24h, +10 Tickets)**, **Ranking Global**, **Amigos & Chat**, **Conta & Nuvem** (Google/e-mail + *Esqueci minha senha*), **Suporte 24h** (`10.000` tokens/dia) e **Resgate de Código**."
    ],
    detalhados: [
      "**Resumo Completo — PVP Livre (Arena de Duelo 2D)**\n" +
      "• **Origem e Acesso:** criado por **Tony** desde **2025**, gratuito, adaptado para **PC e celular** (navegador ou PWA instalável), sem login obrigatório para jogar offline.\n" +
      "• **Combate:** `A`/`D` andam, `ESPAÇO` pula, mouse/`J` ataca, `Q` troca espada/escudo, `ESC` pausa (no celular há controles touch `◀`/`▶`, `▲`, `🔄`, toque na arena/`⚔️` e editor de layout). **Espada = 8 de dano**; **Escudo = 2 de dano** e bloqueio total equipado.\n" +
      "• **Modos e Tickets:** **Jogar com o Robô** (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`**) e **Jogar Online** (código de **4 caracteres**; **cada jogador usa 1 Ticket**, que custa **10 LâminaCoins** e só é descontado quando a partida começa).\n" +
      "• **Missões, Loja e Suporte 24h:** **Loja** (**315 LâminaCoins**), **7 Missões** (`+250` moedas) + **Missão Reciclada** (vencer 1 Online = **+10 Tickets**, restaura em **24h**), **Ranking Global**, **Amigos & Chat**, **Conta & Nuvem** (Google, e-mail/senha, *Esqueci minha senha*), **Suporte 24h** (`10.000`/dia, `100.000`/semana), tela final de **10s** (**Pular** após 3s) e **Resgate de Código**."
    ]
  },
  detalhado_jogo: {
    titulo: "Descrição Detalhada",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um jogo gratuito para PC e celular criado por Tony desde 2025 com arena 2D de Espada e Escudo, 4 bots offline, Online por código de 4 caracteres com sistema de Tickets (10 LâminaCoins / Missão Reciclada de 24h), Loja combinável (315 LâminaCoins), 7 Missões, Ranking Global, Amigos & Chat, Conta & Nuvem (Google/e-mail/Esqueci senha), Suporte 24h e tela final de 10s com botão Pular após 3s."
    ],
    detalhados: [
      "**Guia Detalhado — PVP Livre (Arena de Duelo 2D)**\n\n" +
      "1. **Origem e Acesso:** criado por **Tony** desde **2025**. É **gratuito**, adaptado para **PC e celular** (retrato, paisagem, tela cheia e controles touch editáveis) e **não exige login completo** offline.\n" +
      "2. **Aba Inicial e Arena:** menu com arena desfocada, visor de **LâminaCoin + 🎟️ Tickets** no topo esquerdo, botão **💬 Suporte 24h** logo abaixo (`10.000` tokens/dia e `100.000`/semana) e **MISSÕES** no topo direito. Na arena: **100 HP** por lutador, climas dinâmicos, botão de pausa (`||`) e tela final de **10s** (3s bloqueados contra clique acidental + botão **Pular**).\n" +
      "3. **Combate e Modos:** `A`/`D`, `ESPAÇO`, mouse/`J`, `Q` e `ESC` (ou touch no celular). **Espada = 8**; **Escudo = 2** sem dano equipado. Jogue contra o **Robô** (**Fácil `+4`**, **Médio `+6`**, **Difícil `+8`**, **Impossível `+10`**) ou **Online** com código de **4 caracteres** (**1 Ticket** por jogador, descontado somente ao iniciar).\n" +
      "4. **Loja e Missões:** combine **Personagem**, **Espada** e **Escudo** (**315 LâminaCoins** no total). As **7 Missões permanentes** dão **250 LâminaCoins** e a **Missão Reciclada (Vitória Online)** dá **+10 Tickets** com recarga individual de **24 horas**.\n" +
      "5. **Conta, Ranking e Social:** **CONTA & NUVEM** (login Google ou e-mail/senha, *Esqueci minha senha*, verificação de idade `<16`, foto e backup automático no Supabase), **RANKING GLOBAL** (7 requisitos subindo juntos) e **AMIGOS & CHAT** (`@identificador`, convite de sala com checagem de Ticket e texto simples até 300 caracteres).\n" +
      "6. **Configurações e Códigos:** abas **Gráficos**, **Controles** (inclui editor touch no celular), **Áudio** e **Jogo**. **RESGATE DE CÓDIGO** aceita `<off` no final para remover."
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
      "Na luta, a arena é um campo **2D lateral** com céu, clima no topo, grama, duas árvores e muros de tijolo. No topo ficam as **barras de vida** (**100 HP**), botão de **Pausa (`||`)** e **Tela Cheia**. Ao final, a tela de **Vitória/Derrota** dura **10 segundos** (3s bloqueados contra clique acidental + botão **Pular** após 3s).",
      "A batalha acontece em arena 2D horizontal com barras de HP no topo, pausa e tela cheia, controles touch no celular, contador de FPS e **tela final de 10 segundos** (com 3s iniciais bloqueados e botão **Pular** entre o 3º e o 10º segundo)."
    ],
    detalhados: [
      "**Como é a Arena durante e ao Fim da Partida**\n" +
      "• **Cenário:** chão de grama, céu com sol, nuvens, montanhas, duas árvores, **muros de tijolo** e clima dinâmico anunciado no início.\n" +
      "• **HUD superior:** barras de vida (**100 HP** cada), slots de **Espada** e **Escudo**, botão de **Pausa (`||`)** no centro e botão **Tela Cheia**.\n" +
      "• **Tela Final (Vitória/Derrota):** dura **10 segundos** no total em todos os modos — nos **3 primeiros segundos**, cliques/teclas são ignorados para evitar fechar sem querer; entre **3s e 10s**, aparece o botão **Pular** no canto com contagem regressiva."
    ]
  },
  modo_online: {
    titulo: "Jogar Online (Multiplayer)",
    resumos: [
      "Em **JOGAR → JOGAR ONLINE**, cada partida custa **1 Ticket** de **ambos os jogadores** (`1 Ticket = 10 LâminaCoins`, comprável no próprio lobby ou ganho na **Missão Reciclada**). Um clica em **CRIAR SALA** (código de **4 caracteres**) e o outro entra com o código — os Tickets só são descontados quando a partida realmente começa!",
      "O multiplayer funciona em **JOGAR → JOGAR ONLINE** por código de **4 caracteres** e usa **Tickets**: os dois jogadores precisam ter pelo menos **1 Ticket** para iniciar (cancelar antes ou cair antes de começar não gasta Ticket)."
    ],
    detalhados: [
      "**Jogar Online (Multiplayer) e Regra de Tickets**\n" +
      "Acesse **JOGAR** → **JOGAR ONLINE**:\n" +
      "• **Exigência de Ticket:** cada partida Online custa **1 Ticket** (`10 LâminaCoins` cada) e **ambos os jogadores** da sala precisam ter pelo menos **1 Ticket**.\n" +
      "• **Desconto seguro:** o sistema valida seus Tickets ao criar, entrar ou aceitar convite (avisando quantas LâminaCoins faltam se estiver zerado), e só desconta **1 Ticket de cada jogador** quando os dois estão prontos e a partida realmente começa. Se cancelar ou cair antes, ninguém perde Ticket.\n" +
      "• **CRIAR SALA / ENTRAR COM UM CÓDIGO:** gera sala de **4 caracteres** com **COPIAR CÓDIGO**, ou digite os 4 caracteres e clique em **CONECTAR** *(ou use **CONVIDAR** no chat de amigos)*."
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
      "• **Dica:** evite o canto da arena e use bem o **Escudo** (`Q`), pois equipado você não leva dano.\n" +
      "• **Missões e Ranking:** **Desafio Impossível** (1 vitória, `+60`), **Escada Gradual** (`+45`) e **Bot 4** do **Ranking Global**."
    ]
  },
  combate_controles: {
    titulo: "Como Jogar e Combate",
    resumos: [
      "Cada lutador começa com **100 HP**. No **PC**: `A`/`D` andam, `ESPAÇO` pula, mouse ou `J` ataca, `Q` troca espada/escudo e `ESC` pausa. No **Celular**: botões `◀`/`▶`, `▲`, `🔄` e toque na arena ou `⚔️`. **Espada:** 8 de dano. **Escudo:** 2 de dano e proteção total equipado.",
      "Na arena (**100 HP**): no PC use `A`/`D`, `ESPAÇO`, clique/`J`, `Q` e `ESC`; no celular use `◀`/`▶`, `▲`, `🔄` e toque na tela/`⚔️`. **Espada = 8**, **Escudo = 2** com bloqueio total."
    ],
    detalhados: [
      "**Como Jogar e Combate (PC e Celular)**\n" +
      "• **Vida:** cada jogador tem **100 HP**.\n" +
      "• **No PC:** **Andar** (`A` e `D`) | **Pular** (`ESPAÇO`) | **Atacar** (mouse ou `J`) | **Trocar arma** (`Q`) | **Pausar** (`ESC`).\n" +
      "• **No Celular (Touch):** D-pad deslizante `◀` e `▶`, pulo `▲`, troca `🔄`, e toque em qualquer área da arena (ou no botão `⚔️`) para atacar.\n" +
      "• **Dano e Defesa:** **Espada** causa **8 de dano**; **Escudo** causa **2 de dano**, mas com ele equipado você **não leva nenhum dano**."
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
      "São **7 Missões permanentes** (**250 LâminaCoins** no total) mais a **Missão Reciclada: Vitória Online** (**+10 Tickets**, que restaura **24 horas** após cada conclusão)! As permanentes são: **Aquecimento** (+15), **Mistura Louca** (+15), **Caçador de Difícil** (+30), **Rei da Sala** (+35), **Escada Gradual** (+45), **Domínio do Bot Médio** (+50) e **Desafio Impossível** (+60).",
      "Em **MISSÕES**, você tem **7 missões permanentes** (somando **250 LâminaCoins**) e **1 Missão Reciclada** (**Vitória Online**: vença 1 partida Online para ganhar **+10 Tickets**, reiniciando a cada **24h**)."
    ],
    detalhados: [
      "**Missões da Arena (7 Permanentes + 1 Reciclada)**\n" +
      "• **♻️ Missão Reciclada — Vitória Online (`+10 Tickets`):** Jogar e **vencer** 1 partida no modo Online (derrotas e bots não contam). Possui recarga individual de **24 horas** exibindo *\"Restaura em Xh Ym\"* até resetar.\n" +
      "• **Aquecimento na Arena (`+15`):** Vencer 3 partidas em qualquer modo.\n" +
      "• **Mistura Louca (`+15`):** Vencer 1 partida misturando personagem, espada e escudo de conjuntos diferentes.\n" +
      "• **Caçador de Difícil (`+30`):** Vencer o bot Difícil 5 vezes.\n" +
      "• **Rei da Sala (`+35`):** Vencer 3 partidas no modo multiplayer.\n" +
      "• **Escada Gradual (`+45`):** Derrotar os 4 bots na ordem gradual (Fácil, Médio, Difícil e Impossível).\n" +
      "• **Domínio do Bot Médio (`+50`):** Derrotar o bot Médio 10 vezes seguidas sem perder.\n" +
      "• **Desafio Impossível (`+60`):** Vencer o bot Impossível 1 vez."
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
      "Em **Jogo**, há **Perfil** (Conta e nuvem, Verificação de idade, **Mudar o nick**, Loja, **Selo de operador ✓** e Dificuldade do robô), **Partida online** (Envios por segundo e Suavizar movimento do rival) e **Dados** (**Apagar tudo e recomeçar** / `RESTAURAR`).",
      "A aba **Jogo** permite mudar o nick, gerenciar conta/nuvem, ajustar **Envios por segundo** e **Suavizar movimento do rival**, ou restaurar tudo."
    ],
    detalhados: [
      "**Configurações → Jogo**\n" +
      "• **Perfil:** Conta e nuvem (`GERENCIAR`), Verificação de idade, Mudar o nick (`ALTERAR`), Loja (`ABRIR`), Selo de operador ✓ no nome e Dificuldade do robô.\n" +
      "• **Partida online:** Envios por segundo (ex.: `60 (conexão ótima)` — menos envios gastam menos internet, mas o rival fica menos preciso) e Suavizar movimento do rival.\n" +
      "• **Dados:** Apagar tudo e recomeçar (`RESTAURAR`)."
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
    "O jogo não possui isso que você falou — pelo menos não que eu saiba, não sou 100% atualizado!",
    "Essa eu não tenho mapeada por aqui! O jogo provavelmente não possui isso — pelo menos não que eu saiba, não sou 100% atualizado.",
    "Ainda não sei responder sobre isso — pelo menos não que eu saiba, não sou 100% atualizado no **PVP Livre**! Tenta perguntar sobre modos, loja, missões, controles ou contas."
  ],
  limite_jogar: [
    "Sou apenas um modelo focado em te ajudar por texto{nome_virgula}. Não posso interagir com sua conta, ativar funções para você ou jogar com você através do multiplayer — mas posso te explicar como criar ou entrar em uma sala online!",
    "Eu sou apenas um assistente de texto{nome_virgula}, então não consigo entrar em partidas nem jogar com você no multiplayer. Se quiser jogar agora, você pode enfrentar o **Robô** (**Fácil**, **Médio**, **Difícil** ou **Impossível**) ou criar uma sala em **JOGAR ONLINE** e compartilhar o código de **4 caracteres**."
  ],
  limite_config: [
    "Sou apenas um modelo focado em te ajudar por texto e não consigo alterar configurações nem ativar funções no seu jogo. Você pode ajustar isso direto no menu **CONFIGURAÇÕES** (**Gráficos**, **Controles**, **Áudio** ou **Jogo**).",
    "Não tenho acesso ao seu jogo para mudar configurações por você, já que atuo apenas por texto. Me diga qual opção você quer alterar que eu te mostro exatamente onde ela fica em **CONFIGURAÇÕES**."
  ],
  limite_conta: [
    "Sou apenas um modelo focado em te ajudar por texto. Não posso interagir com sua conta, ativar funções para você ou executar ações dentro do jogo — você precisa fazer isso diretamente em **CONTA & NUVEM**, **AMIGOS & CHAT**, **LOJA** ou **RESGATE DE CÓDIGO**.",
    "Não consigo acessar sua conta nem resgatar códigos ou sincronizar dados no seu lugar, pois sou apenas um modelo de texto. Se quiser, posso te passar o caminho exato no menu para você fazer isso."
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
    titulo: "Ainda não definido",
    respostas: [
      "Cada personagem tem **100 HP** (Espada: **8**, Escudo: **2** e bloqueio total equipado), os controles touch do celular estão disponíveis e a tela final dura **10s** (**3s** bloqueados + **Pular**), mas o jogo não impõe **tempo limite fixo de partida** nem **pareamento aleatório automático (matchmaking)** — o Online funciona por código de sala de 4 caracteres ou convite entre amigos."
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
    titulo: "Ainda não definido",
    respostas: [
      "O chat entre amigos aceita **somente texto simples até 300 caracteres** sem links, mas limite máximo de amigos ou denúncia/bloqueio direto dentro do chat ainda **não foram definidos**."
    ]
  }
};
