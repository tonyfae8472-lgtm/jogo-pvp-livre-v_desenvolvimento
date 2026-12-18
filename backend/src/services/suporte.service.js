/**
 * @file backend/src/services/suporte.service.js
 * @description Controle anti-burla de cotas da IA de suporte (1.000/dia e 10.000/semana no Básico; 10.000/dia e 100.000/semana no Completo) no Supabase.
 */

import { createHash } from 'node:crypto';
import { env } from '../lib/env.js';
import { ErroApi } from '../lib/erros.js';
import { prisma } from '../lib/prisma.js';
import { REGEX_UUID } from '../lib/validacao.js';

export const LIMITE_DIARIO_BASICO = 1000;
export const LIMITE_SEMANAL_BASICO = 10000;
export const LIMITE_DIARIO = 10000;
export const LIMITE_SEMANAL = 100000;

function formatarDataIso(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

/**
 * Calcula os tokens consumidos por uma interação no servidor (sem confiar no cliente).
 * @param {string} pergunta
 * @param {string} [resposta]
 * @returns {number}
 */
export function calcularTokensInteracao(pergunta, resposta = '') {
  const p = String(pergunta || '').trim();
  const r = String(resposta || '').trim();
  const bruto = Math.ceil((p.length + r.length) / 4);
  return Math.max(12, Math.min(LIMITE_DIARIO, bruto));
}

/**
 * Gera identidade composta do jogador (UID Firebase, UUID Supabase, device_id e hash de IP).
 */
export function montarIdentidadeJogador({ firebaseUid, userId, deviceId, ip } = {}) {
  const fb = String(firebaseUid || '').trim().slice(0, 128) || null;
  const uidBruto = String(userId || '').trim();
  const supa = REGEX_UUID.test(uidBruto) ? uidBruto : null;
  const dev = String(deviceId || '').trim().slice(0, 128) || null;
  const ipLimpo = String(ip || '').trim().slice(0, 64);
  const ipHash = ipLimpo
    ? createHash('sha256').update(`${ipLimpo}|${env.jwtSecret}`).digest('hex').slice(0, 48)
    : null;

  let chaveJogador = null;
  if (fb) chaveJogador = `uid:${fb}`;
  else if (supa) chaveJogador = `supa:${supa}`;
  else if (dev) chaveJogador = `dev:${dev}`;
  else if (ipHash) chaveJogador = `ip:${ipHash}`;
  else chaveJogador = 'anon:padrao';

  return {
    chaveJogador,
    firebaseUid: fb,
    userId: supa,
    deviceId: dev,
    ipHash
  };
}

function normalizarLinhaCota(linha) {
  return {
    permitido: typeof linha.permitido === 'boolean' ? linha.permitido : !linha.bloqueado,
    bloqueado: typeof linha.bloqueado === 'boolean' ? linha.bloqueado : !linha.permitido,
    motivo: linha.motivo || 'OK',
    tokensGastos: Number(linha.tokens_gastos || 0),
    tokensDia: Number(linha.tokens_dia || 0),
    tokensSemana: Number(linha.tokens_semana || 0),
    limiteDia: Number(linha.limite_dia || LIMITE_DIARIO),
    limiteSemana: Number(linha.limite_semana || LIMITE_SEMANAL),
    restanteDia: Number(linha.restante_dia || 0),
    restanteSemana: Number(linha.restante_semana || 0),
    diaReferencia: formatarDataIso(linha.dia_referencia),
    semanaInicio: formatarDataIso(linha.semana_inicio),
    proximoResetDia: formatarDataIso(linha.proximo_reset_dia),
    proximoResetSemana: formatarDataIso(linha.proximo_reset_semana)
  };
}

/**
 * Consulta a cota atual diária/semanal do jogador (aplicando resets vencidos no Postgres).
 */
export async function consultarCota(identidadeEntrada) {
  const id = montarIdentidadeJogador(identidadeEntrada);
  const linhas = await prisma.$queryRaw`
    select * from public.suporte_ia_consultar_cota(
      ${id.chaveJogador}::text,
      ${id.userId}::uuid,
      ${id.firebaseUid}::text,
      ${id.deviceId}::text,
      ${id.ipHash}::text
    )
  `;
  const linha = Array.isArray(linhas) && linhas[0] ? linhas[0] : null;
  if (!linha) {
    throw new ErroApi(503, 'Não foi possível consultar a cota do suporte no Supabase.');
  }
  return normalizarLinhaCota(linha);
}

/**
 * Valida e debita tokens de forma atômica no Supabase PostgreSQL.
 */
export async function consumirCota({ pergunta, resposta = '', tokensOverride = null, ...identidadeEntrada }) {
  const textoPergunta = String(pergunta || '').trim();
  if (!textoPergunta) {
    throw new ErroApi(400, 'Pergunta obrigatória para consumo de tokens.');
  }
  if (textoPergunta.length > 2000) {
    throw new ErroApi(400, 'Pergunta excede o limite de 2000 caracteres.');
  }

  const tokens = Number.isInteger(tokensOverride) && tokensOverride >= 1 && tokensOverride <= LIMITE_DIARIO
    ? tokensOverride
    : calcularTokensInteracao(textoPergunta, resposta);

  const id = montarIdentidadeJogador(identidadeEntrada);
  const linhas = await prisma.$queryRaw`
    select * from public.suporte_ia_consumir_tokens(
      ${id.chaveJogador}::text,
      ${tokens}::int,
      ${id.userId}::uuid,
      ${id.firebaseUid}::text,
      ${id.deviceId}::text,
      ${id.ipHash}::text
    )
  `;
  const linha = Array.isArray(linhas) && linhas[0] ? linhas[0] : null;
  if (!linha) {
    throw new ErroApi(503, 'Não foi possível registrar o consumo de tokens no Supabase.');
  }
  return normalizarLinhaCota(linha);
}
