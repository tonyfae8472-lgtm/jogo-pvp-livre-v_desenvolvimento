/**
 * @file backend/services/amizades.service.js
 * @description Serviço de solicitações e lista de amizades no Supabase.
 */

import { ErroApi, mapearErroSupabase } from '../lib/erros.js';
import { obterClienteSupabase } from '../lib/supabase.js';
import { exigirIdentificador, exigirUuid } from '../lib/validacao.js';
import { buscarPerfilPorIdentificador } from './perfis.service.js';

/**
 * Lista amizades aceitas, pedidos recebidos e pedidos enviados para um usuário.
 * @param {string} userId
 * @param {string|null} [token]
 */
export async function listarAmizades(userId, token = null) {
  const eu = exigirUuid(userId, 'ID do usuário');
  const sb = obterClienteSupabase(token);

  const { data, error } = await sb
    .from('amizades')
    .select('id, solicitante, destinatario, status, criado_em')
    .or(`solicitante.eq.${eu},destinatario.eq.${eu}`);

  if (error) throw mapearErroSupabase(error, 'Erro ao listar amizades.');

  const relacoes = data || [];
  const outrosIds = [...new Set(
    relacoes.map(a => (a.solicitante === eu ? a.destinatario : a.solicitante))
  )];

  const perfisPorId = {};
  if (outrosIds.length) {
    const { data: perfis, error: erroPerfis } = await sb
      .from('perfis')
      .select('id, identificador, nome, avatar_url, pontuacao')
      .in('id', outrosIds);

    if (erroPerfis) throw mapearErroSupabase(erroPerfis, 'Erro ao buscar perfis dos amigos.');
    for (const p of (perfis || [])) {
      perfisPorId[p.id] = p;
    }
  }

  const saida = { amigos: [], recebidos: [], enviados: [] };
  for (const rel of relacoes) {
    const outroId = rel.solicitante === eu ? rel.destinatario : rel.solicitante;
    const outro = perfisPorId[outroId];
    if (!outro) continue;

    const item = { amizadeId: rel.id, ...outro };
    if (rel.status === 'aceita') saida.amigos.push(item);
    else if (rel.destinatario === eu) saida.recebidos.push(item);
    else saida.enviados.push(item);
  }

  saida.amigos.sort((a, b) => (b.pontuacao || 0) - (a.pontuacao || 0));
  return saida;
}

/**
 * Envia pedido de amizade pelo @identificador do destinatário.
 * @param {{solicitanteId: string, identificador: string}} dados
 * @param {string|null} [token]
 */
export async function solicitarAmizade({ solicitanteId, identificador }, token = null) {
  const eu = exigirUuid(solicitanteId, 'ID do solicitante');
  const idLimpo = exigirIdentificador(identificador);
  const destinatario = await buscarPerfilPorIdentificador(idLimpo, token);

  if (destinatario.id === eu) {
    throw new ErroApi(400, 'Você não pode adicionar a si mesmo.');
  }

  const sb = obterClienteSupabase(token);
  const { data, error } = await sb
    .from('amizades')
    .insert({ solicitante: eu, destinatario: destinatario.id, status: 'pendente' })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ErroApi(409, 'Já existe uma amizade ou pedido pendente com este jogador.');
    }
    throw mapearErroSupabase(error, 'Erro ao enviar pedido de amizade.');
  }

  return { amizade: data, destinatario };
}

/**
 * Aceita ou recusa/remove um pedido de amizade.
 * @param {string} idAmizade
 * @param {boolean} aceitar
 * @param {string|null} [token]
 */
export async function responderAmizade(idAmizade, aceitar, token = null) {
  const id = exigirUuid(idAmizade, 'ID da amizade');
  const sb = obterClienteSupabase(token);

  if (aceitar) {
    const { data, error } = await sb
      .from('amizades')
      .update({ status: 'aceita' })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw mapearErroSupabase(error, 'Erro ao aceitar pedido de amizade.');
    if (!data) throw new ErroApi(404, 'Pedido de amizade não encontrado.');
    return { aceito: true, amizade: data };
  }

  const { error } = await sb.from('amizades').delete().eq('id', id);
  if (error) throw mapearErroSupabase(error, 'Erro ao recusar pedido de amizade.');
  return { aceito: false };
}

/**
 * Remove uma amizade ou cancela um pedido pendente.
 * @param {string} idAmizade
 * @param {string|null} [token]
 */
export async function removerAmizade(idAmizade, token = null) {
  const id = exigirUuid(idAmizade, 'ID da amizade');
  const sb = obterClienteSupabase(token);

  const { error } = await sb.from('amizades').delete().eq('id', id);
  if (error) throw mapearErroSupabase(error, 'Erro ao remover amizade.');
  return { removida: true };
}
