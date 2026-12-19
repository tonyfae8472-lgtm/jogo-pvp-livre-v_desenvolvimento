/**
 * @file backend/src/controllers/maestria-patentes.controller.js
 * @description Controller HTTP isolado para Patentes de Maestria Individual (`maestria_patentes`).
 */

import { asyncHandler, ErroApi } from '../lib/erros.js';
import * as maestriaPatentesService from '../services/maestria-patentes.service.js';

function exigirProprietario(req, userIdAlvo) {
  const sub = String(req.usuarioAuth?.sub || '').trim();
  const perfilId = String(req.usuarioAuth?.perfilId || '').trim();
  const alvo = String(userIdAlvo || '').trim();
  if (!alvo || (sub !== alvo && perfilId !== alvo)) {
    throw new ErroApi(403, 'Sem permissão para acessar ou alterar a maestria de outro jogador.', 'PROIBIDO');
  }
}

export const listarEscada = asyncHandler(async (_req, res) => {
  res.status(200).json(maestriaPatentesService.obterEscada());
});

export const buscarPorUsuario = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const dados = await maestriaPatentesService.obterPorUsuario(req.params.userId);
  res.status(200).json(dados);
});

export const listarHistoricoMensal = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const historico = await maestriaPatentesService.listarHistoricoMensal(req.params.userId);
  res.status(200).json({ user_id: req.params.userId, historico_mensal: historico });
});

export const salvarProgresso = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const dados = await maestriaPatentesService.salvarProgresso(req.params.userId, req.body || {});
  res.status(200).json(dados);
});
