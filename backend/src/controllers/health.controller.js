/**
 * @file backend/src/controllers/health.controller.js
 * @description Controller de saúde da API e status de conexão com o Supabase e Prisma.
 */

import { asyncHandler } from '../lib/erros.js';
import { testarConexaoPrisma } from '../lib/prisma.js';
import { statusSupabase, testarConexaoSupabase } from '../lib/supabase.js';

export const obterSaude = asyncHandler(async (req, res) => {
  const verificarBanco = req.query.db === 'true' || req.query.db === '1';
  const resposta = {
    ok: true,
    servico: 'pvp-livre-api',
    timestamp: new Date().toISOString(),
    supabase: statusSupabase()
  };

  if (verificarBanco) {
    const [conexaoSupabase, conexaoPrisma] = await Promise.all([
      testarConexaoSupabase(),
      testarConexaoPrisma()
    ]);
    resposta.supabase.conexao = conexaoSupabase;
    resposta.prisma = { conexao: conexaoPrisma };
  }

  res.status(200).json(resposta);
});
