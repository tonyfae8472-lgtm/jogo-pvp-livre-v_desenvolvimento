/**
 * @file backend/src/services/suporte-comunitario.service.js
 * @description Serviço isolado para ingestão anônima e consulta da base secundária
 * comunitária (`public.suporte_conhecimento_comunitario`).
 * Garante que NENHUM dado de autor, conta, UID, e-mail, dispositivo ou IP seja gravado.
 */

import {
  AVISO_CONHECIMENTO_COMUNITARIO,
  processarMensagemParaComunidade
} from '../lib/conhecimento-comunitario.js';
import { prisma } from '../lib/prisma.js';

function normalizarTextoBusca(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Executa o funil em 3 etapas sobre o texto puro e grava/incrementa `hash_conteudo`.
 * Ignora deliberadamente qualquer campo extra (userId, uid, ip, email, etc.).
 * @param {{ texto?: string, nomesConhecidos?: string[] }} entrada
 */
export async function ingerirMensagemComunitaria(entrada = {}) {
  const texto = typeof entrada?.texto === 'string' ? entrada.texto : '';
  const nomesConhecidos = Array.isArray(entrada?.nomesConhecidos)
    ? entrada.nomesConhecidos.filter((n) => typeof n === 'string' && n.trim().length >= 3).slice(0, 20)
    : [];

  const analise = processarMensagemParaComunidade(texto, { nomesConhecidos });
  if (!analise.aceito) {
    return {
      aceito: false,
      gravado: false,
      duplicado: false,
      etapaRejeicao: analise.etapaRejeicao,
      motivo: analise.motivo
    };
  }

  const existente = await prisma.suporteConhecimentoComunitario.findUnique({
    where: { hashConteudo: analise.hashConteudo }
  });

  if (existente) {
    const atualizado = await prisma.suporteConhecimentoComunitario.update({
      where: { hashConteudo: analise.hashConteudo },
      data: { confirmacoes: { increment: 1 } }
    });
    return {
      aceito: true,
      gravado: true,
      duplicado: true,
      remocoes: analise.remocoes,
      registro: {
        id: atualizado.id,
        textoRefinado: atualizado.textoRefinado,
        topico: atualizado.topico,
        hashConteudo: atualizado.hashConteudo,
        confirmacoes: atualizado.confirmacoes,
        status: atualizado.status,
        createdAt: atualizado.createdAt,
        updatedAt: atualizado.updatedAt
      }
    };
  }

  const criado = await prisma.suporteConhecimentoComunitario.create({
    data: {
      textoRefinado: analise.textoRefinado,
      topico: analise.topico,
      hashConteudo: analise.hashConteudo,
      confirmacoes: 1,
      status: 'pendente'
    }
  });

  return {
    aceito: true,
    gravado: true,
    duplicado: false,
    remocoes: analise.remocoes,
    registro: {
      id: criado.id,
      textoRefinado: criado.textoRefinado,
      topico: criado.topico,
      hashConteudo: criado.hashConteudo,
      confirmacoes: criado.confirmacoes,
      status: criado.status,
      createdAt: criado.createdAt,
      updatedAt: criado.updatedAt
    }
  };
}

/**
 * Lista EXCLUSIVAMENTE registros comunitários com `status = 'aprovado'`.
 * @param {{ topico?: string, busca?: string, limite?: number|string }} [filtros]
 */
export async function listarConhecimentosComunitariosAprovados(filtros = {}) {
  const topico = String(filtros?.topico || '').trim().toLowerCase() || null;
  const buscaNorm = normalizarTextoBusca(filtros?.busca || '');
  const lim = Math.min(100, Math.max(1, parseInt(String(filtros?.limite ?? 50), 10) || 50));

  const where = {
    status: 'aprovado',
    ...(topico ? { topico } : {})
  };

  const registros = await prisma.suporteConhecimentoComunitario.findMany({
    where,
    orderBy: [
      { confirmacoes: 'desc' },
      { updatedAt: 'desc' }
    ],
    take: buscaNorm ? 100 : lim,
    select: {
      id: true,
      textoRefinado: true,
      topico: true,
      confirmacoes: true,
      status: true,
      createdAt: true,
      updatedAt: true
    }
  });

  const filtrados = buscaNorm
    ? registros.filter((item) => normalizarTextoBusca(item.textoRefinado).includes(buscaNorm)).slice(0, lim)
    : registros;

  return {
    total: filtrados.length,
    avisoObrigatorio: AVISO_CONHECIMENTO_COMUNITARIO,
    itens: filtrados
  };
}
