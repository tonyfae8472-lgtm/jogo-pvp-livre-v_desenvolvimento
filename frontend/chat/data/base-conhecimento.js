"use strict";

// =========================================================================
// 1. BASE DE CONHECIMENTO OFICIAL COMPLETA (COM PREÇOS DA LOJA PÚBLICA)
// =========================================================================
const BASE = {
  calculadora_info: {
    titulo: "Calculadora Integrada",
    resumos: [
      "Sim, tenho uma **calculadora integrada**! Sei resolver contas gerais (`+`, `-`, `*`, `/`, potências, raiz quadrada e porcentagem) e cálculos do **PVP Livre** — incluindo os **preços oficiais da loja** (ex.: *\"tenho 5 moedas, quanto falta pro Mago?\"*), dano de Espada/Escudo, vitórias no Bot Fácil (`+4`) ou Médio (`+6`) e soma das missões.",
      "Consigo fazer contas sim! Pode mandar expressões como `25 * 4 + 10`, `20% de 250`, ou contas do jogo como *\"tenho 5 moedas, quanto falta para comprar o Mago?\"*, *\"quanto custa o Mago + Lâmina Solar?\"* e *\"quanto de dano dão 5 golpes de espada?\"*."
    ],
    detalhados: [
      "**Calculadora Integrada do Assistente**\n" +
      "• **Loja com preços oficiais:** pergunte o preço de qualquer item, some itens (ex.: *\"Mago + Lâmina Solar\"*) ou diga quantas moedas já tem (ex.: *\"tenho 5 moedas, quanto falta para o Mago?\"*) que eu calculo o saldo restante e quantas vitórias no **Bot Fácil (`+4`)** ou **Bot Médio (`+6`)** precisa.\n" +
      "• **Contas gerais:** soma, subtração, multiplicação, divisão, parênteses, potências (`^`), raiz quadrada e porcentagem. Também aceita continuação com o último resultado (ex.: `mais 10`, `divide por 2`).\n" +
      "• **Combate e Missões:** calcula dano da **Espada (8)** e **Escudo (2)**, soma das **7 Missões da Arena** (`250` LâminaCoins) e vitórias contra bots."
    ]
  },
  loja_precos: {
    titulo: "Preços da Loja",
    resumos: [
      "**Tabela de Preços da Loja (Total para comprar tudo: 315 LâminaCoins):**\n" +
      "• **Personagens:** Guerreiro de Armadura (**Grátis**), Robô Cibernético (**40**), Mago Sombrio (**60**).\n" +
      "• **Espadas:** Guerreiro (**Grátis**), Robô Cibernético (**30**), Mago Sombrio (**40**), Lâmina Solar (**55**).\n" +
      "• **Escudos:** Guerreiro (**Grátis**), Robô Cibernético (**15**), Mago Sombrio (**30**), Escudo de Cristal (**45**).\n" +
      "*(Itens exclusivos de operador não têm preço na loja pública.)*",
      "Para comprar **todos os itens pagos da loja**, o total é **315 LâminaCoins** (`40 + 60 + 30 + 40 + 55 + 15 + 30 + 45`). O conjunto do **Guerreiro** é grátis, o do **Robô Cibernético** soma **85** e o do **Mago Sombrio** soma **130** — e se você me disser quantas moedas tem, eu calculo quanto falta!"
    ],
    detalhados: [
      "**Tabela Completa de Preços da Loja (LâminaCoins)**\n\n" +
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
      "  – **Escudo de Cristal:** **45 LâminaCoins**\n\n" +
      "• **Total para zerar a loja comum:** **315 LâminaCoins** (completando as 7 Missões que dão **250**, faltam apenas **65 LâminaCoins**!).\n" +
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
      "**Não!** O jogo **não precisa de login completo** para jogar — você só necessita de um **nome de exibição inicial**.",
      "**Não é obrigatório fazer login completo** para jogar o **PVP Livre**. Basta escolher um **nome de exibição inicial** (e, se quiser, sincronizar na nuvem depois em **CONTA & NUVEM**)."
    ],
    detalhados: [
      "**Precisa de Login para Jogar?**\n" +
      "• **Não precisa de login completo!** O **PVP Livre** só necessita de um **nome de exibição inicial** para entrar e jogar.\n" +
      "• Se quiser salvar estatísticas na nuvem mais tarde, a opção fica disponível em **CONTA & NUVEM**."
    ]
  },
  jogo_gratuito: {
    titulo: "Gratuidade e Compras",
    resumos: [
      "**Não, o jogo não é pago** e, por enquanto, **não tem compras com dinheiro real**. No futuro, porém, nossos planos são de gerar lucro de algum jeito.",
      "O **PVP Livre** é **gratuito** e atualmente **não tem compras** — mas existem planos futuros de gerar lucro de alguma forma para o projeto."
    ],
    detalhados: [
      "**O PVP Livre é Pago?**\n" +
      "• **Gratuito:** **não**, o jogo não é pago.\n" +
      "• **Compras:** por enquanto **não existem compras com dinheiro real** (todos os itens comuns da loja são comprados com **LâminaCoins**, somando **315** no total).\n" +
      "• **Futuro:** os planos são de gerar lucro de algum jeito conforme o jogo cresce."
    ]
  },
  config_sangue_gore: {
    titulo: "Sangue, Ragdoll e Gore",
    resumos: [
      "**Sim!** Para desativar o sangue, abra **CONFIGURAÇÕES** → aba **Gráficos** → seção **Efeitos** e desligue **Sangue e ragdoll** e/ou **Gore (membros decepados)**.",
      "Dá sim! Vá em **CONFIGURAÇÕES → Gráficos → Efeitos** e desligue **Sangue e ragdoll** e **Gore (membros decepados)**."
    ],
    detalhados: [
      "**Como Desativar Sangue e Gore**\n" +
      "1. Abra **CONFIGURAÇÕES** no menu principal.\n" +
      "2. Entre na aba **Gráficos** e role até **Efeitos**.\n" +
      "3. Desligue **Sangue e ragdoll** e/ou **Gore (membros decepados)**."
    ]
  },
  resumo_jogo: {
    titulo: "Resumo do Jogo",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um jogo **gratuito** criado por **Tony** desde **2025**, jogável no navegador ou instalado no celular/PC sem precisar de login completo (só um nome de exibição inicial). Você enfrenta o **Robô** offline (**Fácil**, **Médio**, **Difícil** e **Impossível**) ou joga **Online** com código de sala de **4 caracteres**, usando **Espada** (8 de dano) e **Escudo** (2 de dano e proteção total equipado), com **Loja** (315 LâminaCoins no total), **7 Missões**, **Ranking Global**, **Amigos & Chat**, **Conta & Nuvem**, **Configurações** e **Resgate de Código**.",
      "Em resumo, o **PVP Livre (Arena de Duelo 2D)** é uma arena de combate 2D gratuita criada em **2025** por **Tony**. Traz modo **Robô** offline (4 níveis até **Impossível**), **Multiplayer Online** (salas com código de **4 caracteres**), duelos de **Espada** (8 de dano) e **Escudo** (2 de dano sem levar dano equipado), **Loja** combinável com **LâminaCoins**, **7 Missões da Arena**, **Ranking Global**, **Amigos & Chat**, **Conta & Nuvem**, **Configurações** e **Resgate de Código**."
    ],
    detalhados: [
      "**Resumo Completo — PVP Livre (Arena de Duelo 2D)**\n" +
      "• **Origem e Acesso:** criado por **Tony** desde **2025**, gratuito, sem login obrigatório (só nome inicial), jogável no navegador ou instalado no celular/PC.\n" +
      "• **Combate:** `A`/`D` andam, `ESPAÇO` pula, mouse ou `J` ataca, `Q` troca espada/escudo e `ESC` pausa. **Espada = 8 de dano**; **Escudo = 2 de dano** e bloqueio total equipado.\n" +
      "• **Modos:** **Jogar com o Robô** (**Fácil**, **Médio**, **Difícil** e **Impossível**) e **Jogar Online** (código de **4 caracteres**).\n" +
      "• **Progressão e Social:** **Loja** (total de **315 LâminaCoins**), **7 Missões** (`+250` LâminaCoins), **Ranking Global** (7 requisitos), **Amigos & Chat**, **Conta & Nuvem**, **Configurações** em 4 abas e **Resgate de Código** (`<off`)."
    ]
  },
  detalhado_jogo: {
    titulo: "Descrição Detalhada",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é um jogo gratuito criado por Tony desde 2025 que reúne arena 2D de Espada e Escudo, modo Robô (4 níveis), Online por código de 4 caracteres, Loja combinável (315 LâminaCoins no total), 7 Missões, Ranking Global, Amigos & Chat, Conta & Nuvem, Configurações completas e Resgate de Código."
    ],
    detalhados: [
      "**Guia Detalhado — PVP Livre (Arena de Duelo 2D)**\n\n" +
      "1. **Origem e Acesso:** criado por **Tony** a partir de **2025** (começou para se divertir com amigos). É **gratuito**, sem compras no momento (com planos de lucro no futuro) e **não exige login completo** — só um nome de exibição inicial no navegador ou app (celular/PC).\n" +
      "2. **Aba Inicial e Arena:** menu com arena desfocada ao fundo, **LâminaCoin** (topo esquerdo), **MISSÕES** (topo direito), perfil e 8 menus. A arena de luta é 2D lateral com céu, clima, duas árvores, muros de tijolo, barras de vida e pausa central.\n" +
      "3. **Combate e Modos:** `A`/`D`, `ESPAÇO`, mouse/`J`, `Q` e `ESC`. **Espada = 8 de dano**; **Escudo = 2 de dano** sem levar dano equipado. Jogue contra o **Robô** (**Fácil**, **Médio**, **Difícil**, **Impossível**) ou **Online** com código de **4 caracteres**.\n" +
      "4. **Loja e Missões:** combine **Personagem** (Guerreiro grátis, Robô 40, Mago 60 + Minecraft Azul op), **Espada** (Guerreiro grátis, Robô 30, Mago 40, Lâmina Solar 55 + Espada de Diamante op) e **Escudo** (Guerreiro grátis, Robô 15, Mago 30, Cristal 45 + Escudo Azul op) — total de **315 LâminaCoins**. As **7 Missões da Arena** rendem até **250 LâminaCoins**.\n" +
      "5. **Conta, Ranking e Social:** **CONTA & NUVEM** (foto, estatísticas, sincronizar/sair), **RANKING GLOBAL** (pontuação justa com 7 requisitos subindo juntos) e **AMIGOS & CHAT** (`@identificador`, convite de sala e texto simples até 300 caracteres).\n" +
      "6. **Configurações e Códigos:** abas **Gráficos** (Desempenho, Cenário/Clima e 11 Efeitos), **Controles**, **Áudio** (mudo, sliders graduais e Testar som) e **Jogo** (nick, selo de operador, rede online e restaurar). **RESGATE DE CÓDIGO** aceita `<off` no final para remover."
    ]
  },
  visao_geral: {
    titulo: "Visão Geral e Acesso",
    resumos: [
      "**PVP Livre (Arena de Duelo 2D)** é gratuito, não exige login completo e pode ser jogado direto no **navegador** ou instalado como **aplicativo no celular ou no PC**.",
      "Você pode jogar **PVP Livre** de graça no **navegador** ou instalar o app no PC e celular — enfrentando o robô offline ou amigos online."
    ],
    detalhados: [
      "**Visão Geral e Acesso**\n" +
      "• **Nome:** PVP Livre — **Arena de Duelo 2D**.\n" +
      "• **Gratuito e direto:** não é pago e só precisa de um nome de exibição inicial.\n" +
      "• **Onde jogar:** direto no **navegador** ou instalado como **aplicativo** no celular ou no PC."
    ]
  },
  menu_principal: {
    titulo: "Aba Inicial (Menu Principal)",
    resumos: [
      "A **aba inicial** mostra o fundo desfocado da arena (com duas árvores nas laterais), saldo de **LâminaCoin** no topo esquerdo, botão **MISSÕES** no topo direito e, no centro, o título dourado **PVP LIVRE**, seu perfil e os botões **JOGAR**, **LOJA**, **CONTA**, **RANKING**, **AMIGOS**, **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO**.",
      "Visualmente, a **tela inicial** tem a arena desfocada atrás, **LâminaCoin** à esquerda, **MISSÕES** à direita e a coluna central com **PVP LIVRE** em dourado, selo de perfil, **JOGAR** em destaque bronze/dourado, **LOJA**, **CONTA | RANKING | AMIGOS** lado a lado e **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO** embaixo."
    ],
    detalhados: [
      "**Como é a Aba Inicial (Menu Principal)**\n" +
      "• **Visual:** arena desfocada com vinheta escura, duas árvores nas laterais e céu nublado.\n" +
      "• **Topo:** pílula dourada de **LâminaCoin** no canto superior esquerdo (mostra `+4`/`+6` após vitórias) e botão **MISSÕES** no superior direito.\n" +
      "• **Centro:** título dourado **PVP LIVRE**, selo de perfil (avatar, nome e `@identificador` ou cadastro do nome inicial) e botões empilhados: **JOGAR** (destaque bronze/dourado), **LOJA**, fileira **CONTA | RANKING | AMIGOS**, **CONFIGURAÇÕES**, **COMO JOGAR** e **RESGATE DE CÓDIGO**."
    ]
  },
  arena_partida: {
    titulo: "Arena em Partida e Interface",
    resumos: [
      "Na luta, a arena é um campo **2D lateral** com céu, sol, nuvens, clima no topo (ex.: *Névoa da manhã*), grama, duas árvores e muros de tijolo nas bordas. No topo ficam as duas **barras de vida** (verde → amarelo → vermelho) e o botão de **pausa (`||`)** no meio, com rastros de espada, números `-8` e FPS no canto inferior direito.",
      "A batalha rola em uma arena 2D horizontal fechada por muros de tijolo, com árvores e céu/clima ao fundo, barras de vida e pausa no topo, contador de FPS embaixo à direita e efeitos visuais de impacto e dano flutuante."
    ],
    detalhados: [
      "**Como é a Arena durante a Partida**\n" +
      "• **Cenário:** chão de grama plano, céu com sol, nuvens e montanhas, duas árvores e **muros de tijolo** fechando esquerda e direita. O nome do clima aparece no topo ao iniciar.\n" +
      "• **HUD superior:** sua **barra de vida** à esquerda, botão circular de **Pausa (`||`)** no centro e barra do rival (`ROBÔ FÁCIL/MÉDIO/DIFÍCIL/IMPOSSÍVEL`) à direita, mudando de verde para amarelo e vermelho conforme o HP cai.\n" +
      "• **Efeitos:** rastro luminoso da lâmina, números `-8`, partículas, sangue/gore opcionais e **contador de FPS/ms** no canto inferior direito."
    ]
  },
  modo_online: {
    titulo: "Jogar Online (Multiplayer)",
    resumos: [
      "**Sim, tem modo multiplayer!** Em **JOGAR** → **JOGAR ONLINE**, um cria a sala (**CRIAR SALA**, gerando código alfanumérico de **4 caracteres** com **COPIAR CÓDIGO**) e o outro entra em **ENTRAR COM UM CÓDIGO** e clica em **CONECTAR**. A partida começa sozinha quando o rival entra.",
      "**Sim!** O multiplayer funciona em **JOGAR → JOGAR ONLINE** usando salas com **código de 4 caracteres**: crie a sala e passe o código, ou digite os 4 caracteres em **ENTRAR NA PARTIDA** e aperte **CONECTAR**."
    ],
    detalhados: [
      "**Sim! Jogar Online (Modo Multiplayer)**\n" +
      "Acesse **JOGAR** → **JOGAR ONLINE**:\n" +
      "• **CRIAR SALA:** abre **SALA CRIADA** com código de **4 caracteres** (letras e números), botão **COPIAR CÓDIGO** e **CANCELAR**. A partida **começa sozinha** assim que o rival entrar.\n" +
      "• **ENTRAR COM UM CÓDIGO:** abre **ENTRAR NA PARTIDA** para digitar/colar os **4 caracteres** e clicar em **CONECTAR**.\n" +
      "*(Também dá para convidar amigos direto pelo botão **CONVIDAR** no chat!)*"
    ]
  },
  modo_bots: {
    titulo: "Jogar com o Robô (Bots)",
    resumos: [
      "Em **JOGAR** → **JOGAR COM O ROBÔ** (offline), a tela **DIFICULDADE DO ROBÔ** traz 4 níveis: **Fácil** (+4 moedas), **Médio** (+6 moedas), **Difícil** e **Impossível**, além do botão **Voltar**.",
      "O modo **Bots** (`JOGAR COM O ROBÔ`) funciona sem internet com 4 níveis — **Fácil**, **Médio**, **Difícil** e **Impossível** — evoluindo da movimentação previsível até pressão quase contínua."
    ],
    detalhados: [
      "**Jogar com o Robô (Modo Bots)**\n" +
      "Funciona **sem internet**! Em **JOGAR** → **JOGAR COM O ROBÔ**, escolha:\n" +
      "• **Fácil** *(Bot 1)* — lento e previsível (**+4 LâminaCoins**).\n" +
      "• **Médio** *(Bot 2)* — mais ágil, já pula e disputa bem de perto (**+6 LâminaCoins**).\n" +
      "• **Difícil** *(Bot 3)* — salto grande de velocidade e combos rápidos no chão e no ar.\n" +
      "• **Impossível** *(Bot 4)* — pressão máxima, reflexo quase imediato e rajadas pesadas.\n" +
      "Também possui botão **VOLTAR** e seletor rápido em **Configurações → Jogo**."
    ]
  },
  bots_comportamento: {
    titulo: "Comportamento dos 4 Bots",
    resumos: [
      "A diferença entre os 4 bots está na **velocidade de reação, agressividade, pulos e pressão**:\n" +
      "• **Fácil:** lento e direto, deixa muitas brechas (`+4` moedas).\n" +
      "• **Médio:** mais ativo, pula e troca bem de perto (`+6` moedas).\n" +
      "• **Difícil:** acelera muito, encadeia vários `-8` seguidos no chão e no ar.\n" +
      "• **Impossível:** avança saltando na largada, cola sem descanso e empurra contra o muro.",
      "Do **Fácil** ao **Impossível**, o robô passa de um avanço lento e aberto para pulos frequentes (**Médio**), combos agressivos no chão/ar (**Difícil**) e perseguição colada quase sem brechas (**Impossível**)."
    ],
    detalhados: [
      "**Como Cada Nível de Bot Reage na Partida**\n" +
      "• **1. Bot Fácil:** avança de forma direta pelo chão, reage devagar a pulos/combos e deixa boas aberturas (**+4 LâminaCoins**).\n" +
      "• **2. Bot Médio:** acompanha melhor sua movimentação, usa pulos para contra-atacar e tira bastante vida se você vacilar, mas ainda dá pausas (**+6 LâminaCoins**).\n" +
      "• **3. Bot Difícil:** salto forte de agressividade — fecha distância rápido, encadeia ataques (`-8`) no chão e no ar e intercepta pulos.\n" +
      "• **4. Bot Impossível:** já começa avançando e pulando, reage quase instantaneamente, solta rajadas contínuas e tende a encurralar você no muro da arena.\n" +
      "*(Derrotas não dão moedas; usar o **Escudo** (`Q`) ajuda muito contra Difícil e Impossível.)*"
    ]
  },
  bot_facil: {
    titulo: "Bot Fácil (Bot 1)",
    resumos: [
      "O **Bot Fácil (Bot 1)** anda de forma mais lenta e previsível pelo chão, reage devagar a pulos e combos e concede **+4 LâminaCoins** ao vencer.",
      "**Bot Fácil** é ótimo para aquecer: deixa várias brechas entre golpes e paga **+4 LâminaCoins** por vitória."
    ],
    detalhados: [
      "**Bot Fácil (Bot 1)**\n" +
      "• **Comportamento:** ritmo lento e direto, pouca variação de pulos e reação mais demorada.\n" +
      "• **Recompensa:** **+4 LâminaCoins** por vitória.\n" +
      "• **Progressão:** conta para **Escada Gradual** e requisito **Bot 1** do **Ranking Global**."
    ]
  },
  bot_medio: {
    titulo: "Bot Médio (Bot 2)",
    resumos: [
      "O **Bot Médio (Bot 2)** é mais ágil que o Fácil, usa pulos durante a luta e machuca bem de perto, rendendo **+6 LâminaCoins** na vitória.",
      "**Bot Médio** já pula e cobra cuidado na trocação, dando **+6 LâminaCoins** por vitória (e conta para **Domínio do Bot Médio**, `+50`)."
    ],
    detalhados: [
      "**Bot Médio (Bot 2)**\n" +
      "• **Comportamento:** acompanha melhor a distância, salta para responder ataques e pressiona de perto, mas ainda deixa janelas.\n" +
      "• **Recompensa:** **+6 LâminaCoins** por vitória.\n" +
      "• **Missões e Ranking:** **Domínio do Bot Médio** (10 vitórias seguidas, `+50`), **Escada Gradual** (`+45`) e **Bot 2** do **Ranking Global**."
    ]
  },
  bot_dificil: {
    titulo: "Bot Difícil (Bot 3)",
    resumos: [
      "O **Bot Difícil (Bot 3)** fecha distância muito rápido, encadeia vários golpes (`-8`) no chão e no ar e pune qualquer descuido.",
      "No **Bot Difícil**, a agressividade dispara: ele intercepta pulos e emenda sequências pesadas (vencer 5 vezes libera **Caçador de Difícil**, `+30`)."
    ],
    detalhados: [
      "**Bot Difícil (Bot 3)**\n" +
      "• **Comportamento:** bem mais rápido e agressivo que o Médio; combate no chão e no ar com combos seguidos.\n" +
      "• **Dica:** alterne para o **Escudo** (`Q`) para bloquear totalmente o dano na hora da pressão.\n" +
      "• **Missões e Ranking:** **Caçador de Difícil** (5 vitórias, `+30`), **Escada Gradual** (`+45`) e **Bot 3** do **Ranking Global**."
    ]
  },
  bot_impossivel: {
    titulo: "Bot Impossível (Bot 4)",
    resumos: [
      "O **Bot Impossível (Bot 4)** é o nível máximo: começa avançando e saltando logo na largada, cola com reflexos quase instantâneos, solta rajadas de golpes e empurra contra o muro. Vencê-lo 1 vez libera **Desafio Impossível** (`+60`).",
      "**Bot Impossível** mantém pressão extrema desde o 1º segundo, com pouquíssimas brechas — contando para **Desafio Impossível** (`+60`), **Escada Gradual** (`+45`) e **Bot 4** do Ranking."
    ],
    detalhados: [
      "**Bot Impossível (Bot 4)**\n" +
      "• **Onde fica:** **JOGAR** → **JOGAR COM O ROBÔ** → **IMPOSSÍVEL**.\n" +
      "• **Comportamento:** parte para cima saltando desde o início, persegue colado com resposta quase imediata e tende a encurralar no muro sob sequências rápidas de `-8`.\n" +
      "• **Dica:** evite o canto da arena e use bem o **Escudo** (`Q`), pois equipado você não leva dano.\n" +
      "• **Missões e Ranking:** **Desafio Impossível** (1 vitória, `+60`), **Escada Gradual** (`+45`) e **Bot 4** do **Ranking Global**."
    ]
  },
  combate_controles: {
    titulo: "Como Jogar e Combate",
    resumos: [
      "Comandos: `A`/`D` andam, `ESPAÇO` pula, mouse ou `J` ataca, `Q` troca espada/escudo e `ESC` pausa. **Espada:** 8 de dano. **Escudo:** 2 de dano e você não leva nenhum dano enquanto equipado.",
      "Na arena: `A` (esquerda), `D` (direita), `ESPAÇO` (pular), clique do mouse ou `J` (atacar), `Q` (trocar arma) e `ESC` (pausar). **Espada = 8**, **Escudo = 2** com bloqueio total."
    ],
    detalhados: [
      "**Como Jogar e Combate**\n" +
      "• **Andar:** `A` e `D` | **Pular:** `ESPAÇO`\n" +
      "• **Atacar:** clique do mouse ou `J` | **Trocar espada / escudo:** `Q` | **Pausar:** `ESC`\n" +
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
      "São **7 Missões da Arena** (total de **250 LâminaCoins**): **Aquecimento na Arena** (+15), **Mistura Louca** (+15), **Caçador de Difícil** (+30), **Rei da Sala** (+35), **Escada Gradual** (+45), **Domínio do Bot Médio** (+50) e **Desafio Impossível** (+60).",
      "Em **MISSÕES** (topo direito), você completa 7 desafios que somam **250 LâminaCoins** (de `+15` até `+60` cada)."
    ],
    detalhados: [
      "**Missões da Arena (Todas as 7 — Total: 250 LâminaCoins)**\n" +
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
      "Em **CONTA & NUVEM**, você pode **ALTERAR FOTO**, ver perfil, status da nuvem, idade e estatísticas (**Pontuação**, **LâminaCoins**, **Vitórias Online** e **Missões**), além de **SINCRONIZAR NUVEM** e **SAIR DA CONTA**.",
      "Na tela **CONTA & NUVEM** ficam sua foto (**ALTERAR FOTO**), dados da nuvem, 4 estatísticas e os botões **SINCRONIZAR NUVEM** e **SAIR DA CONTA**."
    ],
    detalhados: [
      "**Conta & Nuvem**\n" +
      "• **Perfil:** avatar com botão **ALTERAR FOTO**, nome, `@identificador`, e-mail da nuvem, status (`Nuvem: Ativa`) e idade.\n" +
      "• **Estatísticas:** **Pontuação**, **LâminaCoins**, **Vitórias Online** e **Missões**.\n" +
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
      "Em **Controles**, há **Entrada → Tipo de controle** (*Detectar sozinho*) e **Teclado** (`A`, `D`, `ESPAÇO`, `Q`, `J`) mais **Atacar com clique do mouse** (`LIGADO`/desligado).",
      "A aba **Controles** traz **Tipo de controle** (*Detectar sozinho*), o mapeamento do teclado e a opção **Atacar com clique do mouse**."
    ],
    detalhados: [
      "**Configurações → Controles**\n" +
      "• **Entrada:** **Tipo de controle** (*Detectar sozinho* — teclado, mouse e tela).\n" +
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
      "Já temos todos os preços da loja (**315 LâminaCoins** no total), as 7 missões (**250 LâminaCoins**) e os ganhos do **Bot Fácil (+4)** e **Bot Médio (+6)** — mas detalhes como se os itens da loja alteram atributos ou são apenas cosméticos, o ganho exato por vitória no Difícil/Impossível/Online e se as missões se renovam ainda **não foram definidos** (não sou 100% atualizado!)."
    ]
  },
  indef_operador: {
    titulo: "Ainda não definido",
    respostas: [
      "A documentação lista os itens exclusivos de operador (**Minecraft Azul**, **Espada de Diamante**, **Escudo Azul**) e o **Selo de operador ✓ no nome**, mas ainda **não define** os critérios para se tornar operador."
    ]
  },
  indef_regras: {
    titulo: "Ainda não definido",
    respostas: [
      "A documentação confirma o dano (**Espada: 8**, **Escudo: 2** e bloqueio total equipado), mas ainda **não define** o valor numérico máximo de HP, tempo limite de partida, matchmaking automático, layout touch de celular ou cooldown exato das armas."
    ]
  },
  indef_codigos: {
    titulo: "Ainda não definido",
    respostas: [
      "Ainda **não há lista de códigos promocionais ativos**, validade ou limite de resgates cadastrados nesta base — apenas o funcionamento da tela **RESGATE DE CÓDIGO** e do comando `<off`."
    ]
  },
  indef_conta_senha: {
    titulo: "Ainda não definido",
    respostas: [
      "Você pode **alterar foto** em **CONTA & NUVEM** e **mudar o nick** ou **restaurar dados** em **CONFIGURAÇÕES → Jogo**, mas recuperação de senha, troca de e-mail ou exclusão definitiva na nuvem ainda **não foram definidos** na documentação."
    ]
  },
  indef_instalacao: {
    titulo: "Ainda não definido",
    respostas: [
      "O jogo roda no navegador e permite instalar o aplicativo no celular ou PC, mas o passo a passo de instalação, sistemas/navegadores compatíveis e requisitos mínimos ainda **não foram definidos**."
    ]
  },
  indef_chat_extras: {
    titulo: "Ainda não definido",
    respostas: [
      "O chat entre amigos aceita **somente texto simples até 300 caracteres** sem links, mas limite máximo de amigos, denúncia/bloqueio e filtro automático de palavras no chat do jogo ainda **não foram definidos**."
    ]
  }
};
