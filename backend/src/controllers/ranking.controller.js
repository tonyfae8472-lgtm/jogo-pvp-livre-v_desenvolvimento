/**
 * @file backend/controllers/ranking.controller.js
 * @description Controller de ranking global e recompensas no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import { extrairBearerToken } from '../lib/validacao.js';
import * as rankingService from '../services/ranking.service.js';

export const obterRanking = asyncHandler(async (req, res) => {
  const dados = await rankingService.obterRanking(req.query.limite, extrairBearerToken(req));
  res.status(200).json(dados);
});

export const obterRecompensas = asyncHandler(async (req, res) => {
  const recompensas = await rankingService.obterRecompensasRanking(extrairBearerToken(req));
  res.status(200).json({ recompensas });
});
