/* =====================================================================
   PvP Livre — Sistema de Relíquias Especiais (Loja, Slots 1..5 e Combate 60Hz)
   Script clássico (expõe window.PvpReliquias).
   - 3 relíquias iniciais temáticas (Mago, Guerreiro, Robô Cibernético).
   - Estrutura extensível para futuras relíquias nos slots 4 e 5.
   - Medalhões medievais pré-renderizados fora do loop de 60 Hz.
   - Estado de combate em inteiros (ticks a 60 Hz) sem alocações por quadro.
   ===================================================================== */
(function (global) {
  'use strict';

  var CHAVE_LOCAL = 'pvp_livre_reliquias_v1';
  var MAX_SLOTS = 5;
  var PRECOS_SLOTS = Object.freeze({
    1: 0,
    2: 45,
    3: 85,
    4: 140,
    5: 210
  });

  /** Catálogo base de Relíquias Especiais (extensível para slots 4 e 5). */
  var CATALOGO = {
    orbe_eter: {
      id: 'orbe_eter',
      ordem: 1,
      nome: 'Orbe de Éter',
      personagemTema: 'Mago Sombrio',
      tag: 'Mago · Aura de Lentidão',
      descricao: 'Emite uma aura arcana por 4,5s que desacelera o oponente próximo (-44% velocidade).',
      preco: 50,
      cooldownTicks: 840, // 14s a 60 Hz
      duracaoTicks: 270,  // 4.5s a 60 Hz
      raioPx: 310,
      fatorLentidao: 0.56,
      corPrincipal: '#c77dff',
      corSecundaria: '#4b2a78',
      corMetal: '#a884d8',
      corBrilho: '199, 125, 255',
      simbolo: 'orbe'
    },
    sigilo_ferro: {
      id: 'sigilo_ferro',
      ordem: 2,
      nome: 'Sigilo de Ferro',
      personagemTema: 'Guerreiro de Armadura',
      tag: 'Guerreiro · Barreira & Parry',
      descricao: 'Concede escudo de absorção (24 HP) por 5s. Após bloqueio/parry recente, reforça para 36 HP e repele!',
      preco: 45,
      cooldownTicks: 780, // 13s a 60 Hz
      duracaoTicks: 300,  // 5s a 60 Hz
      absorcaoBase: 24,
      absorcaoParry: 36,
      janelaParryRecenteTicks: 150, // 2.5s após parry bem-sucedido
      corPrincipal: '#f2c14e',
      corSecundaria: '#8e2222',
      corMetal: '#9aa6b5',
      corBrilho: '242, 193, 78',
      simbolo: 'sigilo'
    },
    nucleo_sobrecarga: {
      id: 'nucleo_sobrecarga',
      ordem: 3,
      nome: 'Núcleo de Sobrecarga',
      personagemTema: 'Robô Cibernético',
      tag: 'Cyber · Overclock de Velocidade',
      descricao: 'Aplica overclock por 4s: +38% velocidade de movimento e ataques muito mais rápidos.',
      preco: 55,
      cooldownTicks: 900, // 15s a 60 Hz
      duracaoTicks: 240,  // 4s a 60 Hz
      multVelocidade: 1.38,
      cooldownAtaque: 5,
      cooldownAtaqueForte: 11,
      corPrincipal: '#00e5ff',
      corSecundaria: '#182530',
      corMetal: '#5c7186',
      corBrilho: '0, 229, 255',
      simbolo: 'nucleo'
    }
  };

  function obterListaCatalogo() {
    return Object.keys(CATALOGO)
      .map(function (k) { return CATALOGO[k]; })
      .sort(function (a, b) { return (a.ordem || 99) - (b.ordem || 99); });
  }

  function registrarReliquia(def) {
    if (!def || typeof def.id !== 'string' || !def.id) return false;
    CATALOGO[def.id] = Object.assign({
      ordem: Object.keys(CATALOGO).length + 1,
      preco: 60,
      cooldownTicks: 840,
      duracaoTicks: 240,
      corPrincipal: '#ffd45c',
      corSecundaria: '#3b2b18',
      corMetal: '#9aa6b5',
      corBrilho: '255, 212, 92',
      simbolo: 'sigilo'
    }, def);
    return true;
  }

  function obterInfo(id) {
    return (typeof id === 'string' && CATALOGO[id]) ? CATALOGO[id] : null;
  }

  function dadosPadrao() {
    return {
      slotsDesbloqueados: 1,
      compradas: [],
      equipadas: [null, null, null, null, null]
    };
  }

  function normalizarEstado(bruto) {
    var d = dadosPadrao();
    if (!bruto || typeof bruto !== 'object') return d;

    var rawSlots = bruto.slotsDesbloqueados !== undefined
      ? bruto.slotsDesbloqueados
      : (bruto.relic_slots !== undefined ? bruto.relic_slots : bruto.relicSlots);
    var slots = parseInt(rawSlots, 10);
    d.slotsDesbloqueados = Number.isFinite(slots) ? Math.max(1, Math.min(MAX_SLOTS, slots)) : 1;

    var rawComp = Array.isArray(bruto.compradas) ? bruto.compradas
      : (Array.isArray(bruto.reliquias_compradas) ? bruto.reliquias_compradas
      : (Array.isArray(bruto.reliquiasCompradas) ? bruto.reliquiasCompradas : []));
    rawComp.forEach(function (id) {
      if (typeof id === 'string' && CATALOGO[id] && d.compradas.indexOf(id) < 0) {
        d.compradas.push(id);
      }
    });

    var rawEq = Array.isArray(bruto.equipadas) ? bruto.equipadas
      : (Array.isArray(bruto.reliquias_equipadas) ? bruto.reliquias_equipadas
      : (Array.isArray(bruto.reliquiasEquipadas) ? bruto.reliquiasEquipadas : []));
    for (var i = 0; i < MAX_SLOTS; i++) {
      var idEq = rawEq[i];
      if (i < d.slotsDesbloqueados && typeof idEq === 'string' && d.compradas.indexOf(idEq) >= 0 && d.equipadas.indexOf(idEq) < 0) {
        d.equipadas[i] = idEq;
      }
    }
    return d;
  }

  function carregarLocal() {
    try {
      if (typeof localStorage === 'undefined') return dadosPadrao();
      var bruto = localStorage.getItem(CHAVE_LOCAL);
      if (!bruto) return dadosPadrao();
      return normalizarEstado(JSON.parse(bruto));
    } catch (_e) {
      return dadosPadrao();
    }
  }

  var estado = carregarLocal();
  var hidratando = false;
  var ouvintes = [];

  function aoAlterar(fn) {
    if (typeof fn === 'function') ouvintes.push(fn);
  }

  function exportar() {
    return {
      slotsDesbloqueados: estado.slotsDesbloqueados,
      compradas: estado.compradas.slice(),
      equipadas: estado.equipadas.slice()
    };
  }

  function notificar() {
    if (hidratando) return;
    var snap = exportar();
    ouvintes.forEach(function (fn) {
      try { fn(snap); } catch (_e) {}
    });
  }

  function salvarLocal() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CHAVE_LOCAL, JSON.stringify(estado));
      }
    } catch (_e) {}
    notificar();
  }

  function hidratar(novos) {
    estado = normalizarEstado(novos);
    hidratando = true;
    try {
      salvarLocal();
    } finally {
      hidratando = false;
    }
    return exportar();
  }

  function resetar() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(CHAVE_LOCAL);
    } catch (_e) {}
    estado = dadosPadrao();
    notificar();
  }

  function slotsDesbloqueados() {
    return estado.slotsDesbloqueados;
  }

  function possui(id) {
    return estado.compradas.indexOf(id) >= 0;
  }

  function slotDeReliquia(id) {
    return estado.equipadas.indexOf(id);
  }

  function precoProximoSlot() {
    if (estado.slotsDesbloqueados >= MAX_SLOTS) return 0;
    return PRECOS_SLOTS[estado.slotsDesbloqueados + 1] || 0;
  }

  function precoSlot(slotNum) {
    return PRECOS_SLOTS[slotNum] || 0;
  }

  /** Desbloqueia o próximo espaço de relíquia (2 até 5) cobrando LâminaCoins. */
  function desbloquearProximoSlot(carteira) {
    var lc = carteira || (typeof global !== 'undefined' && global.LaminaCoin);
    if (estado.slotsDesbloqueados >= MAX_SLOTS) {
      return { ok: false, motivo: 'limite_maximo', slotsDesbloqueados: estado.slotsDesbloqueados };
    }
    var proximo = estado.slotsDesbloqueados + 1;
    var preco = PRECOS_SLOTS[proximo] || 0;
    var saldoAtual = lc && typeof lc.saldo === 'function' ? lc.saldo() : 0;
    if (!lc || typeof lc.gastar !== 'function' || saldoAtual < preco) {
      return {
        ok: false,
        motivo: 'saldo',
        falta: Math.max(0, preco - saldoAtual),
        preco: preco,
        proximoSlot: proximo
      };
    }
    if (!lc.gastar(preco)) {
      return { ok: false, motivo: 'saldo', falta: preco, preco: preco, proximoSlot: proximo };
    }
    estado.slotsDesbloqueados = proximo;
    salvarLocal();
    return {
      ok: true,
      motivo: 'desbloqueado',
      slotDesbloqueado: proximo,
      preco: preco,
      slotsDesbloqueados: estado.slotsDesbloqueados
    };
  }

  /** Compra uma relíquia do catálogo usando LâminaCoins e equipa se houver slot livre. */
  function comprar(id, carteira) {
    var info = obterInfo(id);
    if (!info) return { ok: false, motivo: 'inexistente' };
    if (possui(id)) return { ok: true, motivo: 'ja_possui' };

    var lc = carteira || (typeof global !== 'undefined' && global.LaminaCoin);
    var saldoAtual = lc && typeof lc.saldo === 'function' ? lc.saldo() : 0;
    if (!lc || typeof lc.gastar !== 'function' || saldoAtual < info.preco) {
      return { ok: false, motivo: 'saldo', falta: Math.max(0, info.preco - saldoAtual), preco: info.preco };
    }
    if (!lc.gastar(info.preco)) {
      return { ok: false, motivo: 'saldo', falta: info.preco, preco: info.preco };
    }

    estado.compradas.push(id);
    var slotAuto = -1;
    for (var i = 0; i < estado.slotsDesbloqueados; i++) {
      if (!estado.equipadas[i]) {
        estado.equipadas[i] = id;
        slotAuto = i;
        break;
      }
    }
    salvarLocal();
    return { ok: true, motivo: 'comprado', id: id, slotEquipado: slotAuto };
  }

  /** Equipa ou desequipa uma relíquia em um slot desbloqueado (0..4). */
  function equipar(slotIndex, id) {
    var idx = parseInt(slotIndex, 10);
    if (!Number.isFinite(idx) || idx < 0 || idx >= MAX_SLOTS) {
      return { ok: false, motivo: 'slot_invalido' };
    }
    if (idx >= estado.slotsDesbloqueados) {
      return { ok: false, motivo: 'slot_bloqueado' };
    }
    if (id === null || id === '' || id === undefined) {
      estado.equipadas[idx] = null;
      salvarLocal();
      return { ok: true, motivo: 'desequipado', slot: idx };
    }
    if (!obterInfo(id) || !possui(id)) {
      return { ok: false, motivo: 'nao_possui' };
    }
    // Se já estiver em outro slot, faz troca limpa para não duplicar
    var antigoSlot = estado.equipadas.indexOf(id);
    var anteriorNoAlvo = estado.equipadas[idx];
    if (antigoSlot >= 0 && antigoSlot !== idx) {
      estado.equipadas[antigoSlot] = anteriorNoAlvo || null;
    }
    estado.equipadas[idx] = id;
    salvarLocal();
    return { ok: true, motivo: 'equipado', slot: idx, id: id };
  }

  /** Retorna os 5 slots com estado completo para HUD/Combate. */
  function obterSlots() {
    var lista = [];
    for (var i = 0; i < MAX_SLOTS; i++) {
      var desbloqueado = i < estado.slotsDesbloqueados;
      var id = desbloqueado ? estado.equipadas[i] : null;
      var info = id && possui(id) ? obterInfo(id) : null;
      lista.push({
        index: i,
        numero: i + 1,
        desbloqueado: desbloqueado,
        id: info ? info.id : null,
        info: info
      });
    }
    return lista;
  }

  /* =================================================================
     RENDERIZADOR MEDIEVAL DE MEDALHÕES (usado na loja e cache do HUD)
     ================================================================= */
  function desenharMedalhao(ctx, id, cx, cy, raio, opcoes) {
    if (!ctx) return;
    var opts = opcoes || {};
    var info = obterInfo(id);
    var bloqueado = !!opts.bloqueado;
    var vazio = !info;

    ctx.save();
    ctx.translate(cx, cy);

    // Sombra externa suave do disco
    ctx.beginPath();
    ctx.arc(0, raio * 0.06, raio * 0.98, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    // Borda externa metálica (bronze/ouro medieval ou ferro escurecido)
    var gradBorda = ctx.createLinearGradient(-raio, -raio, raio, raio);
    if (bloqueado) {
      gradBorda.addColorStop(0, '#4f5763');
      gradBorda.addColorStop(0.5, '#2b3038');
      gradBorda.addColorStop(1, '#1a1d22');
    } else if (vazio) {
      gradBorda.addColorStop(0, '#856b3a');
      gradBorda.addColorStop(0.5, '#524022');
      gradBorda.addColorStop(1, '#2d2212');
    } else {
      gradBorda.addColorStop(0, '#ffe39b');
      gradBorda.addColorStop(0.45, '#c99335');
      gradBorda.addColorStop(1, '#6e4914');
    }
    ctx.beginPath();
    ctx.arc(0, 0, raio * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = gradBorda;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, raio * 0.05);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.stroke();

    // Entalhes/rebites medievais ao redor do aro do medalhão
    for (var i = 0; i < 8; i++) {
      var ang = (i / 8) * Math.PI * 2;
      var rx = Math.cos(ang) * raio * 0.85;
      var ry = Math.sin(ang) * raio * 0.85;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.max(1.2, raio * 0.042), 0, Math.PI * 2);
      ctx.fillStyle = bloqueado ? 'rgba(130,140,155,0.4)' : 'rgba(255, 240, 190, 0.72)';
      ctx.fill();
    }

    // Disco interno (esmalte escuro / pedra gravada)
    var rMiolo = raio * 0.75;
    var gradMiolo = ctx.createRadialGradient(-rMiolo * 0.25, -rMiolo * 0.25, rMiolo * 0.08, 0, 0, rMiolo);
    if (bloqueado) {
      gradMiolo.addColorStop(0, '#2a2f38');
      gradMiolo.addColorStop(1, '#111419');
    } else if (vazio) {
      gradMiolo.addColorStop(0, '#1c2129');
      gradMiolo.addColorStop(1, '#0b0e14');
    } else {
      gradMiolo.addColorStop(0, info.corSecundaria);
      gradMiolo.addColorStop(1, '#090b12');
    }
    ctx.beginPath();
    ctx.arc(0, 0, rMiolo, 0, Math.PI * 2);
    ctx.fillStyle = gradMiolo;
    ctx.fill();
    ctx.lineWidth = Math.max(1, raio * 0.03);
    ctx.strokeStyle = bloqueado ? 'rgba(255,255,255,0.1)' : 'rgba(255, 215, 130, 0.42)';
    ctx.stroke();

    if (bloqueado) {
      // Cadeado medieval simples
      ctx.strokeStyle = '#9aa6b5';
      ctx.lineWidth = Math.max(2, raio * 0.09);
      ctx.beginPath();
      ctx.arc(0, -raio * 0.12, raio * 0.2, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#737f8f';
      ctx.fillRect(-raio * 0.25, -raio * 0.06, raio * 0.5, raio * 0.36);
      ctx.restore();
      return;
    }

    if (vazio) {
      // Runa de encaixe vazio
      ctx.strokeStyle = 'rgba(220, 185, 115, 0.28)';
      ctx.lineWidth = Math.max(1.4, raio * 0.045);
      ctx.setLineDash([raio * 0.12, raio * 0.1]);
      ctx.beginPath();
      ctx.arc(0, 0, rMiolo * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Emblema específico de cada relíquia
    if (info.simbolo === 'orbe') {
      // Anéis arcanos + Orbe brilhante
      ctx.strokeStyle = info.corPrincipal;
      ctx.lineWidth = Math.max(1.5, raio * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, 0, rMiolo * 0.66, rMiolo * 0.26, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rMiolo * 0.66, rMiolo * 0.26, 0.45, 0, Math.PI * 2);
      ctx.stroke();

      var gOrbe = ctx.createRadialGradient(-rMiolo * 0.14, -rMiolo * 0.14, 1, 0, 0, rMiolo * 0.38);
      gOrbe.addColorStop(0, '#ffffff');
      gOrbe.addColorStop(0.45, info.corPrincipal);
      gOrbe.addColorStop(1, '#3b1566');
      ctx.beginPath();
      ctx.arc(0, 0, rMiolo * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = gOrbe;
      ctx.fill();
    } else if (info.simbolo === 'nucleo') {
      // Hexágono cibernético + núcleo reator
      ctx.strokeStyle = info.corPrincipal;
      ctx.lineWidth = Math.max(1.6, raio * 0.055);
      ctx.beginPath();
      for (var h = 0; h < 6; h++) {
        var ha = (h / 6) * Math.PI * 2 - Math.PI / 6;
        var hx = Math.cos(ha) * rMiolo * 0.64;
        var hy = Math.sin(ha) * rMiolo * 0.64;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // Raios de energia
      for (var rIdx = 0; rIdx < 3; rIdx++) {
        var ra = (rIdx / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * rMiolo * 0.25, Math.sin(ra) * rMiolo * 0.25);
        ctx.lineTo(Math.cos(ra) * rMiolo * 0.62, Math.sin(ra) * rMiolo * 0.62);
        ctx.stroke();
      }

      var gNuc = ctx.createRadialGradient(0, 0, 1, 0, 0, rMiolo * 0.34);
      gNuc.addColorStop(0, '#ffffff');
      gNuc.addColorStop(0.55, '#4dffe0');
      gNuc.addColorStop(1, '#007b8f');
      ctx.beginPath();
      ctx.arc(0, 0, rMiolo * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = gNuc;
      ctx.fill();
    } else {
      // Sigilo de Ferro: Brasão heráldico + runa dourada de proteção
      ctx.beginPath();
      ctx.moveTo(-rMiolo * 0.44, -rMiolo * 0.42);
      ctx.lineTo(rMiolo * 0.44, -rMiolo * 0.42);
      ctx.lineTo(rMiolo * 0.44, rMiolo * 0.08);
      ctx.quadraticCurveTo(rMiolo * 0.42, rMiolo * 0.46, 0, rMiolo * 0.62);
      ctx.quadraticCurveTo(-rMiolo * 0.42, rMiolo * 0.46, -rMiolo * 0.44, rMiolo * 0.08);
      ctx.closePath();
      ctx.fillStyle = '#53606e';
      ctx.fill();
      ctx.lineWidth = Math.max(1.8, raio * 0.06);
      ctx.strokeStyle = info.corPrincipal;
      ctx.stroke();

      // Cruz rúnica central
      ctx.strokeStyle = '#fff0b3';
      ctx.lineWidth = Math.max(2, raio * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, -rMiolo * 0.28);
      ctx.lineTo(0, rMiolo * 0.38);
      ctx.moveTo(-rMiolo * 0.24, -rMiolo * 0.04);
      ctx.lineTo(rMiolo * 0.24, -rMiolo * 0.04);
      ctx.stroke();
    }

    // Reflexo metálico superior no vidro/esmalte
    ctx.beginPath();
    ctx.ellipse(-raio * 0.14, -raio * 0.34, raio * 0.34, raio * 0.14, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fill();

    ctx.restore();
  }

  /* =================================================================
     MOTOR DE COMBATE 60 Hz (sem alocações por frame)
     ================================================================= */
  function criarEstadoCombate() {
    return {
      cooldowns: [0, 0, 0, 0, 0],
      cooldownsMax: [0, 0, 0, 0, 0],
      ativos: {
        orbe_eter: 0,
        sigilo_ferro: 0,
        nucleo_sobrecarga: 0
      },
      escudoAbsorcao: 0,
      escudoAbsorcaoMax: 0,
      sigiloReforcado: false,
      parryJanelaTicks: 0,
      parrySucessoTicks: 0,
      desaceleradoTicks: 0
    };
  }

  function resetarEstadoCombate(st) {
    if (!st) return criarEstadoCombate();
    for (var i = 0; i < MAX_SLOTS; i++) {
      st.cooldowns[i] = 0;
      st.cooldownsMax[i] = 0;
    }
    st.ativos.orbe_eter = 0;
    st.ativos.sigilo_ferro = 0;
    st.ativos.nucleo_sobrecarga = 0;
    st.escudoAbsorcao = 0;
    st.escudoAbsorcaoMax = 0;
    st.sigiloReforcado = false;
    st.parryJanelaTicks = 0;
    st.parrySucessoTicks = 0;
    st.desaceleradoTicks = 0;
    return st;
  }

  function ativarSlotCombate(st, slotIndex, loadoutEstado) {
    if (!st) return { ok: false, motivo: 'sem_estado' };
    var idx = parseInt(slotIndex, 10);
    if (!Number.isFinite(idx) || idx < 0 || idx >= MAX_SLOTS) {
      return { ok: false, motivo: 'slot_invalido' };
    }
    var ld = loadoutEstado || estado;
    if (idx >= ld.slotsDesbloqueados) {
      return { ok: false, motivo: 'slot_bloqueado' };
    }
    var id = ld.equipadas[idx];
    var info = obterInfo(id);
    if (!info || ld.compradas.indexOf(id) < 0) {
      return { ok: false, motivo: 'slot_vazio' };
    }
    if (st.cooldowns[idx] > 0) {
      return { ok: false, motivo: 'recarga', ticksRestantes: st.cooldowns[idx] };
    }

    st.cooldowns[idx] = info.cooldownTicks;
    st.cooldownsMax[idx] = info.cooldownTicks;

    var reforcado = false;
    if (id === 'orbe_eter') {
      st.ativos.orbe_eter = info.duracaoTicks;
    } else if (id === 'sigilo_ferro') {
      st.ativos.sigilo_ferro = info.duracaoTicks;
      reforcado = st.parrySucessoTicks > 0;
      st.sigiloReforcado = reforcado;
      var abs = reforcado ? info.absorcaoParry : info.absorcaoBase;
      st.escudoAbsorcao = abs;
      st.escudoAbsorcaoMax = abs;
    } else if (id === 'nucleo_sobrecarga') {
      st.ativos.nucleo_sobrecarga = info.duracaoTicks;
    } else {
      // Suporte genérico para futuras relíquias nos slots 4 e 5
      st.ativos[id] = info.duracaoTicks || 240;
    }

    return {
      ok: true,
      id: id,
      info: info,
      slot: idx,
      reforcado: reforcado
    };
  }

  function atualizarCombateTick(st) {
    if (!st) return;
    for (var i = 0; i < MAX_SLOTS; i++) {
      if (st.cooldowns[i] > 0) st.cooldowns[i]--;
    }
    if (st.ativos.orbe_eter > 0) st.ativos.orbe_eter--;
    if (st.ativos.sigilo_ferro > 0) {
      st.ativos.sigilo_ferro--;
      if (st.ativos.sigilo_ferro === 0) {
        st.escudoAbsorcao = 0;
        st.escudoAbsorcaoMax = 0;
        st.sigiloReforcado = false;
      }
    }
    if (st.ativos.nucleo_sobrecarga > 0) st.ativos.nucleo_sobrecarga--;
    if (st.parryJanelaTicks > 0) st.parryJanelaTicks--;
    if (st.parrySucessoTicks > 0) st.parrySucessoTicks--;
    if (st.desaceleradoTicks > 0) st.desaceleradoTicks--;
  }

  /** Aplica absorção do Sigilo de Ferro no dano recebido. Retorna { danoFinal, absorvido }. */
  function absorverDano(st, danoBruto) {
    var d = Math.max(0, Number(danoBruto) || 0);
    if (!st || st.escudoAbsorcao <= 0 || st.ativos.sigilo_ferro <= 0 || d <= 0) {
      return { danoFinal: d, absorvido: 0 };
    }
    var abs = Math.min(st.escudoAbsorcao, d);
    st.escudoAbsorcao -= abs;
    if (st.escudoAbsorcao <= 0) {
      st.escudoAbsorcao = 0;
      st.ativos.sigilo_ferro = 0;
      st.sigiloReforcado = false;
    }
    return { danoFinal: d - abs, absorvido: abs };
  }

  /** Desenha auras das relíquias ativas diretamente na arena (otimizado para 60 Hz). */
  function desenharAuraArena(c, entidade, st, tempo) {
    if (!c || !entidade || !st || entidade.morto || entidade.derrubado) return;
    var cx = entidade.x + entidade.width * 0.5;
    var cy = entidade.y + entidade.height * 0.52;

    if (st.ativos.orbe_eter > 0) {
      var infoOrbe = CATALOGO.orbe_eter;
      var pulso = 1 + Math.sin(tempo * 0.14) * 0.04;
      var r = infoOrbe.raioPx * pulso;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(199, 125, 255, 0.36)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = 'rgba(165, 95, 255, 0.2)';
      c.lineWidth = 10;
      c.beginPath();
      c.arc(cx, cy, r * 0.94, tempo * 0.03, tempo * 0.03 + Math.PI * 1.4);
      c.stroke();

      // Orbes orbitais
      for (var i = 0; i < 3; i++) {
        var ang = tempo * 0.065 + (i * Math.PI * 2) / 3;
        var ox = cx + Math.cos(ang) * 72;
        var oy = cy + Math.sin(ang) * 32;
        c.fillStyle = 'rgba(220, 170, 255, 0.85)';
        c.beginPath();
        c.arc(ox, oy, 6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    if (st.ativos.sigilo_ferro > 0 && st.escudoAbsorcao > 0) {
      var reforcado = !!st.sigiloReforcado;
      var rEsc = 74 + Math.sin(tempo * 0.18) * 3;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = reforcado ? 'rgba(255, 224, 110, 0.88)' : 'rgba(242, 193, 78, 0.72)';
      c.lineWidth = reforcado ? 5 : 3.5;
      c.beginPath();
      c.ellipse(cx, cy, rEsc * 0.82, rEsc * 1.05, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = reforcado ? 'rgba(255, 210, 90, 0.14)' : 'rgba(242, 193, 78, 0.09)';
      c.fill();
      c.restore();
    }

    if (st.ativos.nucleo_sobrecarga > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(0, 229, 255, 0.76)';
      c.lineWidth = 3;
      for (var k = 0; k < 2; k++) {
        var a0 = tempo * 0.16 + k * Math.PI;
        c.beginPath();
        c.arc(cx, cy, 62 + k * 10, a0, a0 + 1.35);
        c.stroke();
      }
      c.restore();
    }

    if (st.desaceleradoTicks > 0) {
      c.save();
      c.strokeStyle = 'rgba(186, 110, 255, 0.75)';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(cx, entidade.y + entidade.height - 6, 46, 12, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  global.PvpReliquias = {
    CHAVE_LOCAL: CHAVE_LOCAL,
    MAX_SLOTS: MAX_SLOTS,
    PRECOS_SLOTS: PRECOS_SLOTS,
    CATALOGO: CATALOGO,
    obterListaCatalogo: obterListaCatalogo,
    registrarReliquia: registrarReliquia,
    obterInfo: obterInfo,
    slotsDesbloqueados: slotsDesbloqueados,
    possui: possui,
    slotDeReliquia: slotDeReliquia,
    precoSlot: precoSlot,
    precoProximoSlot: precoProximoSlot,
    desbloquearProximoSlot: desbloquearProximoSlot,
    comprar: comprar,
    equipar: equipar,
    obterSlots: obterSlots,
    exportar: exportar,
    hidratar: hidratar,
    resetar: resetar,
    aoAlterar: aoAlterar,
    desenharMedalhao: desenharMedalhao,
    criarEstadoCombate: criarEstadoCombate,
    resetarEstadoCombate: resetarEstadoCombate,
    ativarSlotCombate: ativarSlotCombate,
    atualizarCombateTick: atualizarCombateTick,
    absorverDano: absorverDano,
    desenharAuraArena: desenharAuraArena
  };
})(typeof window !== 'undefined' ? window : globalThis);
