/**
 * @file backend/src/controllers/online.controller.js
 * @description Controller HTTP para matchmaking global, desafios abertos no ranking
 * e envio voluntário de replays para tutorial do suporte.
 */

import { asyncHandler, ErroApi } from '../lib/erros.js';
import * as onlineService from '../services/online.service.js';

export const entrarMatchmaking = asyncHandler(async (req, res) => {
  const { chaveJogador, nome, skin } = req.body || {};
  const resultado = await onlineService.entrarFilaMatchmaking({ chaveJogador, nome, skin });
  res.status(200).json(resultado);
});

export const consultarMatchmaking = asyncHandler(async (req, res) => {
  const { ticketId } = req.params;
  const chaveJogador = req.query.chaveJogador || req.body?.chaveJogador;
  const resultado = await onlineService.consultarFilaMatchmaking(ticketId, chaveJogador);
  res.status(200).json(resultado);
});

export const sairMatchmaking = asyncHandler(async (req, res) => {
  const { ticketId } = req.params;
  const chaveJogador = req.query.chaveJogador || req.body?.chaveJogador;
  const resultado = await onlineService.sairFilaMatchmaking(ticketId, chaveJogador);
  res.status(200).json(resultado);
});

export const listarDesafiosRanking = asyncHandler(async (_req, res) => {
  const desafios = await onlineService.listarDesafiosRanking();
  res.status(200).json({ desafios });
});

export const publicarDesafioRanking = asyncHandler(async (req, res) => {
  const userId = req.usuarioAuth?.sub || req.body?.userId;
  if (!userId) {
    throw new ErroApi(401, 'Autenticação necessária para lançar desafio no ranking.', 'AUTH_OBRIGATORIA');
  }
  const { nome, identificador, salaCodigo } = req.body || {};
  const desafio = await onlineService.publicarDesafioRanking(userId, { nome, identificador, salaCodigo });
  res.status(200).json({ desafio });
});

export const cancelarDesafioRanking = asyncHandler(async (req, res) => {
  const userId = req.usuarioAuth?.sub || req.query?.userId || req.body?.userId;
  if (!userId) {
    throw new ErroApi(401, 'Autenticação necessária para cancelar desafio no ranking.', 'AUTH_OBRIGATORIA');
  }
  const resultado = await onlineService.cancelarDesafioRanking(userId);
  res.status(200).json(resultado);
});

export const enviarReplayTutorial = asyncHandler(async (req, res) => {
  const salvo = await onlineService.salvarReplayTutorialVoluntario(req.body || {});
  res.status(201).json(salvo);
});
