/**
 * @file backend/src/services/privacidade.service.js
 * @description Privacidade do perfil, estatísticas detalhadas de arena e inspeção
 * segura de jogadores ("Ver detalhes") sem vazar números privados nem amigos protegidos.
 */

import { prisma } from '../lib/prisma.js';
import { ErroApi } from '../lib/erros.js';
import { exigirUuid } from '../lib/validacao.js';

export const PRIVACIDADE_PADRAO = Object.freeze({
  tudo_privado: false,
  mostrar_patente_atual: true,
  mostrar_historico_patentes: true,
  mostrar_ranking_global: true,
  mostrar_laminacoins: true,
  mostrar_partidas_totais: true,
  mostrar_partidas_online: true,
  mostrar_bots_detalhado: true,
  mostrar_total_amigos: true,
  mostrar_metricas_extras: true,
  ocultar_amigos_dos_amigos: false
});

function paraBool(val, padrao) {
  return typeof val === 'boolean' ? val : padrao;
}

function paraIntPositivo(val) {
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100_000_000, n);
}

export function normalizarPrivacidade(entrada = {}) {
  const d = entrada && typeof entrada === 'object' ? entrada : {};
  return {
    tudo_privado: paraBool(d.tudo_privado ?? d.tudoPrivado, PRIVACIDADE_PADRAO.tudo_privado),
    mostrar_patente_atual: paraBool(d.mostrar_patente_atual ?? d.mostrarPatenteAtual, PRIVACIDADE_PADRAO.mostrar_patente_atual),
    mostrar_historico_patentes: paraBool(d.mostrar_historico_patentes ?? d.mostrarHistoricoPatentes, PRIVACIDADE_PADRAO.mostrar_historico_patentes),
    mostrar_ranking_global: paraBool(d.mostrar_ranking_global ?? d.mostrarRankingGlobal, PRIVACIDADE_PADRAO.mostrar_ranking_global),
    mostrar_laminacoins: paraBool(d.mostrar_laminacoins ?? d.mostrarLaminacoins, PRIVACIDADE_PADRAO.mostrar_laminacoins),
    mostrar_partidas_totais: paraBool(d.mostrar_partidas_totais ?? d.mostrarPartidasTotais, PRIVACIDADE_PADRAO.mostrar_partidas_totais),
    mostrar_partidas_online: paraBool(d.mostrar_partidas_online ?? d.mostrarPartidasOnline, PRIVACIDADE_PADRAO.mostrar_partidas_online),
    mostrar_bots_detalhado: paraBool(d.mostrar_bots_detalhado ?? d.mostrarBotsDetalhado, PRIVACIDADE_PADRAO.mostrar_bots_detalhado),
    mostrar_total_amigos: paraBool(d.mostrar_total_amigos ?? d.mostrarTotalAmigos, PRIVACIDADE_PADRAO.mostrar_total_amigos),
    mostrar_metricas_extras: paraBool(d.mostrar_metricas_extras ?? d.mostrarMetricasExtras, PRIVACIDADE_PADRAO.mostrar_metricas_extras),
    ocultar_amigos_dos_amigos: paraBool(d.ocultar_amigos_dos_amigos ?? d.ocultarAmigosDosAmigos, PRIVACIDADE_PADRAO.ocultar_amigos_dos_amigos)
  };
}

export function normalizarEstatisticasArena(entrada = {}) {
  const d = entrada && typeof entrada === 'object' ? entrada : {};
  const tempo = Math.max(0, Math.min(100_000_000, Number(d.tempo_total_duelo_seg ?? d.tempoTotalDueloSeg ?? 0) || 0));
  return {
    partidas_totais: paraIntPositivo(d.partidas_totais ?? d.partidasTotais),
    vitorias_totais: paraIntPositivo(d.vitorias_totais ?? d.vitoriasTotais),
    derrotas_totais: paraIntPositivo(d.derrotas_totais ?? d.derrotasTotais),
    vitorias_online: paraIntPositivo(d.vitorias_online ?? d.vitoriasOnline),
    derrotas_online: paraIntPositivo(d.derrotas_online ?? d.derrotasOnline),
    bot_facil_vitorias: paraIntPositivo(d.bot_facil_vitorias ?? d.botFacilVitorias),
    bot_facil_derrotas: paraIntPositivo(d.bot_facil_derrotas ?? d.botFacilDerrotas),
    bot_medio_vitorias: paraIntPositivo(d.bot_medio_vitorias ?? d.botMedioVitorias),
    bot_medio_derrotas: paraIntPositivo(d.bot_medio_derrotas ?? d.botMedioDerrotas),
    bot_dificil_vitorias: paraIntPositivo(d.bot_dificil_vitorias ?? d.botDificilVitorias),
    bot_dificil_derrotas: paraIntPositivo(d.bot_dificil_derrotas ?? d.botDificilDerrotas),
    bot_impossivel_vitorias: paraIntPositivo(d.bot_impossivel_vitorias ?? d.botImpossivelVitorias),
    bot_impossivel_derrotas: paraIntPositivo(d.bot_impossivel_derrotas ?? d.botImpossivelDerrotas),
    sequencia_atual_vitorias: paraIntPositivo(d.sequencia_atual_vitorias ?? d.sequenciaAtualVitorias),
    sequencia_max_vitorias: paraIntPositivo(d.sequencia_max_vitorias ?? d.sequenciaMaxVitorias),
    dano_total_causado: paraIntPositivo(d.dano_total_causado ?? d.danoTotalCausado),
    tempo_total_duelo_seg: Number(tempo.toFixed(2))
  };
}

function formatarPrivacidade(userId, linha) {
  if (!linha) return { user_id: userId, ...PRIVACIDADE_PADRAO };
  return {
    user_id: userId,
    tudo_privado: linha.tudoPrivado,
    mostrar_patente_atual: linha.mostrarPatenteAtual,
    mostrar_historico_patentes: linha.mostrarHistoricoPatentes,
    mostrar_ranking_global: linha.mostrarRankingGlobal,
    mostrar_laminacoins: linha.mostrarLaminacoins,
    mostrar_partidas_totais: linha.mostrarPartidasTotais,
    mostrar_partidas_online: linha.mostrarPartidasOnline,
    mostrar_bots_detalhado: linha.mostrarBotsDetalhado,
    mostrar_total_amigos: linha.mostrarTotalAmigos,
    mostrar_metricas_extras: linha.mostrarMetricasExtras,
    ocultar_amigos_dos_amigos: linha.ocultarAmigosDosAmigos
  };
}

function formatarEstatisticas(userId, linha) {
  if (!linha) {
    return { user_id: userId, ...normalizarEstatisticasArena({}) };
  }
  return {
    user_id: userId,
    partidas_totais: linha.partidasTotais,
    vitorias_totais: linha.vitoriasTotais,
    derrotas_totais: linha.derrotasTotais,
    vitorias_online: linha.vitoriasOnline,
    derrotas_online: linha.derrotasOnline,
    bot_facil_vitorias: linha.botFacilVitorias,
    bot_facil_derrotas: linha.botFacilDerrotas,
    bot_medio_vitorias: linha.botMedioVitorias,
    bot_medio_derrotas: linha.botMedioDerrotas,
    bot_dificil_vitorias: linha.botDificilVitorias,
    bot_dificil_derrotas: linha.botDificilDerrotas,
    bot_impossivel_vitorias: linha.botImpossivelVitorias,
    bot_impossivel_derrotas: linha.botImpossivelDerrotas,
    sequencia_atual_vitorias: linha.sequenciaAtualVitorias,
    sequencia_max_vitorias: linha.sequenciaMaxVitorias,
    dano_total_causado: linha.danoTotalCausado,
    tempo_total_duelo_seg: Number(linha.tempoTotalDueloSeg || 0)
  };
}

export async function obterPrivacidade(userId) {
  const idValido = exigirUuid(userId, 'userId');
  const [priv, stats] = await Promise.all([
    prisma.privacidadePerfil.findUnique({ where: { userId: idValido } }),
    prisma.estatisticaArenaJogador.findUnique({ where: { userId: idValido } })
  ]);
  return {
    privacidade: formatarPrivacidade(idValido, priv),
    estatisticas: formatarEstatisticas(idValido, stats)
  };
}

export async function salvarPrivacidade(userId, payload) {
  const idValido = exigirUuid(userId, 'userId');
  const existe = await prisma.perfil.findUnique({ where: { id: idValido }, select: { id: true } });
  if (!existe) throw new ErroApi(404, 'Perfil não encontrado.');
  const p = normalizarPrivacidade(payload);
  const salvo = await prisma.privacidadePerfil.upsert({
    where: { userId: idValido },
    create: {
      userId: idValido,
      tudoPrivado: p.tudo_privado,
      mostrarPatenteAtual: p.mostrar_patente_atual,
      mostrarHistoricoPatentes: p.mostrar_historico_patentes,
      mostrarRankingGlobal: p.mostrar_ranking_global,
      mostrarLaminacoins: p.mostrar_laminacoins,
      mostrarPartidasTotais: p.mostrar_partidas_totais,
      mostrarPartidasOnline: p.mostrar_partidas_online,
      mostrarBotsDetalhado: p.mostrar_bots_detalhado,
      mostrarTotalAmigos: p.mostrar_total_amigos,
      mostrarMetricasExtras: p.mostrar_metricas_extras,
      ocultarAmigosDosAmigos: p.ocultar_amigos_dos_amigos
    },
    update: {
      tudoPrivado: p.tudo_privado,
      mostrarPatenteAtual: p.mostrar_patente_atual,
      mostrarHistoricoPatentes: p.mostrar_historico_patentes,
      mostrarRankingGlobal: p.mostrar_ranking_global,
      mostrarLaminacoins: p.mostrar_laminacoins,
      mostrarPartidasTotais: p.mostrar_partidas_totais,
      mostrarPartidasOnline: p.mostrar_partidas_online,
      mostrarBotsDetalhado: p.mostrar_bots_detalhado,
      mostrarTotalAmigos: p.mostrar_total_amigos,
      mostrarMetricasExtras: p.mostrar_metricas_extras,
      ocultarAmigosDosAmigos: p.ocultar_amigos_dos_amigos
    }
  });
  return formatarPrivacidade(idValido, salvo);
}

export async function salvarEstatisticasArena(userId, payload) {
  const idValido = exigirUuid(userId, 'userId');
  const existe = await prisma.perfil.findUnique({ where: { id: idValido }, select: { id: true } });
  if (!existe) throw new ErroApi(404, 'Perfil não encontrado.');
  const s = normalizarEstatisticasArena(payload);
  const salvo = await prisma.estatisticaArenaJogador.upsert({
    where: { userId: idValido },
    create: {
      userId: idValido,
      partidasTotais: s.partidas_totais,
      vitoriasTotais: s.vitorias_totais,
      derrotasTotais: s.derrotas_totais,
      vitoriasOnline: s.vitorias_online,
      derrotasOnline: s.derrotas_online,
      botFacilVitorias: s.bot_facil_vitorias,
      botFacilDerrotas: s.bot_facil_derrotas,
      botMedioVitorias: s.bot_medio_vitorias,
      botMedioDerrotas: s.bot_medio_derrotas,
      botDificilVitorias: s.bot_dificil_vitorias,
      botDificilDerrotas: s.bot_dificil_derrotas,
      botImpossivelVitorias: s.bot_impossivel_vitorias,
      botImpossivelDerrotas: s.bot_impossivel_derrotas,
      sequenciaAtualVitorias: s.sequencia_atual_vitorias,
      sequenciaMaxVitorias: s.sequencia_max_vitorias,
      danoTotalCausado: s.dano_total_causado,
      tempoTotalDueloSeg: s.tempo_total_duelo_seg
    },
    update: {
      partidasTotais: s.partidas_totais,
      vitoriasTotais: s.vitorias_totais,
      derrotasTotais: s.derrotas_totais,
      vitoriasOnline: s.vitorias_online,
      derrotasOnline: s.derrotas_online,
      botFacilVitorias: s.bot_facil_vitorias,
      botFacilDerrotas: s.bot_facil_derrotas,
      botMedioVitorias: s.bot_medio_vitorias,
      botMedioDerrotas: s.bot_medio_derrotas,
      botDificilVitorias: s.bot_dificil_vitorias,
      botDificilDerrotas: s.bot_dificil_derrotas,
      botImpossivelVitorias: s.bot_impossivel_vitorias,
      botImpossivelDerrotas: s.bot_impossivel_derrotas,
      sequenciaAtualVitorias: s.sequencia_atual_vitorias,
      sequenciaMaxVitorias: s.sequencia_max_vitorias,
      danoTotalCausado: s.dano_total_causado,
      tempoTotalDueloSeg: s.tempo_total_duelo_seg
    }
  });
  return formatarEstatisticas(idValido, salvo);
}

/**
 * Consulta a RPC `public.obter_detalhes_jogador_publico` no PostgreSQL do Supabase.
 * Nunca vaza números privados nem amigos com `ocultar_amigos_dos_amigos = true`.
 */
export async function obterDetalhesJogadorPublico(alvoId, solicitanteId) {
  const alvo = exigirUuid(alvoId, 'alvoId');
  const solicitante = exigirUuid(solicitanteId, 'solicitanteId');
  const rows = await prisma.$queryRaw`
    SELECT public.obter_detalhes_jogador_publico(${alvo}::uuid, ${solicitante}::uuid) AS resultado
  `;
  const res = rows && rows[0] ? rows[0].resultado : null;
  if (!res || res.ok === false) {
    throw new ErroApi(404, (res && res.erro) || 'Jogador não encontrado.');
  }
  return res;
}
