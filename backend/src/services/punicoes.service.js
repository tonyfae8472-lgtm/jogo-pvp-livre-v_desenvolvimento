/**
 * @file backend/services/punicoes.service.js
 * @description Serviço de verificação de punições via RPC verificar_punicao no Supabase.
 */

import { mapearErroSupabase } from '../lib/erros.js';
import { obterClienteSupabase } from '../lib/supabase.js';

/**
 * Verifica se há punição ativa para o usuário autenticado, IP ou device_id.
 * @param {{ip?: string, deviceId?: string}} dados
 * @param {string|null} [token]
 */
export async function verificarPunicao({ ip = '', deviceId = '' }, token = null) {
  const sb = obterClienteSupabase(token);
  const { data, error } = await sb.rpc('verificar_punicao', {
    p_ip: String(ip || ''),
    p_device: String(deviceId || '')
  });

  if (error) throw mapearErroSupabase(error, 'Erro ao verificar punições.');

  const registro = Array.isArray(data) ? data[0] : null;
  if (!registro) {
    return { bloqueado: false };
  }

  return {
    bloqueado: true,
    tipo: registro.tipo,
    motivo: registro.motivo,
    expiraEm: registro.expira_em || null,
    permanente: !registro.expira_em
  };
}
