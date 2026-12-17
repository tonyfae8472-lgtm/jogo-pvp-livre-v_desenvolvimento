/* ==================================================================
   BOT "HUMANO" HÍBRIDO — PVP LIVRE
   Camada 1: Baseline Global (Supabase / fallback DEFAULT_BASELINE).
   Camada 2: Refinamento Individual Local (RAM em 60 Hz -> LocalStorage ao encerrar).
   Comportamento: FIFO atrasada (~180–340 ms), máquina de estados tática,
   modelo de erro humano, curva senoidal de foco e telemetria anônima opt-in.
   Script clássico (expõe window.PvpBotHumano).
   ================================================================== */
(function () {
  'use strict';

  const SCHEMA_VERSION = 1;
  const CHAVE_PERFIL_PREFIXO = 'pvp_livre_bot_perfil_v1_';
  const CHAVE_DEVICE = 'pvp_device_id';
  const TIMEOUT_BASELINE_MS = 2500;
  const MAX_AMOSTRAS_TELEMETRIA = 180;
  const PASSO_AMOSTRA_TICKS = 6; // ~10 Hz a 60 Hz

  const ESTADOS_TATICOS = [
    'aproximar',
    'espacar_footsies',
    'pressionar',
    'defender_escudo',
    'recuar',
    'hesitar'
  ];

  const LIMITES = Object.freeze({
    reacaoMinTicks: [9, 18],
    reacaoMaxTicks: [15, 26],
    ruidoDistanciaPx: [6, 48],
    distanciaFootsies: [110, 210],
    agressividadeBase: [0.15, 0.78],
    usoEscudoBase: [0.10, 0.68],
    taxaPuloBase: [0.01, 0.12],
    taxaErroWhiff: [0.04, 0.30],
    atrasoTrocaSlotTicks: [3, 14],
    taxaBloqueioErrado: [0.06, 0.42],
    amplitudeFoco: [0.05, 0.32],
    periodoFadigaTicks: [420, 1440],
    // Deltas individuais de refinamento local
    deltaAgressividade: [-0.22, 0.22],
    deltaUsoEscudo: [-0.22, 0.22],
    deltaDistanciaFootsies: [-45, 45],
    deltaTaxaPulo: [-0.04, 0.05],
    deltaTaxaErroWhiff: [-0.06, 0.08],
    // EMAs observadas do jogador
    emaDistancia: [60, 620],
    emaTaxaAtaque: [0, 1],
    emaUsoEscudo: [0, 1],
    emaTaxaPulo: [0, 1],
    emaJanelaVulneravel: [0, 1]
  });

  const DEFAULT_BASELINE = Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    versao: 1,
    reacaoMinTicks: 11,         // ~183 ms a 60 Hz
    reacaoMaxTicks: 20,         // ~333 ms a 60 Hz
    ruidoDistanciaPx: 22,
    distanciaFootsies: 148,
    agressividadeBase: 0.44,
    usoEscudoBase: 0.34,
    taxaPuloBase: 0.045,
    taxaErroWhiff: 0.14,
    atrasoTrocaSlotTicks: 6,    // ~100 ms para trocar arma/escudo
    taxaBloqueioErrado: 0.22,
    amplitudeFoco: 0.18,
    periodoFadigaTicks: 720     // ~12s por ciclo senoidal
  });

  function clamp(v, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return (min + max) / 2;
    return n < min ? min : (n > max ? max : n);
  }

  function clampCampo(bruto, campo, fallback) {
    const faixa = LIMITES[campo];
    if (!faixa) return fallback;
    const n = Number(bruto);
    if (!Number.isFinite(n)) return fallback;
    return clamp(n, faixa[0], faixa[1]);
  }

  function arredondar4(n) {
    return Math.round(n * 10000) / 10000;
  }

  function sanitizarBaseline(bruto) {
    if (!bruto || typeof bruto !== 'object' || Number(bruto.schemaVersion || 1) !== SCHEMA_VERSION) {
      return Object.assign({}, DEFAULT_BASELINE);
    }
    const base = {
      schemaVersion: SCHEMA_VERSION,
      versao: Math.max(1, Math.floor(Number(bruto.versao) || DEFAULT_BASELINE.versao)),
      reacaoMinTicks: Math.round(clampCampo(bruto.reacaoMinTicks, 'reacaoMinTicks', DEFAULT_BASELINE.reacaoMinTicks)),
      reacaoMaxTicks: Math.round(clampCampo(bruto.reacaoMaxTicks, 'reacaoMaxTicks', DEFAULT_BASELINE.reacaoMaxTicks)),
      ruidoDistanciaPx: clampCampo(bruto.ruidoDistanciaPx, 'ruidoDistanciaPx', DEFAULT_BASELINE.ruidoDistanciaPx),
      distanciaFootsies: clampCampo(bruto.distanciaFootsies, 'distanciaFootsies', DEFAULT_BASELINE.distanciaFootsies),
      agressividadeBase: clampCampo(bruto.agressividadeBase, 'agressividadeBase', DEFAULT_BASELINE.agressividadeBase),
      usoEscudoBase: clampCampo(bruto.usoEscudoBase, 'usoEscudoBase', DEFAULT_BASELINE.usoEscudoBase),
      taxaPuloBase: clampCampo(bruto.taxaPuloBase, 'taxaPuloBase', DEFAULT_BASELINE.taxaPuloBase),
      taxaErroWhiff: clampCampo(bruto.taxaErroWhiff, 'taxaErroWhiff', DEFAULT_BASELINE.taxaErroWhiff),
      atrasoTrocaSlotTicks: Math.round(clampCampo(bruto.atrasoTrocaSlotTicks, 'atrasoTrocaSlotTicks', DEFAULT_BASELINE.atrasoTrocaSlotTicks)),
      taxaBloqueioErrado: clampCampo(bruto.taxaBloqueioErrado, 'taxaBloqueioErrado', DEFAULT_BASELINE.taxaBloqueioErrado),
      amplitudeFoco: clampCampo(bruto.amplitudeFoco, 'amplitudeFoco', DEFAULT_BASELINE.amplitudeFoco),
      periodoFadigaTicks: Math.round(clampCampo(bruto.periodoFadigaTicks, 'periodoFadigaTicks', DEFAULT_BASELINE.periodoFadigaTicks))
    };
    if (base.reacaoMaxTicks < base.reacaoMinTicks) {
      base.reacaoMaxTicks = Math.min(LIMITES.reacaoMaxTicks[1], base.reacaoMinTicks + 4);
    }
    return base;
  }

  function perfilPadrao() {
    return {
      schemaVersion: SCHEMA_VERSION,
      partidas: 0,
      vitoriasBot: 0,
      deltas: {
        agressividade: 0,
        usoEscudo: 0,
        distanciaFootsies: 0,
        taxaPulo: 0,
        taxaErroWhiff: 0
      },
      ema: {
        distancia: 175,
        taxaAtaque: 0.25,
        usoEscudo: 0.22,
        taxaPulo: 0.08,
        janelaVulneravel: 0.30
      },
      atualizadoEm: null
    };
  }

  function sanitizarPerfilLocal(bruto) {
    const d = perfilPadrao();
    if (!bruto || typeof bruto !== 'object' || Number(bruto.schemaVersion) !== SCHEMA_VERSION) {
      return d;
    }
    const p = parseInt(bruto.partidas, 10);
    const vb = parseInt(bruto.vitoriasBot, 10);
    d.partidas = Number.isFinite(p) && p >= 0 ? Math.min(p, 999999) : 0;
    d.vitoriasBot = Number.isFinite(vb) && vb >= 0 ? Math.min(vb, d.partidas) : 0;

    if (bruto.deltas && typeof bruto.deltas === 'object') {
      d.deltas.agressividade = clampCampo(bruto.deltas.agressividade, 'deltaAgressividade', 0);
      d.deltas.usoEscudo = clampCampo(bruto.deltas.usoEscudo, 'deltaUsoEscudo', 0);
      d.deltas.distanciaFootsies = clampCampo(bruto.deltas.distanciaFootsies, 'deltaDistanciaFootsies', 0);
      d.deltas.taxaPulo = clampCampo(bruto.deltas.taxaPulo, 'deltaTaxaPulo', 0);
      d.deltas.taxaErroWhiff = clampCampo(bruto.deltas.taxaErroWhiff, 'deltaTaxaErroWhiff', 0);
    }

    if (bruto.ema && typeof bruto.ema === 'object') {
      d.ema.distancia = clampCampo(bruto.ema.distancia, 'emaDistancia', 175);
      d.ema.taxaAtaque = clampCampo(bruto.ema.taxaAtaque, 'emaTaxaAtaque', 0.25);
      d.ema.usoEscudo = clampCampo(bruto.ema.usoEscudo, 'emaUsoEscudo', 0.22);
      d.ema.taxaPulo = clampCampo(bruto.ema.taxaPulo, 'emaTaxaPulo', 0.08);
      d.ema.janelaVulneravel = clampCampo(bruto.ema.janelaVulneravel, 'emaJanelaVulneravel', 0.30);
    }

    if (typeof bruto.atualizadoEm === 'string') {
      d.atualizadoEm = bruto.atualizadoEm.slice(0, 40);
    }
    return d;
  }

  function resolverUidArmazenamento(uidInformado) {
    const direto = String(uidInformado || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (direto) return direto;
    try {
      const usuarioBruto = typeof localStorage !== 'undefined' ? localStorage.getItem('pvp_livre_usuario_v1') : null;
      if (usuarioBruto) {
        const u = JSON.parse(usuarioBruto);
        const uidConta = String((u && (u.uid || u.supabaseId)) || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
        if (uidConta) return uidConta;
      }
      if (typeof localStorage !== 'undefined') {
        const dev = localStorage.getItem(CHAVE_DEVICE);
        if (dev && dev.trim()) return dev.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      }
    } catch (_err) {
      // Fallback para convidado padrão
    }
    return 'convidado';
  }

  function obterChavePerfil(uidInformado) {
    return CHAVE_PERFIL_PREFIXO + resolverUidArmazenamento(uidInformado);
  }

  function carregarPerfilLocal(uidInformado) {
    const chave = obterChavePerfil(uidInformado);
    try {
      if (typeof localStorage === 'undefined') return perfilPadrao();
      const bruto = localStorage.getItem(chave);
      if (!bruto) return perfilPadrao();
      return sanitizarPerfilLocal(JSON.parse(bruto));
    } catch (_err) {
      return perfilPadrao();
    }
  }

  function salvarPerfilLocal(perfil, uidInformado) {
    const chave = obterChavePerfil(uidInformado);
    const limpo = sanitizarPerfilLocal(perfil);
    limpo.atualizadoEm = new Date().toISOString();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(chave, JSON.stringify(limpo));
      }
      return true;
    } catch (_err) {
      return false;
    }
  }

  function resetarPerfilLocal(uidInformado) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(obterChavePerfil(uidInformado));
        if (uidInformado) {
          localStorage.removeItem(obterChavePerfil(null));
        }
      }
    } catch (_err) {
      // Ignora erro de storage
    }
    sessao = null;
  }

  function mesclarParametros(baseline, perfil) {
    const b = sanitizarBaseline(baseline);
    const p = sanitizarPerfilLocal(perfil);
    return {
      versaoBaseline: b.versao,
      reacaoMinTicks: b.reacaoMinTicks,
      reacaoMaxTicks: b.reacaoMaxTicks,
      ruidoDistanciaPx: b.ruidoDistanciaPx,
      distanciaFootsies: clampCampo(b.distanciaFootsies + p.deltas.distanciaFootsies, 'distanciaFootsies', b.distanciaFootsies),
      agressividade: clampCampo(b.agressividadeBase + p.deltas.agressividade, 'agressividadeBase', b.agressividadeBase),
      usoEscudo: clampCampo(b.usoEscudoBase + p.deltas.usoEscudo, 'usoEscudoBase', b.usoEscudoBase),
      taxaPulo: clampCampo(b.taxaPuloBase + p.deltas.taxaPulo, 'taxaPuloBase', b.taxaPuloBase),
      taxaErroWhiff: clampCampo(b.taxaErroWhiff + p.deltas.taxaErroWhiff, 'taxaErroWhiff', b.taxaErroWhiff),
      atrasoTrocaSlotTicks: b.atrasoTrocaSlotTicks,
      taxaBloqueioErrado: b.taxaBloqueioErrado,
      amplitudeFoco: b.amplitudeFoco,
      periodoFadigaTicks: b.periodoFadigaTicks
    };
  }

  function obterEnvPublico() {
    if (typeof window !== 'undefined' && window.__PVP_ENV__) return window.__PVP_ENV__;
    if (typeof globalThis !== 'undefined' && globalThis.__PVP_ENV__) return globalThis.__PVP_ENV__;
    return {};
  }

  let baselineGlobal = Object.assign({}, DEFAULT_BASELINE);
  let baselineCarregadoDe = 'padrao';
  let promessaBaseline = null;
  let sessao = null;

  /**
   * Camada 1: Baixa o baseline global mais recente do Supabase no boot (timeout curto ~2,5s).
   * Fallback imediato para DEFAULT_BASELINE quando offline ou com falha.
   */
  async function inicializarBaselineNuvem(forcar) {
    if (promessaBaseline && !forcar) return promessaBaseline;
    promessaBaseline = (async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        baselineCarregadoDe = 'fallback_offline';
        return Object.assign({}, baselineGlobal);
      }

      const env = obterEnvPublico();
      const sbUrl = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
      const sbKey = String(env.SUPABASE_ANON_KEY || '').trim();
      if (!sbUrl || !sbKey || typeof fetch !== 'function') {
        baselineCarregadoDe = 'fallback_sem_config';
        return Object.assign({}, baselineGlobal);
      }

      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_BASELINE_MS) : null;
      try {
        const endpoint =
          sbUrl +
          '/rest/v1/bot_humano_baseline?select=versao,schema_version,parametros&ativo=eq.true&order=versao.desc&limit=1';
        const resp = await fetch(endpoint, {
          method: 'GET',
          headers: {
            apikey: sbKey,
            Authorization: 'Bearer ' + sbKey,
            Accept: 'application/json'
          },
          signal: ctrl ? ctrl.signal : undefined
        });
        if (!resp || !resp.ok) {
          baselineCarregadoDe = 'fallback_http';
          return Object.assign({}, baselineGlobal);
        }
        const linhas = await resp.json().catch(() => null);
        const linha = Array.isArray(linhas) && linhas[0] ? linhas[0] : null;
        if (!linha || !linha.parametros) {
          baselineCarregadoDe = 'fallback_vazio';
          return Object.assign({}, baselineGlobal);
        }
        const combinado = Object.assign({}, linha.parametros, {
          versao: linha.versao,
          schemaVersion: linha.schema_version
        });
        baselineGlobal = sanitizarBaseline(combinado);
        baselineCarregadoDe = 'supabase';
        return Object.assign({}, baselineGlobal);
      } catch (_err) {
        baselineCarregadoDe = 'fallback_erro';
        return Object.assign({}, baselineGlobal);
      } finally {
        if (timer !== null) clearTimeout(timer);
        promessaBaseline = null;
      }
    })();
    return promessaBaseline;
  }

  function sortearInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function sortearEstadoTatico(s, percepcao, foco) {
    const absDist = Math.abs(percepcao.distRuido);
    const atacanteProximo = percepcao.atacando && absDist <= 220;
    const jogadorComEscudo = percepcao.slotAtivo === 2;
    const emDesvantagemHp = s.ultimoBotHp + 15 < percepcao.hp;
    const emVantagemHp = s.ultimoBotHp > percepcao.hp + 20;

    let pAprox = absDist > s.params.distanciaFootsies + 35 ? 3.2 : 0.9;
    let pFootsies = (absDist >= 105 && absDist <= 220) ? 2.8 : 0.8;
    let pPress = absDist <= 185 ? (1.2 + s.params.agressividade * 3.1) : 0.4;
    let pDef = (atacanteProximo ? 3.4 : 0.6) * (0.65 + s.params.usoEscudo * 1.8);
    let pRecuar = (absDist < 95 && emDesvantagemHp) ? 2.1 : 0.55;
    let pHesitar = Math.max(0.25, (1.15 - foco) * 2.1);

    if (jogadorComEscudo) {
      // Jogador de escudo -> humanos recuam um pouco, mantêm footsies ou esperam abertura
      pPress *= 0.45;
      pFootsies *= 1.5;
      pHesitar *= 1.35;
    }
    if (emVantagemHp) {
      pPress *= 1.2;
      pRecuar *= 0.7;
    }

    const pesos = [pAprox, pFootsies, pPress, pDef, pRecuar, pHesitar];
    const soma = pesos.reduce((a, b) => a + b, 0);
    let r = Math.random() * soma;
    for (let i = 0; i < ESTADOS_TATICOS.length; i++) {
      r -= pesos[i];
      if (r <= 0) return ESTADOS_TATICOS[i];
    }
    return 'espacar_footsies';
  }

  /**
   * Prepara a sessão em RAM a partir do baseline global + perfil local do usuário.
   * Única leitura ao LocalStorage permitida antes da luta.
   */
  function iniciarPartida(config) {
    const cfg = config && typeof config === 'object' ? config : {};
    const uid = resolverUidArmazenamento(cfg.uid);
    const perfil = carregarPerfilLocal(uid);
    const params = mesclarParametros(baselineGlobal, perfil);

    sessao = {
      uid,
      menor16: Boolean(cfg.menor16),
      telemetriaOptIn: !cfg.menor16 && Boolean(cfg.telemetriaOptIn),
      perfilInicial: perfil,
      ema: {
        distancia: perfil.ema.distancia,
        taxaAtaque: perfil.ema.taxaAtaque,
        usoEscudo: perfil.ema.usoEscudo,
        taxaPulo: perfil.ema.taxaPulo,
        janelaVulneravel: perfil.ema.janelaVulneravel
      },
      params,
      tick: 0,
      fifo: [],
      atrasoAtualTicks: sortearInt(params.reacaoMinTicks, params.reacaoMaxTicks),
      tickProximoAtraso: 35,
      ruidoAtualPx: (Math.random() * 2 - 1) * params.ruidoDistanciaPx,
      tickProximoRuido: 18,
      estadoTatico: 'aproximar',
      janelaEstadoRestante: sortearInt(90, 180),
      slotDesejado: 1,
      trocaSlotPendenteTicks: 0,
      escudoHoldTicks: 0,
      fatorDirecaoFootsies: 1,
      faseFocoOffset: Math.random() * Math.PI * 2,
      ultimoBotHp: 100,
      ultimoBotX: 1535,
      ultimoJogadorSlot: 1,
      ultimoJogadorNoChao: true,
      prevJogadorAtacando: false,
      eventosAtaqueJogadorJanela: 0,
      eventosPuloJogadorJanela: 0,
      ticksNoChaoJogadorJanela: 0,
      amostrasTelemetria: [],
      estatisticasPartida: {
        ataquesJogador: 0,
        ataquesBot: 0,
        whiffsBot: 0,
        trocasSlotJogador: 0,
        trocasSlotBot: 0,
        pulosJogador: 0,
        pulosBot: 0,
        ticksComEscudoJogador: 0,
        ticksComEscudoBot: 0
      },
      encerrada: false
    };
    return obterEstadoDebug();
  }

  function atualizarFifo(sessaoAtual, jogador, oponente) {
    const jSlot = jogador.slotAtivo === 2 ? 2 : 1;
    const snap = {
      tick: sessaoAtual.tick,
      x: Number(jogador.x) || 0,
      y: Number(jogador.y) || 0,
      vx: Number(jogador.vx) || 0,
      slotAtivo: jSlot,
      atacando: Boolean(jogador.atacando),
      noChao: Boolean(jogador.noChao),
      hp: Number(jogador.hp) || 0
    };
    sessaoAtual.fifo.push(snap);
    if (sessaoAtual.fifo.length > 40) {
      sessaoAtual.fifo.shift();
    }

    if (sessaoAtual.tick >= sessaoAtual.tickProximoAtraso) {
      sessaoAtual.atrasoAtualTicks = sortearInt(
        sessaoAtual.params.reacaoMinTicks,
        sessaoAtual.params.reacaoMaxTicks
      );
      sessaoAtual.tickProximoAtraso = sessaoAtual.tick + sortearInt(28, 52);
    }

    if (sessaoAtual.tick >= sessaoAtual.tickProximoRuido) {
      sessaoAtual.ruidoAtualPx = (Math.random() * 2 - 1) * sessaoAtual.params.ruidoDistanciaPx;
      sessaoAtual.tickProximoRuido = sessaoAtual.tick + sortearInt(14, 28);
    }

    const alvoIndex = Math.max(0, sessaoAtual.fifo.length - 1 - sessaoAtual.atrasoAtualTicks);
    const percebido = sessaoAtual.fifo[alvoIndex] || snap;
    const distReal = (Number(jogador.x) || 0) - (Number(oponente.x) || 0);
    const distPercebidaBase = percebido.x - (Number(oponente.x) || 0);
    const distRuido = distPercebidaBase + sessaoAtual.ruidoAtualPx;

    return {
      snap: percebido,
      distReal,
      distPercebidaBase,
      distRuido,
      atrasoUsado: sessaoAtual.fifo.length - 1 - alvoIndex
    };
  }

  function calcularFoco(sessaoAtual) {
    const p = sessaoAtual.params;
    const rad = sessaoAtual.tick * ((Math.PI * 2) / p.periodoFadigaTicks) + sessaoAtual.faseFocoOffset;
    const fadiga = Math.min(0.14, sessaoAtual.tick / 18000);
    return clamp(0.88 - fadiga + Math.sin(rad) * p.amplitudeFoco, 0.55, 1.15);
  }

  function atualizarEmaEmRam(sessaoAtual, jogador) {
    const j = jogador;
    const distAtual = Math.abs((Number(j.x) || 0) - sessaoAtual.ultimoBotX);
    sessaoAtual.ema.distancia = clampCampo(
      sessaoAtual.ema.distancia * 0.996 + distAtual * 0.004,
      'emaDistancia',
      sessaoAtual.ema.distancia
    );

    const usandoEscudo = j.slotAtivo === 2 ? 1 : 0;
    if (usandoEscudo) sessaoAtual.estatisticasPartida.ticksComEscudoJogador++;
    sessaoAtual.ema.usoEscudo = clampCampo(
      sessaoAtual.ema.usoEscudo * 0.996 + usandoEscudo * 0.004,
      'emaUsoEscudo',
      sessaoAtual.ema.usoEscudo
    );

    if (j.noChao && !sessaoAtual.ultimoJogadorNoChao) {
      // aterrissagem
    } else if (!j.noChao && sessaoAtual.ultimoJogadorNoChao) {
      sessaoAtual.estatisticasPartida.pulosJogador++;
      sessaoAtual.eventosPuloJogadorJanela++;
    }
    sessaoAtual.ultimoJogadorNoChao = Boolean(j.noChao);

    if (j.atacando && !sessaoAtual.prevJogadorAtacando) {
      sessaoAtual.eventosAtaqueJogadorJanela++;
    }
    sessaoAtual.prevJogadorAtacando = Boolean(j.atacando);

    if (sessaoAtual.tick % 30 === 0) {
      const taxaAtkJanela = Math.min(1, sessaoAtual.eventosAtaqueJogadorJanela / 3);
      const taxaPuloJanela = Math.min(1, sessaoAtual.eventosPuloJogadorJanela / 2);
      sessaoAtual.ema.taxaAtaque = clampCampo(
        sessaoAtual.ema.taxaAtaque * 0.92 + taxaAtkJanela * 0.08,
        'emaTaxaAtaque',
        sessaoAtual.ema.taxaAtaque
      );
      sessaoAtual.ema.taxaPulo = clampCampo(
        sessaoAtual.ema.taxaPulo * 0.92 + taxaPuloJanela * 0.08,
        'emaTaxaPulo',
        sessaoAtual.ema.taxaPulo
      );
      sessaoAtual.eventosAtaqueJogadorJanela = 0;
      sessaoAtual.eventosPuloJogadorJanela = 0;

      // Refina parâmetros de combate em RAM sem escrever em storage
      const alvoEscudo = sessaoAtual.ema.taxaAtaque > 0.42 ? 0.08 : -0.04;
      const alvoFootsies = sessaoAtual.ema.distancia < 130 ? 18 : -10;
      const alvoAgress = sessaoAtual.ema.usoEscudo > 0.45 ? -0.06 : 0.05;
      sessaoAtual.params.usoEscudo = clampCampo(
        sessaoAtual.params.usoEscudo * 0.98 + (DEFAULT_BASELINE.usoEscudoBase + alvoEscudo) * 0.02,
        'usoEscudoBase',
        sessaoAtual.params.usoEscudo
      );
      sessaoAtual.params.distanciaFootsies = clampCampo(
        sessaoAtual.params.distanciaFootsies * 0.98 + (DEFAULT_BASELINE.distanciaFootsies + alvoFootsies) * 0.02,
        'distanciaFootsies',
        sessaoAtual.params.distanciaFootsies
      );
      sessaoAtual.params.agressividade = clampCampo(
        sessaoAtual.params.agressividade * 0.98 + (DEFAULT_BASELINE.agressividadeBase + alvoAgress) * 0.02,
        'agressividadeBase',
        sessaoAtual.params.agressividade
      );
    }
  }

  function solicitarTrocaSlot(sessaoAtual, oponente, desejado, foco) {
    if (oponente.slotAtivo === desejado) {
      sessaoAtual.slotDesejado = desejado;
      return;
    }
    if (sessaoAtual.slotDesejado !== desejado) {
      sessaoAtual.slotDesejado = desejado;
      const fatorAtraso = foco < 0.8 ? 1.35 : 1.0;
      sessaoAtual.trocaSlotPendenteTicks = Math.max(
        2,
        Math.round(sessaoAtual.params.atrasoTrocaSlotTicks * fatorAtraso)
      );
    }
  }

  function executarTrocaSlotSePronta(sessaoAtual, oponente) {
    if (sessaoAtual.trocaSlotPendenteTicks > 0) {
      sessaoAtual.trocaSlotPendenteTicks--;
      if (sessaoAtual.trocaSlotPendenteTicks === 0 && oponente.slotAtivo !== sessaoAtual.slotDesejado) {
        oponente.slotAtivo = sessaoAtual.slotDesejado;
        sessaoAtual.estatisticasPartida.trocasSlotBot++;
      }
    }
  }

  function tentarPular(sessaoAtual, oponente, hooks, intensidade) {
    if (!oponente.noChao) return;
    if (Math.random() < intensidade) {
      const forca = Number(hooks.forcaPulo) || -21;
      oponente.vy = forca;
      oponente.noChao = false;
      sessaoAtual.estatisticasPartida.pulosBot++;
      if (typeof hooks.aoPular === 'function') hooks.aoPular(oponente);
    }
  }

  function tentarAtaqueHumano(sessaoAtual, oponente, hooks, absDistPercebida, foco) {
    if (oponente.cooldownAtaque > 0 || oponente.slotAtivo !== 1) return;
    const alcance = 155;
    const noAlcance = absDistPercebida <= alcance;
    const chanceWhiff = clamp(sessaoAtual.params.taxaErroWhiff / foco, 0.03, 0.35);

    // Erro humano: golpe prematuro/whiff fora de alcance (~156–215 px)
    if (!noAlcance && absDistPercebida <= 215 && Math.random() < chanceWhiff * 0.25) {
      if (typeof hooks.aoAtacar === 'function') {
        sessaoAtual.estatisticasPartida.whiffsBot++;
        hooks.aoAtacar(oponente);
      }
      return;
    }

    if (noAlcance) {
      const chanceGolpe = clamp(0.10 + sessaoAtual.params.agressividade * 0.22 * foco, 0.06, 0.36);
      if (Math.random() < chanceGolpe && typeof hooks.aoAtacar === 'function') {
        hooks.aoAtacar(oponente);
      }
    }
  }

  function coletarAmostraTelemetria(sessaoAtual, jogador, oponente, pulouJogadorAgora) {
    if (sessaoAtual.amostrasTelemetria.length >= MAX_AMOSTRAS_TELEMETRIA) return;
    if (sessaoAtual.tick % PASSO_AMOSTRA_TICKS !== 0) return;

    // Vetores puramente relativos e anônimos (sem identificadores ou PII)
    sessaoAtual.amostrasTelemetria.push([
      sessaoAtual.tick,
      Math.round((Number(jogador.x) || 0) - (Number(oponente.x) || 0)),
      Math.round((Number(jogador.hp) || 0) - (Number(oponente.hp) || 0)),
      jogador.slotAtivo === 2 ? 2 : 1,
      oponente.slotAtivo === 2 ? 2 : 1,
      jogador.atacando ? 1 : 0,
      oponente.atacando ? 1 : 0,
      pulouJogadorAgora ? 1 : 0
    ]);
  }

  /**
   * Tick determinístico de 60 Hz — opera exclusivamente em RAM.
   */
  function atualizarTick(ctx) {
    if (!ctx || !ctx.jogador || !ctx.oponente) return null;
    if (!sessao || sessao.encerrada) {
      iniciarPartida(ctx);
    }

    const s = sessao;
    const jogador = ctx.jogador;
    const oponente = ctx.oponente;
    const velAndar = Number(ctx.velAndar) || 17.0;
    const hooks = {
      forcaPulo: ctx.forcaPulo,
      aoAtacar: ctx.aoAtacar,
      aoPular: ctx.aoPular
    };

    s.tick++;
    s.ultimoBotHp = Number(oponente.hp) || 0;
    s.ultimoBotX = Number(oponente.x) || 0;

    if (oponente.cooldownAtaque > 0) oponente.cooldownAtaque--;
    if (oponente.cooldownAtaque === 0) oponente.atacando = false;

    const percepcao = atualizarFifo(s, jogador, oponente);
    const foco = calcularFoco(s);
    const pulouAntes = s.ultimoJogadorNoChao;
    atualizarEmaEmRam(s, jogador);
    const pulouJogadorAgora = pulouAntes && !s.ultimoJogadorNoChao;

    // Direção voltada para o oponente percebido
    oponente.direcao = percepcao.distRuido >= 0 ? 1 : -1;

    // Atualiza janela tática (1,5s a 3s = 90 a 180 ticks) ou reage com atraso a ataque iminente
    s.janelaEstadoRestante--;
    const perigoImediato = percepcao.snap.atacando && Math.abs(percepcao.distRuido) <= 185;
    if (s.janelaEstadoRestante <= 0 || (perigoImediato && s.estadoTatico !== 'defender_escudo' && Math.random() < 0.25 * foco)) {
      s.estadoTatico = sortearEstadoTatico(s, percepcao.snap ? Object.assign({}, percepcao.snap, { distRuido: percepcao.distRuido }) : percepcao, foco);
      s.janelaEstadoRestante = sortearInt(90, 180);
      s.fatorDirecaoFootsies = Math.random() < 0.5 ? 1 : -1;
      if (s.estadoTatico === 'defender_escudo') {
        s.escudoHoldTicks = sortearInt(12, 28);
      }
    }

    const absDistPercebida = Math.abs(percepcao.distRuido);
    const dir = percepcao.distRuido >= 0 ? 1 : -1;
    let vel = 0;

    if (oponente.slotAtivo === 2) s.estatisticasPartida.ticksComEscudoBot++;

    switch (s.estadoTatico) {
      case 'aproximar': {
        solicitarTrocaSlot(s, oponente, 1, foco);
        if (absDistPercebida > s.params.distanciaFootsies) {
          vel = dir * velAndar * 0.94;
        } else {
          vel = dir * velAndar * 0.35;
        }
        if (percepcao.snap.y < oponente.y - 50) {
          tentarPular(s, oponente, hooks, s.params.taxaPulo * 0.85);
        }
        tentarAtaqueHumano(s, oponente, hooks, absDistPercebida, foco);
        break;
      }

      case 'espacar_footsies': {
        solicitarTrocaSlot(s, oponente, 1, foco);
        const alvoDist = s.params.distanciaFootsies;
        if (absDistPercebida > alvoDist + 24) {
          vel = dir * velAndar * 0.78;
        } else if (absDistPercebida < alvoDist - 26) {
          vel = -dir * velAndar * 0.72;
        } else {
          if (s.tick % 24 === 0 && Math.random() < 0.5) s.fatorDirecaoFootsies *= -1;
          vel = s.fatorDirecaoFootsies * velAndar * 0.42;
        }
        if (percepcao.snap.slotAtivo !== 2 && absDistPercebida <= 152) {
          tentarAtaqueHumano(s, oponente, hooks, absDistPercebida, foco);
        }
        break;
      }

      case 'pressionar': {
        solicitarTrocaSlot(s, oponente, 1, foco);
        if (absDistPercebida > 92) {
          vel = dir * velAndar * 1.02;
          // Commit ocasional de pulo ofensivo punível pelo jogador
          if (absDistPercebida > 165 && absDistPercebida < 320) {
            tentarPular(s, oponente, hooks, s.params.taxaPulo * 0.7);
          }
        } else {
          vel = 0;
        }
        tentarAtaqueHumano(s, oponente, hooks, absDistPercebida, foco);
        break;
      }

      case 'defender_escudo': {
        // Modelo de erro: pode bloquear tarde ou errar o bloqueio conforme taxaBloqueioErrado
        const errouBloqueio = Math.random() < (s.params.taxaBloqueioErrado * 0.08);
        solicitarTrocaSlot(s, oponente, errouBloqueio ? 1 : 2, foco);
        vel = absDistPercebida < 110 ? -dir * velAndar * 0.35 : 0;
        if (s.escudoHoldTicks > 0) s.escudoHoldTicks--;
        else if (!percepcao.snap.atacando) {
          s.estadoTatico = 'espacar_footsies';
        }
        break;
      }

      case 'recuar': {
        solicitarTrocaSlot(s, oponente, perigoImediato ? 2 : 1, foco);
        vel = -dir * velAndar * 0.88;
        if (absDistPercebida < 140) {
          tentarPular(s, oponente, hooks, s.params.taxaPulo * 0.55);
        }
        break;
      }

      case 'hesitar':
      default: {
        // Pausa humana breve / leitura de ritmo sem input constante
        vel = 0;
        if (perigoImediato && Math.random() < 0.45 * foco) {
          solicitarTrocaSlot(s, oponente, 2, foco);
        }
        break;
      }
    }

    executarTrocaSlotSePronta(s, oponente);
    oponente.vx = vel;

    coletarAmostraTelemetria(s, jogador, oponente, pulouJogadorAgora);
    return {
      estadoTatico: s.estadoTatico,
      foco,
      atrasoTicks: percepcao.atrasoUsado
    };
  }

  function registrarAtaque(ev) {
    if (!sessao || sessao.encerrada || !ev) return;
    if (ev.autor === 'jogador') {
      sessao.estatisticasPartida.ataquesJogador++;
      if (!ev.acertou) {
        sessao.ema.janelaVulneravel = clampCampo(
          sessao.ema.janelaVulneravel * 0.9 + 0.1,
          'emaJanelaVulneravel',
          sessao.ema.janelaVulneravel
        );
      }
    } else if (ev.autor === 'bot') {
      sessao.estatisticasPartida.ataquesBot++;
      if (!ev.acertou) {
        sessao.estatisticasPartida.whiffsBot++;
      }
    }
  }

  function registrarTrocaSlot(autor) {
    if (!sessao || sessao.encerrada) return;
    if (autor === 'jogador') {
      sessao.estatisticasPartida.trocasSlotJogador++;
    }
  }

  function enviarTelemetriaAnonima(payload) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve({ enviado: false, motivo: 'offline' });
    }
    const env = obterEnvPublico();
    const sbUrl = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const sbKey = String(env.SUPABASE_ANON_KEY || '').trim();
    if (!sbUrl || !sbKey || typeof fetch !== 'function') {
      return Promise.resolve({ enviado: false, motivo: 'sem_config_supabase' });
    }

    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;

    return fetch(sbUrl + '/rest/v1/rpc/bot_humano_enviar_telemetria', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: sbKey,
        Authorization: 'Bearer ' + sbKey
      },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(r => {
        if (timer !== null) clearTimeout(timer);
        return { enviado: Boolean(r && r.ok), status: r ? r.status : 0 };
      })
      .catch(() => {
        if (timer !== null) clearTimeout(timer);
        return { enviado: false, motivo: 'erro_rede' };
      });
  }

  /**
   * Camada 2 + 5: Persiste os deltas no LocalStorage ao fim da partida e,
   * se permitido (opt-in = true e menor16 !== true), envia telemetria estritamente anônima.
   */
  function finalizarPartida(resultado) {
    if (!sessao || sessao.encerrada) {
      return { salvoLocal: false, telemetria: { enviado: false, motivo: 'sem_sessao' } };
    }
    sessao.encerrada = true;

    const info = resultado && typeof resultado === 'object' ? resultado : {};
    const jogadorVenceu = Boolean(info.venceu);
    const menor16 = Boolean(sessao.menor16 || info.menor16);
    const telemetriaOptIn = !menor16 && Boolean(
      info.telemetriaOptIn !== undefined ? info.telemetriaOptIn : sessao.telemetriaOptIn
    );

    const p = sanitizarPerfilLocal(sessao.perfilInicial);
    p.partidas = Math.min(999999, p.partidas + 1);
    if (!jogadorVenceu) p.vitoriasBot = Math.min(p.partidas, p.vitoriasBot + 1);

    // Converte parâmetros refinados durante a luta em deltas persistentes dentro dos limites
    p.deltas.agressividade = arredondar4(
      clampCampo(sessao.params.agressividade - DEFAULT_BASELINE.agressividadeBase, 'deltaAgressividade', p.deltas.agressividade)
    );
    p.deltas.usoEscudo = arredondar4(
      clampCampo(sessao.params.usoEscudo - DEFAULT_BASELINE.usoEscudoBase, 'deltaUsoEscudo', p.deltas.usoEscudo)
    );
    p.deltas.distanciaFootsies = arredondar4(
      clampCampo(sessao.params.distanciaFootsies - DEFAULT_BASELINE.distanciaFootsies, 'deltaDistanciaFootsies', p.deltas.distanciaFootsies)
    );
    p.deltas.taxaPulo = arredondar4(
      clampCampo(sessao.params.taxaPulo - DEFAULT_BASELINE.taxaPuloBase, 'deltaTaxaPulo', p.deltas.taxaPulo)
    );
    p.deltas.taxaErroWhiff = arredondar4(
      clampCampo(sessao.params.taxaErroWhiff - DEFAULT_BASELINE.taxaErroWhiff, 'deltaTaxaErroWhiff', p.deltas.taxaErroWhiff)
    );
    p.ema = {
      distancia: arredondar4(sessao.ema.distancia),
      taxaAtaque: arredondar4(sessao.ema.taxaAtaque),
      usoEscudo: arredondar4(sessao.ema.usoEscudo),
      taxaPulo: arredondar4(sessao.ema.taxaPulo),
      janelaVulneravel: arredondar4(sessao.ema.janelaVulneravel)
    };

    const salvoLocal = salvarPerfilLocal(p, sessao.uid);

    if (menor16) {
      return {
        salvoLocal,
        perfil: p,
        telemetria: { enviado: false, motivo: 'bloqueado_menor_16' }
      };
    }

    if (!telemetriaOptIn) {
      return {
        salvoLocal,
        perfil: p,
        telemetria: { enviado: false, motivo: 'opt_out' }
      };
    }

    // Payload estritamente anônimo: ZERO user_id, email, IP, chat ou device_id
    const payloadTelemetria = {
      p_schema_version: SCHEMA_VERSION,
      p_baseline_versao: sessao.params.versaoBaseline || baselineGlobal.versao || 1,
      p_duracao_ticks: Math.max(1, sessao.tick),
      p_resultado: jogadorVenceu ? 'jogador_venceu' : 'bot_venceu',
      p_amostras: sessao.amostrasTelemetria.slice(0, MAX_AMOSTRAS_TELEMETRIA),
      p_resumo: {
        ataquesJogador: sessao.estatisticasPartida.ataquesJogador,
        ataquesBot: sessao.estatisticasPartida.ataquesBot,
        whiffsBot: sessao.estatisticasPartida.whiffsBot,
        pulosJogador: sessao.estatisticasPartida.pulosJogador,
        pulosBot: sessao.estatisticasPartida.pulosBot,
        trocasSlotJogador: sessao.estatisticasPartida.trocasSlotJogador,
        trocasSlotBot: sessao.estatisticasPartida.trocasSlotBot,
        ticksComEscudoJogador: sessao.estatisticasPartida.ticksComEscudoJogador,
        ticksComEscudoBot: sessao.estatisticasPartida.ticksComEscudoBot
      }
    };

    const promessaEnvio = enviarTelemetriaAnonima(payloadTelemetria);
    return {
      salvoLocal,
      perfil: p,
      telemetria: { enviado: true, payload: payloadTelemetria, promessa: promessaEnvio }
    };
  }

  function obterEstadoDebug() {
    if (!sessao) {
      return {
        ativo: false,
        baselineCarregadoDe,
        baseline: Object.assign({}, baselineGlobal)
      };
    }
    return {
      ativo: !sessao.encerrada,
      baselineCarregadoDe,
      tick: sessao.tick,
      estadoTatico: sessao.estadoTatico,
      fifoLen: sessao.fifo.length,
      atrasoAtualTicks: sessao.atrasoAtualTicks,
      params: Object.assign({}, sessao.params),
      ema: Object.assign({}, sessao.ema),
      amostrasTelemetria: sessao.amostrasTelemetria.length
    };
  }

  const api = {
    SCHEMA_VERSION,
    CHAVE_PERFIL_PREFIXO,
    DEFAULT_BASELINE,
    LIMITES,
    ESTADOS_TATICOS,
    sanitizarBaseline,
    sanitizarPerfilLocal,
    obterChavePerfil,
    carregarPerfilLocal,
    salvarPerfilLocal,
    resetarPerfilLocal,
    inicializarBaselineNuvem,
    iniciarPartida,
    atualizarTick,
    registrarAtaque,
    registrarTrocaSlot,
    finalizarPartida,
    obterEstadoDebug
  };

  if (typeof window !== 'undefined') {
    window.PvpBotHumano = api;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.PvpBotHumano = api;
  }
})();
