/* =====================================================================
   PVP Livre — Orquestrador Híbrido de Ações da IA na Interface (Chat)
   - Normalizador inteligente (gírias + typos PT-BR + edit-distance-1).
   - Parser determinístico amplo + Mini Rede Neural de Ações UI (fallback).
   - Múltiplas variações de resposta para todos os cenários interativos.
   - Permissões estritamente granulares por menu/subaba + eventos DOM reais.
   ===================================================================== */
(function (root) {
  'use strict';

  var MAX_PASSOS_PADRAO = 24;
  var TIMEOUT_BRIDGE_MS = 18000;

  var ESCOPOS_IA = Object.freeze({
    rankings: 'Menu: Rankings',
    conta: 'Menu: Conta',
    amigos: 'Menu: Amigos',
    loja: 'Menu: Loja',
    loja_personagem: 'Loja > Personagem',
    loja_espada: 'Loja > Espada',
    loja_escudo: 'Loja > Escudo',
    modos_bot: 'Menu: Jogar > Dificuldade do Robô',
    missoes: 'Menu: Missões da Arena',
    online_lobby: 'Menu: Jogar Online (Tickets)',
    replays: 'Menu: Replays Locais',
    config_menu: 'Menu: Configurações',
    config_video: 'Configurações > Gráficos',
    config_controles: 'Configurações > Controles',
    config_audio: 'Configurações > Áudio',
    config_jogo: 'Configurações > Jogo (Geral)'
  });

  var MAPA_ERROS_UI = {
    agr: 'agora', ag: 'agora', hj: 'hoje', qnt: 'quantos', qnts: 'quantos', qntas: 'quantas',
    pfv: 'por favor', pfvr: 'por favor', obg: 'obrigado', obgd: 'obrigado', vlw: 'valeu',
    blz: 'beleza', tbm: 'tambem', tb: 'tambem', msm: 'mesmo', mtd: 'metade',
    cfg: 'configuracoes', configs: 'configuracoes', config: 'configuracoes',
    cobinacao: 'combinacao', conbinacao: 'combinacao', combinassao: 'combinacao', combinazao: 'combinacao',
    combinar: 'combinacao', misturinha: 'mistura', misturando: 'misturando',
    persoangem: 'personagem', persongem: 'personagem', personagen: 'personagem', personajens: 'personagens',
    ekipa: 'equipa', ekip: 'equipa', ekipar: 'equipar', ekipe: 'equipe', eqipa: 'equipa',
    iquipa: 'equipa', iquipar: 'equipar',
    desblokeia: 'desbloqueia', desblokear: 'desbloquear', desbloquiar: 'desbloquear', desbloq: 'desbloqueio',
    otimisa: 'otimiza', otimisar: 'otimizar', otimise: 'otimize', optimiza: 'otimiza',
    optmiza: 'otimiza', optimise: 'otimize',
    grafikos: 'graficos', grafiko: 'grafico',
    tiket: 'ticket', tikets: 'tickets', tiquete: 'ticket', tiquetes: 'tickets',
    misoes: 'missoes', misao: 'missao', missaos: 'missoes',
    conpra: 'compra', conprar: 'comprar', aluguer: 'alugar',
    volumi: 'volume', espda: 'espada', esucdo: 'escudo', guereiro: 'guerreiro',
    sombriu: 'sombrio', ranque: 'ranking', rank: 'ranking', rankin: 'ranking',
    tabelinha: 'tabela', amgs: 'amigos', podiun: 'podio',
    oline: 'online', onlien: 'online', onine: 'online', onlne: 'online', onlini: 'online', onlaine: 'online',
    repleys: 'replays', repley: 'replay', riplay: 'replay', riplays: 'replays',
    replai: 'replay', replais: 'replays', repays: 'replays', repay: 'replay',
    goupes: 'golpes', goupe: 'golpe', esrou: 'estou', estu: 'estou', dessse: 'desse',
    operado: 'operador', operadror: 'operador', opreador: 'operador',
    gravacoes: 'gravacoes', gravacao: 'gravacao',
    estrategia: 'estrategia', estratejia: 'estrategia', estrategias: 'estrategias', estratejias: 'estrategias',
    aleatoria: 'aleatorio', random: 'aleatorio', aleatoriamente: 'aleatorio',
    doida: 'maluca', doido: 'maluca', maluco: 'maluca', louco: 'louca'
  };

  var PALAVRAS_CHAVE_UI = [
    'combinacao', 'misturando', 'mistura', 'aleatorio', 'maluca', 'personagem', 'personagens',
    'espada', 'espadas', 'escudo', 'escudos', 'otimize', 'otimizar', 'desbloquear',
    'desbloqueie', 'desbloqueei', 'resgatar', 'resgate', 'ranking', 'tabela', 'missoes',
    'tickets', 'configuracoes', 'operador', 'guerreiro', 'cibernetico', 'sombrio', 'cristal',
    'solar', 'silencioso', 'prontidao', 'equipamento', 'inventario', 'completo', 'completa',
    'automatico', 'familia', 'podio', 'amigos', 'convites', 'recompensa',
    'online', 'replays', 'replay', 'gravacao', 'gravar', 'liberei'
  ];

  var RX_VERBO_ACAO = /\b(vai|va|abra|abre|acesse|acessa|entre|entra|navegue|navega|clique|clica|role|rola|olhe|olha|veja|ve|verifique|verifica|confira|confere|consulte|consulta|leia|le|mostre|mostra|me fale|fale|me diga|diga|me traga|traga|liste|lista|puxe|altere|altera|mude|muda|troque|troca|ajuste|ajusta|configure|configura|otimize|otimiza|otimizar|melhore|melhora|melhorar|acelere|acelera|faca|faz|crie|cria|monte|monta|sorteie|sorteia|misture|mistura|ative|ativa|ligue|liga|desative|desativa|desligue|desliga|mute|muta|desmute|silencie|silencia|aumente|aumenta|suba|sube|sobe|diminua|diminui|abaixe|abaixa|reduza|reduz|tire|tira|remova|coloque|coloca|bote|bota|deixe|deixa|ponha|poe|equipe|equipa|equipar|use|usar|compre|compra|comprar|adquira|adquire|alugue|aluga|alugar|teste|testa|testar|tocar|toque|resgate|resgata|resgatar|colete|coleta|coletar|desbloqueie|desbloqueia|desbloquear|libere|libera|liberar|pegue|pega|pegar)\b/;

  var REGRAS_CONFIG = [
    /* Gráficos */
    { aba: 'video', escopo: 'config_video', rotulo: 'Predefinição', tipo: 'sel', termos: ['predefinicao grafica', 'qualidade grafica', 'predefinicao'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Resolução da imagem', tipo: 'range', min: 40, max: 100, termos: ['resolucao da imagem', 'resolucao de imagem', 'resolucao'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Limite de FPS', tipo: 'sel', termos: ['limite de fps', 'taxa de fps', 'fps maximo', 'travar fps', 'fps'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Mostrar contador de FPS', tipo: 'liga', termos: ['contador de fps', 'mostrar fps', 'exibir fps'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Clima', tipo: 'sel', termos: ['clima da arena', 'clima do jogo', 'clima', 'tempo da arena'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Chuva e tempestade', tipo: 'liga', termos: ['chuva e tempestade', 'chuva', 'tempestade'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Névoa', tipo: 'liga', termos: ['nevoa'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Nuvens', tipo: 'liga', termos: ['nuvens'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Raios de luz', tipo: 'liga', termos: ['raios de luz'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Sombras', tipo: 'sel', termos: ['sombras', 'sombra'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Partículas', tipo: 'sel', termos: ['particulas', 'particula'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Brilho (bloom)', tipo: 'liga', termos: ['brilho', 'bloom'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Granulação de filme', tipo: 'liga', termos: ['granulacao', 'grao'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Vinheta', tipo: 'liga', termos: ['vinheta'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Rastro da lâmina', tipo: 'liga', termos: ['rastro da lamina', 'rastro'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Tremor de tela', tipo: 'liga', termos: ['tremor de tela', 'tremor'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Números de dano', tipo: 'liga', termos: ['numeros de dano'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Sangue e ragdoll', tipo: 'liga', termos: ['sangue e ragdoll', 'sangue', 'ragdoll'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Gore (membros decepados)', tipo: 'liga', termos: ['gore', 'membros decepados'] },
    { aba: 'video', escopo: 'config_video', rotulo: 'Suavizar imagem', tipo: 'liga', termos: ['suavizar imagem'] },

    /* Áudio */
    { aba: 'audio', escopo: 'config_audio', rotulo: 'Mudo', tipo: 'liga', termos: ['mudo', 'mutar', 'silenciar', 'som do jogo', 'silencioso'] },
    { aba: 'audio', escopo: 'config_audio', rotulo: 'Volume geral', tipo: 'range', min: 0, max: 100, termos: ['volume geral', 'volume do jogo', 'volume'] },
    { aba: 'audio', escopo: 'config_audio', rotulo: 'Efeitos', tipo: 'range', min: 0, max: 100, termos: ['volume dos efeitos', 'efeitos sonoros', 'efeitos', 'sfx'] },
    { aba: 'audio', escopo: 'config_audio', rotulo: 'Som ambiente', tipo: 'range', min: 0, max: 100, termos: ['som ambiente', 'volume ambiente'] },
    { aba: 'audio', escopo: 'config_audio', rotulo: 'Testar som', tipo: 'acao', termos: ['testar som', 'testa o som', 'teste o som', 'testar o som', 'testar audio', 'tocar som de teste'] },

    /* Controles */
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Tipo de controle', tipo: 'sel', termos: ['tipo de controle', 'modo de controle'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Atacar com clique do mouse', tipo: 'liga', termos: ['atacar com clique', 'clique do mouse'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Tamanho dos botões', tipo: 'range', min: 90, max: 220, termos: ['tamanho dos botoes', 'tamanho do botao'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Opacidade dos botões', tipo: 'range', min: 10, max: 100, termos: ['opacidade dos botoes', 'transparencia dos botoes'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Botão de ataque na tela', tipo: 'liga', termos: ['botao de ataque na tela', 'botao de ataque'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Tocar na arena para atacar', tipo: 'liga', termos: ['tocar na arena'] },
    { aba: 'controles', escopo: 'config_controles', rotulo: 'Vibrar ao acertar', tipo: 'liga', termos: ['vibrar ao acertar', 'vibracao'] },

    /* Jogo */
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Dificuldade do robô', tipo: 'sel', termos: ['dificuldade padrao do robo', 'dificuldade padrao'] },
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Selo de operador ✔️ no nome', tipo: 'liga', termos: ['selo de operador', 'selo no nome'] },
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Envios por segundo', tipo: 'sel', termos: ['envios por segundo', 'taxa de envio'] },
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Suavizar movimento do rival', tipo: 'liga', termos: ['suavizar movimento', 'interpolar'] },
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Telemetria anônima do Bot Humano', tipo: 'liga', termos: ['telemetria'] },
    { aba: 'jogo', escopo: 'config_jogo', rotulo: 'Gravação de Partidas Locais', tipo: 'liga', termos: ['gravacao de partidas locais', 'gravacao de partidas', 'gravacao local', 'gravar partidas', 'gravar replays', 'gravacao de replays', 'replays locais'] }
  ];

  var ultimoIndiceVariacaoUi = {};
  function escolherVariacaoUi(chave, lista) {
    if (!Array.isArray(lista) || !lista.length) return '';
    if (lista.length === 1) return lista[0];
    var ant = typeof ultimoIndiceVariacaoUi[chave] === 'number' ? ultimoIndiceVariacaoUi[chave] : -1;
    var idx = (ant + 1) % lista.length;
    ultimoIndiceVariacaoUi[chave] = idx;
    return lista[idx];
  }

  function dist1Ui(a, b) {
    var la = a.length;
    var lb = b.length;
    if (Math.abs(la - lb) > 1) return 2;
    var i = 0;
    var j = 0;
    var edits = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i += 1;
        j += 1;
      } else {
        edits += 1;
        if (edits > 1) return 2;
        if (la > lb) i += 1;
        else if (lb > la) j += 1;
        else { i += 1; j += 1; }
      }
    }
    if (i < la || j < lb) edits += 1;
    return edits;
  }

  function corrigirPalavraUi(w) {
    if (MAPA_ERROS_UI[w]) return MAPA_ERROS_UI[w];
    if (w.length < 5) return w;
    if (PALAVRAS_CHAVE_UI.indexOf(w) >= 0) return w;
    for (var i = 0; i < PALAVRAS_CHAVE_UI.length; i++) {
      var cand = PALAVRAS_CHAVE_UI[i];
      if (cand[0] === w[0] && dist1Ui(w, cand) === 1) {
        return cand;
      }
    }
    return w;
  }

  function normalizar(texto) {
    var base = String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\bon[\s-]+line\b/g, 'online')
      .replace(/\blamina\s+coins?\b/g, 'laminacoins')
      .replace(/\bop\s+(modo|menu|jogo|bot|ranking|chat|suporte|replay|replays|online|multiplayer)\b/g, 'o $1')
      .replace(/(.)\1{2,}/g, '$1$1')
      .replace(/[^a-z0-9@%\s?!.,;:-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!base) return '';
    return base.split(' ').map(function (tok) {
      var m = tok.match(/^([a-z0-9@%]+)([?!.,;:-]*)$/);
      if (!m) return tok;
      return corrigirPalavraUi(m[1]) + (m[2] || '');
    }).join(' ');
  }

  function normalizarSemPontuacao(texto) {
    return normalizar(texto).replace(/[?!.,;:-]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function rotuloEscopo(escopo) {
    return ESCOPOS_IA[escopo] || escopo;
  }

  /* =====================================================================
     Mini Rede Neural Dedicada de Ações UI (MLP leve em Float32Array)
     Atua como fallback inteligente quando frases criativas escapam às regex.
     ===================================================================== */
  var DATASET_UI_NLP = [
    { intent: 'ui_loja_combinacao', textos: [
      'faca uma combinacao maluca na loja', 'mistura os itens dos personagens pra mim',
      'faz um visual aleatorio misturado na loja', 'me surpreenda com uma combinacao diferente na loja',
      'monta um combo misturado de personagem espada e escudo', 'sorteia um visual maluco pra minha conta'
    ] },
    { intent: 'ui_loja_padrao', textos: [
      'volta pro visual padrao do guerreiro', 'coloca meu equipamento inicial de novo',
      'equipa o kit basico inicial na loja'
    ] },
    { intent: 'ui_loja_auditoria', textos: [
      'eu tenho todos os itens da loja', 'o que falta eu comprar na loja',
      'quais itens da loja estao liberados pra mim', 'o que eu consigo comprar com minhas moedas na loja',
      'qual meu kit equipado no momento'
    ] },
    { intent: 'ui_otimizar_max', textos: [
      'otimize meu jogo no maximo', 'deixe o jogo mais leve pra rodar liso',
      'melhora o fps e tira o lag das configuracoes', 'reduza tudo nos graficos para maximo desempenho'
    ] },
    { intent: 'ui_otimizar_ultra', textos: [
      'coloca os graficos todos no maximo ultra', 'deixe o jogo lindo com qualidade maxima',
      'aumenta todos os efeitos graficos pro talo'
    ] },
    { intent: 'ui_modo_familia', textos: [
      'ative o modo familia sem sangue', 'deixe o jogo apropriado sem violencia e gore',
      'tira a violencia visual e sangue do jogo'
    ] },
    { intent: 'ui_silenciar', textos: [
      'deixe o jogo completamente silencioso', 'tira todo o audio e deixa mudo agora',
      'zere ou silencie o som do jogo pra mim'
    ] },
    { intent: 'ui_ranking_top50', textos: [
      'abra a tabela de classificacao global', 'mostre o placar dos melhores jogadores',
      'me traga a lista do ranking global'
    ] },
    { intent: 'ui_ranking_podio', textos: [
      'quem esta no podio do jogo agora', 'mostre o top 3 da tabela global'
    ] },
    { intent: 'ui_ranking_contagem', textos: [
      'quantas pessoas tem na tabela', 'quantos jogadores estao no placar global'
    ] },
    { intent: 'ui_ranking_sou_top1', textos: [
      'eu sou o top um da tabela', 'estou em primeiro lugar no placar'
    ] },
    { intent: 'ui_bots_desbloqueados', textos: [
      'quantos bots eu ja desbloqueei', 'quais robos estao liberados pra eu enfrentar',
      'me fala meu progresso na escada dos robos'
    ] },
    { intent: 'ui_bots_proximo_alugar', textos: [
      'aluga o proximo bot da fila por 24h', 'pega o aluguel diario do proximo robo pra mim'
    ] },
    { intent: 'ui_missoes_resgatar', textos: [
      'resgate todas as recompensas prontas das missoes', 'colete os premios das minhas missoes concluidas'
    ] },
    { intent: 'ui_missoes_contagem', textos: [
      'quantas missoes eu ja desbloqueei', 'como estao minhas missoes na arena agora',
      'qual missao esta mais perto de concluir'
    ] },
    { intent: 'ui_missoes_status_desbloqueio', textos: [
      'eu ja liberei o menu de missoes', 'ja liberei as missoes na minha conta',
      'o painel de missoes ja esta liberado pra mim', 'minhas missoes estao desbloqueadas ou bloqueadas'
    ] },
    { intent: 'ui_status_operador', textos: [
      'eu sou operador', 'sou operador no jogo', 'minha conta e de operador',
      'tenho selo de operador na minha conta', 'verifica se eu sou operador'
    ] },
    { intent: 'ui_replays_contagem', textos: [
      'quantos replays eu tenho', 'quais replays eu tenho salvos', 'abra meus replays locais',
      'ver minhas gravacoes de partidas', 'quantas partidas gravadas eu tenho'
    ] },
    { intent: 'ui_gravacao_ligar', textos: [
      'ative a gravacao de partidas locais', 'ligue os replays locais nas configuracoes',
      'quero ativar a gravacao de partidas'
    ] },
    { intent: 'ui_tickets_comprar', textos: [
      'compra um ticket online com minhas moedas', 'quero adquirir ingressos pro modo online'
    ] },
    { intent: 'ui_online_prontidao', textos: [
      'estou pronto para jogar online agora', 'o que ainda falta para liberar meu pvp online',
      'consigo entrar em partidas multiplayer na minha conta', 'eu ja liberei o modo online',
      'meu modo online ja esta liberado'
    ] },
    { intent: 'ui_amigos_pedidos', textos: [
      'tenho algum pedido de amizade pendente', 'veja quem me mandou convite na aba de amigos'
    ] },
    { intent: 'ui_conta_resumo', textos: [
      'faz um resumo completo da minha conta e progresso', 'quero ver tudo sobre minha conta moedas bots e missoes',
      'pode me falar tudo que tem na minha conta', 'o que tem na minha conta agora', 'me mostra tudo da minha conta'
    ] },
    { intent: 'ui_audio_testar', textos: [
      'faz um teste de som nas configuracoes', 'toca o som de teste do audio agora'
    ] },
    { intent: 'ui_nao_acao', textos: [
      'como funciona o ranking global', 'como ganhar laminacoins rapido',
      'quais personagens existem na loja', 'o que e laminacoin',
      'quanto custa cada item na loja', 'como funciona o bot humano',
      'o bot humano e pago', 'bot humano precisa comprar',
      'pode me falar mais sobre os golpes finais', 'me de estrategias de luta',
      'pode me falar todos os jeitos de jogar online', 'como funciona a economia desse jogo',
      'eu estou muito confuso com esse jogo', 'qual foi a primeira mensagem que eu te mandei',
      'como funciona a revanche depois da partida', 'como funcionam os replays locais',
      'onde fica o botao de denunciar', 'como funciona a missao mistura louca',
      'o jogo precisa de login para jogar', 'quais sao os controles no teclado',
      'como jogar no celular mobile', 'como recuperar minha senha esquecida',
      'quais os precos da loja', 'oi boa noite tudo bem',
      'muito obrigado ajudou demais', 'voce e muito inteligente',
      'quem criou o pvp livre', 'quanto e 15 vezes 4',
      'explica as regras do escudo e da espada', 'como desativar o sangue no jogo',
      'da pra jogar sem internet contra robo', 'para que serve o ticket online',
      'por que a tela final demora 10 segundos', 'como funciona o suporte 24 horas',
      'o que sao os 10 modelos de missoes dinamicas', 'quais configuracoes de video existem'
    ] }
  ];

  function extrairFeatsUi(textoNorm) {
    var tokens = textoNorm.split(' ').filter(Boolean);
    var feats = [];
    for (var i = 0; i < tokens.length; i++) {
      var w = tokens[i];
      feats.push('w:' + w);
      if (i < tokens.length - 1) feats.push('b:' + w + '_' + tokens[i + 1]);
      if (w.length >= 4) {
        var pad = '^' + w + '$';
        for (var j = 0; j <= pad.length - 3; j++) {
          feats.push('c:' + pad.slice(j, j + 3));
        }
      }
    }
    return feats;
  }

  function criarRedeNeuralUi(dataset) {
    if (typeof Float32Array === 'undefined') {
      return { prever: function () { return { intent: null, confianca: 0 }; } };
    }
    var intents = dataset.map(function (d) { return d.intent; });
    var vocab = {};
    var vocabSize = 0;
    var amostras = [];

    function vetorizar(frase) {
      var vistos = {};
      var idxArr = [];
      var fs = extrairFeatsUi(normalizarSemPontuacao(frase));
      for (var k = 0; k < fs.length; k++) {
        var id = vocab[fs[k]];
        if (id !== undefined && !vistos[id]) {
          vistos[id] = true;
          idxArr.push(id);
        }
      }
      return idxArr;
    }

    for (var c = 0; c < dataset.length; c++) {
      for (var t = 0; t < dataset[c].textos.length; t++) {
        var fs = extrairFeatsUi(normalizarSemPontuacao(dataset[c].textos[t]));
        for (var f = 0; f < fs.length; f++) {
          if (vocab[fs[f]] === undefined) {
            vocab[fs[f]] = vocabSize;
            vocabSize += 1;
          }
        }
      }
    }

    for (var c2 = 0; c2 < dataset.length; c2++) {
      for (var t2 = 0; t2 < dataset[c2].textos.length; t2++) {
        amostras.push({ indices: vetorizar(dataset[c2].textos[t2]), classe: c2 });
      }
    }

    var H = 56;
    var C = intents.length;
    var F = vocabSize;
    var W1 = new Float32Array(F * H);
    var b1 = new Float32Array(H);
    var W2 = new Float32Array(H * C);
    var b2 = new Float32Array(C);

    var seed = 4242;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    }
    var s1 = Math.sqrt(2 / (F + H));
    var s2 = Math.sqrt(2 / (H + C));
    for (var i = 0; i < W1.length; i++) W1[i] = rand() * s1;
    for (var j = 0; j < W2.length; j++) W2[j] = rand() * s2;

    function forward(indices) {
      var h = new Float32Array(H);
      for (var hj = 0; hj < H; hj++) h[hj] = b1[hj];
      var nf = indices.length > 0 ? 1 / Math.sqrt(indices.length) : 1;
      for (var k = 0; k < indices.length; k++) {
        var base = indices[k] * H;
        for (var hj2 = 0; hj2 < H; hj2++) h[hj2] += W1[base + hj2] * nf;
      }
      for (var hj3 = 0; hj3 < H; hj3++) if (h[hj3] < 0) h[hj3] = 0;

      var logits = new Float32Array(C);
      var maxL = -Infinity;
      for (var ci = 0; ci < C; ci++) {
        var sum = b2[ci];
        for (var hj4 = 0; hj4 < H; hj4++) sum += h[hj4] * W2[hj4 * C + ci];
        logits[ci] = sum;
        if (sum > maxL) maxL = sum;
      }
      var probs = new Float32Array(C);
      var expSum = 0;
      for (var ci2 = 0; ci2 < C; ci2++) {
        probs[ci2] = Math.exp(logits[ci2] - maxL);
        expSum += probs[ci2];
      }
      for (var ci3 = 0; ci3 < C; ci3++) probs[ci3] /= expSum;
      return { h: h, probs: probs, nf: nf };
    }

    var dH = new Float32Array(H);
    var ordem = [];
    for (var oi = 0; oi < amostras.length; oi++) ordem.push(oi);

    for (var ep = 0; ep < 110; ep++) {
      var lr = 0.25 / (1 + ep * 0.015);
      for (var oi2 = ordem.length - 1; oi2 > 0; oi2--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        var sw = seed % (oi2 + 1);
        var tmp = ordem[oi2];
        ordem[oi2] = ordem[sw];
        ordem[sw] = tmp;
      }
      for (var a = 0; a < ordem.length; a++) {
        var am = amostras[ordem[a]];
        if (!am.indices.length) continue;
        var fw = forward(am.indices);
        for (var hj5 = 0; hj5 < H; hj5++) dH[hj5] = 0;
        for (var ci4 = 0; ci4 < C; ci4++) {
          var dLogit = fw.probs[ci4] - (ci4 === am.classe ? 1 : 0);
          b2[ci4] -= lr * dLogit;
          for (var hj6 = 0; hj6 < H; hj6++) {
            var idx = hj6 * C + ci4;
            dH[hj6] += dLogit * W2[idx];
            W2[idx] -= lr * (dLogit * fw.h[hj6] + 0.0003 * W2[idx]);
          }
        }
        for (var hj7 = 0; hj7 < H; hj7++) {
          if (fw.h[hj7] <= 0) dH[hj7] = 0;
          else b1[hj7] -= lr * dH[hj7];
        }
        for (var k2 = 0; k2 < am.indices.length; k2++) {
          var base2 = am.indices[k2] * H;
          for (var hj8 = 0; hj8 < H; hj8++) {
            if (dH[hj8] !== 0) W1[base2 + hj8] -= lr * (dH[hj8] * fw.nf + 0.0003 * W1[base2 + hj8]);
          }
        }
      }
    }

    return {
      prever: function (textoNorm) {
        var idxs = vetorizar(textoNorm);
        if (!idxs.length) return { intent: null, confianca: 0 };
        var fw = forward(idxs);
        var melhorIdx = 0;
        for (var ci = 1; ci < C; ci++) {
          if (fw.probs[ci] > fw.probs[melhorIdx]) melhorIdx = ci;
        }
        return { intent: intents[melhorIdx], confianca: fw.probs[melhorIdx] };
      }
    };
  }

  var redeNeuralUi = criarRedeNeuralUi(DATASET_UI_NLP);

  function limparPreambuloEducado(norm) {
    var atual = String(norm || '').trim();
    var rxInicio = /^(?:oi|ola|opa|entao|bom dia|boa tarde|boa noite|por favor|pfv|pf|por gentileza|gentileza|faz um favor(?: e)?|faca o favor(?: de)?|voce poderia|vc poderia|poderia|seria possivel(?: voce| vc)?|tem como(?: voce| vc)?|da pra(?: voce| vc)?|da para(?: voce| vc)?|quero que(?: voce| vc)?|queria que(?: voce| vc)?|gostaria que(?: voce| vc)?|preciso que(?: voce| vc)?|voce consegue|vc consegue|consegue|voce pode|vc pode|pode|agora|e|tambem)\s+/;
    for (var i = 0; i < 6; i++) {
      var prox = atual.replace(rxInicio, '').trim();
      if (prox === atual) break;
      atual = prox;
    }
    atual = atual.replace(/(?:\s+(?:por favor|pfv|pf|por gentileza|pra mim|para mim|por mim|agora))+$/g, '').trim();
    return atual;
  }

  function dividirClausulasInteligente(norm) {
    var protegido = norm
      .replace(/\bsangue e ragdoll\b/g, 'sangue __E__ ragdoll')
      .replace(/\bchuva e tempestade\b/g, 'chuva __E__ tempestade')
      .replace(/\bteclado e mouse\b/g, 'teclado __E__ mouse');
    var partes = protegido.split(/\s*(?:,|;|\be\b|\bdepois\b|\btambem\b|\ba[ií]\b)\s*/).filter(Boolean);
    if (!partes.length) partes = [protegido];
    return partes.map(function (p) {
      return p.replace(/__E__/g, 'e').trim();
    });
  }

  function extrairIntencaoBooleana(norm, termosAlvo) {
    var ligar = /\b(ative|ativa|ativar|ligue|liga|ligar|habilite|habilita|habilitar|reativar|desmutar|desmute|coloque|coloca|bote|bota|deixe|deixa)\b/.test(norm);
    var desligar = /\b(desative|desativa|desativar|desligue|desliga|desligar|desabilite|desabilita|desabilitar|remova|tire|tira|mutar|mute|silencie|silencia|silenciar)\b/.test(norm);

    if (termosAlvo && termosAlvo.indexOf('mudo') >= 0) {
      if (/\b(mutar|mute|silencie|silencia|silenciar|silencioso|deixar mudo|colocar no mudo|ativar mudo|ligar mudo|bota no mudo|coloca no mudo|sem som|tira todo o som)\b/.test(norm)) {
        return true;
      }
      if (/\b(desmutar|desmute|tirar do mudo|tirar o mudo|tira do mudo|desativar mudo|desligar mudo|volta o som|voltar o som|ativar o som|liga o som)\b/.test(norm)) {
        return false;
      }
    }

    if (desligar && !ligar) return false;
    if (ligar && !desligar) return true;
    return null;
  }

  function extrairAjusteRange(clausula, norm, regra) {
    var fonte = clausula || norm;
    var m = fonte.match(/\b(\d{1,3})\s*%?/);
    if (!m && clausula !== norm) m = norm.match(/\b(\d{1,3})\s*%?/);
    if (m) {
      var n = parseInt(m[1], 10);
      if (Number.isFinite(n)) return { valorDesejado: n };
    }

    var min = typeof regra.min === 'number' ? regra.min : 0;
    var max = typeof regra.max === 'number' ? regra.max : 100;

    if (/\b(maximo|no maximo|talo|no talo|100%|tudo|cheio)\b/.test(fonte)) {
      return { valorDesejado: max };
    }
    if (/\b(metade|no meio|meio)\b/.test(fonte)) {
      return { valorDesejado: Math.round((min + max) / 2) };
    }
    if (/\b(minimo|no minimo|zera|zero)\b/.test(fonte)) {
      return { valorDesejado: min };
    }
    if (/\b(aumente|aumenta|suba|sube|sobe|mais alto)\b/.test(fonte)) {
      return { deltaRelativo: 20 };
    }
    if (/\b(diminua|diminui|abaixe|abaixa|reduza|reduz|mais baixo)\b/.test(fonte)) {
      return { deltaRelativo: -20 };
    }
    return null;
  }

  function extrairValorSelect(norm, rotulo) {
    if (rotulo === 'Predefinição') {
      var presets = ['ultra', 'alta', 'media', 'baixa', 'auto'];
      for (var i = 0; i < presets.length; i++) {
        if (new RegExp('\\b' + presets[i] + '\\b').test(norm)) return presets[i];
      }
    }
    if (rotulo === 'Tipo de controle') {
      if (/\b(teclado|pc|computador)\b/.test(norm)) return 'teclado';
      if (/\b(toque|celular|mobile|touch)\b/.test(norm)) return 'toque';
      if (/\bauto\b/.test(norm)) return 'auto';
    }
    if (rotulo === 'Dificuldade do robô') {
      var diffs = ['humano', 'impossivel', 'dificil', 'medio', 'facil'];
      for (var j = 0; j < diffs.length; j++) {
        if (new RegExp('\\b' + diffs[j] + '\\b').test(norm)) return diffs[j];
      }
    }
    if (rotulo === 'Clima') {
      var climas = [
        { val: 'auto', rx: /\b(sorteado|aleatorio|automatico|auto)\b/ },
        { val: '0', rx: /\b(manha clara)\b/ },
        { val: '1', rx: /\b(por do sol)\b/ },
        { val: '2', rx: /\b(ceu nublado|nublado)\b/ },
        { val: '3', rx: /\b(tempestade)\b/ },
        { val: '4', rx: /\b(noite estrelada|noite)\b/ },
        { val: '5', rx: /\b(nevoa da manha|nevoa)\b/ },
        { val: '6', rx: /\b(chuva fina)\b/ }
      ];
      for (var c = 0; c < climas.length; c++) {
        if (climas[c].rx.test(norm)) return climas[c].val;
      }
    }
    if (rotulo === 'Sombras') {
      if (/\b(nenhuma|desligada|desligadas|sem sombra|sem sombras)\b/.test(norm)) return 'nenhuma';
      if (/\b(simples)\b/.test(norm)) return 'simples';
      if (/\b(suaves|suave)\b/.test(norm)) return 'suave';
    }
    if (rotulo === 'Partículas') {
      if (/\b(desligadas|desligada|nenhuma|sem particulas|zero)\b/.test(norm)) return '0';
      if (/\b(poucas|pouca|baixo)\b/.test(norm)) return '0.5';
      if (/\b(normais|normal|medio|media)\b/.test(norm)) return '1';
      if (/\b(muitas|muita|alto|maximo)\b/.test(norm)) return '1.5';
    }
    if (rotulo === 'Limite de FPS') {
      if (/\b(sem limite|ilimitado)\b/.test(norm)) return '0';
      var mFps = norm.match(/\b(30|45|60|90|120)\b/);
      if (mFps) return mFps[1];
    }
    if (rotulo === 'Envios por segundo') {
      var mEnv = norm.match(/\b(15|20|30|60)\b/);
      if (mEnv) return mEnv[1];
    }
    return null;
  }

  function ehPerguntaCapacidadeUi(norm) {
    if (!norm) return false;
    var falaSobreInteracao = /\b(interagir|interage|interacao|mexer|mexe|controlar|controla|navegar|navega|agir|atuar|clicar|fazer acoes?|acessar)\b/.test(norm) &&
      /\b(minha conta|na conta|com a conta|meu jogo|interface|menus?|telas?|configuracoes)\b/.test(norm);
    var tomDeConsulta = /\b(vc|voce|ia|assistente|suporte|pode|consegue|sabe|ta|esta|o que|quais|como|permite|ativ[oa]|ativad[oa]|ligad[oa]|habilitad[oa]|funcionando)\b/.test(norm);
    if (falaSobreInteracao && tomDeConsulta) return true;
    if (/\bo que\b.*\b(vc|voce|a ia|o suporte|o assistente)\b.*\b(pode|consegue|faz)\b/.test(norm) &&
        /\b(conta|jogo|interface|menus?|configuracoes)\b/.test(norm)) {
      return true;
    }
    return false;
  }

  function ehPerguntaTeoricaSemAcao(norm) {
    if (ehPerguntaCapacidadeUi(norm)) return false;
    var semPont = norm.replace(/[?!.,;:-]/g, ' ').replace(/\s+/g, ' ').trim();
    var pedeAoVivoSeguro = /\b(pra mim|para mim|por mim|minha conta|meu perfil|minha posicao|meu ranking|meus amigos|minhas missoes|meu saldo|meus tickets|meu personagem|minha espada|meu escudo|meus replays|eu tenho|eu ja|eu sou|eu estou|sou operador|ja liberei|estou em|estou pronto|to pronto|to em|ja desbloqueei|ja completei|ja comprei|ja zerei|quantos bots|quantas missoes|quantos replays|quantas pessoas|quantos jogadores|quantos amigos|tudo que tem na minha|o que tem na minha|pedidos de amizade|na tabela|da tabela|top\s*(?:50|10|3|1|um)|primeiro lugar|otimiz|tirar lag|mais leve|combinacao maluca|misturando|kit completo|conjunto completo|meu kit|kit padrao|modo familia|resumo geral|agora|ao vivo|em tempo real|por favor|pfv|poderia|vc pode|voce pode|consegue|voce consegue|quero que|queria que|gostaria que)\b/.test(semPont);
    var iniciaTeorica = /^(como |o que e |o que sao |por que |pq |pra que serve|para que serve|qual a diferenca|quais (?:sao os |sao as |existem )?(?:personagens|espadas|escudos|bots|missoes|modos|configuracoes|precos|tickets)|explica|explique|me explique|tem como |da pra |da para |existe )\b/.test(semPont);
    return iniciaTeorica && !pedeAoVivoSeguro;
  }

  function detectarCategoriaLoja(texto, temAcaoExplicita) {
    if (/\b(rastro da lamina|laminacoins?)\b/.test(texto) && !/\b(espada|lamina solar)\b/.test(texto)) {
      // evita falso positivo
    } else if (/\b(espada|espadas|lamina solar)\b/.test(texto)) {
      return 'espada';
    }
    if (/\b(escudo|escudos)\b/.test(texto)) {
      return 'escudo';
    }
    if (/\b(personagem|personagens|skin|skins|boneco|avatar)\b/.test(texto)) {
      return 'personagem';
    }
    if (temAcaoExplicita) {
      if (/\b(cristal)\b/.test(texto)) return 'escudo';
      if (/\b(solar)\b/.test(texto)) return 'espada';
      if (/\b(cibernetico|mago sombrio|guerreiro de armadura)\b/.test(texto)) return 'personagem';
    }
    return null;
  }

  function extrairAlvoItemLoja(clausulaLimpa, aba) {
    var txt = limparPreambuloEducado(clausulaLimpa);
    txt = txt.replace(/\b(por 24h|por um dia|em definitivo|para sempre|na loja|da loja)\b/g, ' ').replace(/\s+/g, ' ').trim();

    var idxPara = txt.search(/\b(para|pro|pra)\b\s+/);
    if (idxPara >= 0) {
      var depois = txt.slice(idxPara).replace(/^(?:para|pro|pra)\s+/, '').trim();
      if (depois && !/^(?:mim|24h)$/.test(depois)) {
        txt = depois;
      }
    } else {
      txt = txt.replace(/^(?:eu\s+)?(?:quero|queria|gostaria de|preciso|pode|por favor)?\s*/g, '').trim();
      txt = txt.replace(new RegExp('^' + RX_VERBO_ACAO.source + '\\s+'), '').trim();
    }

    if (aba === 'personagem') {
      txt = txt.replace(/^(?:o |a |os |as |um |uma |meu |minha )*(?:personagem|skin|boneco|avatar)\s+(?:de |do |da )?/g, '');
    } else {
      txt = txt.replace(/^(?:o |a |os |as |um |uma |meu |minha )+/g, '');
    }
    txt = txt.replace(/^(?:o |a |os |as |um |uma )+/g, '').replace(/[?!.]+$/g, '').trim();

    if (!txt || /^(?:personagem|personagens|skin|skins|espada|espadas|escudo|escudos|itens?|aba|loja)$/.test(txt)) {
      return '';
    }
    return txt;
  }

  function detectarAcaoLojaNaClausula(clausula, normGeral, temVerboGeral) {
    var limpa = limparPreambuloEducado(clausula);
    var temVerboLoja = /\b(equipar|equipe|equipa|trocar|troque|troca|mudar|mude|muda|colocar|coloque|coloca|botar|bote|bota|usar|use|usa|selecionar|selecione|seleciona|escolher|escolha|escolhe|deixar|deixe|deixa|por|ponha|poe|comprar|compre|compra|adquirir|adquira|alugar|alugue|aluga|abrir|abra|abre|ver|veja|ve|mostrar|mostre|mostra|listar|liste|lista|olhar|olhe|olha)\b/.test(limpa) || temVerboGeral;

    if (!temVerboLoja) return null;
    if (/\b(dificuldade|bot|bots|robo|robos|clima|volume|som|fps|sangue|gore|mudo|selo|controle|missao|missoes|ticket|tickets)\b/.test(limpa) &&
        !/\b(personagem|skin|espada|escudo|loja|cibernetico|mago sombrio|lamina solar|cristal)\b/.test(limpa)) {
      return null;
    }

    var aba = detectarCategoriaLoja(limpa, temVerboLoja);
    if (!aba && /\b(loja)\b/.test(limpa)) {
      return {
        kind: 'loja',
        escopo: 'loja',
        escopoRotulo: rotuloEscopo('loja'),
        acao: 'Abrir a Loja e ler os itens e saldo visíveis',
        passoTipo: 'abrir_menu_e_ler_loja'
      };
    }
    if (!aba) return null;

    var modoAcao = null;
    if (/\b(alugar|alugue|aluga|aluguel|24h)\b/.test(limpa)) modoAcao = 'alugar';
    else if (/\b(comprar|compre|compra|adquirir|adquira)\b/.test(limpa)) modoAcao = 'comprar';
    else if (/\b(equipar|equipe|equipa|trocar|troque|troca|mudar|mude|muda|colocar|coloque|coloca|botar|bote|bota|usar|use|usa|selecionar|selecione|seleciona|escolher|escolha|escolhe|deixar|deixe|deixa|ponha|poe)\b/.test(limpa)) {
      modoAcao = 'equipar';
    } else if (/\b(alugar|alugue|aluga|aluguel|24h)\b/.test(normGeral)) {
      modoAcao = 'alugar';
    } else if (/\b(comprar|compre|compra|adquirir|adquira)\b/.test(normGeral)) {
      modoAcao = 'comprar';
    } else if (/\b(equipar|equipe|equipa|trocar|troque|troca|mudar|mude|muda|colocar|coloque|coloca|botar|bote|bota|usar|use|usa|selecionar|selecione|seleciona|escolher|escolha|escolhe|deixar|deixe|deixa|ponha|poe)\b/.test(normGeral)) {
      modoAcao = 'equipar';
    }

    var alvoNome = extrairAlvoItemLoja(limpa, aba);
    var escopoAba = 'loja_' + aba;
    var nomeAbaBonito = aba === 'personagem' ? 'Personagem' : (aba === 'espada' ? 'Espada' : 'Escudo');

    if (modoAcao && alvoNome) {
      var verboBonito = modoAcao === 'comprar' ? 'Comprar' : (modoAcao === 'alugar' ? 'Alugar por 24h' : 'Equipar');
      return {
        kind: 'loja_item',
        aba: aba,
        modoAcao: modoAcao,
        alvoNome: alvoNome,
        escopo: escopoAba,
        escopoRotulo: rotuloEscopo(escopoAba),
        acao: verboBonito + ' "' + alvoNome + '" na aba ' + nomeAbaBonito + ' da Loja',
        alteracao: verboBonito + ' "' + alvoNome + '" em Loja > ' + nomeAbaBonito
      };
    }

    if (/\b(abrir|abra|abre|ver|veja|ve|mostrar|mostre|mostra|listar|liste|lista|olhar|olhe|olha|quais|itens|aba|loja)\b/.test(limpa)) {
      return {
        kind: 'loja_aba',
        aba: aba,
        escopo: escopoAba,
        escopoRotulo: rotuloEscopo(escopoAba),
        acao: 'Abrir a aba ' + nomeAbaBonito + ' da Loja e ler os itens visíveis'
      };
    }

    return null;
  }

  function gerarAcoesComboAleatorioLoja(evitarRepetir) {
    var rot = evitarRepetir ? 'Combinação Maluca (Mistura Louca)' : 'Combinação Aleatória';
    return [
      {
        kind: 'loja_item',
        aba: 'personagem',
        modoAcao: 'equipar_aleatorio',
        alvoNome: rot,
        evitarRepetirConjunto: !!evitarRepetir,
        grupoCombo: evitarRepetir ? 'mistura_louca' : 'aleatorio',
        escopo: 'loja_personagem',
        escopoRotulo: rotuloEscopo('loja_personagem'),
        acao: 'Sortear e equipar personagem liberado para ' + rot,
        alteracao: 'Equipar personagem diferente na aba Loja > Personagem'
      },
      {
        kind: 'loja_item',
        aba: 'espada',
        modoAcao: 'equipar_aleatorio',
        alvoNome: rot,
        evitarRepetirConjunto: !!evitarRepetir,
        grupoCombo: evitarRepetir ? 'mistura_louca' : 'aleatorio',
        escopo: 'loja_espada',
        escopoRotulo: rotuloEscopo('loja_espada'),
        acao: 'Sortear e equipar espada liberada para ' + rot,
        alteracao: 'Equipar espada diferente na aba Loja > Espada'
      },
      {
        kind: 'loja_item',
        aba: 'escudo',
        modoAcao: 'equipar_aleatorio',
        alvoNome: rot,
        evitarRepetirConjunto: !!evitarRepetir,
        grupoCombo: evitarRepetir ? 'mistura_louca' : 'aleatorio',
        escopo: 'loja_escudo',
        escopoRotulo: rotuloEscopo('loja_escudo'),
        acao: 'Sortear e equipar escudo liberado para ' + rot,
        alteracao: 'Equipar escudo diferente na aba Loja > Escudo'
      }
    ];
  }

  function gerarAcoesKitFixoLoja(alvoKit, ehKitOp, rotKitNome) {
    return [
      {
        kind: 'loja_item',
        aba: 'personagem',
        modoAcao: 'equipar',
        alvoNome: ehKitOp ? 'operador' : alvoKit,
        selecionarOperador: !!ehKitOp,
        escopo: 'loja_personagem',
        escopoRotulo: rotuloEscopo('loja_personagem'),
        acao: 'Equipar personagem do kit ' + rotKitNome,
        alteracao: 'Equipar personagem (' + rotKitNome + ') em Loja > Personagem'
      },
      {
        kind: 'loja_item',
        aba: 'espada',
        modoAcao: 'equipar',
        alvoNome: ehKitOp ? 'operador' : ('espada ' + alvoKit),
        selecionarOperador: !!ehKitOp,
        escopo: 'loja_espada',
        escopoRotulo: rotuloEscopo('loja_espada'),
        acao: 'Equipar espada do kit ' + rotKitNome,
        alteracao: 'Equipar espada (' + rotKitNome + ') em Loja > Espada'
      },
      {
        kind: 'loja_item',
        aba: 'escudo',
        modoAcao: 'equipar',
        alvoNome: ehKitOp ? 'operador' : ('escudo ' + alvoKit),
        selecionarOperador: !!ehKitOp,
        escopo: 'loja_escudo',
        escopoRotulo: rotuloEscopo('loja_escudo'),
        acao: 'Equipar escudo do kit ' + rotKitNome,
        alteracao: 'Equipar escudo (' + rotKitNome + ') em Loja > Escudo'
      }
    ];
  }

  function construirPlanoDeIntentNeural(intent, norm) {
    switch (intent) {
      case 'ui_loja_combinacao':
        return gerarAcoesComboAleatorioLoja(true);
      case 'ui_loja_padrao':
        return gerarAcoesKitFixoLoja('guerreiro', false, 'Guerreiro (Padrão)');
      case 'ui_loja_auditoria':
        return [{
          kind: 'loja_auditoria',
          subConsulta: /\b(consigo comprar|posso comprar|da pra comprar)\b/.test(norm) ? 'oque_posso_comprar'
            : (/\b(equipado|usando|kit atual)\b/.test(norm) ? 'equipado' : 'todos_itens'),
          escopo: 'loja',
          escopoRotulo: rotuloEscopo('loja'),
          acao: 'Abrir a Loja e verificar todas as abas (Personagem, Espada e Escudo)'
        }];
      case 'ui_otimizar_max':
        return [{
          kind: 'config_otimizar',
          modo: 'desempenho_maximo',
          aba: 'video',
          escopo: 'config_video',
          escopoRotulo: rotuloEscopo('config_video'),
          acao: 'Otimizar gráficos na aba Gráficos',
          alteracao: 'Desempenho máximo (Baixa, 40% resolução, efeitos desligados, FPS sem limite)'
        }];
      case 'ui_otimizar_ultra':
        return [{
          kind: 'config_otimizar',
          modo: 'qualidade_maxima',
          aba: 'video',
          escopo: 'config_video',
          escopoRotulo: rotuloEscopo('config_video'),
          acao: 'Aplicar qualidade máxima na aba Gráficos',
          alteracao: 'Qualidade máxima (Ultra, 100% resolução, sombras suaves)'
        }];
      case 'ui_modo_familia':
        return [{
          kind: 'config_otimizar',
          modo: 'modo_familia',
          aba: 'video',
          escopo: 'config_video',
          escopoRotulo: rotuloEscopo('config_video'),
          acao: 'Ativar Modo Família (desligar sangue e gore)',
          alteracao: 'Sangue e ragdoll → DESLIGADO | Gore → DESLIGADO'
        }];
      case 'ui_silenciar':
        return [{
          kind: 'config_alterar',
          aba: 'audio',
          escopo: 'config_audio',
          escopoRotulo: rotuloEscopo('config_audio'),
          rotulo: 'Mudo',
          valorDesejado: true,
          acao: 'Alterar "Mudo" para LIGADO',
          alteracao: 'Mudo → LIGADO'
        }];
      case 'ui_ranking_top50':
        return [{
          kind: 'ranking', subConsulta: 'lista', escopo: 'rankings',
          escopoRotulo: rotuloEscopo('rankings'), acao: 'Abrir o menu Ranking Global e consultar a tabela',
          passoTipo: 'abrir_menu_e_ler_ranking'
        }];
      case 'ui_ranking_podio':
        return [{
          kind: 'ranking', subConsulta: 'podio', escopo: 'rankings',
          escopoRotulo: rotuloEscopo('rankings'), acao: 'Abrir o menu Ranking Global e ler o pódio',
          passoTipo: 'abrir_menu_e_ler_ranking'
        }];
      case 'ui_ranking_contagem':
        return [{
          kind: 'ranking', subConsulta: 'contagem', escopo: 'rankings',
          escopoRotulo: rotuloEscopo('rankings'), acao: 'Abrir o menu Ranking Global e contar os jogadores',
          passoTipo: 'abrir_menu_e_ler_ranking'
        }];
      case 'ui_ranking_sou_top1':
        return [{
          kind: 'ranking', subConsulta: 'sou_top1', escopo: 'rankings',
          escopoRotulo: rotuloEscopo('rankings'), acao: 'Abrir o menu Ranking Global e checar sua posição #1',
          passoTipo: 'abrir_menu_e_ler_ranking'
        }];
      case 'ui_bots_desbloqueados':
        return [{
          kind: 'bots', subConsulta: 'desbloqueados', escopo: 'modos_bot',
          escopoRotulo: rotuloEscopo('modos_bot'), acao: 'Abrir Jogar → Robô e ler seus bots desbloqueados',
          passoTipo: 'abrir_menu_e_ler_dificuldades_bot'
        }];
      case 'ui_bots_proximo_alugar':
        return [{
          kind: 'bot_escada', dificuldade: 'proximo', modoAcao: 'alugar', escopo: 'modos_bot',
          escopoRotulo: rotuloEscopo('modos_bot'), acao: 'Alugar por 24h o próximo bot da escada',
          alteracao: 'Alugar próximo Bot da escada por 24h'
        }];
      case 'ui_missoes_resgatar':
        return [{
          kind: 'missoes_resgatar', escopo: 'missoes',
          escopoRotulo: rotuloEscopo('missoes'), acao: 'Abrir Missões da Arena e resgatar recompensas prontas',
          alteracao: 'Resgatar recompensas das missões concluídas'
        }];
      case 'ui_missoes_contagem':
        return [{
          kind: 'missoes_ler', subConsulta: 'contagem', escopo: 'missoes',
          escopoRotulo: rotuloEscopo('missoes'), acao: 'Abrir Missões da Arena e consultar seu progresso atual'
        }];
      case 'ui_missoes_status_desbloqueio':
        return [{
          kind: 'missoes_ler', subConsulta: 'status_desbloqueio', escopo: 'missoes',
          escopoRotulo: rotuloEscopo('missoes'), acao: 'Abrir Missões da Arena e verificar se o painel já foi desbloqueado'
        }];
      case 'ui_status_operador':
        return [{
          kind: 'operador_status', escopo: 'config_jogo',
          escopoRotulo: rotuloEscopo('config_jogo'), acao: 'Verificar em Configurações > Jogo se sua conta possui selo de operador',
          passoTipo: 'ler_operador_via_ui'
        }];
      case 'ui_replays_contagem':
        return [{
          kind: 'replays_ler', subConsulta: 'contagem', escopo: 'replays',
          escopoRotulo: rotuloEscopo('replays'), acao: 'Verificar suas gravações no menu Replays Locais',
          passoTipo: 'abrir_menu_e_ler_replays'
        }];
      case 'ui_gravacao_ligar':
        return [{
          kind: 'config_alterar', aba: 'jogo', escopo: 'config_jogo',
          escopoRotulo: rotuloEscopo('config_jogo'), rotulo: 'Gravação de Partidas Locais', valorDesejado: true,
          acao: 'Alterar "Gravação de Partidas Locais" para LIGADO',
          alteracao: 'Gravação de Partidas Locais → LIGADO'
        }];
      case 'ui_tickets_comprar':
        return [{
          kind: 'comprar_ticket', quantidade: 1, escopo: 'online_lobby',
          escopoRotulo: rotuloEscopo('online_lobby'), acao: 'Abrir Jogar Online e comprar 1 Ticket',
          alteracao: 'Comprar 1 Ticket Online (10 LâminaCoins)'
        }];
      case 'ui_online_prontidao':
        return [
          {
            kind: 'saldo_online_ler', subConsulta: 'prontidao_online', escopo: 'online_lobby',
            escopoRotulo: rotuloEscopo('online_lobby'), acao: 'Verificar saldo, Tickets e liberação do Modo Online'
          },
          {
            kind: 'bots', subConsulta: 'desbloqueados', escopo: 'modos_bot',
            escopoRotulo: rotuloEscopo('modos_bot'), acao: 'Verificar progresso na escada dos bots',
            passoTipo: 'abrir_menu_e_ler_dificuldades_bot'
          }
        ];
      case 'ui_amigos_pedidos':
        return [{
          kind: 'amigos', subConsulta: 'pedidos_recebidos', escopo: 'amigos',
          escopoRotulo: rotuloEscopo('amigos'), acao: 'Abrir o menu Amigos e verificar pedidos pendentes',
          passoTipo: 'abrir_menu_e_ler_amigos'
        }];
      case 'ui_conta_resumo':
        return [
          { kind: 'conta', escopo: 'conta', escopoRotulo: rotuloEscopo('conta'), acao: 'Abrir o menu Conta e ler seu perfil', passoTipo: 'abrir_menu_e_ler_conta' },
          { kind: 'saldo_online_ler', subConsulta: 'prontidao_online', escopo: 'online_lobby', escopoRotulo: rotuloEscopo('online_lobby'), acao: 'Ler saldo de moedas/tickets e status online' },
          { kind: 'loja_auditoria', subConsulta: 'todos_itens', escopo: 'loja', escopoRotulo: rotuloEscopo('loja'), acao: 'Verificar seus itens possuídos e equipados na Loja' },
          { kind: 'bots', subConsulta: 'desbloqueados', escopo: 'modos_bot', escopoRotulo: rotuloEscopo('modos_bot'), acao: 'Ler progresso dos bots', passoTipo: 'abrir_menu_e_ler_dificuldades_bot' },
          { kind: 'missoes_ler', subConsulta: 'contagem', escopo: 'missoes', escopoRotulo: rotuloEscopo('missoes'), acao: 'Ler resumo das Missões da Arena' },
          { kind: 'replays_ler', subConsulta: 'contagem', escopo: 'replays', escopoRotulo: rotuloEscopo('replays'), acao: 'Ler quantidade de Replays Locais salvos', passoTipo: 'abrir_menu_e_ler_replays' }
        ];
      case 'ui_audio_testar':
        return [{
          kind: 'config_alterar', aba: 'audio', escopo: 'config_audio',
          escopoRotulo: rotuloEscopo('config_audio'), rotulo: 'Testar som', acaoBotao: true,
          acao: 'Acionar "Testar som" na interface', alteracao: 'Testar som (executar teste)'
        }];
      default:
        return [];
    }
  }

  function analisarPedidoAcaoUi(textoOriginal) {
    var normComPont = normalizar(textoOriginal);
    var norm = normalizarSemPontuacao(textoOriginal);
    if (!norm || ehPerguntaTeoricaSemAcao(normComPont)) return null;

    if (/\b(chave mestre|permitir que a ia interaja|apagar tudo|restaurar tudo|restaurar dados|sair da conta|verificacao de idade|mudar o nick|mudar meu nick)\b/.test(norm) &&
        /\b(ative|ativa|ligue|liga|desative|desliga|mude|muda|altere|altera|clique|apague|saia|defina|define)\b/.test(norm)) {
      return {
        tipo: 'acao_proibida',
        motivo: 'Por segurança, a IA nunca altera a chave mestre, verificação de idade ou nick, não apaga dados salvos nem desconecta sua conta. Você pode ajustar isso manualmente em **Configurações → Jogo**.'
      };
    }

    var acoes = [];
    var temVerboAcao = RX_VERBO_ACAO.test(norm);

    /* 1. Resumo Geral / Raio-X da Conta */
    var querResumoConta = /\b(resumo geral|tudo que tem na minha conta|tudo da minha conta|tudo que eu tenho na conta|o que tem na minha conta|o que eu tenho na conta|como ta minha conta|como esta minha conta|meu progresso no jogo|status completo|me mostra tudo da minha conta|me fala tudo da minha conta)\b/.test(norm);
    if (querResumoConta) {
      acoes = acoes.concat(construirPlanoDeIntentNeural('ui_conta_resumo', norm));
    }

    /* 2. Otimização / Modo Família / Qualidade Gráfica em Lote */
    var querModoFamilia = /\b(modo familia|sem violencia|apropriado para menores)\b/.test(norm) &&
      (temVerboAcao || /\b(modo familia)\b/.test(norm));
    var querGraficoAuto = /\b(grafico|graficos|predefinicao)\b/.test(norm) && /\b(automatico|automatica|auto)\b/.test(norm) && temVerboAcao;
    var querOtimizarGraficos = querModoFamilia || querGraficoAuto ||
      /\b(otimize|otimiza|otimizar|desempenho maximo|maximo desempenho|mais leve|tirar lag|tira o lag|melhorar fps|aumentar fps|graficos no minimo|graficos no maximo|graficos no ultra|qualidade maxima)\b/.test(norm) ||
      (/\b(deixe|deixa|coloque|coloca|bote|bota|ponha|poe)\b/.test(norm) && /\b(jogo|graficos?)\b/.test(norm) && /\b(leve|rapido|otimizado|ultra|minimo|talo|lindo|bonito)\b/.test(norm));

    if (querOtimizarGraficos) {
      var modoOpt = 'desempenho_maximo';
      if (querModoFamilia) modoOpt = 'modo_familia';
      else if (querGraficoAuto) modoOpt = 'automatico';
      else if (/\b(ultra|qualidade maxima|graficos no maximo|graficos no talo|lindo|bonito)\b/.test(norm)) modoOpt = 'qualidade_maxima';
      else if (/\b(equilibrado|pouco|medio)\b/.test(norm) && !/\b(maximo|tudo|total|no talo)\b/.test(norm)) modoOpt = 'desempenho_equilibrado';

      var rotModoOpt = modoOpt === 'modo_familia'
        ? 'Modo Família (desligar sangue e gore)'
        : (modoOpt === 'automatico'
          ? 'Predefinição gráfica Automática'
          : (modoOpt === 'qualidade_maxima'
            ? 'Qualidade máxima (Ultra, 100% resolução, sombras suaves)'
            : (modoOpt === 'desempenho_equilibrado'
              ? 'Desempenho equilibrado (Predefinição baixa, sem sombras/partículas)'
              : 'Desempenho máximo (Baixa, 40% resolução, efeitos desligados, FPS sem limite)')));

      acoes.push({
        kind: 'config_otimizar',
        modo: modoOpt,
        aba: 'video',
        escopo: 'config_video',
        escopoRotulo: rotuloEscopo('config_video'),
        acao: 'Aplicar perfil de gráficos na aba Gráficos',
        alteracao: rotModoOpt
      });
    }

    /* 3. Combinação Maluca / Mistura Louca / Aleatória / Kit Padrão / Kit Completo / Auditoria da Loja */
    var querCombinacaoMaluca = !/\bmissao\b/.test(norm) &&
      /\b(combinacao|mistura|misturando|misturar|misture|sorteie|sorteia|sortear|aleatorio|surpreend[ae])\b/.test(norm) &&
      /\b(maluca|louca|cada|diferente|personage[mn]s?|espadas?|escudos?|itens?|loja|kit|visual|roupa|tudo)\b/.test(norm);

    var querKitPadrao = /\b(kit|conjunto|equipamento|skin|visual)\b/.test(norm) &&
      /\b(padrao|inicial|comeco|original|basico)\b/.test(norm) &&
      (temVerboAcao || /\b(voltar|volta)\b/.test(norm));

    var querAuditoriaLoja = /\b(eu tenho|tenho|ja tenho|ja comprei|ja zerei|quais itens|o que eu tenho|o que falta|falta comprar|esta equipado|estou usando|estou equipando|meu kit atual|itens bloqueados|consigo comprar|posso comprar|da pra comprar)\b/.test(norm) &&
      /\b(loja|itens|equipamentos|kit|personagens|espadas|escudos)\b/.test(norm) &&
      !/\b(troque|troca|equipe|equipa|coloque|coloca|faca|faz)\b/.test(norm);

    var querKitCompleto = !querCombinacaoMaluca && !querKitPadrao &&
      /\b(kit|conjunto|set|combo|itens)\b/.test(norm) &&
      /\b(operador|guerreiro|mago|cibernetico|cyber)\b/.test(norm) &&
      (temVerboAcao || /\b(coloque|coloca|equipe|equipa|use|usa|troque|troca|mude|muda|bote|bota|ponha|poe)\b/.test(norm));

    if (querCombinacaoMaluca) {
      var evitarRep = /\b(maluca|louca|mistura|misturando|cada|diferente)\b/.test(norm);
      acoes = acoes.concat(gerarAcoesComboAleatorioLoja(evitarRep));
    } else if (querKitPadrao) {
      acoes = acoes.concat(gerarAcoesKitFixoLoja('guerreiro', false, 'Guerreiro (Padrão)'));
    } else if (querAuditoriaLoja) {
      var subAud = /\b(consigo comprar|posso comprar|da pra comprar)\b/.test(norm)
        ? 'oque_posso_comprar'
        : (/\b(esta equipado|estou usando|estou equipando|meu kit atual)\b/.test(norm) ? 'equipado' : 'todos_itens');
      acoes.push({
        kind: 'loja_auditoria',
        subConsulta: subAud,
        escopo: 'loja',
        escopoRotulo: rotuloEscopo('loja'),
        acao: 'Abrir a Loja e verificar todas as abas (Personagem, Espada e Escudo)'
      });
    } else if (querKitCompleto) {
      var ehKitOp = /\boperador\b/.test(norm);
      var alvoKit = ehKitOp ? 'operador' : (/\bmago\b/.test(norm) ? 'mago sombrio' : (/\b(cibernetico|cyber)\b/.test(norm) ? 'robo cibernetico' : 'guerreiro'));
      var rotKitNome = ehKitOp ? 'Operador' : alvoKit;
      acoes = acoes.concat(gerarAcoesKitFixoLoja(alvoKit, ehKitOp, rotKitNome));
    }

    /* 4. Ranking Global / Tabela / Pódio */
    var mencionaRanking = /\b(top\s*(?:50|10|3|1|um)|ranking(?:\s*global)?|placar(?:\s*global)?|tabela|classificacao|podio|primeiro lugar|lider da tabela|tres primeiros)\b/.test(norm) &&
      !/\btabela de precos\b/.test(norm);
    var gatilhoRanking = temVerboAcao || /\b(top\s*(?:50|10|3|1|um)|podio|quantas pessoas|quantos jogadores|eu sou|eu estou|estou em|qual minha posicao|quem e o|quem esta|na minha frente|acima de mim|passar o)\b/.test(norm);
    var querRanking = mencionaRanking && gatilhoRanking;
    if (querRanking) {
      var subRanking = 'lista';
      if (/\b(eu sou|sou o|estou em|eu estou em)\b/.test(norm) && /\b(top\s*(?:1|um)|primeiro|1o|lider)\b/.test(norm)) {
        subRanking = 'sou_top1';
      } else if (/\b(na minha frente|acima de mim|passar o|falta pra passar)\b/.test(norm)) {
        subRanking = 'acima_de_mim';
      } else if (/\b(minha posicao|em que lugar|qual meu lugar|qual minha colocacao|eu estou na tabela|eu estou no ranking)\b/.test(norm)) {
        subRanking = 'minha_posicao';
      } else if (/\b(quem e|quem esta)\b/.test(norm) && /\b(top\s*(?:1|um)|primeiro|1o|lider)\b/.test(norm)) {
        subRanking = 'quem_top1';
      } else if (/\b(podio|top\s*3|tres primeiros)\b/.test(norm)) {
        subRanking = 'podio';
      } else if (/\btop\s*10\b/.test(norm)) {
        subRanking = 'top10';
      } else if (/\b(quantas pessoas|quantos jogadores|quantos estao|quantos tem|total de jogadores)\b/.test(norm)) {
        subRanking = 'contagem';
      }
      acoes.push({
        kind: 'ranking',
        subConsulta: subRanking,
        escopo: 'rankings',
        escopoRotulo: rotuloEscopo('rankings'),
        acao: 'Abrir o menu Ranking Global e consultar a tabela',
        passoTipo: 'abrir_menu_e_ler_ranking'
      });
    }

    /* 5. Prontidão Online ("estou pronto pro online?", "eu ja liberei o modo online?") */
    var querProntidaoOnline = !querResumoConta &&
      /\b(online|multiplayer|x1|sala)\b/.test(norm) &&
      (/\b(estou pronto|to pronto|posso jogar|da pra jogar|ja liberei|ja desbloqueei|o que falta|falta algo|requisitos)\b/.test(norm) ||
       /\b(meu|o|modo)\s+online\s+(?:ja\s+)?(?:esta|ta)\s+(?:liberado|bloqueado|desbloqueado)\b/.test(norm));
    if (querProntidaoOnline) {
      acoes.push({
        kind: 'saldo_online_ler',
        subConsulta: 'prontidao_online',
        escopo: 'online_lobby',
        escopoRotulo: rotuloEscopo('online_lobby'),
        acao: 'Verificar Tickets, saldo e liberação do Modo Online'
      });
      acoes.push({
        kind: 'bots',
        subConsulta: 'desbloqueados',
        escopo: 'modos_bot',
        escopoRotulo: rotuloEscopo('modos_bot'),
        acao: 'Verificar quais bots da escada já foram derrotados e liberados',
        passoTipo: 'abrir_menu_e_ler_dificuldades_bot'
      });
    }

    /* 6. Bots (comprar/alugar específico ou próximo, ou consultar status/desbloqueados) */
    var querBotEspecifico = /\b(comprar|compre|compra|desbloquear|desbloqueie|desbloqueia|alugar|alugue|aluga)\b/.test(norm) &&
      /\b(bot|bots|robo|robos)\b/.test(norm) &&
      /\b(medio|dificil|impossivel|proximo|seguinte)\b/.test(norm);
    if (querBotEspecifico) {
      var diffAlvo = /\b(proximo|seguinte)\b/.test(norm)
        ? 'proximo'
        : (/\bimpossivel\b/.test(norm) ? 'impossível' : (/\bdificil\b/.test(norm) ? 'difícil' : 'médio'));
      var modoBot = /\b(alugar|alugue|aluga|24h)\b/.test(norm) ? 'alugar' : 'comprar';
      var nomeBotTxt = diffAlvo === 'proximo' ? 'próximo Bot da escada' : ('Bot ' + diffAlvo.toUpperCase());
      acoes.push({
        kind: 'bot_escada',
        dificuldade: diffAlvo,
        modoAcao: modoBot,
        escopo: 'modos_bot',
        escopoRotulo: rotuloEscopo('modos_bot'),
        acao: (modoBot === 'alugar' ? 'Alugar por 24h ' : 'Comprar ') + nomeBotTxt,
        alteracao: (modoBot === 'alugar' ? 'Alugar ' : 'Comprar ') + nomeBotTxt
      });
    } else if (!querProntidaoOnline && !querResumoConta) {
      var perguntaDesbloqueioBots = /\b(quantos|quais|ja desbloqueei|desbloqueei|liberados|comprados|alugados|faltam|derrotei|venci|proximo)\b/.test(norm);
      var querBots = /\b(bot|bots|robo|robos)\b/.test(norm) &&
        (/\b(dificuldade|dificuldades|niveis|nivel|escada)\b/.test(norm) || perguntaDesbloqueioBots) &&
        (temVerboAcao || querRanking || perguntaDesbloqueioBots || /\b(disponiveis|exibidas|no menu|atuais|tela)\b/.test(norm));
      if (querBots) {
        acoes.push({
          kind: 'bots',
          subConsulta: perguntaDesbloqueioBots ? 'desbloqueados' : 'lista',
          escopo: 'modos_bot',
          escopoRotulo: rotuloEscopo('modos_bot'),
          acao: 'Abrir Jogar → Robô e ler as dificuldades e desbloqueios na tela',
          passoTipo: 'abrir_menu_e_ler_dificuldades_bot'
        });
      }
    }

    /* 7. Conta & Amigos */
    var querConta = !querResumoConta && /\b(minha conta|meu perfil|meus status na conta|dados da minha conta|abrir conta|abrir minha conta)\b/.test(norm) && temVerboAcao;
    if (querConta) {
      acoes.push({
        kind: 'conta',
        escopo: 'conta',
        escopoRotulo: rotuloEscopo('conta'),
        acao: 'Abrir o menu Conta e ler os dados visíveis do seu perfil',
        passoTipo: 'abrir_menu_e_ler_conta'
      });
    }

    var querPedidosAmizade = /\b(pedidos? de amizade|convites? de amizade|quem me mandou convite|quem eu convidei|amizades pendentes)\b/.test(norm);
    var querAmigos = querPedidosAmizade ||
      (/\b(meus amigos|lista de amigos|abrir amigos|ver amigos)\b/.test(norm) && temVerboAcao) ||
      /\b(quantos amigos eu tenho|quantos amigos tenho)\b/.test(norm);
    if (querAmigos) {
      var subAm = /\b(enviados?|quem eu convidei)\b/.test(norm) ? 'pedidos_enviados'
        : (querPedidosAmizade || /\b(recebidos?|pendentes?)\b/.test(norm) ? 'pedidos_recebidos'
          : (/\bquantos amigos\b/.test(norm) ? 'contagem' : 'lista'));
      acoes.push({
        kind: 'amigos',
        subConsulta: subAm,
        escopo: 'amigos',
        escopoRotulo: rotuloEscopo('amigos'),
        acao: 'Abrir o menu Amigos e consultar amigos e pedidos',
        passoTipo: 'abrir_menu_e_ler_amigos'
      });
    }

    /* 8. Missões da Arena */
    var mencionaMissoes = /\b(missoes|missao|painel de missoes)\b/.test(norm);
    var ehConsultaDesbloqueioMissoes = mencionaMissoes &&
      !/\b(quantas|quais|como estao|quase|perto)\b/.test(norm) &&
      /\b(eu ja liberei|ja liberei|ja desbloqueei|esta liberad[oa]|ta liberad[oa]|esta bloquead[oa]|ta bloquead[oa]|liberadas ou bloqueadas|bloqueado ou liberado)\b/.test(norm);
    var ehConsultaEstadoMissoes = ehConsultaDesbloqueioMissoes || (mencionaMissoes &&
      /\b(quantas|quais|desbloqueadas|ja completei|completei|conclui|resgatei|faltam|como estao|estao prontas|estao liberadas|mais perto|quase|maior recompensa|mais moedas|mais tickets)\b/.test(norm));
    var querResgatarMissoes = !ehConsultaDesbloqueioMissoes && ((mencionaMissoes && /\b(resgatar|resgate|resgata|coletar|colete|coleta|pegar|pegue|pega|reivindicar|recompensa|recompensas)\b/.test(norm) && !/\bmaior recompensa\b/.test(norm)) ||
      /\b(resgatar|resgate|resgata|coletar|colete|coleta)\b.*\b(tudo|todas?|prontas?|concluidas?|disponiveis?)\b/.test(norm));
    var querDesbloquearMissoes = mencionaMissoes && !querResgatarMissoes && !ehConsultaEstadoMissoes &&
      /\b(desbloquear|desbloqueie|desbloqueia|liberar|libere|comprar|compre|compra)\b/.test(norm);

    if (querDesbloquearMissoes) {
      acoes.push({
        kind: 'missoes_desbloquear',
        escopo: 'missoes',
        escopoRotulo: rotuloEscopo('missoes'),
        acao: 'Abrir Missões da Arena e comprar o desbloqueio permanente',
        alteracao: 'Desbloquear painel de Missões da Arena (compra única)'
      });
    } else if (querResgatarMissoes) {
      acoes.push({
        kind: 'missoes_resgatar',
        escopo: 'missoes',
        escopoRotulo: rotuloEscopo('missoes'),
        acao: 'Abrir Missões da Arena e resgatar recompensas prontas',
        alteracao: 'Resgatar recompensas das missões concluídas'
      });
    } else if (!querResumoConta && mencionaMissoes && (temVerboAcao || ehConsultaEstadoMissoes)) {
      var subMs = ehConsultaDesbloqueioMissoes ? 'status_desbloqueio'
        : (/\b(mais perto|quase|prestes)\b/.test(norm) ? 'mais_perto'
          : (/\b(maior recompensa|mais moedas|mais tickets)\b/.test(norm) ? 'maior_recompensa'
            : (ehConsultaEstadoMissoes ? 'contagem' : 'lista')));
      acoes.push({
        kind: 'missoes_ler',
        subConsulta: subMs,
        escopo: 'missoes',
        escopoRotulo: rotuloEscopo('missoes'),
        acao: 'Abrir Missões da Arena e consultar seu progresso atual'
      });
    }

    /* 8B. Status de Operador & Replays Locais */
    var querStatusOperador = /\b(eu sou operador|sou operador|minha conta e operador|minha conta e de operador|tenho selo de operador|estou como operador|tenho cargo de operador)\b/.test(norm);
    if (querStatusOperador) {
      acoes.push({
        kind: 'operador_status',
        escopo: 'config_jogo',
        escopoRotulo: rotuloEscopo('config_jogo'),
        acao: 'Verificar em Configurações > Jogo se sua conta possui selo de operador',
        passoTipo: 'ler_operador_via_ui'
      });
    }

    var querAlterarGravacao = /\b(gravacao de partidas|gravacao local|gravar partidas|gravar replays)\b/.test(norm) &&
      /\b(ative|ativa|ativar|ligue|liga|ligar|desative|desativa|desativar|desligue|desliga|desligar)\b/.test(norm);
    var querReplays = !querResumoConta && !querAlterarGravacao &&
      /\b(replays?|gravacoes?|partidas gravadas)\b/.test(norm) &&
      /\b(quantos|quantas|quais|meus|minhas|abrir|abra|abre|ver|veja|mostrar|mostre|lista|listar|tenho|salvos|salvas)\b/.test(norm);
    if (querReplays) {
      acoes.push({
        kind: 'replays_ler',
        subConsulta: /\b(quantos|quantas)\b/.test(norm) ? 'contagem' : 'lista',
        escopo: 'replays',
        escopoRotulo: rotuloEscopo('replays'),
        acao: 'Abrir Replays Locais e verificar as gravações salvas no dispositivo',
        passoTipo: 'abrir_menu_e_ler_replays'
      });
    }

    /* 9. Tickets & Saldo */
    var querComprarTicket = /\b(comprar|compre|compra|pegar|pegue|adquirir|adquira)\b/.test(norm) &&
      /\b(tickets?|ingressos?)\b/.test(norm);
    if (querComprarTicket) {
      var mQtd = norm.match(/\b(\d{1,2})\s*(?:tickets?|ingressos?)\b/);
      var qtdTickets = /\b(maximo|tudo)\b/.test(norm) ? 5 : (mQtd ? Math.max(1, Math.min(5, parseInt(mQtd[1], 10) || 1)) : 1);
      acoes.push({
        kind: 'comprar_ticket',
        quantidade: qtdTickets,
        escopo: 'online_lobby',
        escopoRotulo: rotuloEscopo('online_lobby'),
        acao: 'Abrir Jogar Online e comprar ' + qtdTickets + ' Ticket(s)',
        alteracao: 'Comprar ' + qtdTickets + ' Ticket(s) Online (' + (qtdTickets * 10) + ' LâminaCoins)'
      });
    } else if (!querProntidaoOnline && !querResumoConta && (temVerboAcao || /\b(quanto|quantas|quantos)\b/.test(norm)) &&
      /\b(meu saldo|minhas laminacoins|minhas moedas|meus tickets|quantos tickets|quantas moedas|quantas laminacoins|abrir o modo online|ver modo online|modo online esta liberado)\b/.test(norm)) {
      acoes.push({
        kind: 'saldo_online_ler',
        escopo: 'online_lobby',
        escopoRotulo: rotuloEscopo('online_lobby'),
        acao: 'Verificar saldo de LâminaCoins/Tickets e liberação do Modo Online'
      });
    }

    /* 10. Cláusulas compostas: Loja específica + Configurações */
    var clausulas = dividirClausulasInteligente(normComPont).map(function (c) {
      return c.replace(/[?!.,;:-]/g, ' ').replace(/\s+/g, ' ').trim();
    }).filter(Boolean);
    var jaTinhaMacroLoja = querCombinacaoMaluca || querKitPadrao || querAuditoriaLoja || querKitCompleto;
    var adicionouLojaEspecifica = jaTinhaMacroLoja;
    var encontrouRegraConfig = querOtimizarGraficos;
    var rotulosConfigAdicionados = {};

    for (var cIdx = 0; cIdx < clausulas.length; cIdx++) {
      var clausula = clausulas[cIdx];

      if (!jaTinhaMacroLoja) {
        var acaoLoja = detectarAcaoLojaNaClausula(clausula, norm, temVerboAcao);
        if (acaoLoja) {
          if (acaoLoja.kind === 'loja_item' || acaoLoja.kind === 'loja_aba') {
            acoes = acoes.filter(function (a) { return a.kind !== 'loja'; });
            adicionouLojaEspecifica = true;
            acoes.push(acaoLoja);
            continue;
          }
          if (acaoLoja.kind === 'loja' && !adicionouLojaEspecifica) {
            acoes.push(acaoLoja);
            continue;
          }
        }
      }

      if (querOtimizarGraficos) continue;

      for (var i = 0; i < REGRAS_CONFIG.length; i++) {
        var regra = REGRAS_CONFIG[i];
        if (rotulosConfigAdicionados[regra.rotulo]) continue;
        var achouTermo = regra.termos.some(function (t) {
          return new RegExp('\\b' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(clausula);
        });
        if (!achouTermo) continue;

        var temVerboNaClausula = RX_VERBO_ACAO.test(clausula);
        if (!temVerboNaClausula && !temVerboAcao) continue;

        if (regra.tipo === 'acao') {
          rotulosConfigAdicionados[regra.rotulo] = true;
          encontrouRegraConfig = true;
          acoes.push({
            kind: 'config_alterar',
            aba: regra.aba,
            escopo: regra.escopo,
            escopoRotulo: rotuloEscopo(regra.escopo),
            rotulo: regra.rotulo,
            acaoBotao: true,
            acao: 'Acionar "' + regra.rotulo + '" na interface',
            alteracao: regra.rotulo + ' (executar teste)'
          });
          break;
        } else if (regra.tipo === 'liga') {
          var boolVal = extrairIntencaoBooleana(clausula, regra.termos);
          if (boolVal === null) boolVal = extrairIntencaoBooleana(norm, regra.termos);
          if (boolVal !== null) {
            encontrouRegraConfig = true;
            rotulosConfigAdicionados[regra.rotulo] = true;
            acoes.push({
              kind: 'config_alterar',
              aba: regra.aba,
              escopo: regra.escopo,
              escopoRotulo: rotuloEscopo(regra.escopo),
              rotulo: regra.rotulo,
              valorDesejado: boolVal,
              acao: 'Alterar "' + regra.rotulo + '" para ' + (boolVal ? 'LIGADO' : 'DESLIGADO'),
              alteracao: regra.rotulo + ' → ' + (boolVal ? 'LIGADO' : 'DESLIGADO')
            });
            break;
          }
        } else if (regra.tipo === 'range') {
          var aj = extrairAjusteRange(clausula, norm, regra);
          if (aj !== null) {
            encontrouRegraConfig = true;
            rotulosConfigAdicionados[regra.rotulo] = true;
            var descAj = typeof aj.deltaRelativo === 'number'
              ? ((aj.deltaRelativo > 0 ? '+' : '') + aj.deltaRelativo + ' no controle atual')
              : (aj.valorDesejado + (regra.rotulo.indexOf('Tamanho') >= 0 ? 'px' : '%'));
            acoes.push({
              kind: 'config_alterar',
              aba: regra.aba,
              escopo: regra.escopo,
              escopoRotulo: rotuloEscopo(regra.escopo),
              rotulo: regra.rotulo,
              valorDesejado: aj.valorDesejado,
              deltaRelativo: aj.deltaRelativo,
              acao: 'Ajustar "' + regra.rotulo + '" (' + descAj + ')',
              alteracao: regra.rotulo + ' → ' + descAj
            });
            break;
          }
        } else if (regra.tipo === 'sel') {
          var selVal = extrairValorSelect(clausula, regra.rotulo) || extrairValorSelect(norm, regra.rotulo);
          if (selVal !== null) {
            encontrouRegraConfig = true;
            rotulosConfigAdicionados[regra.rotulo] = true;
            acoes.push({
              kind: 'config_alterar',
              aba: regra.aba,
              escopo: regra.escopo,
              escopoRotulo: rotuloEscopo(regra.escopo),
              rotulo: regra.rotulo,
              valorDesejado: selVal,
              acao: 'Selecionar "' + selVal + '" em "' + regra.rotulo + '"',
              alteracao: regra.rotulo + ' → ' + selVal
            });
            break;
          }
        }
      }
    }

    if (!encontrouRegraConfig && /\b(configuracoes|aba|subaba)\b/.test(norm) && temVerboAcao) {
      var mapasAbas = [
        { aba: 'audio', escopo: 'config_audio', rx: /\b(audio|som|volume)\b/ },
        { aba: 'controles', escopo: 'config_controles', rx: /\b(controles|teclado|mouse|toque)\b/ },
        { aba: 'video', escopo: 'config_video', rx: /\b(graficos|video|sangue|efeitos|clima)\b/ },
        { aba: 'jogo', escopo: 'config_jogo', rx: /\b(geral|jogo|assistente|rede)\b/ }
      ];
      for (var m = 0; m < mapasAbas.length; m++) {
        if (mapasAbas[m].rx.test(norm)) {
          acoes.push({
            kind: 'config_ler',
            aba: mapasAbas[m].aba,
            escopo: mapasAbas[m].escopo,
            escopoRotulo: rotuloEscopo(mapasAbas[m].escopo),
            acao: 'Abrir ' + rotuloEscopo(mapasAbas[m].escopo) + ' e ler as opções visíveis'
          });
        }
      }
    }

    /* 11. Atalho natural de Controles Mobile/PC sem palavra "configurações" */
    if (!acoes.length && /\b(configur[ea]|coloque|coloca|ative|ativa|mude|muda|modo)\b/.test(norm) &&
        /\b(celular|mobile|touch|toque|pc|teclado)\b/.test(norm) &&
        !/\b(dificuldade|bot|personagem|skin)\b/.test(norm)) {
      var valCtrl = /\b(celular|mobile|touch|toque)\b/.test(norm) ? 'toque' : 'teclado';
      acoes.push({
        kind: 'config_alterar',
        aba: 'controles',
        escopo: 'config_controles',
        escopoRotulo: rotuloEscopo('config_controles'),
        rotulo: 'Tipo de controle',
        valorDesejado: valCtrl,
        acao: 'Selecionar "' + valCtrl + '" em "Tipo de controle"',
        alteracao: 'Tipo de controle → ' + valCtrl
      });
    }

    /* 12. Fallback Neural (RedeNeuralAcoesUi) quando nenhuma regra determinística casou */
    if (!acoes.length) {
      if (ehPerguntaCapacidadeUi(norm)) {
        return { tipo: 'consultar_capacidade_ui' };
      }
      var predUi = redeNeuralUi.prever(norm);
      if (predUi && predUi.intent && predUi.intent !== 'ui_nao_acao' && predUi.confianca >= 0.72) {
        var acoesNeurais = construirPlanoDeIntentNeural(predUi.intent, norm);
        if (acoesNeurais && acoesNeurais.length) {
          acoes = acoesNeurais;
        }
      }
    }

    if (!acoes.length) return null;

    return {
      tipo: 'executar_ui',
      acoes: acoes
    };
  }

  function criarBridgePostMessage(win) {
    var targetWin = win || (typeof window !== 'undefined' ? window : null);
    var pendentes = {};
    var seq = 0;
    var ouvinte = null;

    function garantirOuvinte() {
      if (ouvinte || !targetWin || typeof targetWin.addEventListener !== 'function') return;
      ouvinte = function (ev) {
        var d = ev && ev.data;
        if (!d || typeof d !== 'object' || !d.reqId) return;
        var item = pendentes[d.reqId];
        if (!item) return;

        if (d.tipo === 'pvp_ia_progresso' && typeof item.onProgresso === 'function') {
          item.onProgresso(d.texto);
          return;
        }
        if (d.tipo === 'pvp_ia_resposta') {
          delete pendentes[d.reqId];
          clearTimeout(item.timer);
          item.resolve(d.resultado);
        }
      };
      targetWin.addEventListener('message', ouvinte);
    }

    function enviarComando(tipo, payload, onProgresso) {
      if (!targetWin || !targetWin.parent || targetWin.parent === targetWin) {
        return Promise.resolve({
          ok: false,
          erro: 'Abra o Suporte 24h por dentro do jogo para permitir interações reais na interface.'
        });
      }
      garantirOuvinte();
      seq += 1;
      var reqId = 'ia_req_' + Date.now() + '_' + seq;
      var origemDestino = (targetWin.location && targetWin.location.origin && targetWin.location.origin !== 'null')
        ? targetWin.location.origin
        : '*';

      return new Promise(function (resolve) {
        var timer = setTimeout(function () {
          delete pendentes[reqId];
          resolve({ ok: false, erro: 'Tempo esgotado aguardando resposta da interface do jogo.' });
        }, TIMEOUT_BRIDGE_MS);

        pendentes[reqId] = { resolve: resolve, timer: timer, onProgresso: onProgresso };
        var msg = Object.assign({}, payload || {}, { tipo: tipo, reqId: reqId });
        targetWin.parent.postMessage(msg, origemDestino);
      });
    }

    return { enviarComando: enviarComando };
  }

  function formatarRelatorioResultados(resultadosAcoes) {
    var blocos = [];
    for (var i = 0; i < resultadosAcoes.length; i++) {
      var r = resultadosAcoes[i];
      if (r.negado) {
        blocos.push('⛔ **' + r.rotulo + '**: Ação não executada porque a permissão foi negada.');
        continue;
      }
      if (!r.ok) {
        blocos.push('⚠️ **' + r.rotulo + '**: ' + (r.erro || 'Não foi possível concluir pela interface.'));
        continue;
      }

      if (r.kind === 'ranking') {
        var rk = r.dados || {};
        var linhas = [];
        var subRk = r.subConsulta || 'lista';

        if (subRk === 'sou_top1') {
          linhas.push('🏆 **Ranking Global (Posição #1)**');
          if (rk.avisoTela && !(rk.jogadores && rk.jogadores.length)) {
            linhas.push('Não foi possível verificar sua posição porque a tela exibiu: *' + rk.avisoTela + '*');
          } else if (rk.meuRanking) {
            if (rk.meuRanking.ehTop1) {
              linhas.push(escolherVariacaoUi('rk_top1_sim', [
                '**Sim!** Você é o **#1 (Top 1)** da tabela com **' + rk.meuRanking.pontuacao + '**!',
                '**Confirmado!** Você lidera o Ranking Global em **#1** (**' + rk.meuRanking.pontuacao + '**)!',
                '**É isso aí!** A liderança (**#1**) é sua com **' + rk.meuRanking.pontuacao + '**!'
              ]));
            } else {
              linhas.push('**Ainda não.** Você está em **' + rk.meuRanking.posicao + '** com **' + rk.meuRanking.pontuacao + '**.' +
                (rk.top1 ? (' O atual **#1** é **' + rk.top1.nome + '** (' + rk.top1.identificador + ') com **' + rk.top1.pontuacao + '**.') : ''));
            }
          } else {
            linhas.push('Você não aparece no Top 50 atual na tela (sua pontuação exibida: **' + (rk.minhaPontuacao || '0') + '** pts).' +
              (rk.top1 ? (' O atual **#1** é **' + rk.top1.nome + '** (' + rk.top1.identificador + ') com **' + rk.top1.pontuacao + '**.') : ''));
          }
        } else if (subRk === 'acima_de_mim') {
          linhas.push('🏆 **Disputa na Tabela do Ranking**');
          if (rk.meuRanking && rk.meuRanking.ehTop1) {
            linhas.push('Não há ninguém acima de você — você já ocupa o **#1 (Top 1)** com **' + rk.meuRanking.pontuacao + '**!');
          } else if (rk.meuRanking && rk.acimaDeMim) {
            linhas.push('Logo acima de você (**' + rk.meuRanking.posicao + '**) está **' + rk.acimaDeMim.nome + '** (' + rk.acimaDeMim.identificador + ') em **' + rk.acimaDeMim.posicao + '** com **' + rk.acimaDeMim.pontuacao + '**.');
          } else if (rk.top1) {
            linhas.push('O líder atual (**#1**) é **' + rk.top1.nome + '** (' + rk.top1.identificador + ') com **' + rk.top1.pontuacao + '**.');
          } else {
            linhas.push('Aviso na tela: *' + (rk.avisoTela || 'Ranking indisponível no momento.') + '*');
          }
        } else if (subRk === 'minha_posicao') {
          linhas.push('🏆 **Sua Posição no Ranking Global**');
          if (rk.meuRanking) {
            linhas.push(escolherVariacaoUi('rk_pos', [
              'Você está em **' + rk.meuRanking.posicao + '** (**' + rk.meuRanking.nome + '**, ' + rk.meuRanking.pontuacao + ').',
              'Sua colocação visível na tabela é **' + rk.meuRanking.posicao + '** com **' + rk.meuRanking.pontuacao + '**.',
              'Na tabela lida agora, você aparece em **' + rk.meuRanking.posicao + '** (' + rk.meuRanking.pontuacao + ').'
            ]));
          } else if (rk.avisoTela && !(rk.jogadores && rk.jogadores.length)) {
            linhas.push('Aviso exibido na tela: *' + rk.avisoTela + '*');
          } else {
            linhas.push('Você não está listado entre os **' + (rk.totalLido || 0) + '** primeiros da tabela no momento (pontuação: **' + (rk.minhaPontuacao || '0') + '** pts).');
          }
        } else if (subRk === 'quem_top1') {
          linhas.push('🏆 **Líder do Ranking Global**');
          if (rk.top1) {
            linhas.push('O **#1** da tabela é **' + rk.top1.nome + '** (' + rk.top1.identificador + ') com **' + rk.top1.pontuacao + '**' + (rk.top1.ehVoce ? ' — **é você!**' : '.'));
          } else {
            linhas.push('Aviso exibido na tela: *' + (rk.avisoTela || 'Nenhum jogador na tabela ainda.') + '*');
          }
        } else if (subRk === 'podio' || subRk === 'top10') {
          var qtdSub = subRk === 'podio' ? 3 : 10;
          linhas.push('🏆 **' + (subRk === 'podio' ? 'Pódio (Top 3)' : 'Top 10') + ' do Ranking Global**');
          var sliceJog = (rk.top3 && subRk === 'podio' && rk.top3.length) ? rk.top3 : (rk.jogadores || []).slice(0, qtdSub);
          if (!sliceJog.length) {
            linhas.push('Aviso na tela: *' + (rk.avisoTela || 'Nenhum jogador encontrado na tabela.') + '*');
          } else {
            sliceJog.forEach(function (p, idxP) {
              linhas.push((p.posicao || '#' + (idxP + 1)) + ' — **' + p.nome + '** (' + p.identificador + ') • ' + p.pontuacao + (p.ehVoce ? ' *(Você)*' : ''));
            });
          }
        } else if (subRk === 'contagem') {
          linhas.push('🏆 **Jogadores na Tabela do Ranking**');
          if (rk.avisoTela && !(rk.jogadores && rk.jogadores.length)) {
            linhas.push('Aviso exibido na tela: *' + rk.avisoTela + '*');
          } else {
            linhas.push(escolherVariacaoUi('rk_count', [
              'Atualmente há **' + (rk.totalLido || 0) + '** jogador(es) exibidos na tabela do Ranking Global' + ((rk.totalLido || 0) >= 50 ? ' (limite visível do Top 50).' : '.'),
              'Contei **' + (rk.totalLido || 0) + '** jogador(es) listados na tabela do Ranking neste momento' + ((rk.totalLido || 0) >= 50 ? ' (teto visível de 50).' : '.'),
              'A tabela do Ranking Global mostra **' + (rk.totalLido || 0) + '** jogador(es) agora' + ((rk.totalLido || 0) >= 50 ? ' (Top 50 completo).' : '.')
            ]));
            if (rk.meuRanking) {
              linhas.push('• Sua posição atual: **' + rk.meuRanking.posicao + '** (' + rk.meuRanking.pontuacao + ').');
            }
          }
        } else {
          linhas.push('🏆 **Ranking Global (lido diretamente na tela)**');
          if (rk.minhaPontuacao) linhas.push('Sua pontuação exibida: **' + rk.minhaPontuacao + '** pts');
          if (rk.avisoTela && !(rk.jogadores && rk.jogadores.length)) {
            linhas.push('Aviso exibido na tela: *' + rk.avisoTela + '*');
          } else if (rk.jogadores && rk.jogadores.length) {
            linhas.push('Jogadores carregados no Top 50 (**' + rk.totalLido + '** exibidos):');
            for (var j = 0; j < rk.jogadores.length; j++) {
              var p = rk.jogadores[j];
              linhas.push((p.posicao || '#' + (j + 1)) + ' — **' + p.nome + '** (' + p.identificador + ') • ' + p.pontuacao + (p.ehVoce ? ' *(Você)*' : ''));
            }
          }
        }
        blocos.push(linhas.join('\n'));
      } else if (r.kind === 'bots') {
        var listaBots = (r.dados && r.dados.dificuldades) || [];
        var resEsc = (r.dados && r.dados.resumoEscada) || null;
        if (r.subConsulta === 'desbloqueados' && resEsc) {
          var introBot = escolherVariacaoUi('bots_desb', [
            '🤖 **Bots Desbloqueados na sua Conta**',
            '🤖 **Progresso da Escada de Bots**',
            '🤖 **Seu Status nos Desafios contra Robôs**'
          ]);
          var linhasBot = [
            introBot,
            '• **Escada principal:** **' + resEsc.desbloqueadosEscada + ' de ' + resEsc.totalEscada + '** bots liberados no momento' +
              (resEsc.alugadosEscada > 0 ? (' (**' + resEsc.compradosEscada + '** comprado(s) + **' + resEsc.alugadosEscada + '** alugado(s) 24h)') : '') +
              (resEsc.temHumano ? ' + **Bot Humano** adaptativo livre.' : '.'),
            '• **Já derrotados na escada:** **' + resEsc.derrotadosEscada + ' de ' + resEsc.totalEscada + '**.'
          ];
          listaBots.forEach(function (b) {
            var estadoB = b.extra ? '🤖 Sempre disponível'
              : (b.comprado ? '✔️ Desbloqueado permanente'
                : (b.alugado ? '⏳ Alugado (jogável)'
                  : (b.proximo ? '🔓 Próximo da escada (bloqueado)' : '🔒 Bloqueado')));
            linhasBot.push('• **' + b.rotulo + '**: ' + estadoB + (b.meta ? ' — ' + b.meta : ''));
          });
          blocos.push(linhasBot.join('\n'));
        } else {
          var nomes = listaBots.map(function (b) {
            return '**' + b.rotulo + '**' + (b.meta ? ' (' + b.meta + ')' : '');
          });
          blocos.push('🤖 **Dificuldades de Bot exibidas no menu**: ' + (nomes.length ? nomes.join(', ') : 'Nenhuma encontrada na tela.'));
        }
      } else if (r.kind === 'bot_escada') {
        var bt = r.dados || {};
        if (bt.jaEstava) {
          blocos.push('🤖 **Bot ' + String(bt.dificuldade || '').toUpperCase() + '**: ' + (bt.detalhe || 'Nenhuma alteração necessária.'));
        } else {
          var acBt = bt.modoAcao === 'alugar' ? 'Alugado por 24h' : 'Compra definitiva concluída';
          blocos.push(escolherVariacaoUi('bot_acao', [
            '🤖 **Bot ' + String(bt.dificuldade || '').toUpperCase() + '**: ' + acBt + ' pela interface (' + (bt.statusFinal || 'liberado') + ').',
            '🤖 **' + acBt + '!** O Bot **' + String(bt.dificuldade || '').toUpperCase() + '** já está liberado na tela (' + (bt.statusFinal || 'pronto') + ').'
          ]));
        }
      } else if (r.kind === 'conta') {
        var ct = r.dados || {};
        if (!ct.autenticado) {
          blocos.push('👤 **Conta**: ' + (ct.aviso || 'Modo Convidado ativo.'));
        } else {
          blocos.push(escolherVariacaoUi('conta_res', [
            [
              '👤 **Conta lida na tela**:',
              '• Nome: **' + ct.nome + '** (' + ct.identificador + ')',
              '• Pontuação: **' + ct.pontuacao + '** | LâminaCoins: **' + ct.moedas + '** | Vitórias Online: **' + ct.vitoriasOnline + '** | Missões: **' + ct.missoes + '**'
            ].join('\n'),
            [
              '👤 **Resumo do Perfil na Conta**:',
              '• Jogador: **' + ct.nome + '** (' + ct.identificador + ') • **' + ct.pontuacao + ' pts**',
              '• Saldo/Progresso: **' + ct.moedas + ' LâminaCoins** | **' + ct.vitoriasOnline + '** vitórias Online | **' + ct.missoes + '** missões'
            ].join('\n')
          ]));
        }
      } else if (r.kind === 'operador_status') {
        var opD = r.dados || {};
        if (opD.ehOperador) {
          blocos.push(escolherVariacaoUi('op_sim', [
            '✔️ **Sim, você é Operador!** A opção exclusiva **' + (opD.rotuloEncontrado || 'Selo de operador ✔️ no nome') + '** apareceu em **Configurações → Jogo** e está **' + (opD.seloAtivo ? 'LIGADA' : 'DESLIGADA') + '** no momento.',
            '✔️ **Confirmado na sua conta!** Você possui acesso de **Operador** (Selo no nome atualmente: **' + (opD.seloAtivo ? 'LIGADO' : 'DESLIGADO') + '** em Configurações → Jogo).'
          ]));
        } else {
          blocos.push(escolherVariacaoUi('op_nao', [
            '🔒 **Não.** Sua conta atual **não possui** status de Operador (o ajuste exclusivo de Selo de operador não aparece em **Configurações → Jogo**).',
            '🔒 **Você não é Operador nesta conta** — verifiquei **Configurações → Jogo** na interface real e a opção de selo de operador não está liberada.'
          ]));
        }
      } else if (r.kind === 'replays_ler') {
        var rpD = r.dados || {};
        if (!rpD.gravacaoAtivada) {
          blocos.push(escolherVariacaoUi('rep_off', [
            '🎬 **Replays Locais**: A **Gravação de Partidas Locais** está **desativada** no momento, então nenhuma gravação está visível no menu (**0 replays** carregados). Se quiser ativar, vá em **Configurações → Jogo → Gravação de Partidas Locais** ou me peça *"ative a gravação de partidas locais"*!',
            '🎬 **Gravação Desligada (0 Replays)**: Você ainda não ativou **Gravação de Partidas Locais** em **Configurações → Jogo**. Quando ligar, o botão **🎬 Replays** aparece ao lado de Missões!'
          ]));
        } else if (!rpD.total) {
          blocos.push(escolherVariacaoUi('rep_zero', [
            '🎬 **Replays Locais (0 gravações)**: A gravação está **ativada**, mas você ainda não salvou nenhuma partida neste dispositivo (**' + (rpD.espaco || '0 KB') + '**). Jogue um duelo para gravar o primeiro!',
            '🎬 **Nenhum Replay Salvo Ainda**: Você tem **0 replays** neste navegador (' + (rpD.espaco || '0 KB') + '). Assim que terminar uma partida, ela aparecerá em **🎬 Replays**!'
          ]));
        } else {
          var linhasRp = [
            escolherVariacaoUi('rep_ok', [
              '🎬 **Replays Locais**: Você tem **' + rpD.total + '** partida(s) gravada(s) neste dispositivo (**' + (rpD.espaco || '0 KB') + '**)!',
              '🎬 **Encontrei ' + rpD.total + ' Replay(s) Salvo(s)** localmente (' + (rpD.espaco || '0 KB') + '):'
            ])
          ];
          (rpD.itens || []).slice(0, 6).forEach(function (it) {
            linhasRp.push('• **' + it.titulo + '**' + (it.meta ? ' — ' + it.meta : ''));
          });
          if ((rpD.itens || []).length > 6) {
            linhasRp.push('*(… e mais ' + ((rpD.itens || []).length - 6) + ' gravação(ões) no painel Replays.)*');
          }
          blocos.push(linhasRp.join('\n'));
        }
      } else if (r.kind === 'amigos') {
        var am = r.dados || {};
        var subAm = r.subConsulta || 'lista';
        if (!am.autenticado) {
          blocos.push('👥 **Amigos**: ' + (am.aviso || 'Entre na sua conta em nuvem para ver amigos e pedidos.'));
        } else if (subAm === 'pedidos_recebidos') {
          var recs = am.recebidos || [];
          blocos.push(recs.length
            ? ('👥 **Pedidos de Amizade Recebidos (' + recs.length + ')**:\n' + recs.map(function (a) { return '• **' + a.nome + '** (' + a.identificador + ')'; }).join('\n'))
            : '👥 **Pedidos Recebidos**: Nenhum pedido de amizade pendente no momento.');
        } else if (subAm === 'pedidos_enviados') {
          var envs = am.enviados || [];
          blocos.push(envs.length
            ? ('👥 **Pedidos Enviados Pendentes (' + envs.length + ')**:\n' + envs.map(function (a) { return '• **' + a.nome + '** (' + a.identificador + ')'; }).join('\n'))
            : '👥 **Pedidos Enviados**: Nenhum convite enviado pendente no momento.');
        } else if (!am.amigos || !am.amigos.length) {
          blocos.push('👥 **Amigos**: ' + (am.aviso || 'Nenhum amigo listado na tela.') +
            ((am.recebidos && am.recebidos.length) ? ('\n• **Pedidos recebidos pendentes:** **' + am.recebidos.length + '**.') : ''));
        } else {
          var listaAm = am.amigos.slice(0, 20).map(function (a) { return '• **' + a.nome + '** (' + a.identificador + ')'; });
          blocos.push('👥 **Você tem ' + am.amigos.length + ' amigo(s) visíveis**:\n' + listaAm.join('\n') +
            ((am.recebidos && am.recebidos.length) ? ('\n• **Pedidos recebidos pendentes:** **' + am.recebidos.length + '**.') : ''));
        }
      } else if (r.kind === 'loja') {
        var lj = r.dados || {};
        var resumoLoja = (lj.itens || []).slice(0, 10).map(function (it) {
          return '• ' + it.texto + (it.status ? ' — ' + it.status : '');
        });
        blocos.push('🛒 **Loja (saldo visível: ' + (lj.saldoMoedas || '0') + ' LâminaCoins)**\n' + (resumoLoja.join('\n') || 'Itens visíveis carregados.'));
      } else if (r.kind === 'loja_auditoria') {
        var abasAud = r.abas || [];
        var subAud = r.subConsulta || 'todos_itens';
        var totalItensAud = 0;
        var possuidosAud = 0;
        var alugadosAud = 0;
        var faltamAud = [];
        var equipadosAud = [];
        var acessiveisAud = [];
        var saldoAud = 0;

        abasAud.forEach(function (ab) {
          var sN = parseInt(String(ab.saldoMoedas || '0').replace(/[^\d]/g, ''), 10);
          if (Number.isFinite(sN) && sN > saldoAud) saldoAud = sN;
          (ab.itens || []).forEach(function (it) {
            totalItensAud += 1;
            if (!it.bloqueado && !it.alugado) possuidosAud += 1;
            else if (it.alugado) alugadosAud += 1;
            else {
              faltamAud.push((ab.tituloAba || ab.aba) + ': **' + it.nome + '**' + (it.status ? ' (' + it.status + ')' : ''));
              var precoNum = parseInt(String(it.status || '').replace(/[^\d]/g, ''), 10);
              if (Number.isFinite(precoNum) && precoNum > 0 && precoNum <= saldoAud && String(it.status || '').toLowerCase().indexOf('operador') < 0) {
                acessiveisAud.push((ab.tituloAba || ab.aba) + ': **' + it.nome + '** (' + precoNum + ' 🪙)');
              }
            }
            if (it.equipado) equipadosAud.push((ab.tituloAba || ab.aba) + ': **' + it.nome + '**');
          });
        });

        if (subAud === 'equipado') {
          blocos.push('🛒 **Seu Equipamento Atual na Loja**:\n' + (equipadosAud.length ? equipadosAud.map(function (x) { return '• ' + x; }).join('\n') : 'Nenhum item marcado como equipado.'));
        } else if (subAud === 'oque_posso_comprar') {
          blocos.push('🛒 **Poder de Compra na Loja (Saldo: ' + saldoAud + ' LâminaCoins)**\n' +
            (acessiveisAud.length
              ? ('Itens desbloqueáveis dentro do seu saldo agora:\n' + acessiveisAud.map(function (x) { return '• ' + x; }).join('\n'))
              : (faltamAud.length ? 'Nenhum item bloqueado cabe no seu saldo atual de **' + saldoAud + '** LâminaCoins.' : '**Você já possui todos os itens liberáveis da Loja!**')));
        } else {
          var cabAud = '🛒 **Auditoria Completa da Loja (' + possuidosAud + ' de ' + totalItensAud + ' permanentes)**';
          var resumoAud = (totalItensAud > 0 && possuidosAud === totalItensAud)
            ? escolherVariacaoUi('aud_sim', [
              '**Sim!** Você já possui **todos os ' + totalItensAud + ' itens** visíveis nas abas Personagem, Espada e Escudo!',
              '**Coleção completa!** Todos os **' + totalItensAud + ' itens** da Loja já estão liberados na sua conta!'
            ])
            : escolherVariacaoUi('aud_nao', [
              '**Ainda não.** Você possui **' + possuidosAud + ' de ' + totalItensAud + '** itens permanentes' + (alugadosAud > 0 ? (' (e **' + alugadosAud + '** alugado(s) temporariamente)') : '') + '.',
              'Faltam alguns itens: você tem **' + possuidosAud + ' de ' + totalItensAud + '** desbloqueados em definitivo' + (alugadosAud > 0 ? (' (+ **' + alugadosAud + '** em aluguel 24h)') : '') + '.'
            ]);
          var linhasAud = [cabAud, resumoAud];
          if (equipadosAud.length) linhasAud.push('• **Equipado agora:** ' + equipadosAud.join(' | '));
          if (faltamAud.length) linhasAud.push('• **Ainda bloqueados/não comprados (' + faltamAud.length + '):** ' + faltamAud.join(', '));
          blocos.push(linhasAud.join('\n'));
        }
      } else if (r.kind === 'loja_aba') {
        var la = r.dados || {};
        var listaAba = (la.itens || []).map(function (it) {
          return '• **' + it.nome + '**' + (it.status ? ' — ' + it.status : '');
        });
        blocos.push('🛒 **Loja > ' + (la.tituloAba || la.aba) + '** (saldo visível: ' + (la.saldoMoedas || '0') + ' LâminaCoins):\n' + (listaAba.join('\n') || 'Nenhum item visível nesta aba.'));
      } else if (r.kind === 'loja_item') {
        var li = r.dados || {};
        if (li.jaEstava) {
          blocos.push('🛒 **' + r.rotulo + '**: ' + (li.detalhe || ('O item **' + li.nome + '** já estava selecionado (' + (li.statusFinal || 'Equipado') + ').')));
        } else if (li.modoAcao === 'comprar') {
          blocos.push(escolherVariacaoUi('loja_compra', [
            '🛒 **' + r.rotulo + '**: Compra concluída — **' + li.nome + '** (' + (li.statusFinal || 'atualizado') + ').',
            '🛒 **' + r.rotulo + '**: Aquisição confirmada na Loja para **' + li.nome + '**!'
          ]));
        } else if (li.modoAcao === 'alugar') {
          blocos.push(escolherVariacaoUi('loja_aluga', [
            '🛒 **' + r.rotulo + '**: Aluguel 24h concluído — **' + li.nome + '** (' + (li.statusFinal || 'atualizado') + ').',
            '🛒 **' + r.rotulo + '**: **' + li.nome + '** liberado por 24h pela interface!'
          ]));
        } else {
          blocos.push(escolherVariacaoUi('loja_equip', [
            '🛒 **' + r.rotulo + '**: Item equipado pela interface — **' + li.nome + '** (' + (li.statusFinal || 'atualizado') + ').',
            '🛒 **' + r.rotulo + '**: Visual atualizado com **' + li.nome + '** pela Loja!'
          ]));
        }
      } else if (r.kind === 'missoes_ler') {
        var ms = r.dados || {};
        if (ms.bloqueado) {
          if (r.subConsulta === 'status_desbloqueio') {
            blocos.push(escolherVariacaoUi('ms_bloq_st', [
              '🔒 **Ainda não.** O menu **Missões da Arena** ainda está **bloqueado** na sua conta — custa **' + (ms.precoDesbloqueio || '65') + ' LâminaCoins** (pagamento único, sem aluguel).',
              '🔒 **Bloqueado no momento.** Você ainda não liberou o painel **Missões da Arena** (desbloqueio definitivo por **' + (ms.precoDesbloqueio || '65') + ' LâminaCoins**).'
            ]));
          } else {
            blocos.push('🎯 **Missões da Arena**: Seu painel ainda está **bloqueado** (0 missões desbloqueadas no momento). Desbloqueio único por **' + (ms.precoDesbloqueio || '65') + ' LâminaCoins**.');
          }
        } else {
          var rMs = ms.resumo || {};
          var subMs = r.subConsulta || 'lista';
          var concluidas = (rMs.resgatadas || 0) + (rMs.prontas || 0);
          var linhasMs = [];
          if (subMs === 'status_desbloqueio') {
            linhasMs.push(escolherVariacaoUi('ms_lib_st', [
              '✔️ **Sim!** O menu **Missões da Arena** já está **desbloqueado** na sua conta! Você tem **' + (rMs.total || (ms.missoes || []).length) + '** missões ativas (**' + (rMs.prontas || 0) + '** pronta(s) para resgatar e **' + (rMs.resgatadas || 0) + '** resgatada(s)).',
              '🎯 **Já está liberado!** Seu painel de **Missões da Arena** está aberto e ativo com **' + (rMs.total || (ms.missoes || []).length) + '** missões na tela (' + (rMs.prontas || 0) + ' pronta(s) para coleta).'
            ]));
          } else if (subMs === 'mais_perto') {
            var emAnd = (ms.missoes || []).filter(function (m) { return !m.resgatada && !m.emCooldown; });
            emAnd.sort(function (a, b) {
              var parsePct = function (txt) {
                var p = String(txt || '').match(/(\d+)\s*\/\s*(\d+)/);
                return p ? (parseInt(p[1], 10) / Math.max(1, parseInt(p[2], 10))) : 0;
              };
              return (b.pronta ? 2 : parsePct(b.progresso)) - (a.pronta ? 2 : parsePct(a.progresso));
            });
            linhasMs.push('🎯 **Missão Mais Perto de Concluir**');
            if (emAnd.length) {
              linhasMs.push('A mais avançada é **' + emAnd[0].titulo + '** (' + emAnd[0].progresso + ') — ' + emAnd[0].recompensa + ' [' + emAnd[0].statusBotao + '].');
            } else {
              linhasMs.push('Todas as missões listadas já foram resgatadas ou estão em recarga!');
            }
          } else if (subMs === 'maior_recompensa') {
            var ordenadasRec = (ms.missoes || []).filter(function (m) { return !m.resgatada; });
            ordenadasRec.sort(function (a, b) {
              var numRec = function (txt) {
                var mR = String(txt || '').match(/(\d+)/);
                return mR ? parseInt(mR[1], 10) : 0;
              };
              return numRec(b.recompensa) - numRec(a.recompensa);
            });
            linhasMs.push('🎯 **Missão com Maior Recompensa Aberta**');
            if (ordenadasRec.length) {
              linhasMs.push('Destaque: **' + ordenadasRec[0].titulo + '** — **' + ordenadasRec[0].recompensa + '** (' + ordenadasRec[0].progresso + ').');
            }
          } else if (subMs === 'contagem') {
            linhasMs.push('🎯 **Status das suas Missões da Arena (Painel Desbloqueado)**');
            linhasMs.push('• **Missões listadas na sua tela:** **' + (rMs.total || (ms.missoes || []).length) + '**');
            linhasMs.push('• **Concluídas:** **' + concluidas + '** (**' + (rMs.resgatadas || 0) + '** já resgatada(s) e **' + (rMs.prontas || 0) + '** pronta(s) para resgatar)');
            linhasMs.push('• **Em andamento:** **' + (rMs.emAndamento || 0) + '**' + (rMs.emCooldown ? (' | **Em recarga 24h:** ' + rMs.emCooldown) : ''));
          } else {
            linhasMs.push('🎯 **Missões da Arena** (' + (ms.streak || 'Sequência') + ' | ' + (ms.reset || '') + ')');
          }
          if (subMs === 'lista' || subMs === 'contagem') {
            (ms.missoes || []).slice(0, 14).forEach(function (m) {
              linhasMs.push('• **' + m.titulo + '** (' + m.progresso + ') — ' + m.recompensa + ' [' + m.statusBotao + ']');
            });
          }
          blocos.push(linhasMs.join('\n'));
        }
      } else if (r.kind === 'missoes_resgatar') {
        var mr = r.dados || {};
        if (mr.resgatadas && mr.resgatadas.length) {
          var txtResg = mr.resgatadas.map(function (x) { return '• **' + x.titulo + '** (' + x.recompensa + ')'; });
          blocos.push(escolherVariacaoUi('mis_resg', [
            '🎯 **Missões resgatadas pela interface (' + mr.resgatadas.length + ')**:\n' + txtResg.join('\n'),
            '🎯 **Recompensas coletadas (' + mr.resgatadas.length + ' missão/missões)**:\n' + txtResg.join('\n')
          ]));
        } else {
          blocos.push('🎯 **Missões da Arena**: ' + (mr.aviso || 'Nenhuma missão pronta para resgate.'));
        }
      } else if (r.kind === 'missoes_desbloquear') {
        var md = r.dados || {};
        blocos.push(md.jaEstava
          ? '🎯 **Missões da Arena**: O painel já estava desbloqueado!'
          : '🎯 **Missões da Arena**: Painel desbloqueado pela interface!');
      } else if (r.kind === 'saldo_online_ler') {
        var so = r.dados || {};
        var tkNum = parseInt(String(so.tickets || '0').replace(/[^\d]/g, ''), 10) || 0;
        if (r.subConsulta === 'prontidao_online') {
          var prontoAgora = !!so.onlineLiberado && tkNum >= 1;
          blocos.push([
            '🌐 **Diagnóstico para Jogar Online**:',
            prontoAgora
              ? '**Sim, você já pode jogar Online!** O modo está liberado e você possui **' + tkNum + ' Ticket(s)**.'
              : ('**Ainda falta ajustar:** ' +
                (!so.onlineLiberado ? ('Modo Online bloqueado (' + (so.dicaBloqueio || 'vença todos os bots da escada') + '). ') : '') +
                (tkNum < 1 ? 'Você está com **0 Tickets** (precisa de pelo menos 1 Ticket — 10 LâminaCoins).' : '')),
            '• Saldo visível: **' + so.moedas + ' LâminaCoins** | **' + so.tickets + ' Tickets**.'
          ].join('\n'));
        } else {
          blocos.push([
            '🎟️ **Saldos e Modo Online (lidos na tela)**:',
            '• LâminaCoins: **' + so.moedas + '** | Tickets Online: **' + so.tickets + '**',
            '• Modo Online: **' + (so.onlineLiberado ? 'Liberado' : 'Bloqueado') + '**' + (so.dicaBloqueio ? ' (' + so.dicaBloqueio + ')' : '')
          ].join('\n'));
        }
      } else if (r.kind === 'comprar_ticket') {
        var tk = r.dados || {};
        blocos.push(escolherVariacaoUi('tk_comp', [
          '🎟️ **Tickets Online**: Compra de **' + tk.comprados + '** Ticket(s) realizada pela interface. Saldo atual: **' + tk.ticketsFinal + ' Tickets** e **' + tk.moedasFinal + ' LâminaCoins**.',
          '🎟️ **Prontinho!** Foram adicionados **' + tk.comprados + '** Ticket(s) pela Loja Online (agora com **' + tk.ticketsFinal + ' Tickets** e **' + tk.moedasFinal + ' 🪙**).'
        ]));
      } else if (r.kind === 'config_ler') {
        var ops = (r.dados && r.dados.opcoes) || [];
        var linhasCfg = ops.slice(0, 20).map(function (op) {
          return '• **' + op.rotulo + '**: ' + op.valorAtual + (op.travado ? ' 🔒' : '');
        });
        blocos.push('⚙️ **' + r.rotulo + '**:\n' + (linhasCfg.join('\n') || 'Nenhuma opção visível.'));
      } else if (r.kind === 'config_otimizar') {
        var optD = r.dados || {};
        var listaOpt = (optD.aplicados || []).map(function (it) {
          return '• **' + it.rotulo + '**: ' + it.valorFinal;
        });
        var titOpt = optD.modo === 'qualidade_maxima' ? 'Qualidade Máxima Aplicada'
          : (optD.modo === 'modo_familia' ? 'Modo Família Aplicado'
            : (optD.modo === 'automatico' ? 'Predefinição Automática Aplicada' : 'Otimização Gráfica Aplicada'));
        blocos.push('⚙️ **' + titOpt + ' (' + (optD.totalAplicados || listaOpt.length) + ' ajustes na interface)**:\n' + listaOpt.join('\n'));
      } else if (r.kind === 'config_alterar') {
        var alt = r.dados || {};
        if (alt.acaoBotao) {
          blocos.push('⚙️ **' + r.rotulo + '**: Botão **' + alt.rotulo + '** acionado pela interface.');
        } else if (alt.jaEstava) {
          blocos.push('⚙️ **' + r.rotulo + '**: A opção **' + alt.rotulo + '** já estava em **' + alt.valorFinal + '**.');
        } else {
          blocos.push(escolherVariacaoUi('cfg_alt', [
            '⚙️ **' + r.rotulo + '**: Ajuste aplicado na interface — **' + alt.rotulo + '** agora está em **' + alt.valorFinal + '**.',
            '⚙️ **' + r.rotulo + '**: Opção **' + alt.rotulo + '** configurada para **' + alt.valorFinal + '** na tela.'
          ]));
        }
      }
    }
    return blocos.join('\n---DIV---\n');
  }

  async function executarPlanoAcoes(plano, callbacks) {
    var cb = callbacks && typeof callbacks === 'object' ? callbacks : {};
    var bridge = cb.bridge || criarBridgePostMessage(root);
    var maxPassos = typeof cb.maxPassos === 'number' ? cb.maxPassos : MAX_PASSOS_PADRAO;
    var passosExecutados = 0;
    var cancelado = false;

    function reportar(txt) {
      if (typeof cb.onProgresso === 'function') {
        cb.onProgresso(txt);
      }
    }

    function verificarCancelamento() {
      if (typeof cb.estaCancelado === 'function' && cb.estaCancelado()) {
        cancelado = true;
        return true;
      }
      return false;
    }

    if (plano && plano.tipo === 'acao_proibida') {
      return {
        ok: false,
        chaveDesligada: false,
        textoResposta: plano.motivo
      };
    }

    var estado = await bridge.enviarComando('pvp_ia_obter_estado', {});
    if (!estado || !estado.ok) {
      return {
        ok: false,
        erro: (estado && estado.erro) || 'Não foi possível comunicar com a interface do jogo.',
        textoResposta: (estado && estado.erro) || 'Abra o Suporte 24h por dentro do jogo para permitir interações reais na interface.'
      };
    }

    if (plano && plano.tipo === 'consultar_capacidade_ui') {
      if (!estado.habilitada) {
        return {
          ok: true,
          consultaCapacidade: true,
          chaveDesligada: true,
          habilitada: false,
          textoResposta:
            'Sim, eu tenho o recurso de ações na interface, mas a opção **"Permitir que a IA interaja com minha conta"** está **desativada** no momento.\n\n' +
            'Para liberar esse recurso, ative-a manualmente em:\n' +
            '**Configurações → Jogo → Assistente IA → "Permitir que a IA interaja com minha conta"**.\n\n' +
            'Depois de ativar, posso navegar pelos menus reais (sempre pedindo sua permissão granular antes de abrir cada tela ou subaba). Nenhuma tela ou botão foi clicado agora.'
        };
      }

      var permissoesSalvas = Object.keys(estado.permissoes || {})
        .filter(function (k) { return estado.permissoes[k] === true; })
        .map(rotuloEscopo);

      var resumoPermissoes = permissoesSalvas.length
        ? '• Permissões permanentes já liberadas por você: **' + permissoesSalvas.join('**, **') + '**.'
        : '• Nenhuma permissão permanente está salva ainda — vou pedir sua confirmação antes de abrir cada menu ou subaba.';

      return {
        ok: true,
        consultaCapacidade: true,
        chaveDesligada: false,
        habilitada: true,
        textoResposta:
          'Sim! A opção **"Permitir que a IA interaja com minha conta"** está **ATIVADA** agora.\n\n' +
          'Posso interagir pela **interface real** do jogo (sempre pedindo sua permissão granular antes de abrir cada menu ou subaba e respeitando todas as travas da tela). Exemplos do que você pode pedir:\n' +
          '• **Loja & Combinações:** `"faça uma combinação maluca na loja"`, `"equipe a Lâmina Solar e o Escudo de Cristal"`, `"eu tenho todos os itens da loja?"`\n' +
          '• **Rankings & Bots:** `"quantas pessoas tem na tabela?"`, `"eu sou o top 1?"`, `"quantos bots já desbloqueei?"`, `"alugue o próximo bot por 24h"`\n' +
          '• **Missões & Online:** `"quantas missões já desbloqueei?"`, `"resgate minhas missões prontas"`, `"estou pronto pro online?"`, `"compre 1 ticket online"`\n' +
          '• **Gráficos & Controles:** `"otimize meu jogo no máximo"`, `"ative o modo família"`, `"deixe o jogo silencioso"`, `"mude o clima para noite estrelada"`\n\n' +
          resumoPermissoes + '\n' +
          '*(Por segurança, nunca altero a chave mestre, verificação de idade ou nick, não apago dados e não modifico códigos ou partidas.)*'
      };
    }

    if (!estado.habilitada) {
      return {
        ok: false,
        chaveDesligada: true,
        textoResposta: escolherVariacaoUi('chave_off', [
          'A opção **"Permitir que a IA interaja com minha conta"** está **desativada** no momento.\n\n' +
          'Para que eu possa abrir menus ou consultar sua conta pela tela real, ative manualmente em:\n' +
          '**Configurações → Jogo → Assistente IA → "Permitir que a IA interaja com minha conta"**.\n\n' +
          'Por segurança, nenhuma tela ou botão foi clicado.',
          'Esse recurso está **desligado** nas suas configurações agora! Vá em **Configurações → Jogo → Assistente IA**, ligue **"Permitir que a IA interaja com minha conta"** e repita seu pedido aqui para eu consultar ao vivo.'
        ])
      };
    }

    if (estado.emPartida) {
      return {
        ok: false,
        emPartida: true,
        textoResposta: 'Você está em uma partida no momento. Saia da partida antes de pedir ações de navegação na interface.'
      };
    }

    var permissoes = Object.assign({}, estado.permissoes || {});
    var resultados = [];

    async function garantirPermissaoEscopo(escopo, acaoTexto, alteracaoTexto) {
      if (verificarCancelamento()) return { permitido: false, cancelado: true };
      if (permissoes[escopo] === true) {
        return { permitido: true, permanente: true };
      }

      var rotulo = rotuloEscopo(escopo);
      reportar('Aguardando permissão para ' + rotulo + '...');
      await bridge.enviarComando('pvp_ia_travar', { ativo: true, texto: 'Aguardando permissão (' + rotulo + ')...' });

      if (typeof cb.solicitarPermissao !== 'function') {
        return { permitido: false, cancelado: false };
      }

      var decisao = await cb.solicitarPermissao({
        escopo: escopo,
        escopoRotulo: rotulo,
        acao: acaoTexto,
        alteracao: alteracaoTexto || null
      });

      if (verificarCancelamento() || !decisao || !decisao.permitido) {
        await bridge.enviarComando('pvp_ia_registrar_log', {
          escopo: escopo,
          acao: acaoTexto,
          decisao: 'negado',
          detalhes: alteracaoTexto ? { alteracao: alteracaoTexto } : {}
        });
        return { permitido: false, cancelado: verificarCancelamento() };
      }

      var salvarSempre = !!decisao.naoPerguntarNovamente;
      var respPerm = await bridge.enviarComando('pvp_ia_salvar_permissao', {
        escopo: escopo,
        sempre: salvarSempre,
        acao: acaoTexto,
        detalhes: alteracaoTexto ? { alteracao: alteracaoTexto } : {}
      });
      if (respPerm && respPerm.permissoes) {
        permissoes = Object.assign({}, respPerm.permissoes);
      } else if (salvarSempre) {
        permissoes[escopo] = true;
      }

      return { permitido: true, permanente: salvarSempre };
    }

    async function rodarPassoHost(passo) {
      if (verificarCancelamento()) return { ok: false, erro: 'Execução cancelada pelo jogador.' };
      if (passosExecutados >= maxPassos) {
        return { ok: false, erro: 'Limite de passos (' + maxPassos + ') atingido para esta execução.' };
      }
      passosExecutados += 1;
      return bridge.enviarComando('pvp_ia_executar_passo', { passo: passo }, reportar);
    }

    await bridge.enviarComando('pvp_ia_travar', { ativo: true, texto: 'Iniciando ação assistida...' });

    try {
      var configMenuAberto = false;
      var lojaMenuAberto = false;
      var idsUsadosCombo = [];
      var acoes = (plano && Array.isArray(plano.acoes)) ? plano.acoes : [];

      for (var i = 0; i < acoes.length; i++) {
        if (verificarCancelamento()) break;
        var ac = acoes[i];

        if (ac.kind === 'config_ler' || ac.kind === 'config_alterar' || ac.kind === 'config_otimizar') {
          lojaMenuAberto = false;
          if (!configMenuAberto) {
            var permMenuCfg = await garantirPermissaoEscopo('config_menu', 'Abrir o menu Configurações');
            if (permMenuCfg.cancelado) break;
            if (!permMenuCfg.permitido) {
              resultados.push({ kind: ac.kind, rotulo: rotuloEscopo('config_menu'), negado: true });
              continue;
            }
            reportar('Abrindo menu Configurações...');
            var resAbriuCfg = await rodarPassoHost({ tipo: 'abrir_configuracoes' });
            if (!resAbriuCfg || !resAbriuCfg.ok) {
              resultados.push({ kind: ac.kind, rotulo: rotuloEscopo('config_menu'), ok: false, erro: resAbriuCfg && resAbriuCfg.erro });
              continue;
            }
            configMenuAberto = true;
          }

          var permSub = await garantirPermissaoEscopo(ac.escopo, ac.acao, ac.alteracao || null);
          if (permSub.cancelado) break;
          if (!permSub.permitido) {
            resultados.push({ kind: ac.kind, rotulo: ac.escopoRotulo, negado: true });
            continue;
          }

          if (ac.kind === 'config_otimizar') {
            reportar('Aplicando perfil gráfico em Configurações > Gráficos...');
            var resOpt = await rodarPassoHost({ tipo: 'otimizar_graficos', modo: ac.modo });
            resultados.push({
              kind: 'config_otimizar',
              rotulo: ac.escopoRotulo,
              ok: !!(resOpt && resOpt.ok),
              erro: resOpt && resOpt.erro,
              dados: resOpt && resOpt.dados
            });
            continue;
          }

          reportar('Abrindo ' + ac.escopoRotulo + '...');
          var resSub = await rodarPassoHost({ tipo: 'abrir_subaba_config', aba: ac.aba });
          if (!resSub || !resSub.ok) {
            resultados.push({ kind: ac.kind, rotulo: ac.escopoRotulo, ok: false, erro: resSub && resSub.erro });
            continue;
          }

          if (ac.kind === 'config_ler') {
            resultados.push({ kind: 'config_ler', rotulo: ac.escopoRotulo, ok: true, dados: resSub.dados });
          } else {
            reportar('Aplicando ajuste em ' + ac.rotulo + '...');
            var resAlt = await rodarPassoHost({
              tipo: 'alterar_opcao_config',
              aba: ac.aba,
              rotulo: ac.rotulo,
              valorDesejado: ac.valorDesejado,
              deltaRelativo: ac.deltaRelativo,
              acaoBotao: !!ac.acaoBotao
            });
            resultados.push({
              kind: 'config_alterar',
              rotulo: ac.escopoRotulo,
              ok: !!(resAlt && resAlt.ok),
              erro: resAlt && resAlt.erro,
              dados: resAlt && resAlt.dados
            });
          }
          continue;
        }

        if (ac.kind === 'loja_auditoria') {
          configMenuAberto = false;
          if (!lojaMenuAberto) {
            var permMenuLojaAud = await garantirPermissaoEscopo('loja', 'Abrir o menu Loja');
            if (permMenuLojaAud.cancelado) break;
            if (!permMenuLojaAud.permitido) {
              resultados.push({ kind: 'loja_auditoria', rotulo: rotuloEscopo('loja'), negado: true });
              continue;
            }
            reportar('Abrindo menu Loja...');
            var resAbriuLojaAud = await rodarPassoHost({ tipo: 'abrir_loja' });
            if (!resAbriuLojaAud || !resAbriuLojaAud.ok) {
              resultados.push({ kind: 'loja_auditoria', rotulo: rotuloEscopo('loja'), ok: false, erro: resAbriuLojaAud && resAbriuLojaAud.erro });
              continue;
            }
            lojaMenuAberto = true;
          }

          var abasParaLer = [
            { aba: 'personagem', escopo: 'loja_personagem' },
            { aba: 'espada', escopo: 'loja_espada' },
            { aba: 'escudo', escopo: 'loja_escudo' }
          ];
          var abasLidas = [];
          var algumErroAud = null;
          for (var aIdx = 0; aIdx < abasParaLer.length; aIdx++) {
            if (verificarCancelamento()) break;
            var infoAba = abasParaLer[aIdx];
            var permAb = await garantirPermissaoEscopo(infoAba.escopo, 'Ler os itens da aba ' + rotuloEscopo(infoAba.escopo));
            if (permAb.cancelado) break;
            if (!permAb.permitido) {
              resultados.push({ kind: 'loja_aba', rotulo: rotuloEscopo(infoAba.escopo), negado: true });
              continue;
            }
            reportar('Lendo ' + rotuloEscopo(infoAba.escopo) + '...');
            var resAb = await rodarPassoHost({ tipo: 'abrir_aba_loja', aba: infoAba.aba });
            if (resAb && resAb.ok && resAb.dados) {
              abasLidas.push(resAb.dados);
            } else {
              algumErroAud = (resAb && resAb.erro) || 'Falha ao ler aba da Loja.';
            }
          }
          if (verificarCancelamento()) break;
          if (abasLidas.length) {
            resultados.push({
              kind: 'loja_auditoria',
              rotulo: rotuloEscopo('loja'),
              ok: true,
              subConsulta: ac.subConsulta || 'todos_itens',
              abas: abasLidas
            });
          } else if (algumErroAud) {
            resultados.push({
              kind: 'loja_auditoria',
              rotulo: rotuloEscopo('loja'),
              ok: false,
              erro: algumErroAud
            });
          }
          continue;
        }

        if (ac.kind === 'loja_aba' || ac.kind === 'loja_item') {
          configMenuAberto = false;
          if (!lojaMenuAberto) {
            var permMenuLoja = await garantirPermissaoEscopo('loja', 'Abrir o menu Loja');
            if (permMenuLoja.cancelado) break;
            if (!permMenuLoja.permitido) {
              resultados.push({ kind: ac.kind, rotulo: rotuloEscopo('loja'), negado: true });
              continue;
            }
            reportar('Abrindo menu Loja...');
            var resAbriuLoja = await rodarPassoHost({ tipo: 'abrir_loja' });
            if (!resAbriuLoja || !resAbriuLoja.ok) {
              resultados.push({ kind: ac.kind, rotulo: rotuloEscopo('loja'), ok: false, erro: resAbriuLoja && resAbriuLoja.erro });
              continue;
            }
            lojaMenuAberto = true;
          }

          var permSubLoja = await garantirPermissaoEscopo(ac.escopo, ac.acao, ac.alteracao || null);
          if (permSubLoja.cancelado) break;
          if (!permSubLoja.permitido) {
            resultados.push({ kind: ac.kind, rotulo: ac.escopoRotulo, negado: true });
            continue;
          }

          reportar(ac.kind === 'loja_aba' ? ('Abrindo ' + ac.escopoRotulo + '...') : ac.acao + '...');
          var passoLoja = ac.kind === 'loja_aba'
            ? { tipo: 'abrir_aba_loja', aba: ac.aba }
            : {
              tipo: 'interagir_item_loja',
              aba: ac.aba,
              modoAcao: ac.modoAcao,
              alvoNome: ac.alvoNome,
              selecionarOperador: !!ac.selecionarOperador,
              idsEvitar: ac.evitarRepetirConjunto ? idsUsadosCombo.slice() : []
            };
          var resLoja = await rodarPassoHost(passoLoja);
          if (resLoja && resLoja.ok && resLoja.dados && resLoja.dados.id && ac.evitarRepetirConjunto) {
            idsUsadosCombo.push(resLoja.dados.id);
          }
          resultados.push({
            kind: ac.kind,
            rotulo: ac.escopoRotulo,
            ok: !!(resLoja && resLoja.ok),
            erro: resLoja && resLoja.erro,
            dados: resLoja && resLoja.dados
          });
          continue;
        }

        configMenuAberto = false;
        lojaMenuAberto = false;
        var permMenu = await garantirPermissaoEscopo(ac.escopo, ac.acao, ac.alteracao || null);
        if (permMenu.cancelado) break;
        if (!permMenu.permitido) {
          resultados.push({ kind: ac.kind, rotulo: ac.escopoRotulo, negado: true });
          continue;
        }

        var passoSimples = { tipo: ac.passoTipo };
        if (ac.kind === 'missoes_ler') passoSimples = { tipo: 'abrir_menu_e_ler_missoes' };
        else if (ac.kind === 'missoes_resgatar') passoSimples = { tipo: 'resgatar_missoes', alvoNome: ac.alvoNome || '' };
        else if (ac.kind === 'missoes_desbloquear') passoSimples = { tipo: 'desbloquear_missoes' };
        else if (ac.kind === 'bot_escada') passoSimples = { tipo: 'acao_bot_escada', dificuldade: ac.dificuldade, modoAcao: ac.modoAcao };
        else if (ac.kind === 'saldo_online_ler') passoSimples = { tipo: 'ler_saldo_e_online' };
        else if (ac.kind === 'comprar_ticket') passoSimples = { tipo: 'comprar_ticket_online', quantidade: ac.quantidade };

        reportar('Executando em ' + ac.escopoRotulo + '...');
        var resExec = await rodarPassoHost(passoSimples);
        resultados.push({
          kind: ac.kind,
          subConsulta: ac.subConsulta || null,
          rotulo: ac.escopoRotulo,
          ok: !!(resExec && resExec.ok),
          erro: resExec && resExec.erro,
          dados: resExec && resExec.dados
        });
      }

      if (passosExecutados > 0) {
        reportar('Retornando ao menu principal...');
        await bridge.enviarComando('pvp_ia_executar_passo', { passo: { tipo: 'voltar_menu_principal' } });
      }
    } finally {
      await bridge.enviarComando('pvp_ia_travar', { ativo: false });
    }

    if (cancelado) {
      return {
        ok: false,
        cancelado: true,
        passosExecutados: passosExecutados,
        textoResposta: 'Ação interrompida por você. A tela foi destravada normalmente.'
      };
    }

    var textoFinal = formatarRelatorioResultados(resultados);
    return {
      ok: true,
      passosExecutados: passosExecutados,
      resultados: resultados,
      textoResposta: textoFinal || 'Nenhuma ação foi executada na interface.'
    };
  }

  var api = {
    ESCOPOS_IA: ESCOPOS_IA,
    MAX_PASSOS_PADRAO: MAX_PASSOS_PADRAO,
    rotuloEscopo: rotuloEscopo,
    normalizar: normalizar,
    analisarPedidoAcaoUi: analisarPedidoAcaoUi,
    executarPlanoAcoes: executarPlanoAcoes,
    formatarRelatorioResultados: formatarRelatorioResultados
  };

  if (root) {
    root.PvpIaAcoesChat = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
