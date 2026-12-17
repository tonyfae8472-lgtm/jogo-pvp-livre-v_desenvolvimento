/**
 * @file backend/controllers/punicoes.controller.js
 * @description Controller de verificação de punições ativas no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import { extrairBearerToken } from '../lib/validacao.js';
import * as punicoesService from '../services/punicoes.service.js';

export const verificar = asyncHandler(async (req, res) => {
  const ipCliente = req.body?.ip || req.ip || '';
  const resultado = await punicoesService.verificarPunicao(
    {
      ip: ipCliente,
      deviceId: req.body?.deviceId || ''
    },
    extrairBearerToken(req)
  );
  res.status(200).json(resultado);
});
