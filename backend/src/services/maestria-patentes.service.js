/**
 * @file backend/src/services/maestria-patentes.service.js
 * @description Serviço isolado de Patentes de Maestria Individual (`maestria_patentes`).
 * NUNCA lê, escreve ou mistura dados com `perfis.pontuacao` ou `ranking_global`.
 */

import { prisma } from '../lib/prisma.js';
import { ErroApi } from '../lib/erros.js';
import { exigirUuid } from '../lib/validacao.js';

export const ESCADA_MAESTRIA_PATENTES = Object.freeze([
  { indice: 0,  patente: 'recruta',  patenteNome: 'Recruta',  subnivel: 1, romano: 'I',   nome: 'Recruta I',   codigo: 'R1', meta: 100 },
  { indice: 1,  patente: 'recruta',  patenteNome: 'Recruta',  subnivel: 2, romano: 'II',  nome: 'Recruta II',  codigo: 'R2', meta: 120 },
  { indice: 2,  patente: 'recruta',  patenteNome: 'Recruta',  subnivel: 3, romano: 'III', nome: 'Recruta III', codigo: 'R3', meta: 140 },
  { indice: 3,  patente: 'recruta',  patenteNome: 'Recruta',  subnivel: 4, romano: 'IV',  nome: 'Recruta IV',  codigo: 'R4', meta: 160 },
  { indice: 4,  patente: 'recruta',  patenteNome: 'Recruta',  subnivel: 5, romano: 'V',   nome: 'Recruta V',   codigo: 'R5', meta: 180 },

  { indice: 5,  patente: 'soldado',  patenteNome: 'Soldado',  subnivel: 1, romano: 'I',   nome: 'Soldado I',   codigo: 'S1', meta: 220 },
  { indice: 6,  patente: 'soldado',  patenteNome: 'Soldado',  subnivel: 2, romano: 'II',  nome: 'Soldado II',  codigo: 'S2', meta: 250 },
  { indice: 7,  patente: 'soldado',  patenteNome: 'Soldado',  subnivel: 3, romano: 'III', nome: 'Soldado III', codigo: 'S3', meta: 280 },
  { indice: 8,  patente: 'soldado',  patenteNome: 'Soldado',  subnivel: 4, romano: 'IV',  nome: 'Soldado IV',  codigo: 'S4', meta: 320 },

  { indice: 9,  patente: 'veterano', patenteNome: 'Veterano', subnivel: 1, romano: 'I',   nome: 'Veterano I',  codigo: 'V1', meta: 380 },
  { indice: 10, patente: 'veterano', patenteNome: 'Veterano', subnivel: 2, romano: 'II',  nome: 'Veterano II', codigo: 'V2', meta: 440 },
  { indice: 11, patente: 'veterano', patenteNome: 'Veterano', subnivel: 3, romano: 'III', nome: 'Veterano III', codigo: 'V3', meta: 500 },

  { indice: 12, patente: 'campeao',  patenteNome: 'Campeão',  subnivel: 1, romano: 'I',   nome: 'Campeão I',   codigo: 'C1', meta: 620 },
  { indice: 13, patente: 'campeao',  patenteNome: 'Campeão',  subnivel: 2, romano: 'II',  nome: 'Campeão II',  codigo: 'C2', meta: 750 },

  { indice: 14, patente: 'soberano', patenteNome: 'Soberano', subnivel: 1, romano: '',    nome: 'Soberano',    codigo: 'SB', meta: null }
]);

const LIMITES_SUBNIVEL = Object.freeze({
  recruta: 5,
  soldado: 4,
  veterano: 3,
  campeao: 2,
  soberano: 1
});

function encontrarIndice(patente, subnivel) {
  return ESCADA_MAESTRIA_PATENTES.findIndex(
    (d) => d.patente === patente && d.subnivel === subnivel
  );
}

function sanitizarHistorico(historicoBruto, patenteAtual, subnivelAtual) {
  const lista = Array.isArray(historicoBruto) ? historicoBruto : [];
  const limpo = [];
  const vistos = new Set();

  for (const item of lista) {
    if (!item || typeof item !== 'object') continue;
    const pat = String(item.patente || item.patente_atual || '').trim().toLowerCase();
    const sub = Number.parseInt(item.subnivel ?? item.subnivel_atual, 10);
    if (!LIMITES_SUBNIVEL[pat] || !Number.isFinite(sub) || sub < 1 || sub > LIMITES_SUBNIVEL[pat]) {
      continue;
    }
    const degrau = ESCADA_MAESTRIA_PATENTES[encontrarIndice(pat, sub)];
    if (!degrau || vistos.has(degrau.codigo)) continue;
    vistos.add(degrau.codigo);
    const desbloqueadoEm = typeof item.desbloqueado_em === 'string' && item.desbloqueado_em.trim()
      ? item.desbloqueado_em.trim().slice(0, 40)
      : new Date().toISOString();
    const origem = typeof item.origem === 'string' && item.origem.trim()
      ? item.origem.trim().slice(0, 60)
      : 'progressao';
    limpo.push({
      codigo: degrau.codigo,
      patente: degrau.patente,
      subnivel: degrau.subnivel,
      nome: degrau.nome,
      desbloqueado_em: desbloqueadoEm,
      origem
    });
  }

  const idxAtual = encontrarIndice(patenteAtual, subnivelAtual);
  const degrauInicial = ESCADA_MAESTRIA_PATENTES[0];
  if (!vistos.has(degrauInicial.codigo)) {
    limpo.unshift({
      codigo: degrauInicial.codigo,
      patente: degrauInicial.patente,
      subnivel: degrauInicial.subnivel,
      nome: degrauInicial.nome,
      desbloqueado_em: new Date().toISOString(),
      origem: 'inicial'
    });
    vistos.add(degrauInicial.codigo);
  }

  for (let i = 0; i <= idxAtual; i++) {
    const d = ESCADA_MAESTRIA_PATENTES[i];
    if (d && !vistos.has(d.codigo)) {
      limpo.push({
        codigo: d.codigo,
        patente: d.patente,
        subnivel: d.subnivel,
        nome: d.nome,
        desbloqueado_em: new Date().toISOString(),
        origem: 'sequencial'
      });
      vistos.add(d.codigo);
    }
  }

  return limpo.slice(0, ESCADA_MAESTRIA_PATENTES.length);
}

export const CONFIG_PONTOS_MAESTRIA = Object.freeze({
  basePrimeiroSubnivel: 100,
  vitoria: 25,
  derrotaLutaReal: 10,
  bonusCombateMin: 5,
  bonusCombateMax: 15,
  tetoPorPartida: 40,
  tempoMinimoSeg: 8,
  danoMinimo: 1,
  ticksAtividadeMin: 18
});

export function avaliarPartidaMaestria(resumo = {}) {
  const r = resumo && typeof resumo === 'object' ? resumo : {};
  const venceu = !!r.venceu;
  const danoCausado = Math.max(0, Number(r.danoCausado) || 0);
  const duracaoSeg = Math.max(0, Number(r.duracaoSeg) || 0);

  if (
    r.inativo === true ||
    (r.ticksComAcaoJogador !== undefined && Number(r.ticksComAcaoJogador) < CONFIG_PONTOS_MAESTRIA.ticksAtividadeMin)
  ) {
    return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'inatividade' };
  }
  if (duracaoSeg < CONFIG_PONTOS_MAESTRIA.tempoMinimoSeg) {
    return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'partida_curta' };
  }
  if (danoCausado < CONFIG_PONTOS_MAESTRIA.danoMinimo) {
    return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'zero_dano' };
  }

  const base = venceu ? CONFIG_PONTOS_MAESTRIA.vitoria : CONFIG_PONTOS_MAESTRIA.derrotaLutaReal;

  let bonusDano = 3;
  if (danoCausado >= 100) bonusDano = 9;
  else if (danoCausado >= 75) bonusDano = 7;
  else if (danoCausado >= 40) bonusDano = 5;

  let bonusTempo = 2;
  if (duracaoSeg >= 30) bonusTempo = 6;
  else if (duracaoSeg >= 18) bonusTempo = 4;

  const bonusCombate = Math.max(
    CONFIG_PONTOS_MAESTRIA.bonusCombateMin,
    Math.min(CONFIG_PONTOS_MAESTRIA.bonusCombateMax, bonusDano + bonusTempo)
  );
  const pontos = Math.min(CONFIG_PONTOS_MAESTRIA.tetoPorPartida, base + bonusCombate);

  return {
    pontos,
    base,
    bonusCombate,
    bloqueadoAntiFarm: false,
    motivoAntiFarm: null
  };
}

export function obterEscada() {
  return {
    basePrimeiroSubnivel: ESCADA_MAESTRIA_PATENTES[0].meta,
    totalDegraus: ESCADA_MAESTRIA_PATENTES.length,
    regrasPontuacao: { ...CONFIG_PONTOS_MAESTRIA },
    degraus: ESCADA_MAESTRIA_PATENTES.map((d) => ({ ...d }))
  };
}

export function normalizarEstadoMaestria(entrada = {}) {
  const bruto = entrada && typeof entrada === 'object' ? entrada : {};
  let patente = String(bruto.patente_atual ?? bruto.patenteAtual ?? 'recruta').trim().toLowerCase();
  if (!LIMITES_SUBNIVEL[patente]) patente = 'recruta';

  let subnivel = Number.parseInt(bruto.subnivel_atual ?? bruto.subnivelAtual ?? 1, 10);
  if (!Number.isFinite(subnivel) || subnivel < 1) subnivel = 1;
  if (subnivel > LIMITES_SUBNIVEL[patente]) subnivel = LIMITES_SUBNIVEL[patente];

  let pontos = Number.parseInt(bruto.pontos_patente ?? bruto.pontosPatente ?? 0, 10);
  if (!Number.isFinite(pontos) || pontos < 0) pontos = 0;
  if (pontos > 1_000_000) pontos = 1_000_000;

  const historico = sanitizarHistorico(
    bruto.historico_desbloqueios ?? bruto.historicoDesbloqueios,
    patente,
    subnivel
  );

  return {
    patente_atual: patente,
    subnivel_atual: subnivel,
    pontos_patente: pontos,
    historico_desbloqueios: historico
  };
}

/**
 * Avança estritamente um subnível por vez sem pular degraus,
 * registrando cada degrau atravessado em `historico_desbloqueios`.
 */
export function aplicarPontosSequencial(estadoAtual, pontosGanhos, origem = 'partida') {
  const estado = normalizarEstadoMaestria(estadoAtual);
  const ganho = Math.max(0, Math.floor(Number(pontosGanhos) || 0));
  let idx = encontrarIndice(estado.patente_atual, estado.subnivel_atual);
  if (idx < 0) idx = 0;

  let pontos = estado.pontos_patente + ganho;
  const historico = estado.historico_desbloqueios.map((item) => ({ ...item }));
  const vistos = new Set(historico.map((item) => item.codigo));
  const novosDesbloqueios = [];
  const agora = new Date().toISOString();

  while (idx < ESCADA_MAESTRIA_PATENTES.length - 1) {
    const atual = ESCADA_MAESTRIA_PATENTES[idx];
    if (atual.meta === null || pontos < atual.meta) break;
    pontos -= atual.meta;
    idx += 1;
    const proximo = ESCADA_MAESTRIA_PATENTES[idx];
    const registro = {
      codigo: proximo.codigo,
      patente: proximo.patente,
      subnivel: proximo.subnivel,
      nome: proximo.nome,
      desbloqueado_em: agora,
      origem: String(origem || 'partida').slice(0, 60)
    };
    novosDesbloqueios.push(registro);
    if (!vistos.has(proximo.codigo)) {
      historico.push(registro);
      vistos.add(proximo.codigo);
    }
  }

  const degrauFinal = ESCADA_MAESTRIA_PATENTES[idx];
  return {
    pontosAdicionados: ganho,
    subiuNivel: novosDesbloqueios.length > 0,
    novosDesbloqueios,
    estado: {
      patente_atual: degrauFinal.patente,
      subnivel_atual: degrauFinal.subnivel,
      pontos_patente: pontos,
      historico_desbloqueios: historico
    }
  };
}

export const RESET_PARCIAL_SUBNIVEIS = 5;
const REGEX_TEMPORADA = /^\d{4}-(0[1-9]|1[0-2])$/;

export function obterTemporadaAtualIso(dataRef = new Date()) {
  const dt = dataRef instanceof Date ? dataRef : new Date(dataRef);
  const ano = dt.getUTCFullYear();
  const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

export function aplicarViradaTemporadaMensal(estadoAtual, dataRef = new Date()) {
  const mesAtual = obterTemporadaAtualIso(dataRef);
  const estado = normalizarEstadoMaestria(estadoAtual);
  const tempEstado = REGEX_TEMPORADA.test(String(estadoAtual?.temporada_atual || ''))
    ? String(estadoAtual.temporada_atual)
    : mesAtual;

  if (tempEstado >= mesAtual) {
    return { virou: false, registroEncerrado: null, estado: { ...estado, temporada_atual: tempEstado } };
  }

  const idxAtual = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));
  const degrauAlcancado = ESCADA_MAESTRIA_PATENTES[idxAtual];

  const picoPat = LIMITES_SUBNIVEL[estadoAtual?.pico_patente_temporada]
    ? estadoAtual.pico_patente_temporada
    : degrauAlcancado.patente;
  const picoSubRaw = Number.parseInt(estadoAtual?.pico_subnivel_temporada, 10);
  const picoSub = (Number.isFinite(picoSubRaw) && picoSubRaw >= 1 && picoSubRaw <= LIMITES_SUBNIVEL[picoPat])
    ? picoSubRaw
    : degrauAlcancado.subnivel;
  const idxPico = Math.max(idxAtual, encontrarIndice(picoPat, picoSub));
  const degrauPico = ESCADA_MAESTRIA_PATENTES[idxPico] || degrauAlcancado;

  const idxPosReset = Math.max(0, idxAtual - RESET_PARCIAL_SUBNIVEIS);
  const degrauPosReset = ESCADA_MAESTRIA_PATENTES[idxPosReset];
  const quedaEfetiva = idxAtual - idxPosReset;
  const pontosObtidos = Math.max(0, Number.parseInt(estadoAtual?.pontos_temporada_atual ?? 0, 10) || 0);

  const registroEncerrado = {
    temporada_id: tempEstado,
    patente_alcancada: degrauAlcancado.patente,
    subnivel_alcancado: degrauAlcancado.subnivel,
    codigo_alcancado: degrauAlcancado.codigo,
    pico_patente: degrauPico.patente,
    pico_subnivel: degrauPico.subnivel,
    pico_codigo: degrauPico.codigo,
    pontos_obtidos_temporada: pontosObtidos,
    reset_aplicado_subniveis: quedaEfetiva,
    patente_pos_reset: degrauPosReset.patente,
    subnivel_pos_reset: degrauPosReset.subnivel,
    codigo_pos_reset: degrauPosReset.codigo,
    encerrado_em: (dataRef instanceof Date ? dataRef : new Date(dataRef)).toISOString()
  };

  return {
    virou: true,
    registroEncerrado,
    estado: {
      patente_atual: degrauPosReset.patente,
      subnivel_atual: degrauPosReset.subnivel,
      pontos_patente: 0,
      temporada_atual: mesAtual,
      pico_patente_temporada: degrauPosReset.patente,
      pico_subnivel_temporada: degrauPosReset.subnivel,
      pontos_temporada_atual: 0,
      historico_desbloqueios: estado.historico_desbloqueios
    }
  };
}

function sanitizarHistoricoMensal(lista) {
  if (!Array.isArray(lista)) return [];
  const mapa = new Map();
  for (const item of lista) {
    if (!item || typeof item !== 'object') continue;
    const tempId = String(item.temporada_id || item.temporadaId || '').trim();
    if (!REGEX_TEMPORADA.test(tempId)) continue;
    const pat = String(item.patente_alcancada || item.patenteAlcancada || 'recruta').toLowerCase();
    const sub = Number.parseInt(item.subnivel_alcancado ?? item.subnivelAlcancado ?? 1, 10);
    const dAlc = ESCADA_MAESTRIA_PATENTES[Math.max(0, encontrarIndice(pat, sub))];

    const pPat = String(item.pico_patente || item.picoPatente || dAlc.patente).toLowerCase();
    const pSub = Number.parseInt(item.pico_subnivel ?? item.picoSubnivel ?? dAlc.subnivel, 10);
    const dPico = ESCADA_MAESTRIA_PATENTES[Math.max(0, encontrarIndice(pPat, pSub))];

    const rPat = String(item.patente_pos_reset || item.patentePosReset || dAlc.patente).toLowerCase();
    const rSub = Number.parseInt(item.subnivel_pos_reset ?? item.subnivelPosReset ?? dAlc.subnivel, 10);
    const dPos = ESCADA_MAESTRIA_PATENTES[Math.max(0, encontrarIndice(rPat, rSub))];

    const pts = Math.max(0, Math.min(1_000_000, Number.parseInt(item.pontos_obtidos_temporada ?? item.pontosObtidosTemporada ?? 0, 10) || 0));
    const resetQtd = Math.max(0, Math.min(RESET_PARCIAL_SUBNIVEIS, Number.parseInt(item.reset_aplicado_subniveis ?? item.resetAplicadoSubniveis ?? 0, 10) || 0));

    mapa.set(tempId, {
      temporada_id: tempId,
      patente_alcancada: dAlc.patente,
      subnivel_alcancado: dAlc.subnivel,
      codigo_alcancado: dAlc.codigo,
      pico_patente: dPico.patente,
      pico_subnivel: dPico.subnivel,
      pico_codigo: dPico.codigo,
      pontos_obtidos_temporada: pts,
      reset_aplicado_subniveis: resetQtd,
      patente_pos_reset: dPos.patente,
      subnivel_pos_reset: dPos.subnivel,
      codigo_pos_reset: dPos.codigo,
      encerrado_em: typeof (item.encerrado_em || item.encerradoEm) === 'string'
        ? String(item.encerrado_em || item.encerradoEm).slice(0, 40)
        : new Date().toISOString()
    });
  }
  return Array.from(mapa.values()).sort((a, b) => b.temporada_id.localeCompare(a.temporada_id));
}

function formatarLinhaHistoricoMensal(h) {
  return {
    temporada_id: h.temporadaId,
    patente_alcancada: h.patenteAlcancada,
    subnivel_alcancado: h.subnivelAlcancado,
    codigo_alcancado: h.codigoAlcancado,
    pico_patente: h.picoPatente,
    pico_subnivel: h.picoSubnivel,
    pico_codigo: h.picoCodigo,
    pontos_obtidos_temporada: h.pontosObtidosTemporada,
    reset_aplicado_subniveis: h.resetAplicadoSubniveis,
    patente_pos_reset: h.patentePosReset,
    subnivel_pos_reset: h.subnivelPosReset,
    codigo_pos_reset: h.codigoPosReset,
    encerrado_em: h.encerradoEm instanceof Date ? h.encerradoEm.toISOString() : String(h.encerradoEm || '')
  };
}

function formatarRegistro(userId, linha, historicoMensal = []) {
  const normalizado = normalizarEstadoMaestria(linha || {});
  const tempAtual = REGEX_TEMPORADA.test(String(linha?.temporada_atual || ''))
    ? String(linha.temporada_atual)
    : obterTemporadaAtualIso();
  const picoPat = LIMITES_SUBNIVEL[linha?.pico_patente_temporada]
    ? linha.pico_patente_temporada
    : normalizado.patente_atual;
  const picoSubRaw = Number.parseInt(linha?.pico_subnivel_temporada, 10);
  const picoSub = (Number.isFinite(picoSubRaw) && picoSubRaw >= 1 && picoSubRaw <= LIMITES_SUBNIVEL[picoPat])
    ? picoSubRaw
    : normalizado.subnivel_atual;
  const ptsTemp = Math.max(0, Number.parseInt(linha?.pontos_temporada_atual ?? 0, 10) || 0);

  return {
    user_id: userId,
    ...normalizado,
    temporada_atual: tempAtual,
    pico_patente_temporada: picoPat,
    pico_subnivel_temporada: picoSub,
    pontos_temporada_atual: ptsTemp,
    historico_mensal: historicoMensal,
    atualizado_em: linha?.atualizadoEm instanceof Date
      ? linha.atualizadoEm.toISOString()
      : (linha?.atualizado_em || null)
  };
}

export async function listarHistoricoMensal(userId) {
  const idValido = exigirUuid(userId, 'userId');
  const linhas = await prisma.maestriaPatenteHistoricoMensal.findMany({
    where: { userId: idValido },
    orderBy: { temporadaId: 'desc' }
  });
  return linhas.map(formatarLinhaHistoricoMensal);
}

export async function obterPorUsuario(userId) {
  const idValido = exigirUuid(userId, 'userId');
  const [linha, histLinhas] = await Promise.all([
    prisma.maestriaPatente.findUnique({ where: { userId: idValido } }),
    prisma.maestriaPatenteHistoricoMensal.findMany({
      where: { userId: idValido },
      orderBy: { temporadaId: 'desc' }
    })
  ]);
  const historicoMensal = histLinhas.map(formatarLinhaHistoricoMensal);
  if (!linha) {
    return formatarRegistro(idValido, null, historicoMensal);
  }
  return formatarRegistro(idValido, {
    patente_atual: linha.patenteAtual,
    subnivel_atual: linha.subnivelAtual,
    pontos_patente: linha.pontosPatente,
    temporada_atual: linha.temporadaAtual,
    pico_patente_temporada: linha.picoPatenteTemporada,
    pico_subnivel_temporada: linha.picoSubnivelTemporada,
    pontos_temporada_atual: linha.pontosTemporadaAtual,
    historico_desbloqueios: linha.historicoDesbloqueios,
    atualizadoEm: linha.atualizadoEm
  }, historicoMensal);
}

export async function salvarProgresso(userId, payload) {
  const idValido = exigirUuid(userId, 'userId');
  const perfilExiste = await prisma.perfil.findUnique({
    where: { id: idValido },
    select: { id: true }
  });
  if (!perfilExiste) {
    throw new ErroApi(404, 'Perfil não encontrado para registrar maestria de patentes.');
  }

  const normalizado = normalizarEstadoMaestria(payload);
  const tempAtual = REGEX_TEMPORADA.test(String(payload?.temporada_atual || payload?.temporadaAtual || ''))
    ? String(payload.temporada_atual || payload.temporadaAtual)
    : obterTemporadaAtualIso();
  const picoPatRaw = String(payload?.pico_patente_temporada || payload?.picoPatenteTemporada || normalizado.patente_atual).toLowerCase();
  const picoPat = LIMITES_SUBNIVEL[picoPatRaw] ? picoPatRaw : normalizado.patente_atual;
  const picoSubRaw = Number.parseInt(payload?.pico_subnivel_temporada ?? payload?.picoSubnivelTemporada ?? normalizado.subnivel_atual, 10);
  const picoSub = (Number.isFinite(picoSubRaw) && picoSubRaw >= 1 && picoSubRaw <= LIMITES_SUBNIVEL[picoPat])
    ? picoSubRaw
    : normalizado.subnivel_atual;
  const idxAtual = Math.max(0, encontrarIndice(normalizado.patente_atual, normalizado.subnivel_atual));
  const idxPico = Math.max(idxAtual, encontrarIndice(picoPat, picoSub));
  const degrauPico = ESCADA_MAESTRIA_PATENTES[idxPico];
  const ptsTemp = Math.max(0, Math.min(1_000_000, Number.parseInt(payload?.pontos_temporada_atual ?? payload?.pontosTemporadaAtual ?? 0, 10) || 0));

  const salvo = await prisma.maestriaPatente.upsert({
    where: { userId: idValido },
    create: {
      userId: idValido,
      patenteAtual: normalizado.patente_atual,
      subnivelAtual: normalizado.subnivel_atual,
      pontosPatente: normalizado.pontos_patente,
      temporadaAtual: tempAtual,
      picoPatenteTemporada: degrauPico.patente,
      picoSubnivelTemporada: degrauPico.subnivel,
      pontosTemporadaAtual: ptsTemp,
      historicoDesbloqueios: normalizado.historico_desbloqueios
    },
    update: {
      patenteAtual: normalizado.patente_atual,
      subnivelAtual: normalizado.subnivel_atual,
      pontosPatente: normalizado.pontos_patente,
      temporadaAtual: tempAtual,
      picoPatenteTemporada: degrauPico.patente,
      picoSubnivelTemporada: degrauPico.subnivel,
      pontosTemporadaAtual: ptsTemp,
      historicoDesbloqueios: normalizado.historico_desbloqueios
    }
  });

  const histParaSalvar = sanitizarHistoricoMensal(payload?.historico_mensal || payload?.historicoMensal);
  for (const h of histParaSalvar) {
    await prisma.maestriaPatenteHistoricoMensal.upsert({
      where: { userId_temporadaId: { userId: idValido, temporadaId: h.temporada_id } },
      create: {
        userId: idValido,
        temporadaId: h.temporada_id,
        patenteAlcancada: h.patente_alcancada,
        subnivelAlcancado: h.subnivel_alcancado,
        codigoAlcancado: h.codigo_alcancado,
        picoPatente: h.pico_patente,
        picoSubnivel: h.pico_subnivel,
        picoCodigo: h.pico_codigo,
        pontosObtidosTemporada: h.pontos_obtidos_temporada,
        resetAplicadoSubniveis: h.reset_aplicado_subniveis,
        patentePosReset: h.patente_pos_reset,
        subnivelPosReset: h.subnivel_pos_reset,
        codigoPosReset: h.codigo_pos_reset,
        encerradoEm: new Date(h.encerrado_em)
      },
      update: {
        patenteAlcancada: h.patente_alcancada,
        subnivelAlcancado: h.subnivel_alcancado,
        codigoAlcancado: h.codigo_alcancado,
        picoPatente: h.pico_patente,
        picoSubnivel: h.pico_subnivel,
        picoCodigo: h.pico_codigo,
        pontosObtidosTemporada: h.pontos_obtidos_temporada,
        resetAplicadoSubniveis: h.reset_aplicado_subniveis,
        patentePosReset: h.patente_pos_reset,
        subnivelPosReset: h.subnivel_pos_reset,
        codigoPosReset: h.codigo_pos_reset
      }
    });
  }

  const historicoMensal = await listarHistoricoMensal(idValido);
  return formatarRegistro(idValido, {
    patente_atual: salvo.patenteAtual,
    subnivel_atual: salvo.subnivelAtual,
    pontos_patente: salvo.pontosPatente,
    temporada_atual: salvo.temporadaAtual,
    pico_patente_temporada: salvo.picoPatenteTemporada,
    pico_subnivel_temporada: salvo.picoSubnivelTemporada,
    pontos_temporada_atual: salvo.pontosTemporadaAtual,
    historico_desbloqueios: salvo.historicoDesbloqueios,
    atualizadoEm: salvo.atualizadoEm
  }, historicoMensal);
}
