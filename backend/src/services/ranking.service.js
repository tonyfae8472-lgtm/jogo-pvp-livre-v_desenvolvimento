/**
 * @file backend/services/ranking.service.js
 * @description Serviço de ranking global e recompensas conectado ao Supabase.
 */

import { mapearErroSupabase } from '../lib/erros.js';
import { obterClienteSupabase } from '../lib/supabase.js';

/**
 * Retorna o ranking global ordenado por pontuação e as recompensas do Top 3.
 * @param {number} [limite]
 * @param {string|null} [token]
 */
export async function obterRanking(limite = 50, token = null) {
  const lim = Math.min(100, Math.max(1, parseInt(String(limite), 10) || 50));
  const sb = obterClienteSupabase(token);

  const { data, error } = await sb
    .from('perfis')
    .select('id, identificador, nome, avatar_url, pontuacao, moedas, vitorias_multiplayer, missoes_concluidas')
    .order('pontuacao', { ascending: false })
    .order('criado_em', { ascending: true })
    .limit(lim);

  if (error) throw mapearErroSupabase(error, 'Erro ao carregar ranking.');

  const lista = (data || []).map((perfil, indice) => ({
    ...perfil,
    posicao: indice + 1
  }));

  const recompensas = await obterRecompensasRanking(token);

  return {
    lista,
    top3: lista.slice(0, 3),
    recompensas
  };
}

/**
 * Consulta a tabela public.recompensas_ranking e devolve um mapa { posicao: moedas }.
 * @param {string|null} [token]
 */
export async function obterRecompensasRanking(token = null) {
  const sb = obterClienteSupabase(token);
  const { data, error } = await sb
    .from('recompensas_ranking')
    .select('posicao, moedas')
    .order('posicao', { ascending: true });

  if (error) throw mapearErroSupabase(error, 'Erro ao carregar recompensas do ranking.');

  const mapa = {};
  for (const item of (data || [])) {
    mapa[item.posicao] = item.moedas;
  }
  return mapa;
}
