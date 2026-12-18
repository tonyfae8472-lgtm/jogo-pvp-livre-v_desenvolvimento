/* =====================================================================
   PvP Livre — Sistema de Controles (Primário + Secundário, KeyboardEvent.code)
   Expõe window.PvpControles.
   - Suporte a duas teclas por ação (Primária 'p' e Secundária 's').
   - Captura por KeyboardEvent.code (independente de layout ABNT/ANSI).
   - Resolução de conflitos (Trocar ou Substituir) protegendo ações essenciais.
   - Mapeamento para flags abstratas no início de cada tick de 60 Hz,
     mantendo replays locais determinísticos.
   ===================================================================== */
(function (global) {
  'use strict';

  var ACOES = {
    left:        { id: 'left',        rotulo: 'Mover Esquerda',         grupo: 'combate', essencial: true,  padrao: { p: 'KeyA',      s: 'ArrowLeft'  } },
    right:       { id: 'right',       rotulo: 'Mover Direita',          grupo: 'combate', essencial: true,  padrao: { p: 'KeyD',      s: 'ArrowRight' } },
    jump:        { id: 'jump',        rotulo: 'Pular',                  grupo: 'combate', essencial: true,  padrao: { p: 'Space',     s: 'KeyW'       } },
    atacar:      { id: 'atacar',      rotulo: 'Ataque Básico',          grupo: 'combate', essencial: true,  padrao: { p: 'KeyJ',      s: ''           } },
    ataqueForte: { id: 'ataqueForte', rotulo: 'Ataque Forte',           grupo: 'combate', essencial: false, padrao: { p: 'KeyK',      s: ''           } },
    bloquear:    { id: 'bloquear',    rotulo: 'Bloqueio / Parry',       grupo: 'combate', essencial: false, padrao: { p: 'KeyL',      s: 'KeyS'       } },
    dash:        { id: 'dash',        rotulo: 'Dash',                   grupo: 'combate', essencial: false, padrao: { p: 'ShiftLeft', s: 'KeyE'       } },
    swap:        { id: 'swap',        rotulo: 'Trocar Espada / Escudo', grupo: 'combate', essencial: false, padrao: { p: 'KeyQ',      s: ''           } },
    relic_1:     { id: 'relic_1',     rotulo: 'Relíquia Slot 1',        grupo: 'reliquias', essencial: false, padrao: { p: 'Digit1',  s: ''           } },
    relic_2:     { id: 'relic_2',     rotulo: 'Relíquia Slot 2',        grupo: 'reliquias', essencial: false, padrao: { p: 'Digit2',  s: ''           } },
    relic_3:     { id: 'relic_3',     rotulo: 'Relíquia Slot 3',        grupo: 'reliquias', essencial: false, padrao: { p: 'Digit3',  s: ''           } },
    relic_4:     { id: 'relic_4',     rotulo: 'Relíquia Slot 4',        grupo: 'reliquias', essencial: false, padrao: { p: 'Digit4',  s: ''           } },
    relic_5:     { id: 'relic_5',     rotulo: 'Relíquia Slot 5',        grupo: 'reliquias', essencial: false, padrao: { p: 'Digit5',  s: ''           } }
  };

  var ORDEM_ACOES = [
    'left', 'right', 'jump', 'atacar', 'ataqueForte', 'bloquear', 'dash', 'swap',
    'relic_1', 'relic_2', 'relic_3', 'relic_4', 'relic_5'
  ];

  var NOMES_TECLA = {
    Space: 'ESPAÇO',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ShiftLeft: 'SHIFT ESQ',
    ShiftRight: 'SHIFT DIR',
    ControlLeft: 'CTRL ESQ',
    ControlRight: 'CTRL DIR',
    Enter: 'ENTER',
    Tab: 'TAB',
    AltLeft: 'ALT ESQ',
    AltRight: 'ALT DIR',
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/'
  };

  function nomeTecla(code) {
    if (!code) return '—';
    if (NOMES_TECLA[code]) return NOMES_TECLA[code];
    return String(code)
      .replace('Key', '')
      .replace('Digit', '')
      .replace('Numpad', 'NUM ')
      .toUpperCase();
  }

  function nomeTeclaCurto(code) {
    if (!code) return '';
    if (code === 'Space') return 'SPC';
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHF';
    if (code === 'ControlLeft' || code === 'ControlRight') return 'CTL';
    if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
    return nomeTecla(code);
  }

  function padraoMapa() {
    var mapa = {};
    ORDEM_ACOES.forEach(function (id) {
      var p = ACOES[id].padrao;
      mapa[id] = { p: p.p, s: p.s };
    });
    return mapa;
  }

  function sanitizarCodigo(code) {
    if (typeof code !== 'string') return '';
    var limpo = code.trim();
    if (!limpo || limpo.length > 32) return '';
    if (limpo === 'Escape' || limpo === 'Backspace' || limpo === 'Delete') return '';
    return limpo;
  }

  /** Normaliza mapa de teclas, migrando formato legado (string) para { p, s }. */
  function normalizarMapa(bruto) {
    var mapa = padraoMapa();
    if (!bruto || typeof bruto !== 'object') return mapa;

    var usados = new Set();
    // Primeiro passo: aplica entradas explícitas do usuário
    ORDEM_ACOES.forEach(function (id) {
      var val = bruto[id];
      if (typeof val === 'string') {
        var c = sanitizarCodigo(val);
        mapa[id] = { p: c || ACOES[id].padrao.p, s: '' };
        if (mapa[id].p) usados.add(mapa[id].p);
      } else if (val && typeof val === 'object') {
        var p = sanitizarCodigo(val.p);
        var s = sanitizarCodigo(val.s);
        if (p && s === p) s = '';
        if (!p && s) { p = s; s = ''; }
        if (!p && !s && ACOES[id].essencial) {
          p = ACOES[id].padrao.p;
        }
        mapa[id] = { p: p, s: s };
        if (p) usados.add(p);
        if (s) usados.add(s);
      }
    });

    // Segundo passo: para ações ausentes no objeto bruto, evita colisão com teclas já personalizadas
    ORDEM_ACOES.forEach(function (id) {
      if (bruto[id] !== undefined) return;
      var def = ACOES[id].padrao;
      var p = def.p && !usados.has(def.p) ? def.p : '';
      var s = def.s && !usados.has(def.s) ? def.s : '';
      if (!p && s) { p = s; s = ''; }
      if (!p && ACOES[id].essencial) p = def.p;
      mapa[id] = { p: p, s: s };
      if (p) usados.add(p);
      if (s) usados.add(s);
    });

    return mapa;
  }

  function clonarMapa(mapa) {
    var out = {};
    ORDEM_ACOES.forEach(function (id) {
      var e = mapa && mapa[id];
      out[id] = {
        p: e && typeof e.p === 'string' ? e.p : '',
        s: e && typeof e.s === 'string' ? e.s : ''
      };
    });
    return out;
  }

  function teclaCorresponde(mapa, acao, code) {
    if (!mapa || !code) return false;
    var entry = mapa[acao];
    if (!entry) return false;
    if (typeof entry === 'string') return entry === code;
    return entry.p === code || entry.s === code;
  }

  function encontrarUsoTecla(mapa, code) {
    if (!mapa || !code) return null;
    for (var i = 0; i < ORDEM_ACOES.length; i++) {
      var id = ORDEM_ACOES[i];
      var e = mapa[id];
      if (!e) continue;
      if (e.p === code) return { acao: id, slot: 'p' };
      if (e.s === code) return { acao: id, slot: 's' };
    }
    return null;
  }

  function ficariaSemTecla(mapa, acao, slotRemover, novoValor) {
    if (novoValor) return false;
    var e = mapa[acao] || { p: '', s: '' };
    var outro = slotRemover === 'p' ? e.s : e.p;
    return !outro;
  }

  /**
   * Processa uma tecla capturada durante o remapeamento.
   * - Escape: cancela captura.
   * - Backspace / Delete: limpa tecla secundária (ou primária se não deixar essencial vazia).
   * - Outra tecla: atribui ou retorna estado de conflito para Trocar/Substituir.
   */
  function processarCaptura(mapa, acao, slot, code) {
    if (!ACOES[acao] || (slot !== 'p' && slot !== 's')) {
      return { status: 'invalido' };
    }
    if (code === 'Escape') {
      return { status: 'cancelado' };
    }

    var copia = clonarMapa(mapa);
    if (code === 'Backspace' || code === 'Delete') {
      if (slot === 's') {
        copia[acao].s = '';
        return { status: 'ok', mapa: copia, motivo: 'secundaria_limpa' };
      }
      // Tentando limpar a primária
      if (copia[acao].s) {
        copia[acao].p = copia[acao].s;
        copia[acao].s = '';
        return { status: 'ok', mapa: copia, motivo: 'secundaria_promovida' };
      }
      if (ACOES[acao].essencial) {
        return {
          status: 'bloqueado_essencial',
          mensagem: '"' + ACOES[acao].rotulo + '" é uma ação essencial e não pode ficar sem tecla.'
        };
      }
      copia[acao].p = '';
      return { status: 'ok', mapa: copia, motivo: 'primaria_limpa' };
    }

    var codigoLimpo = sanitizarCodigo(code);
    if (!codigoLimpo) {
      return { status: 'cancelado' };
    }

    var atualNoSlot = copia[acao][slot];
    if (atualNoSlot === codigoLimpo) {
      return { status: 'igual', mapa: copia };
    }

    var outroSlotMesmaAcao = slot === 'p' ? 's' : 'p';
    if (copia[acao][outroSlotMesmaAcao] === codigoLimpo) {
      // Se já está no outro slot da mesma ação, apenas promove/troca dentro dela
      copia[acao][outroSlotMesmaAcao] = atualNoSlot;
      copia[acao][slot] = codigoLimpo;
      if (!copia[acao].p && copia[acao].s) {
        copia[acao].p = copia[acao].s;
        copia[acao].s = '';
      }
      return { status: 'ok', mapa: copia, motivo: 'trocado_interno' };
    }

    var uso = encontrarUsoTecla(copia, codigoLimpo);
    if (uso && uso.acao !== acao) {
      return {
        status: 'conflito',
        conflito: {
          acao: acao,
          slot: slot,
          code: codigoLimpo,
          conflitoAcao: uso.acao,
          conflitoSlot: uso.slot,
          rotuloAcao: ACOES[acao].rotulo,
          rotuloConflito: ACOES[uso.acao].rotulo
        }
      };
    }

    copia[acao][slot] = codigoLimpo;
    if (!copia[acao].p && copia[acao].s) {
      copia[acao].p = copia[acao].s;
      copia[acao].s = '';
    }
    return { status: 'ok', mapa: copia, motivo: 'atribuido' };
  }

  /**
   * Resolve conflito de tecla via 'trocar' ou 'substituir',
   * garantindo que nenhuma ação essencial fique sem tecla.
   */
  function resolverConflito(mapa, conflito, modo) {
    if (!conflito || !ACOES[conflito.acao] || !ACOES[conflito.conflitoAcao]) {
      return { ok: false, mensagem: 'Conflito inválido.' };
    }
    var copia = clonarMapa(mapa);
    var valorAtual = copia[conflito.acao][conflito.slot] || '';
    var ehEssencialAlvo = !!ACOES[conflito.conflitoAcao].essencial;

    if (modo === 'trocar') {
      if (ehEssencialAlvo && ficariaSemTecla(copia, conflito.conflitoAcao, conflito.conflitoSlot, valorAtual)) {
        return {
          ok: false,
          motivo: 'essencial_sem_tecla',
          mensagem: '"' + conflito.rotuloConflito + '" é essencial e ficaria sem nenhuma tecla na troca.'
        };
      }
      copia[conflito.acao][conflito.slot] = conflito.code;
      copia[conflito.conflitoAcao][conflito.conflitoSlot] = valorAtual;
      if (!copia[conflito.conflitoAcao].p && copia[conflito.conflitoAcao].s) {
        copia[conflito.conflitoAcao].p = copia[conflito.conflitoAcao].s;
        copia[conflito.conflitoAcao].s = '';
      }
      if (!copia[conflito.acao].p && copia[conflito.acao].s) {
        copia[conflito.acao].p = copia[conflito.acao].s;
        copia[conflito.acao].s = '';
      }
      return { ok: true, mapa: copia };
    }

    if (modo === 'substituir') {
      if (ehEssencialAlvo && ficariaSemTecla(copia, conflito.conflitoAcao, conflito.conflitoSlot, '')) {
        return {
          ok: false,
          motivo: 'essencial_sem_tecla',
          mensagem: '"' + conflito.rotuloConflito + '" é essencial e não pode ficar sem nenhuma tecla. Use "Trocar" ou atribua outra tecla antes.'
        };
      }
      copia[conflito.acao][conflito.slot] = conflito.code;
      copia[conflito.conflitoAcao][conflito.conflitoSlot] = '';
      if (!copia[conflito.conflitoAcao].p && copia[conflito.conflitoAcao].s) {
        copia[conflito.conflitoAcao].p = copia[conflito.conflitoAcao].s;
        copia[conflito.conflitoAcao].s = '';
      }
      if (!copia[conflito.acao].p && copia[conflito.acao].s) {
        copia[conflito.acao].p = copia[conflito.acao].s;
        copia[conflito.acao].s = '';
      }
      return { ok: true, mapa: copia };
    }

    return { ok: false, mensagem: 'Modo de resolução inválido.' };
  }

  function rotuloAcao(mapa, acao) {
    var e = mapa && mapa[acao];
    if (!e) return '—';
    if (typeof e === 'string') return nomeTecla(e);
    if (e.p && e.s) return nomeTecla(e.p) + ' / ' + nomeTecla(e.s);
    return nomeTecla(e.p || e.s);
  }

  /* =================================================================
     COLETOR DE FLAGS ABSTRATAS PARA O LOOP DE 60 Hz
     ================================================================= */
  function criarColetorAcoes() {
    var teclasPressionadas = new Set();
    var toque = { left: false, right: false, jump: false };
    var pendentes = {
      attackBasic: false,
      attackHeavy: false,
      dash: false,
      swap: false,
      relics: [false, false, false, false, false]
    };
    var blockAnt = false;
    var estadoTick = {
      left: false,
      right: false,
      jump: false,
      blockHeld: false,
      blockJustPressed: false,
      attackBasic: false,
      attackHeavy: false,
      dash: false,
      swap: false,
      relics: [false, false, false, false, false]
    };

    function limparEstado() {
      teclasPressionadas.clear();
      toque.left = false;
      toque.right = false;
      toque.jump = false;
      pendentes.attackBasic = false;
      pendentes.attackHeavy = false;
      pendentes.dash = false;
      pendentes.swap = false;
      for (var i = 0; i < 5; i++) pendentes.relics[i] = false;
      blockAnt = false;
    }

    function estaAcaoPressionada(mapa, acao) {
      var e = mapa && mapa[acao];
      if (!e) return false;
      if (typeof e === 'string') return teclasPressionadas.has(e);
      return (!!e.p && teclasPressionadas.has(e.p)) || (!!e.s && teclasPressionadas.has(e.s));
    }

    /** Chamado em keydown; retorna true se a tecla corresponde a alguma ação do jogo. */
    function registrarKeyDown(code, mapa, repeat) {
      if (!code) return false;
      teclasPressionadas.add(code);
      if (repeat) {
        return teclaCorresponde(mapa, 'left', code) ||
               teclaCorresponde(mapa, 'right', code) ||
               teclaCorresponde(mapa, 'jump', code) ||
               teclaCorresponde(mapa, 'bloquear', code);
      }
      var consumida = false;
      if (teclaCorresponde(mapa, 'atacar', code)) { pendentes.attackBasic = true; consumida = true; }
      if (teclaCorresponde(mapa, 'ataqueForte', code)) { pendentes.attackHeavy = true; consumida = true; }
      if (teclaCorresponde(mapa, 'dash', code)) { pendentes.dash = true; consumida = true; }
      if (teclaCorresponde(mapa, 'swap', code)) { pendentes.swap = true; consumida = true; }
      for (var i = 0; i < 5; i++) {
        if (teclaCorresponde(mapa, 'relic_' + (i + 1), code)) {
          pendentes.relics[i] = true;
          consumida = true;
        }
      }
      if (teclaCorresponde(mapa, 'left', code) ||
          teclaCorresponde(mapa, 'right', code) ||
          teclaCorresponde(mapa, 'jump', code) ||
          teclaCorresponde(mapa, 'bloquear', code)) {
        consumida = true;
      }
      return consumida;
    }

    function registrarKeyUp(code) {
      if (!code) return;
      teclasPressionadas.delete(code);
    }

    function enfileirarAcao(nome, slotIdx) {
      if (nome === 'attackBasic') pendentes.attackBasic = true;
      else if (nome === 'attackHeavy') pendentes.attackHeavy = true;
      else if (nome === 'dash') pendentes.dash = true;
      else if (nome === 'swap') pendentes.swap = true;
      else if (nome === 'relic' && slotIdx >= 0 && slotIdx < 5) pendentes.relics[slotIdx] = true;
    }

    function definirToque(campo, ativo) {
      if (campo in toque) toque[campo] = !!ativo;
    }

    /** Resolve todas as teclas/toques em flags abstratas no início do tick de 60 Hz. */
    function resolverTick(mapa) {
      estadoTick.left = !!toque.left || estaAcaoPressionada(mapa, 'left');
      estadoTick.right = !!toque.right || estaAcaoPressionada(mapa, 'right');
      estadoTick.jump = !!toque.jump || estaAcaoPressionada(mapa, 'jump');

      var blockNow = estaAcaoPressionada(mapa, 'bloquear');
      estadoTick.blockHeld = blockNow;
      estadoTick.blockJustPressed = blockNow && !blockAnt;
      blockAnt = blockNow;

      estadoTick.attackBasic = pendentes.attackBasic;
      estadoTick.attackHeavy = pendentes.attackHeavy;
      estadoTick.dash = pendentes.dash;
      estadoTick.swap = pendentes.swap;
      pendentes.attackBasic = false;
      pendentes.attackHeavy = false;
      pendentes.dash = false;
      pendentes.swap = false;

      for (var i = 0; i < 5; i++) {
        estadoTick.relics[i] = pendentes.relics[i];
        pendentes.relics[i] = false;
      }

      return estadoTick;
    }

    return {
      registrarKeyDown: registrarKeyDown,
      registrarKeyUp: registrarKeyUp,
      enfileirarAcao: enfileirarAcao,
      definirToque: definirToque,
      limparEstado: limparEstado,
      resolverTick: resolverTick
    };
  }

  global.PvpControles = {
    ACOES: ACOES,
    ORDEM_ACOES: ORDEM_ACOES,
    nomeTecla: nomeTecla,
    nomeTeclaCurto: nomeTeclaCurto,
    padraoMapa: padraoMapa,
    normalizarMapa: normalizarMapa,
    clonarMapa: clonarMapa,
    teclaCorresponde: teclaCorresponde,
    encontrarUsoTecla: encontrarUsoTecla,
    processarCaptura: processarCaptura,
    resolverConflito: resolverConflito,
    rotuloAcao: rotuloAcao,
    criarColetorAcoes: criarColetorAcoes
  };
})(typeof window !== 'undefined' ? window : globalThis);
