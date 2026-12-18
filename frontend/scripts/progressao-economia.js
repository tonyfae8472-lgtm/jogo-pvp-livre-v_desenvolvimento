/* =====================================================================
   PVP Livre — Progressão Econômica, Aluguéis 24h e Desbloqueios Graduais
   Expõe window.CONFIG_ECONOMIA e window.PvpProgressao.
   - Todos os preços (compra permanente e aluguel 24h) centralizados em CONFIG_ECONOMIA.
   - Escada linear estrita de bots com visibilidade cega e aluguel diário (UTC).
   - Aluguel 24h de equipamentos com reversão automática ao expirar.
   - Desbloqueio do PvP Online ao completar o tutorial (4 bots liberados e derrotados).
   - Desbloqueio fixo do Menu de Missões e do Suporte 24h Completo.
   ===================================================================== */
(function (root) {
  'use strict';

  var CHAVE_PROGRESSAO = 'pvp_livre_progressao_v1';
  var DURACAO_ALUGUEL_MS = 24 * 60 * 60 * 1000;

  var CONFIG_ECONOMIA = {
    DURACAO_ALUGUEL_MS: DURACAO_ALUGUEL_MS,
    bots: {
      ordemLinear: ['fácil', 'médio', 'difícil', 'impossível'],
      precos: {
        'fácil': { nome: 'Bot Fácil', compra: 0, aluguel24h: 0, gratuito: true },
        'médio': { nome: 'Bot Médio', compra: 80, aluguel24h: 25, gratuito: false },
        'difícil': { nome: 'Bot Difícil', compra: 140, aluguel24h: 45, gratuito: false },
        'impossível': { nome: 'Bot Impossível', compra: 220, aluguel24h: 70, gratuito: false },
        'humano': { nome: 'Bot Humano', compra: 0, aluguel24h: 0, gratuito: true, extra: true }
      }
    },
    equipamentos: {
      personagem: {
        guerreiro: { compra: 0, aluguel24h: 0 },
        cyber: { compra: 40, aluguel24h: 8 },
        mago: { compra: 60, aluguel24h: 12 }
      },
      espada: {
        guerreiro: { compra: 0, aluguel24h: 0 },
        cyber: { compra: 30, aluguel24h: 6 },
        mago: { compra: 40, aluguel24h: 8 },
        solar: { compra: 55, aluguel24h: 10 }
      },
      escudo: {
        guerreiro: { compra: 0, aluguel24h: 0 },
        cyber: { compra: 15, aluguel24h: 4 },
        mago: { compra: 30, aluguel24h: 6 },
        cristal: { compra: 45, aluguel24h: 9 }
      }
    },
    recursos: {
      missoes: { nome: 'Missões da Arena', compra: 65, permiteAluguel: false },
      suporteCompleto: { nome: 'Suporte 24h Completo', compra: 90, permiteAluguel: false }
    }
  };

  function agoraValido(agora) {
    return (typeof agora === 'number' && Number.isFinite(agora)) ? agora : Date.now();
  }

  function formatarTempoRestante(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0m';
    var totalMin = Math.ceil(ms / 60000);
    var horas = Math.floor(totalMin / 60);
    var mins = totalMin % 60;
    if (horas > 0) return horas + 'h ' + String(mins).padStart(2, '0') + 'm';
    return mins + 'm';
  }

  function estadoPadrao() {
    return {
      botsComprados: ['fácil'],
      botsAlugados: {},
      equipamentosAlugados: { personagem: {}, espada: {}, escudo: {} },
      botsDerrotados: { 'fácil': false, 'médio': false, 'difícil': false, 'impossível': false },
      tutorialCompleto: false,
      missoesDesbloqueadas: false,
      suporteCompletoDesbloqueado: false
    };
  }

  function normalizarBotsComprados(lista) {
    var set = new Set(['fácil']);
    if (Array.isArray(lista)) {
      // Garante ordem linear contígua (não aceita pular degraus)
      for (var i = 1; i < CONFIG_ECONOMIA.bots.ordemLinear.length; i++) {
        var b = CONFIG_ECONOMIA.bots.ordemLinear[i];
        var anterior = CONFIG_ECONOMIA.bots.ordemLinear[i - 1];
        if (lista.indexOf(b) >= 0 && set.has(anterior)) {
          set.add(b);
        } else {
          break;
        }
      }
    }
    return CONFIG_ECONOMIA.bots.ordemLinear.filter(function (b) { return set.has(b); });
  }

  function normalizarMapaAlugueis(bruto, chavesPermitidas) {
    var out = {};
    if (!bruto || typeof bruto !== 'object') return out;
    Object.keys(bruto).forEach(function (k) {
      if (chavesPermitidas && chavesPermitidas.indexOf(k) < 0) return;
      var entry = bruto[k];
      var exp = entry && typeof entry === 'object' ? Number(entry.expiresAt) : Number(entry);
      if (Number.isFinite(exp) && exp > 0) {
        out[k] = { expiresAt: Math.floor(exp) };
      }
    });
    return out;
  }

  function normalizarEstado(bruto, agora) {
    var d = estadoPadrao();
    if (!bruto || typeof bruto !== 'object') return d;

    var rawBotsComprados = bruto.botsComprados || bruto.bots_comprados;
    d.botsComprados = normalizarBotsComprados(rawBotsComprados);

    var rawBotsAlugados = bruto.botsAlugados || bruto.bots_alugados;
    d.botsAlugados = normalizarMapaAlugueis(rawBotsAlugados, ['médio', 'difícil', 'impossível']);

    var rawEquip = bruto.equipamentosAlugados || bruto.equipamentos_alugados;
    if (rawEquip && typeof rawEquip === 'object') {
      ['personagem', 'espada', 'escudo'].forEach(function (cat) {
        var permitidos = Object.keys(CONFIG_ECONOMIA.equipamentos[cat]);
        d.equipamentosAlugados[cat] = normalizarMapaAlugueis(rawEquip[cat], permitidos);
      });
    }

    var rawDerrotados = bruto.botsDerrotados || bruto.bots_derrotados;
    if (rawDerrotados && typeof rawDerrotados === 'object') {
      CONFIG_ECONOMIA.bots.ordemLinear.forEach(function (b) {
        d.botsDerrotados[b] = Boolean(rawDerrotados[b]);
      });
    }

    d.tutorialCompleto = Boolean(bruto.tutorialCompleto !== undefined ? bruto.tutorialCompleto : bruto.tutorial_completo);
    d.missoesDesbloqueadas = Boolean(bruto.missoesDesbloqueadas !== undefined ? bruto.missoesDesbloqueadas : bruto.missoes_desbloqueadas);
    d.suporteCompletoDesbloqueado = Boolean(
      bruto.suporteCompletoDesbloqueado !== undefined ? bruto.suporteCompletoDesbloqueado : bruto.suporte_completo_desbloqueado
    );

    limparExpiradosEmEstado(d, agoraValido(agora));
    return d;
  }

  function limparExpiradosEmEstado(alvo, agora) {
    var t = agoraValido(agora);
    var alterou = false;
    var botsExpirados = [];
    var equipamentosExpirados = [];

    Object.keys(alvo.botsAlugados || {}).forEach(function (b) {
      var item = alvo.botsAlugados[b];
      if (!item || !Number.isFinite(item.expiresAt) || item.expiresAt <= t) {
        delete alvo.botsAlugados[b];
        botsExpirados.push(b);
        alterou = true;
      }
    });

    ['personagem', 'espada', 'escudo'].forEach(function (cat) {
      var mapa = alvo.equipamentosAlugados && alvo.equipamentosAlugados[cat];
      if (!mapa) return;
      Object.keys(mapa).forEach(function (id) {
        var item = mapa[id];
        if (!item || !Number.isFinite(item.expiresAt) || item.expiresAt <= t) {
          delete mapa[id];
          equipamentosExpirados.push({ categoria: cat, id: id });
          alterou = true;
        }
      });
    });

    return {
      alterou: alterou,
      botsExpirados: botsExpirados,
      equipamentosExpirados: equipamentosExpirados
    };
  }

  function carregarLocal() {
    try {
      var bruto = localStorage.getItem(CHAVE_PROGRESSAO);
      if (!bruto) return estadoPadrao();
      return normalizarEstado(JSON.parse(bruto), Date.now());
    } catch (_e) {
      return estadoPadrao();
    }
  }

  var dados = carregarLocal();
  var hidratando = false;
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
    try { localStorage.setItem(CHAVE_PROGRESSAO, JSON.stringify(dados)); } catch (_e) {}
    if (!semNotificar) notificarAlteracao();
  }

  function limparExpirados(agora) {
    var res = limparExpiradosEmEstado(dados, agoraValido(agora));
    if (res.alterou) salvar();
    return res;
  }

  function hidratar(novos, agora) {
    if (!novos || typeof novos !== 'object') return exportar();
    dados = normalizarEstado(novos, agoraValido(agora));
    hidratando = true;
    try { salvar(true); } finally { hidratando = false; }
    return exportar();
  }

  function obterMoeda(opcoes) {
    return (opcoes && opcoes.laminaCoin) || (root && root.LaminaCoin ? root.LaminaCoin : null);
  }

  /* ===================================================================
     1. ESCADA LINEAR DE BOTS (PROGRESSÃO CEGA + ALUGUEL 24H)
     =================================================================== */
  function proximoBotDaFila() {
    var ordem = CONFIG_ECONOMIA.bots.ordemLinear;
    for (var i = 0; i < ordem.length; i++) {
      if (dados.botsComprados.indexOf(ordem[i]) < 0) return ordem[i];
    }
    return null;
  }

  function botAlugadoRestanteMs(diff, agora) {
    var t = agoraValido(agora);
    var entry = dados.botsAlugados && dados.botsAlugados[diff];
    if (!entry || !Number.isFinite(entry.expiresAt)) return 0;
    return Math.max(0, entry.expiresAt - t);
  }

  function botJogavel(diff, agora) {
    if (diff === 'fácil' || diff === 'humano') return true;
    if (dados.botsComprados.indexOf(diff) >= 0) return true;
    return botAlugadoRestanteMs(diff, agora) > 0;
  }

  function obterEstadoBot(diff, agora) {
    var t = agoraValido(agora);
    limparExpiradosEmEstado(dados, t);
    var cfg = CONFIG_ECONOMIA.bots.precos[diff];
    if (!cfg) return null;

    if (cfg.extra) {
      return {
        diff: diff,
        nome: cfg.nome,
        status: 'extra',
        jogavel: true,
        visivelPreco: false,
        podeComprar: false,
        podeAlugar: false
      };
    }

    if (dados.botsComprados.indexOf(diff) >= 0) {
      return {
        diff: diff,
        nome: cfg.nome,
        status: 'comprado',
        jogavel: true,
        visivelPreco: false,
        podeComprar: false,
        podeAlugar: false,
        derrotado: Boolean(dados.botsDerrotados[diff])
      };
    }

    var proximo = proximoBotDaFila();
    if (diff === proximo) {
      var restanteMs = botAlugadoRestanteMs(diff, t);
      if (restanteMs > 0) {
        return {
          diff: diff,
          nome: cfg.nome,
          status: 'alugado',
          jogavel: true,
          visivelPreco: true,
          podeComprar: true,
          podeAlugar: false,
          precoCompra: cfg.compra,
          precoAluguel: cfg.aluguel24h,
          restanteMs: restanteMs,
          restanteTexto: formatarTempoRestante(restanteMs),
          derrotado: Boolean(dados.botsDerrotados[diff])
        };
      }
      return {
        diff: diff,
        nome: cfg.nome,
        status: 'proximo',
        jogavel: false,
        visivelPreco: true,
        podeComprar: true,
        podeAlugar: true,
        precoCompra: cfg.compra,
        precoAluguel: cfg.aluguel24h,
        derrotado: Boolean(dados.botsDerrotados[diff])
      };
    }

    return {
      diff: diff,
      nome: cfg.nome,
      status: 'bloqueado_cego',
      jogavel: false,
      visivelPreco: false,
      podeComprar: false,
      podeAlugar: false,
      derrotado: Boolean(dados.botsDerrotados[diff])
    };
  }

  function comprarBot(diff, opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var t = agoraValido(opts.agora);
    limparExpiradosEmEstado(dados, t);

    var proximo = proximoBotDaFila();
    if (diff !== proximo) {
      return {
        ok: false,
        motivo: 'ordem_linear',
        erro: proximo
          ? 'Desbloqueie primeiro o Bot ' + proximo.toUpperCase() + ' antes de avançar na escada.'
          : 'Todos os bots já foram comprados.'
      };
    }

    var cfg = CONFIG_ECONOMIA.bots.precos[diff];
    var preco = cfg ? cfg.compra : 0;
    var lc = obterMoeda(opts);
    if (!lc || !lc.gastar(preco)) {
      var saldo = lc ? lc.saldo() : 0;
      return {
        ok: false,
        motivo: 'saldo_insuficiente',
        falta: Math.max(0, preco - saldo),
        preco: preco
      };
    }

    dados.botsComprados.push(diff);
    dados.botsComprados = normalizarBotsComprados(dados.botsComprados);
    delete dados.botsAlugados[diff];
    salvar();
    return { ok: true, diff: diff, preco: preco };
  }

  function alugarBot(diff, opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var t = agoraValido(opts.agora);
    limparExpiradosEmEstado(dados, t);

    var proximo = proximoBotDaFila();
    if (diff !== proximo) {
      return {
        ok: false,
        motivo: 'ordem_linear',
        erro: 'Só é possível alugar o próximo bot disponível da escada.'
      };
    }
    if (botAlugadoRestanteMs(diff, t) > 0) {
      return { ok: false, motivo: 'ja_alugado', erro: 'Este bot já possui aluguel ativo.' };
    }

    var cfg = CONFIG_ECONOMIA.bots.precos[diff];
    var preco = cfg ? cfg.aluguel24h : 0;
    var lc = obterMoeda(opts);
    if (!lc || !lc.gastar(preco)) {
      var saldo = lc ? lc.saldo() : 0;
      return {
        ok: false,
        motivo: 'saldo_insuficiente',
        falta: Math.max(0, preco - saldo),
        preco: preco
      };
    }

    var expiresAt = t + CONFIG_ECONOMIA.DURACAO_ALUGUEL_MS;
    dados.botsAlugados[diff] = { expiresAt: expiresAt };
    salvar();
    return { ok: true, diff: diff, preco: preco, expiresAt: expiresAt };
  }

  /* ===================================================================
     2. ALUGUEL DIÁRIO (24H) DE EQUIPAMENTOS
     =================================================================== */
  function obterPrecoEquipamento(cat, id) {
    var grupo = CONFIG_ECONOMIA.equipamentos[cat];
    return grupo && grupo[id] ? grupo[id] : null;
  }

  function tempoRestanteEquipamento(cat, id, agora) {
    var t = agoraValido(agora);
    var mapa = dados.equipamentosAlugados && dados.equipamentosAlugados[cat];
    var entry = mapa && mapa[id];
    if (!entry || !Number.isFinite(entry.expiresAt)) return 0;
    return Math.max(0, entry.expiresAt - t);
  }

  function equipamentoAlugadoAtivo(cat, id, agora) {
    return tempoRestanteEquipamento(cat, id, agora) > 0;
  }

  function equipamentoDisponivel(cat, id, agora, opcoes) {
    var t = agoraValido(agora);
    var cfg = obterPrecoEquipamento(cat, id);
    if (cfg && cfg.compra === 0) return true;
    var lc = obterMoeda(opcoes);
    if (lc && typeof lc.possui === 'function' && lc.possui(cat, id)) return true;
    return equipamentoAlugadoAtivo(cat, id, t);
  }

  function alugarEquipamento(cat, id, opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var t = agoraValido(opts.agora);
    limparExpiradosEmEstado(dados, t);

    var cfg = obterPrecoEquipamento(cat, id);
    if (!cfg || cfg.aluguel24h <= 0) {
      return { ok: false, motivo: 'indisponivel', erro: 'Este item não possui aluguel.' };
    }

    var lc = obterMoeda(opts);
    if (lc && typeof lc.possui === 'function' && lc.possui(cat, id)) {
      return { ok: false, motivo: 'ja_possui', erro: 'Você já comprou este item em definitivo.' };
    }
    if (equipamentoAlugadoAtivo(cat, id, t)) {
      return { ok: false, motivo: 'ja_alugado', erro: 'Este item já está alugado no momento.' };
    }

    if (!lc || !lc.gastar(cfg.aluguel24h)) {
      var saldo = lc ? lc.saldo() : 0;
      return {
        ok: false,
        motivo: 'saldo_insuficiente',
        falta: Math.max(0, cfg.aluguel24h - saldo),
        preco: cfg.aluguel24h
      };
    }

    var expiresAt = t + CONFIG_ECONOMIA.DURACAO_ALUGUEL_MS;
    dados.equipamentosAlugados[cat][id] = { expiresAt: expiresAt };
    salvar();
    return { ok: true, categoria: cat, id: id, preco: cfg.aluguel24h, expiresAt: expiresAt };
  }

  /* ===================================================================
     3. DESBLOQUEIO DO PVP ONLINE (TUTORIAL COMPLETO)
     =================================================================== */
  function verificarConclusaoTutorial(agora) {
    var t = agoraValido(agora);
    var ordem = CONFIG_ECONOMIA.bots.ordemLinear;
    var todosLiberados = ordem.every(function (b) { return botJogavel(b, t); });
    var todosDerrotados = ordem.every(function (b) { return Boolean(dados.botsDerrotados[b]); });
    return todosLiberados && todosDerrotados;
  }

  function registrarVitoriaBot(diff, agora) {
    var t = agoraValido(agora);
    limparExpiradosEmEstado(dados, t);

    if (CONFIG_ECONOMIA.bots.ordemLinear.indexOf(diff) < 0) {
      return { ok: true, alterado: false, tutorialRecemCompleto: false };
    }

    var antes = Boolean(dados.tutorialCompleto);
    dados.botsDerrotados[diff] = true;
    var completouAgora = false;

    if (!antes && verificarConclusaoTutorial(t)) {
      dados.tutorialCompleto = true;
      completouAgora = true;
    }

    salvar();
    return {
      ok: true,
      alterado: true,
      tutorialCompleto: dados.tutorialCompleto,
      tutorialRecemCompleto: completouAgora
    };
  }

  function podeJogarOnline() {
    return Boolean(dados.tutorialCompleto);
  }

  function resumoTutorial() {
    var ordem = CONFIG_ECONOMIA.bots.ordemLinear;
    var faltando = ordem.filter(function (b) { return !dados.botsDerrotados[b]; });
    return {
      completo: Boolean(dados.tutorialCompleto),
      derrotados: Object.assign({}, dados.botsDerrotados),
      faltando: faltando,
      totalDerrotados: ordem.length - faltando.length,
      totalNecessario: ordem.length
    };
  }

  /* ===================================================================
     4 & 5. MENU DE MISSÕES E SUPORTE 24H COMPLETO (COMPRA FIXA)
     =================================================================== */
  function missoesDesbloqueadas() {
    return Boolean(dados.missoesDesbloqueadas);
  }

  function comprarMissoes(opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    if (dados.missoesDesbloqueadas) {
      return { ok: true, jaDesbloqueado: true };
    }
    var preco = CONFIG_ECONOMIA.recursos.missoes.compra;
    var lc = obterMoeda(opts);
    if (!lc || !lc.gastar(preco)) {
      var saldo = lc ? lc.saldo() : 0;
      return { ok: false, motivo: 'saldo_insuficiente', falta: Math.max(0, preco - saldo), preco: preco };
    }
    dados.missoesDesbloqueadas = true;
    salvar();
    return { ok: true, preco: preco };
  }

  function suporteCompletoDesbloqueado() {
    return Boolean(dados.suporteCompletoDesbloqueado);
  }

  function comprarSuporteCompleto(opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    if (dados.suporteCompletoDesbloqueado) {
      return { ok: true, jaDesbloqueado: true };
    }
    var preco = CONFIG_ECONOMIA.recursos.suporteCompleto.compra;
    var lc = obterMoeda(opts);
    if (!lc || !lc.gastar(preco)) {
      var saldo = lc ? lc.saldo() : 0;
      return { ok: false, motivo: 'saldo_insuficiente', falta: Math.max(0, preco - saldo), preco: preco };
    }
    dados.suporteCompletoDesbloqueado = true;
    salvar();
    return { ok: true, preco: preco };
  }

  function resetar() {
    try { localStorage.removeItem(CHAVE_PROGRESSAO); } catch (_e) {}
    dados = estadoPadrao();
    salvar(true);
    return exportar();
  }

  var api = {
    CHAVE_PROGRESSAO: CHAVE_PROGRESSAO,
    DURACAO_ALUGUEL_MS: DURACAO_ALUGUEL_MS,
    CONFIG_ECONOMIA: CONFIG_ECONOMIA,
    formatarTempoRestante: formatarTempoRestante,
    limparExpirados: limparExpirados,
    proximoBotDaFila: proximoBotDaFila,
    botJogavel: botJogavel,
    obterEstadoBot: obterEstadoBot,
    comprarBot: comprarBot,
    alugarBot: alugarBot,
    obterPrecoEquipamento: obterPrecoEquipamento,
    tempoRestanteEquipamento: tempoRestanteEquipamento,
    equipamentoAlugadoAtivo: equipamentoAlugadoAtivo,
    equipamentoDisponivel: equipamentoDisponivel,
    alugarEquipamento: alugarEquipamento,
    registrarVitoriaBot: registrarVitoriaBot,
    podeJogarOnline: podeJogarOnline,
    resumoTutorial: resumoTutorial,
    missoesDesbloqueadas: missoesDesbloqueadas,
    comprarMissoes: comprarMissoes,
    suporteCompletoDesbloqueado: suporteCompletoDesbloqueado,
    comprarSuporteCompleto: comprarSuporteCompleto,
    exportar: exportar,
    hidratar: hidratar,
    resetar: resetar,
    aoAlterar: aoAlterar
  };

  if (root) {
    root.CONFIG_ECONOMIA = CONFIG_ECONOMIA;
    root.PvpProgressao = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG_ECONOMIA: CONFIG_ECONOMIA, PvpProgressao: api };
  }
})(typeof window !== 'undefined' ? window : globalThis);
