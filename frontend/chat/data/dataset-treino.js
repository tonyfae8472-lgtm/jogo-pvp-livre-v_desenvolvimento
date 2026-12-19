"use strict";

// =========================================================================
// 6. DATASET DE TREINO DA REDE NEURAL (MLP) — TREINAMENTO INTENSIVO PT-BR
// =========================================================================
const DATASET_TREINO = [
  {
    intent: "calculadora_info",
    textos: [
      "voce tem calculadora", "voce sabe fazer contas", "voce sabe matematica",
      "como usar sua calculadora", "pode fazer calculos matematicos",
      "consegue somar multiplicar dividir", "voce calcula moedas e dano",
      "da pra fazer conta de porcentagem aqui", "voce resolve expressoes numericas",
      "calcula quantas vitorias eu preciso para comprar um item"
    ]
  },
  {
    intent: "loja_precos",
    textos: [
      "quais os precos da loja", "tabela de precos da loja", "quanto custa cada coisa da loja",
      "quanto custam os itens da loja", "qual o valor de cada skin", "quanto custa zerar a loja",
      "precos das espadas escudos e personagens", "valor de cada equipamento na loja",
      "quanto custa comprar tudo na loja", "lista de valores da loja", "preco do mago sombrio e lamina solar"
    ]
  },
  {
    intent: "quem_e_voce",
    textos: [
      "quem e voce", "quem e vc", "pode me falar um pouco sobre voce",
      "fala um pouco sobre voce", "me fala sobre voce", "fale sobre voce",
      "me conte sobre voce", "quero te conhecer", "qual e o seu nome",
      "o que voce e", "se apresente", "qual o seu objetivo",
      "qual a sua funcao", "pra que voce serve", "como voce funciona ia"
    ]
  },
  {
    intent: "reacao_positiva",
    textos: [
      "legal", "muito legal", "que legal", "maneiro", "daora", "dahora",
      "top", "muito top", "massa", "que massa", "show", "show de bola",
      "bacana", "gostei", "gostei muito", "curti", "muito bom", "bom demais",
      "interessante", "incrivel", "amei", "brabo", "perfeito", "excelente", "irado"
    ]
  },
  {
    intent: "sobre_criador",
    textos: [
      "quem criou o jogo", "quem criou o pvp livre", "quem e o criador do jogo",
      "quem fez esse jogo", "quem desenvolveu o pvp livre", "quero saber mais sobre a equipe",
      "me fala sobre nossa equipe", "quem faz parte da equipe", "sobre a equipe do jogo",
      "fala sobre o criador", "quem e tony", "quem programou o jogo", "autor do pvp livre"
    ]
  },
  {
    intent: "historia_criacao",
    textos: [
      "em que ano ele foi criado", "em que ano o jogo foi criado", "quando o jogo foi criado",
      "quando o pvp livre foi criado", "quando comecou a ser feito", "qual o ano de criacao do jogo",
      "como surgiu o pvp livre", "qual a historia do jogo", "como comecou o jogo",
      "quando o tony comecou a desenvolver esse jogo"
    ]
  },
  {
    intent: "precisa_login",
    textos: [
      "o jogo precisa de login para jogar", "precisa de login para jogar", "precisa fazer login",
      "precisa de conta para jogar", "precisa criar conta para jogar", "e obrigatorio fazer cadastro",
      "da pra jogar sem login", "da pra jogar sem conta", "so precisa de nome para jogar",
      "posso entrar como convidado sem email", "consigo jogar sem cadastrar",
      "preciso criar conta para enfrentar o robo offline", "da pra lutar com bot sem login"
    ]
  },
  {
    intent: "jogo_gratuito",
    textos: [
      "o jogo e pago", "pvp livre e pago", "ele e pago", "o jogo e de graca",
      "o jogo e gratuito", "precisa pagar para jogar o jogo", "tem compras com dinheiro real",
      "tem microtransacoes", "quanto custa o jogo pvp livre", "esse jogo custa dinheiro real",
      "e pay to win ou gratuito", "preciso gastar dinheiro de verdade no pvp livre"
    ]
  },
  {
    intent: "config_sangue_gore",
    textos: [
      "da pra desativar o sangue", "tem como desativar o sangue", "da pra tirar o sangue",
      "como desligar o sangue", "como desativar sangue e ragdoll", "da pra desativar o gore",
      "como tirar membros decepados", "o jogo tem sangue", "da pra jogar sem sangue",
      "por que o sangue esta bloqueado na minha conta", "trava de idade menor de 16 anos no sangue"
    ]
  },
  {
    intent: "resumo_jogo",
    textos: [
      "pode fazer um resumo do que esse jogo e", "faca um resumo do pvp livre", "faz um resumo do jogo",
      "resumo do pvp livre", "me resume esse jogo", "o que e esse jogo em resumo",
      "explica rapido o que e o pvp livre", "me da um resumo do jogo", "o que tem no pvp livre em poucas palavras"
    ]
  },
  {
    intent: "detalhado_jogo",
    textos: [
      "faz um texto detalhado do que o jogo e", "pode fazer um texto detalhado sobre o jogo",
      "explica tudo sobre o pvp livre", "me fala em detalhes o que tem no jogo",
      "descricao detalhada do jogo", "conta tudo sobre o pvp livre", "detalha o jogo inteiro",
      "guia completo de tudo que existe no pvp livre"
    ]
  },
  {
    intent: "visao_geral",
    textos: [
      "como acessar o jogo", "da pra jogar no navegador ou no celular", "posso instalar o aplicativo no pc",
      "onde jogar pvp livre", "da pra jogar sem internet", "como baixar o aplicativo do jogo",
      "funciona no android iphone e computador", "como instalar o pwa do pvp livre"
    ]
  },
  {
    intent: "menu_principal",
    textos: [
      "pode descrever como e a aba inicial do jogo", "descreva a aba inicial do jogo",
      "como e a aba inicial", "como e a tela inicial do jogo", "pode descrever a tela inicial",
      "como e o visual do menu principal", "como e o lobby do jogo",
      "quais botoes tem no menu principal", "o que aparece na tela inicial do pvp livre",
      "onde ficam os botoes na tela de inicio"
    ]
  },
  {
    intent: "arena_partida",
    textos: [
      "como e o visual da arena durante a luta", "pode descrever como e a arena do jogo",
      "descreva o cenario da partida", "como e a tela durante o combate",
      "onde fica a barra de vida na partida", "como funciona a barra de vida e o botao de pausa",
      "como e o mapa da arena 2d", "como e o cenario com por do sol e hud",
      "onde vejo o hp e os slots na luta"
    ]
  },
  {
    intent: "modo_online",
    textos: [
      "tem modo multiplayer", "tem multiplayer", "existe modo multiplayer",
      "o jogo tem multiplayer", "da pra jogar multiplayer", "tem modo online",
      "como eu posso jogar online", "como jogar online", "como jogar online multiplayer",
      "como criar uma sala", "como entrar em uma sala com codigo de 4 caracteres",
      "como copiar codigo da sala", "entrar na partida conectar", "jogar com amigo online",
      "como funciona o modo pvp online"
    ]
  },
  {
    intent: "modos_online_novos",
    textos: [
      "pode me falar todos os jeitos de jogar online", "quais sao todos os jeitos de jogar online",
      "quais formas existem para jogar multiplayer", "todos os modos de conexao online",
      "como funciona o matchmaking global aleatorio", "como jogar com aleatorio online",
      "como funciona a sala por numero estilo radio", "o que e sala estilo radio frequencia online",
      "como funciona o desafio aberto no ranking", "como desafiar qualquer pessoa no ranking global",
      "tem pareamento automatico com desconhecidos online", "opcoes alem do codigo de 4 caracteres no online"
    ]
  },
  {
    intent: "modo_bots",
    textos: [
      "como funciona o modo bots", "jogar com o robo", "quais dificuldades de robo existem",
      "dificuldade do robo", "quais sao os niveis dos bots", "como jogar sem internet contra robo",
      "bots facil medio dificil impossivel", "modo offline contra maquina",
      "quais sao as dificuldades disponiveis contra robo"
    ]
  },
  {
    intent: "bot_humano",
    textos: [
      "como funciona o bot humano", "o que e a dificuldade humano", "como o bot humano aprende",
      "o bot humano se adapta", "quinta dificuldade humano", "para que serve a telemetria do bot humano",
      "como jogar contra o bot humano", "o bot humano e pago", "precisa pagar pelo bot humano",
      "o bot humano custa moedas", "o bot humano precisa comprar ou alugar",
      "o bot humano e gratis ou pago", "bot humano faz parte da escada paga",
      "quanto custa o bot humano", "bot humano e de graca"
    ]
  },
  {
    intent: "bots_comportamento",
    textos: [
      "como cada nivel de bot reage na partida", "como cada bot se comporta na luta",
      "qual a diferenca entre os 4 niveis de bot", "o que muda de um bot para o outro",
      "qual a diferenca do bot facil pro medio pro dificil e impossivel",
      "como os bots jogam na arena", "compara os 4 robos do jogo", "como a ia dos bots reage"
    ]
  },
  {
    intent: "bot_facil",
    textos: [
      "como o bot facil reage na partida", "como e jogar contra o bot facil",
      "quantas moedas ganha no bot facil", "fala sobre o bot facil", "como o bot 1 joga"
    ]
  },
  {
    intent: "bot_medio",
    textos: [
      "como o bot medio reage na partida", "como e jogar contra o bot medio",
      "quantas moedas ganha no bot medio", "fala sobre o bot medio", "como o bot 2 joga"
    ]
  },
  {
    intent: "bot_dificil",
    textos: [
      "como o bot dificil reage na partida", "como e jogar contra o bot dificil",
      "o robo dificil e muito agressivo", "como ganhar do bot dificil", "fala sobre o bot dificil", "como o bot 3 joga"
    ]
  },
  {
    intent: "bot_impossivel",
    textos: [
      "mais tem tbm o bot inpossivel", "existe bot impossivel", "como o bot impossivel reage na partida",
      "como e lutar contra o robo impossivel", "fala sobre o bot impossivel",
      "como ganhar do bot impossivel", "nivel impossivel", "bot 4 impossivel", "desafio impossivel"
    ]
  },
  {
    intent: "combate_controles",
    textos: [
      "quais sao os controles do jogo", "como jogar e atacar", "quanto de dano a espada causa",
      "o que o escudo faz", "com escudo equipado eu levo dano", "qual tecla troca de arma",
      "como pular andar e pausar no jogo", "dano da espada e do escudo", "tecla q tecla j espaco esc",
      "quais botoes eu aperto para defender e bater",
      "escudo bloqueia ataque nas costas ou so pela frente", "escudo da dano ou e so defensivo",
      "como dar ataque forte e dash na arena"
    ]
  },
  {
    intent: "dicas_combate_estrategia",
    textos: [
      "como vencer facil no pvp livre", "dicas para ganhar partidas na arena",
      "estrategias de combate espada e escudo", "me de estrategias de luta",
      "estrategias de luta", "quais as melhores estrategias para lutar",
      "dicas de luta e pvp", "me ensina a lutar melhor na arena",
      "taticas para ganhar duelos", "como nao perder vida na luta",
      "como lutar melhor contra jogadores e bots", "qual a melhor tatica para nao tomar dano",
      "como fazer footsies e punir erros do adversario", "como ganhar com mais de 70 de vida",
      "como defender e contra atacar bem", "tecnicas avancadas de combate no pvp livre"
    ]
  },
  {
    intent: "golpes_finais_vfx",
    textos: [
      "pode me falar mais sobre os golpes finais", "como funcionam os golpes finais",
      "o que acontece no golpe final", "por que aparece -999 no golpe final",
      "como funciona o freeze frame e camera lenta no final", "o que e o tremor de camera e camera dinamica",
      "como funciona a camera dinamica na luta", "como funciona o contador de combo brutal finalizador",
      "quando aparece combo brutal e finalizador na tela", "para que serve o popup bloqueou",
      "como funciona o brilho das espadas e o rastro de movimento", "como funciona a capa fluida e os efeitos visuais",
      "explica os efeitos de explosao radial e vitoria na tela"
    ]
  },
  {
    intent: "revanche_pos_partida",
    textos: [
      "como funciona a revanche", "onde fica o botao revanche",
      "como funciona o menu pos partida depois da luta", "posso pedir revanche no modo online",
      "por que aparece aguardando oponente na revanche online", "confirmacao dupla de revanche multiplayer",
      "o que acontece quando clico em revanche contra bot"
    ]
  },
  {
    intent: "replays_locais",
    textos: [
      "como funcionam os replays", "como gravar minhas partidas locais",
      "onde ficam salvos os replays do jogo", "meus replays vao para a internet sozinhos",
      "como assistir ou apagar um replay gravado", "como mudar velocidade 0.5x 1x 2x do replay",
      "como enviar replay para tutorial do suporte", "onde fica o botao replays na tela",
      "como ativar gravacao de partidas locais nas configuracoes", "privacidade da gravacao local de partidas"
    ]
  },
  {
    intent: "economia_jogo",
    textos: [
      "pode me explicar como funciona a economia desse jogo", "como funciona a economia do pvp livre",
      "explica o sistema economico de moedas tickets e alugueis", "como funciona o dinheiro e progresso do jogo",
      "tudo sobre laminacoins tickets alugueis e desbloqueios", "a economia do jogo e pay to win",
      "como e estruturada a progressao de gastos no jogo", "onde devo gastar minhas moedas primeiro"
    ]
  },
  {
    intent: "guia_iniciantes",
    textos: [
      "eu estou muito confuso com esse jogo", "pode fazer uma explicacao para ficar mais claro",
      "estou perdido nao entendi como jogar", "explica o jogo do zero para iniciantes",
      "por onde devo comecar no pvp livre", "sou novo no jogo o que eu faco primeiro",
      "nao estou entendendo nada desse jogo me ajuda", "resumo facil para novato entender o jogo"
    ]
  },
  {
    intent: "farm_moedas_tickets",
    textos: [
      "como ganhar laminacoins rapido", "qual o melhor jeito de farmar moedas",
      "como conseguir tickets rapido sem gastar muito", "como juntar dinheiro rapido na arena",
      "vale mais a pena jogar contra bot ou fazer missoes para ganhar moedas",
      "como farmar moedas e ingressos online", "jeito mais eficiente de fazer moeda"
    ]
  },
  {
    intent: "loja_geral",
    textos: [
      "como funciona a loja", "quais personagens espadas e escudos existem na loja",
      "quais abas tem na loja", "como comprar itens com laminacoins", "tudo que tem na loja",
      "onde compro novas armas e personagens"
    ]
  },
  {
    intent: "combinacao_mistura_louca",
    textos: [
      "como funciona a combinacao livre misturando itens na loja", "posso combinar personagem espada e escudo livremente",
      "como fazer combinacao maluca na loja", "posso misturar personagem espada e escudo diferentes",
      "como funciona a mistura louca de personagens na loja", "da pra usar espada de um personagem com escudo de outro",
      "misturar um pouco de cada personagem na loja", "combinar equipamentos de kits diferentes",
      "combinacao livre de equipamentos na loja"
    ]
  },
  {
    intent: "loja_personagens",
    textos: [
      "quantos personagens tem no jogo", "quais personagens tem na loja", "lista de personagens do jogo",
      "guerreiro de armadura", "robo cibernetico personagem", "mago sombrio personagem",
      "quais skins de personagem existem", "quais avatares posso escolher na loja"
    ]
  },
  {
    intent: "loja_espadas",
    textos: [
      "quantas espadas tem no jogo", "quais espadas existem na loja", "lista de espadas",
      "lamina solar", "espada do guerreiro", "espada do robo cibernetico",
      "espada do mago sombrio", "espada de diamante", "onde compro espadas novas"
    ]
  },
  {
    intent: "loja_escudos",
    textos: [
      "quantos escudos tem no jogo", "quais escudos existem na loja", "lista de escudos",
      "escudo de cristal", "escudo do guerreiro", "escudo do robo cibernetico",
      "escudo do mago sombrio", "escudo azul", "onde compro escudos novos"
    ]
  },
  {
    intent: "itens_operador",
    textos: [
      "quais sao os itens exclusivos de operador", "skin minecraft azul operador",
      "espada de diamante e escudo azul", "selo de operador no nome", "o que operadores tem de exclusivo"
    ]
  },
  {
    intent: "missoes",
    textos: [
      "quais sao todas as missoes da arena", "como funcionam as missoes", "como ganhar laminacoins nas missoes",
      "aquecimento na arena", "missao mistura louca", "cacador de dificil", "rei da sala",
      "escada gradual", "dominio do bot medio", "quanto custa liberar o painel de missoes"
    ]
  },
  {
    intent: "missoes_dinamicas",
    textos: [
      "como funcionam as missoes dinamicas", "quais sao os 10 modelos de missoes",
      "missao golpe relampago armadura intacta imbatível", "missao maestria lamina brutal sobrevivente veterano",
      "quando reseta as missoes diarias de 24h", "como funciona a reciclagem das missoes",
      "por que partida menor que 15 segundos nao conta na missao", "o que e missao reciclavel e diaria"
    ]
  },
  {
    intent: "progressao_alugueis",
    textos: [
      "como funciona a escada linear dos bots", "como alugar um bot por 24 horas",
      "como alugar personagem espada ou escudo por 24h", "o que acontece quando o aluguel acaba",
      "como liberar o modo pvp online", "por que o pvp online esta bloqueado",
      "por que o menu de missoes esta bloqueado", "diferenca entre suporte basico e suporte completo",
      "preciso vencer todos os bots para jogar online", "como funciona a visibilidade cega dos bots"
    ]
  },
  {
    intent: "sistema_denuncia",
    textos: [
      "como denunciar um jogador", "onde fica o botao denunciar",
      "como fazer uma denuncia no suporte ou no chat", "por que minha denuncia foi recusada por pouca informacao",
      "qual o cooldown para denunciar de novo", "para onde vao as denuncias dos jogadores"
    ]
  },
  {
    intent: "ia_acoes_interface",
    textos: [
      "voce pode interagir com minha conta", "voce consegue navegar nos menus por mim",
      "como funciona a permissao granular da ia", "onde ativar permitir que a ia interaja com minha conta",
      "como revogar permissoes salvas da ia", "voce pode equipar itens mudar clima ou resgatar missoes",
      "o que a ia consegue fazer na interface do jogo", "por que voce pede permissao antes de abrir cada menu"
    ]
  },
  {
    intent: "conta_nuvem",
    textos: [
      "como funciona a tela conta e nuvem", "como alterar foto do perfil", "o que fica salvo na nuvem",
      "como sincronizar nuvem", "onde vejo minhas estatisticas e vitorias online", "como sair da conta"
    ]
  },
  {
    intent: "ranking",
    textos: [
      "como funciona o ranking global", "quais sao os 7 requisitos do ranking",
      "como funciona a pontuacao justa", "como subir pontos no ranking",
      "qual o premio do primeiro e segundo lugar no ranking", "regras da tabela de classificacao"
    ]
  },
  {
    intent: "amigos_chat",
    textos: [
      "como adicionar amigos usando arroba", "como remover um amigo",
      "como funciona o chat entre amigos", "qual o limite de caracteres no chat",
      "pode mandar imagem ou link no chat", "como convidar amigo para sala no chat",
      "abas amigos recebidos e enviados"
    ]
  },
  {
    intent: "config_clima",
    textos: [
      "como que faz pra botar um clima especifico", "como botar um clima especifico",
      "como colocar um clima especifico", "como mudar o clima do jogo",
      "como trocar o clima na arena", "onde escolho o clima nevoa da manha",
      "como ativar chuva e tempestade ou nevoa", "onde muda o clima",
      "quais climas existem na arena", "lista de climas do jogo"
    ]
  },
  {
    intent: "config_geral",
    textos: [
      "quais configuracoes existem no jogo", "abas das configuracoes",
      "o que da pra configurar no pvp livre", "menu de configuracoes"
    ]
  },
  {
    intent: "config_graficos",
    textos: [
      "quais configuracoes de graficos existem", "como melhorar o desempenho e tirar lag",
      "predefinicao automatica de graficos", "resolucao da imagem e limite de fps",
      "mostrar contador de fps", "sombras particulas brilho bloom granulacao vinheta rastro da lamina tremor de tela numeros de dano suavizar imagem"
    ]
  },
  {
    intent: "otimizacao_desempenho",
    textos: [
      "meu jogo esta travando e lagando como melhorar fps", "como deixar o pvp livre mais leve no celular fraco",
      "quais opcoes graficas pesam mais e devo desligar", "como tirar lag sem estragar o jogo",
      "melhor configuracao para celular antigo e pc fraco",
      "como otimizar para rodar liso sem lag", "jogo travando muito o que desligar"
    ]
  },
  {
    intent: "config_controles",
    textos: [
      "configuracoes de controles", "tipo de controle detectar sozinho",
      "desativar atacar com clique do mouse", "onde vejo as teclas do teclado nas configuracoes"
    ]
  },
  {
    intent: "config_audio",
    textos: [
      "configuracoes de audio e volume", "como ajustar volume geral efeitos e som ambiente",
      "da pra ajustar o volume gradualmente", "como colocar o jogo no mudo",
      "como testar som tocar nas configuracoes",
      "onde desligo som musica e efeitos sonoros", "como mutar musica e audio"
    ]
  },
  {
    intent: "config_jogo",
    textos: [
      "configuracoes da aba jogo", "como mudar o nick nome", "onde fica verificacao de idade",
      "o que e envios por segundo na partida online", "suavizar movimento do rival",
      "como apagar tudo e recomecar restaurar dados", "ativar selo de operador no nome"
    ]
  },
  {
    intent: "resgate_codigo",
    textos: [
      "como resgatar um codigo", "como funciona o resgate de codigo",
      "como desativar ou remover um codigo com off", "pra que serve o comando <off",
      "liberar novidades ou personagens por codigo"
    ]
  },
  {
    intent: "tickets_online",
    textos: [
      "como funcionam os tickets", "o que sao tickets do modo online",
      "para que serve o ticket no pvp livre", "como comprar ticket com laminacoins",
      "quantas moedas custa um ticket", "precisa de ticket para jogar online",
      "os dois jogadores precisam de ticket", "quando o ticket e descontado",
      "perde ticket se cancelar a sala antes de comecar"
    ]
  },
  {
    intent: "missao_reciclada",
    textos: [
      "como funciona a missao reciclada", "o que e missao reciclada",
      "como ganhar 10 tickets gratis na missao", "quanto tempo demora para restaurar a missao reciclada",
      "cooldown de 24 horas da missao reciclada", "perder partida online conta na missao reciclada",
      "vitoria online missao reciclada 10 tickets"
    ]
  },
  {
    intent: "tela_final_partida",
    textos: [
      "por que a tela final demora 10 segundos", "como funciona a tela final de vitoria e derrota",
      "por que o botao pular nao aparece logo no fim da partida", "bloqueio de 3 segundos na tela final",
      "como pular a tela de vitoria ou derrota", "a tela final fecha sozinha depois de quantos segundos"
    ]
  },
  {
    intent: "suporte_24h_cotas",
    textos: [
      "como funciona o suporte 24h", "onde fica o botao do suporte ia",
      "quantos tokens por dia eu tenho no suporte", "qual o limite diario e semanal de tokens da ia",
      "o que acontece se gastar 100 mil tokens antes de 7 dias", "quando os tokens do suporte restauram"
    ]
  },
  {
    intent: "controles_mobile",
    textos: [
      "quais sao os controles touch no celular", "como jogar pvp livre no celular",
      "como funciona no celular e mobile", "tem botoes na tela para andar pular e atacar no celular",
      "como editar posicao e tamanho dos botoes no celular", "tem modo tela cheia e paisagem no celular"
    ]
  },
  {
    intent: "recuperar_senha",
    textos: [
      "esqueci minha senha como recuperar", "como redefinir minha senha na conta",
      "como entrar com google no pvp livre", "como fazer login com email e senha",
      "o login fica salvo no localstorage", "onde fica o botao esqueci minha senha"
    ]
  },
  {
    intent: "limite_jogar",
    textos: [
      "pode jogar comigo", "joga comigo no multiplayer", "entra na minha sala",
      "vamos jogar uma partida juntos", "aceita meu convite pra jogar", "bora x1 no pvp livre"
    ]
  },
  {
    intent: "limite_config",
    textos: [
      "muda minhas configuracoes secretamente pra mim", "forca configuracao sem permissao"
    ]
  },
  {
    intent: "limite_conta",
    textos: [
      "resgata esse codigo na minha conta", "adiciona meu amigo pra mim",
      "coloca moedas na minha conta", "muda meu nick pra mim", "exclui minha conta agora"
    ]
  },
  {
    intent: "limite_acesso",
    textos: [
      "voce tem acesso ao servidor", "o que voce nao pode fazer no jogo", "quais sao os seus limites de seguranca"
    ]
  },
  {
    intent: "saudacao",
    textos: [
      "oi", "ola", "opa", "opa boa noite", "boa noite", "bom dia",
      "boa tarde", "eae", "salve", "tudo bem", "tudo bom", "blz", "beleza"
    ]
  },
  {
    intent: "agradecimento",
    textos: [
      "obrigado", "obrigada", "valeu", "vlw", "muito obrigado", "ajudou muito", "tmj"
    ]
  },
  {
    intent: "desculpa_usuario",
    textos: [
      "desculpa", "desculpe", "foi mal", "perdao", "me desculpa", "malz"
    ]
  },
  {
    intent: "indef_economia_extra",
    textos: [
      "itens da loja dao mais dano ou sao cosmeticos", "as skins mudam status de dano", "os itens alteram atributos"
    ]
  },
  {
    intent: "indef_operador",
    textos: [
      "como virar operador do jogo", "como conseguir o cargo de operador", "como ganhar a skin minecraft azul de operador"
    ]
  },
  {
    intent: "indef_regras",
    textos: [
      "qual o tempo limite da partida", "tem cronometro para acabar a luta", "a partida acaba por tempo"
    ]
  },
  {
    intent: "indef_codigos",
    textos: [
      "quais codigos estao ativos agora", "me passa um codigo valido",
      "qual a lista de codigos promocionais funcionando", "quando o codigo expira"
    ]
  },
  {
    intent: "indef_conta_senha",
    textos: [
      "como excluir minha conta da nuvem definitivamente", "como trocar meu email de login", "conflito ao sincronizar nuvem"
    ]
  },
  {
    intent: "indef_instalacao",
    textos: [
      "quais os requisitos minimos do jogo", "quais navegadores sao compativeis", "requisitos minimos de hardware"
    ]
  },
  {
    intent: "indef_chat_extras",
    textos: [
      "qual o limite maximo de amigos", "tem filtro de palavras no chat do jogo", "como bloquear alguem no chat de amigos"
    ]
  },
  {
    intent: "maestria_patentes",
    textos: [
      "como funcionam as patentes de maestria",
      "quais sao os subniveis das patentes",
      "o que e recruta soldado veterano campeao soberano",
      "quantos pontos preciso para subir de patente",
      "patente mexe no ranking global",
      "como funciona o historico mensal de patentes",
      "reset parcial de temporada tira quantos subniveis",
      "para que serve o botao regua e piramide nas patentes",
      "onde vejo onde estou na patente",
      "tem regra anti farm nas patentes",
      "ficar parado da ponto de patente ou zero",
      "sobra de pontos transborda para o proximo subnivel",
      "patente individual soma ou tira pontos do ranking"
    ]
  },
  {
    intent: "privacidade_inspecao",
    textos: [
      "como deixar meu perfil privado",
      "onde fica a aba privacidade nas configuracoes",
      "como ativar tudo privado",
      "como ocultar para amigos dos amigos",
      "o que aparece no ver detalhes do ranking",
      "como esconder meu saldo de laminacoins no ranking",
      "o que faz o botao tampar tudo no ranking",
      "como tampar um jogador especifico no ranking",
      "meus dados privados aparecem para terceiros",
      "como esconder minhas moedas e vitorias dos outros",
      "tampar todos os emotes no ranking de uma vez"
    ]
  },
  {
    intent: "emotes_pos_luta",
    textos: [
      "como funcionam os emotes de vitoria",
      "quais emotes existem na loja",
      "emote do guerreiro mago e robo cyber",
      "como equipar emote automatico pos luta",
      "o emote de farpa aparece no online",
      "emotes dao mais dano ou sao cosmeticos",
      "por que nao consigo pular a tela final durante o emote",
      "como ver o emote do jogador no ranking",
      "a farpa do vencedor roda sozinha ao acabar a luta",
      "botao pular fica bloqueado por causa do emote"
    ]
  },
  {
    intent: "reliquias_combate",
    textos: [
      "como funcionam as reliquias especiais",
      "para que serve o sigilo de ferro",
      "o que faz o orbe de eter e nucleo de sobrecarga",
      "quantos slots de reliquias existem",
      "reliquias podem dar mais dano ou vida"
    ]
  }
];
