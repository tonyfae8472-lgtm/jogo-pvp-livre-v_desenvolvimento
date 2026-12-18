/* =====================================================================
   PVP Livre — Motor Desacoplado de 10 Modelos de Missões Dinâmicas
   Expõe window.MissoesDinamicas (clássico, sem import/export).
   - Gera missões combinatórias baseadas em 10 modelos oficiais.
   - Mantém streak, reset diário (24h), reciclagem automática e anti-repetição.
   - Valida resgate no Supabase via RPC (com fallback limpo em localStorage).
   ===================================================================== */
(function (root) {
  'use strict';

  var CHAVE_STORAGE = 'pvp_livre_missoes_dinamicas_v1';
  var INTERVALO_RESET_24H_MS = 24 * 60 * 60 * 1000;
  var DURACAO_MIN_ANTI_COMBINE_SEG = 15;
  var DANO_MIN_SOBREVIVENCIA = 10;
  var MAX_MISSOES_ATIVAS = 5;

  var VAGAS = [
    { id: 'diaria_1', ciclo: 'diaria' },
    { id: 'diaria_2', ciclo: 'diaria' },
    { id: 'diaria_3', ciclo: 'diaria' },
    { id: 'reciclavel_1', ciclo: 'reciclavel' },
    { id: 'reciclavel_2', ciclo: 'reciclavel' }
  ];

  var MODELOS_DIARIOS = [
    'vitorias_bots',
    'defesa_solida',
    'sequencia_vitorias',
    'engajamento',
    'desafio_extremo'
  ];

  var MODELOS_RECICLAVEIS = [
    'vitorias_online',
    'maestria_equipamento',
    'vitoria_rapida',
    'dano_total',
    'sobrevivencia_alta'
  ];

  var ORDEM_DIFICULDADE = {
    facil: 1,
    medio: 2,
    dificil: 3,
    impossivel: 4
  };

  var ROTULO_DIFICULDADE = {
    facil: 'Fácil',
    medio: 'Médio',
    dificil: 'Difícil',
    impossivel: 'Impossível'
  };

  var sequenciaId = 0;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function agoraValido(agora) {
    return (typeof agora === 'number' && Number.isFinite(agora)) ? agora : Date.now();
  }

  function sortearDe(lista, rng) {
    var fn = typeof rng === 'function' ? rng : Math.random;
    var idx = Math.floor(fn() * lista.length);
    return lista[clamp(idx, 0, lista.length - 1)];
  }

  function gerarIdMissao(modeloId, agora, rng) {
    sequenciaId += 1;
    var fn = typeof rng === 'function' ? rng : Math.random;
    var rand = Math.floor(fn() * 0xfffff).toString(36);
    return 'md_' + modeloId + '_' + agoraValido(agora).toString(36) + '_' + sequenciaId + '_' + rand;
  }

  function normalizarDificuldade(diff) {
    if (diff === null || diff === undefined || diff === '') return null;
    var s = String(diff)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    if (s === 'facil' || s === 'medio' || s === 'dificil' || s === 'impossivel') return s;
    if (s === 'humano') return 'dificil';
    return null;
  }

  function nivelDificuldade(diff) {
    var norm = normalizarDificuldade(diff);
    return norm ? (ORDEM_DIFICULDADE[norm] || 0) : 0;
  }

  function normalizarResumoPartida(bruto) {
    var src = bruto && typeof bruto === 'object' ? bruto : {};
    var modo = src.modo === 'online' ? 'online' : 'bot';
    var diff = modo === 'online' ? null : (normalizarDificuldade(src.dificuldade) || 'facil');
    var vidaMax = Number.isFinite(Number(src.vidaMax)) && Number(src.vidaMax) > 0 ? Number(src.vidaMax) : 100;
    var danoCausado = Math.max(0, Number(src.danoCausado) || 0);
    var danoSofrido = Math.max(0, Number(src.danoSofrido) || 0);
    var duracaoSeg = Math.max(0, Number(src.duracaoSeg) || 0);

    return {
      modo: modo,
      dificuldade: diff,
      venceu: Boolean(src.venceu),
      duracaoSeg: duracaoSeg,
      danoCausado: danoCausado,
      danoSofrido: danoSofrido,
      vidaMax: vidaMax,
      usouEscudo: Boolean(src.usouEscudo),
      espadaId: String(src.espadaId || src.espada || 'guerreiro'),
      escudoId: String(src.escudoId || src.escudo || 'guerreiro'),
      oponenteId: src.oponenteId ? String(src.oponenteId) : null
    };
  }

  function obterInventarioEquipamentos(opcoes) {
    if (opcoes && opcoes.inventario && typeof opcoes.inventario === 'object') {
      return {
        espadas: Array.isArray(opcoes.inventario.espadas) && opcoes.inventario.espadas.length
          ? opcoes.inventario.espadas.slice() : ['guerreiro'],
        escudos: Array.isArray(opcoes.inventario.escudos) && opcoes.inventario.escudos.length
          ? opcoes.inventario.escudos.slice() : ['guerreiro']
      };
    }

    var lc = root && root.LaminaCoin ? root.LaminaCoin : null;
    if (lc && typeof lc.exportar === 'function') {
      var snap = lc.exportar();
      return {
        espadas: Array.isArray(snap.espadas) && snap.espadas.length ? snap.espadas.slice() : ['guerreiro'],
        escudos: Array.isArray(snap.escudos) && snap.escudos.length ? snap.escudos.slice() : ['guerreiro']
      };
    }

    return { espadas: ['guerreiro'], escudos: ['guerreiro'] };
  }

  function obterNomeEquipamento(tipo, id) {
    if (tipo === 'espada') {
      if (root && typeof root.espadaInfo === 'function') return root.espadaInfo(id).nome;
      if (root && root.ESPADAS && root.ESPADAS[id]) return root.ESPADAS[id].nome;
      return id === 'guerreiro' ? 'Espada do Guerreiro' : id;
    }
    if (root && typeof root.escudoInfo === 'function') return root.escudoInfo(id).nome;
    if (root && root.ESCUDOS && root.ESCUDOS[id]) return root.ESCUDOS[id].nome;
    return id === 'guerreiro' ? 'Escudo do Guerreiro' : id;
  }

  /* ===================================================================
     DEFINIÇÃO DOS 10 MODELOS DE MISSÕES DINÂMICAS
     =================================================================== */
  var MODELOS = {
    vitorias_bots: {
      id: 'vitorias_bots',
      numero: 1,
      ciclo: 'diaria',
      gerar: function (ctx) {
        var diff = sortearDe(['facil', 'medio', 'dificil', 'impossivel'], ctx.rng);
        var qtdPorDiff = {
          facil: [3, 4, 5],
          medio: [2, 3, 4],
          dificil: [1, 2, 3],
          impossivel: [1, 2]
        };
        var qtd = sortearDe(qtdPorDiff[diff], ctx.rng);
        var nivel = ORDEM_DIFICULDADE[diff];
        var moedas = clamp(Math.round(nivel * 3.5 + qtd * 2.2), 5, 25);
        return {
          titulo: 'Caçador de Bots (' + ROTULO_DIFICULDADE[diff] + ')',
          descricao: 'Vença ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' contra Bots na dificuldade ' + ROTULO_DIFICULDADE[diff] + '.',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: 0,
          params: { dificuldade: diff }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu || resumo.modo !== 'bot') return false;
        return resumo.dificuldade === missao.params.dificuldade ? 1 : false;
      }
    },

    vitorias_online: {
      id: 'vitorias_online',
      numero: 2,
      ciclo: 'reciclavel_24h',
      gerar: function (ctx) {
        var qtd = sortearDe([1, 2, 3], ctx.rng);
        var moedasPorQtd = { 1: 10, 2: 18, 3: 25 };
        return {
          titulo: 'Gladiador da Arena Online',
          descricao: 'Vença ' + qtd + ' duelo' + (qtd > 1 ? 's' : '') + ' no modo PvP Online contra outros jogadores (mín. 15s por duelo).',
          meta: qtd,
          recompensaMoedas: moedasPorQtd[qtd],
          recompensaTickets: 10,
          params: { duracaoMinSeg: DURACAO_MIN_ANTI_COMBINE_SEG }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu || resumo.modo !== 'online') return false;
        if (resumo.duracaoSeg < (missao.params.duracaoMinSeg || DURACAO_MIN_ANTI_COMBINE_SEG)) return false;
        return 1;
      }
    },

    maestria_equipamento: {
      id: 'maestria_equipamento',
      numero: 3,
      ciclo: 'reciclavel',
      gerar: function (ctx) {
        var inv = ctx.inventario;
        var candidatos = [];
        (inv.espadas || ['guerreiro']).forEach(function (id) {
          candidatos.push({ tipo: 'espada', id: id, nome: obterNomeEquipamento('espada', id) });
        });
        (inv.escudos || ['guerreiro']).forEach(function (id) {
          candidatos.push({ tipo: 'escudo', id: id, nome: obterNomeEquipamento('escudo', id) });
        });
        if (!candidatos.length) {
          candidatos.push({ tipo: 'espada', id: 'guerreiro', nome: obterNomeEquipamento('espada', 'guerreiro') });
        }
        var escolha = sortearDe(candidatos, ctx.rng);
        var qtd = sortearDe([1, 2, 3], ctx.rng);
        var moedasPorQtd = { 1: 10, 2: 15, 3: 20 };
        var artigo = escolha.tipo === 'espada' ? 'a espada' : 'o escudo';
        return {
          titulo: 'Maestria: ' + escolha.nome,
          descricao: 'Vença ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' equipando ' + artigo + ' "' + escolha.nome + '".',
          meta: qtd,
          recompensaMoedas: moedasPorQtd[qtd],
          recompensaTickets: 0,
          params: { tipoEquipamento: escolha.tipo, equipamentoId: escolha.id, equipamentoNome: escolha.nome }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu) return false;
        var p = missao.params;
        if (p.tipoEquipamento === 'espada') return resumo.espadaId === p.equipamentoId ? 1 : false;
        if (p.tipoEquipamento === 'escudo') return resumo.escudoId === p.equipamentoId ? 1 : false;
        return false;
      }
    },

    vitoria_rapida: {
      id: 'vitoria_rapida',
      numero: 4,
      ciclo: 'reciclavel',
      gerar: function (ctx) {
        var configs = [
          { alvo: 'bot_facil_mais', tempo: 30, textoAlvo: 'Bot Fácil ou superior', minNivel: 1, base: 10 },
          { alvo: 'bot_medio_mais', tempo: 45, textoAlvo: 'Bot Médio ou superior', minNivel: 2, base: 14 },
          { alvo: 'bot_dificil_mais', tempo: 60, textoAlvo: 'Bot Difícil ou superior', minNivel: 3, base: 18 },
          { alvo: 'online', tempo: 45, textoAlvo: 'PvP Online', minNivel: 0, base: 18 }
        ];
        var cfg = sortearDe(configs, ctx.rng);
        var qtd = sortearDe([1, 2], ctx.rng);
        var moedas = clamp(cfg.base + (qtd === 2 ? 7 : 0), 10, 25);
        return {
          titulo: 'Golpe Relâmpago (' + cfg.tempo + 's)',
          descricao: 'Vença ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' em menos de ' + cfg.tempo + ' segundos no modo ' + cfg.textoAlvo + '.',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: 0,
          params: { alvo: cfg.alvo, minNivel: cfg.minNivel, maxSegundos: cfg.tempo }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu) return false;
        var p = missao.params;
        if (resumo.duracaoSeg <= 0 || resumo.duracaoSeg >= p.maxSegundos) return false;
        if (p.alvo === 'online') return resumo.modo === 'online' ? 1 : false;
        return (resumo.modo === 'bot' && nivelDificuldade(resumo.dificuldade) >= p.minNivel) ? 1 : false;
      }
    },

    defesa_solida: {
      id: 'defesa_solida',
      numero: 5,
      ciclo: 'diaria',
      gerar: function (ctx) {
        var maxPerdaPct = sortearDe([10, 20, 30], ctx.rng);
        var alvos = [
          { alvo: 'bot_medio_mais', texto: 'Bot Médio ou superior', minNivel: 2 },
          { alvo: 'bot_dificil_mais', texto: 'Bot Difícil ou superior', minNivel: 3 },
          { alvo: 'online_ou_medio', texto: 'Bot Médio+ ou PvP Online', minNivel: 2 }
        ];
        var cfgAlvo = sortearDe(alvos, ctx.rng);
        var qtd = sortearDe([1, 2, 3], ctx.rng);
        var bonusPct = maxPerdaPct === 10 ? 8 : (maxPerdaPct === 20 ? 4 : 0);
        var moedas = clamp(11 + qtd * 4 + bonusPct + (cfgAlvo.minNivel >= 3 ? 4 : 0), 15, 30);
        return {
          titulo: 'Armadura Intacta',
          descricao: 'Vença ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' contra ' + cfgAlvo.texto + ' perdendo no máximo ' + maxPerdaPct + '% da sua vida.',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: 0,
          params: { maxPerdaPct: maxPerdaPct, alvo: cfgAlvo.alvo, minNivel: cfgAlvo.minNivel }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu) return false;
        var p = missao.params;
        var elegivel = false;
        if (p.alvo === 'online_ou_medio') {
          elegivel = resumo.modo === 'online' || (resumo.modo === 'bot' && nivelDificuldade(resumo.dificuldade) >= p.minNivel);
        } else {
          elegivel = resumo.modo === 'bot' && nivelDificuldade(resumo.dificuldade) >= p.minNivel;
        }
        if (!elegivel) return false;
        var pctPerdida = (resumo.danoSofrido / Math.max(1, resumo.vidaMax)) * 100;
        return pctPerdida <= p.maxPerdaPct ? 1 : false;
      }
    },

    sequencia_vitorias: {
      id: 'sequencia_vitorias',
      numero: 6,
      ciclo: 'diaria',
      gerar: function (ctx) {
        var alvos = [
          { alvo: 'bots_medio_mais', texto: 'Bots Médio+', exclusiveOnline: false },
          { alvo: 'online', texto: 'PvP Online', exclusiveOnline: true },
          { alvo: 'qualquer_medio_mais', texto: 'Qualquer modo Médio+', exclusiveOnline: false }
        ];
        var cfg = sortearDe(alvos, ctx.rng);
        var qtd = sortearDe(cfg.exclusiveOnline ? [2, 3, 4] : [2, 3, 4, 5], ctx.rng);
        var moedas = clamp(10 + qtd * 5 + (cfg.exclusiveOnline ? 5 : 0), 15, 35);
        var tickets = cfg.exclusiveOnline ? clamp(qtd - 1, 1, 3) : 0;
        return {
          titulo: 'Imbatível (' + qtd + 'x Seguidas)',
          descricao: 'Acumule ' + qtd + ' vitórias seguidas sem perder em ' + cfg.texto + '.',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: tickets,
          params: { alvo: cfg.alvo, zerarAoPerder: true }
        };
      },
      avaliar: function (missao, resumo) {
        var alvo = missao.params.alvo;
        var elegivel = false;
        if (alvo === 'online') {
          elegivel = resumo.modo === 'online';
        } else if (alvo === 'bots_medio_mais') {
          elegivel = resumo.modo === 'bot' && nivelDificuldade(resumo.dificuldade) >= 2;
        } else {
          elegivel = resumo.modo === 'online' || (resumo.modo === 'bot' && nivelDificuldade(resumo.dificuldade) >= 2);
        }
        if (!elegivel) return false;
        if (resumo.venceu) return 1;
        return 'reset_se_incompleta';
      }
    },

    dano_total: {
      id: 'dano_total',
      numero: 7,
      ciclo: 'reciclavel',
      gerar: function (ctx) {
        var metas = [
          { dano: 300, moedas: 10 },
          { dano: 600, moedas: 15 },
          { dano: 1000, moedas: 20 },
          { dano: 1500, moedas: 25 }
        ];
        var cfgMeta = sortearDe(metas, ctx.rng);
        var modos = [
          { alvo: 'qualquer', texto: 'Qualquer modo' },
          { alvo: 'bot', texto: 'Bots' },
          { alvo: 'online', texto: 'PvP Online' }
        ];
        var cfgModo = sortearDe(modos, ctx.rng);
        return {
          titulo: 'Lâmina Brutal (' + cfgMeta.dano + ' de Dano)',
          descricao: 'Cause um total de ' + cfgMeta.dano + ' pontos de dano acumulado em ' + cfgModo.texto + '.',
          meta: cfgMeta.dano,
          recompensaMoedas: cfgMeta.moedas,
          recompensaTickets: 0,
          params: { alvo: cfgModo.alvo }
        };
      },
      avaliar: function (missao, resumo) {
        var alvo = missao.params.alvo;
        if (alvo !== 'qualquer' && resumo.modo !== alvo) return false;
        var dano = Math.max(0, Math.round(resumo.danoCausado || 0));
        return dano > 0 ? dano : false;
      }
    },

    sobrevivencia_alta: {
      id: 'sobrevivencia_alta',
      numero: 8,
      ciclo: 'reciclavel',
      gerar: function (ctx) {
        var diff = sortearDe(['dificil', 'impossivel'], ctx.rng);
        var tempo = sortearDe([40, 60, 90], ctx.rng);
        var qtd = sortearDe([1, 2], ctx.rng);
        var moedas = clamp(12 + (diff === 'impossivel' ? 4 : 0) + (tempo >= 60 ? 4 : 0) + (qtd === 2 ? 5 : 0), 15, 25);
        return {
          titulo: 'Sobrevivente (' + ROTULO_DIFICULDADE[diff] + ')',
          descricao: 'Sobreviva por pelo menos ' + tempo + ' segundos em ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' contra Bot no ' + ROTULO_DIFICULDADE[diff] + ' causando dano mínimo (vencer ou perder conta).',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: 0,
          params: { dificuldade: diff, minSegundos: tempo, danoMinimo: DANO_MIN_SOBREVIVENCIA }
        };
      },
      avaliar: function (missao, resumo) {
        if (resumo.modo !== 'bot') return false;
        var p = missao.params;
        if (resumo.dificuldade !== p.dificuldade) return false;
        if (resumo.duracaoSeg < p.minSegundos) return false;
        if (resumo.danoCausado < (p.danoMinimo || DANO_MIN_SOBREVIVENCIA)) return false;
        return 1;
      }
    },

    engajamento: {
      id: 'engajamento',
      numero: 9,
      ciclo: 'diaria',
      gerar: function (ctx) {
        var modos = [
          { alvo: 'qualquer', texto: 'Qualquer modo' },
          { alvo: 'bot', texto: 'Bots' },
          { alvo: 'online', texto: 'PvP Online' }
        ];
        var cfgModo = sortearDe(modos, ctx.rng);
        var opcoesQtd = [
          { qtd: 3, moedas: 5, tickets: 1 },
          { qtd: 5, moedas: 10, tickets: 1 },
          { qtd: 8, moedas: 15, tickets: 2 }
        ];
        var cfgQtd = sortearDe(opcoesQtd, ctx.rng);
        return {
          titulo: 'Veterano da Arena',
          descricao: 'Complete ' + cfgQtd.qtd + ' partidas em ' + cfgModo.texto + ' (mín. 15s por partida, vitória ou derrota).',
          meta: cfgQtd.qtd,
          recompensaMoedas: cfgQtd.moedas,
          recompensaTickets: cfgQtd.tickets,
          params: { alvo: cfgModo.alvo, duracaoMinSeg: DURACAO_MIN_ANTI_COMBINE_SEG }
        };
      },
      avaliar: function (missao, resumo) {
        var p = missao.params;
        if (p.alvo !== 'qualquer' && resumo.modo !== p.alvo) return false;
        if (resumo.duracaoSeg < (p.duracaoMinSeg || DURACAO_MIN_ANTI_COMBINE_SEG)) return false;
        return 1;
      }
    },

    desafio_extremo: {
      id: 'desafio_extremo',
      numero: 10,
      ciclo: 'diaria',
      gerar: function (ctx) {
        var diff = sortearDe(['dificil', 'impossivel'], ctx.rng);
        var restricoes = [
          { id: 'sem_escudo', titulo: 'Sem Escudo', texto: 'sem usar escudo' },
          { id: 'sem_dano', titulo: 'Zero Dano', texto: 'sem sofrer nenhum dano na vida' }
        ];
        var rest = sortearDe(restricoes, ctx.rng);
        var qtd = sortearDe([1, 2], ctx.rng);
        var moedas = clamp(25 + (diff === 'impossivel' ? 10 : 0) + (rest.id === 'sem_dano' ? 8 : 3) + (qtd === 2 ? 7 : 0), 25, 50);
        var tickets = clamp((diff === 'impossivel' ? 3 : 2) + (qtd === 2 ? 1 : 0), 2, 4);
        return {
          titulo: 'Desafio Supremo: ' + rest.titulo,
          descricao: 'Vença ' + qtd + ' partida' + (qtd > 1 ? 's' : '') + ' contra Bot no ' + ROTULO_DIFICULDADE[diff] + ' ' + rest.texto + '.',
          meta: qtd,
          recompensaMoedas: moedas,
          recompensaTickets: tickets,
          params: { dificuldade: diff, restricao: rest.id }
        };
      },
      avaliar: function (missao, resumo) {
        if (!resumo.venceu || resumo.modo !== 'bot') return false;
        var p = missao.params;
        if (resumo.dificuldade !== p.dificuldade) return false;
        if (p.restricao === 'sem_escudo') return !resumo.usouEscudo ? 1 : false;
        if (p.restricao === 'sem_dano') return resumo.danoSofrido === 0 ? 1 : false;
        return false;
      }
    }
  };

  /* ===================================================================
     GERAÇÃO, ANTI-REPETIÇÃO, ESTADO E PERSISTÊNCIA
     =================================================================== */
  function modelosPermitidosParaVaga(vaga, estadoAtual, agora) {
    var base = vaga.ciclo === 'diaria' ? MODELOS_DIARIOS.slice() : MODELOS_RECICLAVEIS.slice();
    var t = agoraValido(agora);
    var ultimo = estadoAtual.ultimoModeloPorVaga && estadoAtual.ultimoModeloPorVaga[vaga.id];
    var modelosEmOutrasVagas = {};
    (estadoAtual.ativas || []).forEach(function (m) {
      if (m && m.vaga !== vaga.id) modelosEmOutrasVagas[m.modeloId] = true;
    });

    // Filtra cooldown de 24h do Modelo 2 (vitorias_online)
    var elegiveis = base.filter(function (id) {
      if (id === 'vitorias_online' && estadoAtual.cooldownOnlineAte && t < estadoAtual.cooldownOnlineAte) {
        return false;
      }
      return true;
    });

    if (!elegiveis.length) elegiveis = base.slice();

    // Remove o último modelo da mesma vaga e os que já estão ativos em outras vagas
    var semRepeticao = elegiveis.filter(function (id) {
      return id !== ultimo && !modelosEmOutrasVagas[id];
    });
    if (semRepeticao.length) return semRepeticao;

    // Fallback: pelo menos nunca repetir o mesmo modelo 2x seguidas na mesma vaga
    var semMesmoNaVaga = elegiveis.filter(function (id) { return id !== ultimo; });
    return semMesmoNaVaga.length ? semMesmoNaVaga : elegiveis;
  }

  function criarMissaoParaVaga(vaga, estadoAtual, agora, opcoes) {
    var candidatos = modelosPermitidosParaVaga(vaga, estadoAtual, agora);
    var rng = opcoes && typeof opcoes.rng === 'function' ? opcoes.rng : Math.random;
    var modeloId = (opcoes && opcoes.modeloForcado && MODELOS[opcoes.modeloForcado])
      ? opcoes.modeloForcado
      : sortearDe(candidatos, rng);

    var modelo = MODELOS[modeloId];
    var ctx = {
      rng: rng,
      inventario: obterInventarioEquipamentos(opcoes),
      agora: agoraValido(agora)
    };
    var spec = modelo.gerar(ctx);
    var id = gerarIdMissao(modeloId, ctx.agora, rng);

    estadoAtual.ultimoModeloPorVaga = estadoAtual.ultimoModeloPorVaga || {};
    estadoAtual.ultimoModeloPorVaga[vaga.id] = modeloId;

    return {
      id: id,
      vaga: vaga.id,
      modeloId: modeloId,
      ciclo: modelo.ciclo,
      titulo: spec.titulo,
      descricao: spec.descricao,
      progresso: 0,
      meta: spec.meta,
      recompensaMoedas: spec.recompensaMoedas,
      recompensaTickets: spec.recompensaTickets || 0,
      resgatada: false,
      criadaEm: ctx.agora,
      params: spec.params || {}
    };
  }

  function estadoPadrao(agora, opcoes) {
    var t = agoraValido(agora);
    var d = {
      versao: 1,
      ativas: [],
      streakAtual: 0,
      melhorStreak: 0,
      proximoResetDiario: t + INTERVALO_RESET_24H_MS,
      cooldownOnlineAte: null,
      ultimoModeloPorVaga: {},
      resgatesTotais: 0
    };
    VAGAS.forEach(function (vaga) {
      d.ativas.push(criarMissaoParaVaga(vaga, d, t, opcoes));
    });
    return d;
  }

  function sanitizarMissao(bruta) {
    if (!bruta || typeof bruta !== 'object') return null;
    if (!bruta.id || !MODELOS[bruta.modeloId]) return null;
    var meta = Math.max(1, parseInt(bruta.meta, 10) || 1);
    var prog = Math.max(0, Math.min(meta, parseInt(bruta.progresso, 10) || 0));
    var modelo = MODELOS[bruta.modeloId];
    return {
      id: String(bruta.id).slice(0, 120),
      vaga: String(bruta.vaga || 'diaria_1'),
      modeloId: bruta.modeloId,
      ciclo: modelo.ciclo,
      titulo: String(bruta.titulo || bruta.modeloId).slice(0, 120),
      descricao: String(bruta.descricao || '').slice(0, 280),
      progresso: prog,
      meta: meta,
      recompensaMoedas: Math.max(0, parseInt(bruta.recompensaMoedas, 10) || 0),
      recompensaTickets: Math.max(0, parseInt(bruta.recompensaTickets, 10) || 0),
      resgatada: Boolean(bruta.resgatada),
      criadaEm: Number(bruta.criadaEm) || Date.now(),
      params: (bruta.params && typeof bruta.params === 'object') ? Object.assign({}, bruta.params) : {}
    };
  }

  function normalizarEstado(bruto, agora, opcoes) {
    var t = agoraValido(agora);
    if (!bruto || typeof bruto !== 'object' || !Array.isArray(bruto.ativas)) {
      return estadoPadrao(t, opcoes);
    }

    var d = {
      versao: 1,
      ativas: [],
      streakAtual: Math.max(0, parseInt(bruto.streakAtual, 10) || 0),
      melhorStreak: Math.max(0, parseInt(bruto.melhorStreak, 10) || 0),
      proximoResetDiario: Number.isFinite(Number(bruto.proximoResetDiario)) && Number(bruto.proximoResetDiario) > 0
        ? Number(bruto.proximoResetDiario)
        : (t + INTERVALO_RESET_24H_MS),
      cooldownOnlineAte: Number.isFinite(Number(bruto.cooldownOnlineAte)) && Number(bruto.cooldownOnlineAte) > 0
        ? Number(bruto.cooldownOnlineAte)
        : null,
      ultimoModeloPorVaga: (bruto.ultimoModeloPorVaga && typeof bruto.ultimoModeloPorVaga === 'object')
        ? Object.assign({}, bruto.ultimoModeloPorVaga)
        : {},
      resgatesTotais: Math.max(0, parseInt(bruto.resgatesTotais, 10) || 0)
    };

    var porVaga = {};
    bruto.ativas.forEach(function (item) {
      var m = sanitizarMissao(item);
      if (m && !porVaga[m.vaga]) porVaga[m.vaga] = m;
    });

    VAGAS.forEach(function (vaga) {
      if (porVaga[vaga.id]) {
        d.ativas.push(porVaga[vaga.id]);
      } else {
        d.ativas.push(criarMissaoParaVaga(vaga, d, t, opcoes));
      }
    });

    return d;
  }

  function verificarResetEmEstado(alvo, agora, opcoes) {
    var t = agoraValido(agora);
    var alterou = false;

    if (alvo.cooldownOnlineAte && t >= alvo.cooldownOnlineAte) {
      alvo.cooldownOnlineAte = null;
      alterou = true;
    }

    if (t >= alvo.proximoResetDiario) {
      alvo.proximoResetDiario = t + INTERVALO_RESET_24H_MS;
      for (var i = 0; i < alvo.ativas.length; i++) {
        var m = alvo.ativas[i];
        var vaga = VAGAS.find(function (v) { return v.id === m.vaga; }) || { id: m.vaga, ciclo: 'diaria' };
        if (vaga.ciclo === 'diaria') {
          alvo.ativas[i] = criarMissaoParaVaga(vaga, alvo, t, opcoes);
          alterou = true;
        }
      }
    }

    return alterou;
  }

  function carregar() {
    var t = Date.now();
    try {
      var bruto = localStorage.getItem(CHAVE_STORAGE);
      if (!bruto) return estadoPadrao(t);
      var parsed = JSON.parse(bruto);
      var est = normalizarEstado(parsed, t);
      verificarResetEmEstado(est, t);
      return est;
    } catch (_e) {
      return estadoPadrao(t);
    }
  }

  var dados = carregar();
  var hidratando = false;
  var resgatandoAgora = {};
  var ouvintes = [];

  function aoAlterar(fn) {
    if (typeof fn === 'function') ouvintes.push(fn);
  }

  function exportar() {
    return JSON.parse(JSON.stringify(dados));
  }

  function notificarAlteracao() {
    if (hidratando) return;
    var snap = exportar();
    ouvintes.forEach(function (fn) {
      try { fn(snap); } catch (_e) {}
    });
  }

  function salvar(semNotificar) {
    try { localStorage.setItem(CHAVE_STORAGE, JSON.stringify(dados)); } catch (_e) {}
    if (!semNotificar) notificarAlteracao();
  }

  function verificarReset(agora, opcoes) {
    var t = agoraValido(agora);
    var alterou = verificarResetEmEstado(dados, t, opcoes);
    if (alterou) salvar();
    return alterou;
  }

  function hidratar(novos, agora, opcoes) {
    var t = agoraValido(agora);
    if (!novos || typeof novos !== 'object') return exportar();
    var est = normalizarEstado(novos, t, opcoes);
    verificarResetEmEstado(est, t, opcoes);
    dados = est;
    hidratando = true;
    try { salvar(true); } finally { hidratando = false; }
    return exportar();
  }

  function registrarPartida(resumoBruto, agora, opcoes) {
    var t = agoraValido(agora);
    var alterou = verificarResetEmEstado(dados, t, opcoes);
    var resumo = normalizarResumoPartida(resumoBruto);

    if (resumo.venceu) {
      dados.streakAtual += 1;
      if (dados.streakAtual > dados.melhorStreak) dados.melhorStreak = dados.streakAtual;
    } else {
      dados.streakAtual = 0;
    }
    alterou = true;

    dados.ativas.forEach(function (m) {
      if (m.resgatada) return;
      var modelo = MODELOS[m.modeloId];
      if (!modelo || typeof modelo.avaliar !== 'function') return;

      var ganho = modelo.avaliar(m, resumo);
      if (ganho === 'reset_se_incompleta') {
        if (m.progresso > 0 && m.progresso < m.meta) {
          m.progresso = 0;
          alterou = true;
        }
        return;
      }

      if (typeof ganho === 'number' && ganho > 0 && m.progresso < m.meta) {
        m.progresso = Math.min(m.meta, m.progresso + ganho);
        alterou = true;
      }
    });

    if (alterou) salvar();
    return exportar();
  }

  function prontaParaResgate(m) {
    return Boolean(m && !m.resgatada && m.progresso >= m.meta);
  }

  function contarProntas(agora) {
    verificarResetEmEstado(dados, agoraValido(agora));
    return dados.ativas.filter(prontaParaResgate).length;
  }

  function listarAtivas(agora) {
    verificarResetEmEstado(dados, agoraValido(agora));
    return dados.ativas.slice(0, MAX_MISSOES_ATIVAS).map(function (m) {
      return Object.assign({}, m, { pronta: prontaParaResgate(m) });
    });
  }

  function formatarTempoRestante(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0m';
    var totalMin = Math.ceil(ms / 60000);
    var horas = Math.floor(totalMin / 60);
    var mins = totalMin % 60;
    if (horas > 0) return horas + 'h ' + String(mins).padStart(2, '0') + 'm';
    return mins + 'm';
  }

  function prepararEstadoAposResgate(cloneDados, indexMissao, agora, opcoes) {
    var m = cloneDados.ativas[indexMissao];
    var t = agoraValido(agora);
    cloneDados.resgatesTotais = (cloneDados.resgatesTotais || 0) + 1;

    if (m.modeloId === 'vitorias_online') {
      cloneDados.cooldownOnlineAte = t + INTERVALO_RESET_24H_MS;
    }

    if (m.ciclo === 'reciclavel' || m.ciclo === 'reciclavel_24h') {
      var vaga = VAGAS.find(function (v) { return v.id === m.vaga; }) || { id: m.vaga, ciclo: 'reciclavel' };
      cloneDados.ativas[indexMissao] = criarMissaoParaVaga(vaga, cloneDados, t, opcoes);
      return { reciclou: true, novaMissao: cloneDados.ativas[indexMissao] };
    }

    m.resgatada = true;
    return { reciclou: false, novaMissao: null };
  }

  async function resgatar(id, opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var t = agoraValido(opts.agora);
    verificarResetEmEstado(dados, t, opts);

    var idx = dados.ativas.findIndex(function (x) { return x.id === id; });
    if (idx < 0) return { ok: false, erro: 'Missão não encontrada.' };

    var m = dados.ativas[idx];
    if (!prontaParaResgate(m)) {
      return { ok: false, erro: 'Missão ainda não concluída ou já resgatada.' };
    }

    if (resgatandoAgora[id]) {
      return { ok: false, erro: 'Resgate já em andamento.' };
    }
    resgatandoAgora[id] = true;

    try {
      var copia = exportar();
      var infoPos = prepararEstadoAposResgate(copia, idx, t, opts);

      var nuvem = opts.nuvem !== undefined ? opts.nuvem : (root && root.PvpNuvem ? root.PvpNuvem : null);
      var conectadoSupabase = Boolean(
        nuvem && nuvem.usuario && nuvem.perfil && typeof nuvem.resgatarMissaoDinamica === 'function'
      );

      if (conectadoSupabase) {
        var estadoCompletoNuvem = (typeof opts.montarEstadoNuvem === 'function')
          ? opts.montarEstadoNuvem(copia)
          : { dinamicas: copia };

        var rNuvem = await nuvem.resgatarMissaoDinamica({
          missaoId: m.id,
          modeloId: m.modeloId,
          moedas: m.recompensaMoedas,
          tickets: m.recompensaTickets,
          estadoMissoes: estadoCompletoNuvem
        });

        if (!rNuvem || !rNuvem.ok) {
          return {
            ok: false,
            erro: (rNuvem && rNuvem.erro) || 'Falha ao validar resgate no Supabase.',
            validadoSupabase: false
          };
        }

        dados = copia;
        salvar(true);

        var lc = opts.laminaCoin !== undefined ? opts.laminaCoin : (root && root.LaminaCoin ? root.LaminaCoin : null);
        if (lc && typeof lc.hidratar === 'function' && typeof lc.exportar === 'function') {
          var snapLc = lc.exportar();
          snapLc.saldo = rNuvem.dados.saldoMoedas;
          snapLc.tickets = rNuvem.dados.saldoTickets;
          lc.hidratar(snapLc);
        }

        return {
          ok: true,
          validadoSupabase: true,
          moedas: m.recompensaMoedas,
          tickets: m.recompensaTickets,
          reciclou: infoPos.reciclou,
          novaMissao: infoPos.novaMissao,
          missaoResgatada: m
        };
      }

      // Fallback limpo offline / modo convidado
      var moedaLocal = opts.laminaCoin !== undefined ? opts.laminaCoin : (root && root.LaminaCoin ? root.LaminaCoin : null);
      if (moedaLocal) {
        if (m.recompensaMoedas > 0 && typeof moedaLocal.ganhar === 'function') {
          moedaLocal.ganhar(m.recompensaMoedas);
        }
        if (m.recompensaTickets > 0 && typeof moedaLocal.ganharTickets === 'function') {
          moedaLocal.ganharTickets(m.recompensaTickets);
        }
      }

      dados = copia;
      salvar();

      return {
        ok: true,
        validadoSupabase: false,
        moedas: m.recompensaMoedas,
        tickets: m.recompensaTickets,
        reciclou: infoPos.reciclou,
        novaMissao: infoPos.novaMissao,
        missaoResgatada: m
      };
    } finally {
      delete resgatandoAgora[id];
    }
  }

  function resetar(agora, opcoes) {
    try { localStorage.removeItem(CHAVE_STORAGE); } catch (_e) {}
    dados = estadoPadrao(agoraValido(agora), opcoes);
    salvar(true);
    return exportar();
  }

  var api = {
    CHAVE_STORAGE: CHAVE_STORAGE,
    INTERVALO_RESET_24H_MS: INTERVALO_RESET_24H_MS,
    MAX_MISSOES_ATIVAS: MAX_MISSOES_ATIVAS,
    MODELOS: MODELOS,
    normalizarResumoPartida: normalizarResumoPartida,
    listarAtivas: listarAtivas,
    contarProntas: contarProntas,
    registrarPartida: registrarPartida,
    resgatar: resgatar,
    verificarReset: verificarReset,
    exportar: exportar,
    hidratar: hidratar,
    resetar: resetar,
    formatarTempoRestante: formatarTempoRestante,
    aoAlterar: aoAlterar
  };

  if (root) {
    root.MissoesDinamicas = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
