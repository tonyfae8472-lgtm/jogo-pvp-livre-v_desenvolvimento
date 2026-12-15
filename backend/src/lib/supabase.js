/**
 * @file backend/lib/supabase.js
 * @description Cliente Supabase oficial (@supabase/supabase-js) para o backend Express.
 */

import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { ErroApi } from './erros.js';

const CHAVE_PADRAO = env.supabaseServiceRoleKey || env.supabaseAnonKey;
const MODO_CLIENTE = env.supabaseServiceRoleKey
  ? 'service_role'
  : (env.supabaseAnonKey ? 'anon' : 'desconectado');

const OPCOES_AUTH = {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
};

export const supabase = (env.supabaseUrl && CHAVE_PADRAO)
  ? createClient(env.supabaseUrl, CHAVE_PADRAO, OPCOES_AUTH)
  : null;

/**
 * Informa se o cliente Supabase está configurado no servidor.
 * @returns {{configurado: boolean, modo: string, url: string|null}}
 */
export function statusSupabase() {
  return {
    configurado: Boolean(supabase),
    modo: MODO_CLIENTE,
    url: env.supabaseUrl || null
  };
}

/**
 * Retorna um cliente Supabase pronto para consulta.
 * Quando o cliente envia um access token (Bearer JWT), cria um cliente com o contexto
 * do usuário autenticado para respeitar as políticas RLS do Postgres.
 * @param {string|null} [accessToken]
 */
export function obterClienteSupabase(accessToken = null) {
  if (!env.supabaseUrl || (!CHAVE_PADRAO && !env.supabaseAnonKey)) {
    throw new ErroApi(
      503,
      'Supabase não configurado no servidor. Defina SUPABASE_URL e SUPABASE_ANON_KEY no .env.'
    );
  }

  if (accessToken && env.supabaseAnonKey) {
    return createClient(env.supabaseUrl, env.supabaseAnonKey, {
      ...OPCOES_AUTH,
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    });
  }

  return supabase;
}

/**
 * Executa uma consulta leve para verificar conectividade real com o Supabase.
 * @returns {Promise<{conectado: boolean, erro?: string}>}
 */
export async function testarConexaoSupabase() {
  if (!supabase) {
    return { conectado: false, erro: 'Variáveis SUPABASE_URL/SUPABASE_ANON_KEY não configuradas.' };
  }

  try {
    const { error } = await supabase
      .from('recompensas_ranking')
      .select('posicao')
      .limit(1);

    if (error) {
      return { conectado: false, erro: error.message };
    }
    return { conectado: true };
  } catch (err) {
    return { conectado: false, erro: err instanceof Error ? err.message : String(err) };
  }
}
