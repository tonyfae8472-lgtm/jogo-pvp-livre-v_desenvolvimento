/**
 * @file backend/src/controllers/config.controller.js
 * @description Controller HTTP para entregar configurações dinâmicas do cliente armazenadas no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import * as configService from '../services/config.service.js';

export const obterCliente = asyncHandler(async (_req, res) => {
  const configuracao = await configService.obterConfigCliente();
  res.status(200).json(configuracao);
});
