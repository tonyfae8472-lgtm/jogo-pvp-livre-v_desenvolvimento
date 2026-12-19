/**
 * @file backend/src/controllers/privacidade.controller.js
 * @description Controller HTTP para privacidade de perfil, estatísticas de arena e inspeção segura.
 */

import { asyncHandler, ErroApi } from '../lib/erros.js';
import * as privacidadeService from '../services/privacidade.service.js';

function exigirProprietario(req, userIdAlvo) {
  const sub = String(req.usuarioAuth?.sub || '').trim();
  const perfilId = String(req.usuarioAuth?.perfilId || '').trim();
  const alvo = String(userIdAlvo || '').trim();
  if (!alvo || (sub !== alvo && perfilId !== alvo)) {
    throw new ErroApi(403, 'Sem permissão para acessar ou alterar dados privados de outro jogador.', 'PROIBIDO');
  }
}

export const buscarPorUsuario = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const dados = await privacidadeService.obterPrivacidade(req.params.userId);
  res.status(200).json(dados);
});

export const salvarPrivacidade = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const dados = await privacidadeService.salvarPrivacidade(req.params.userId, req.body || {});
  res.status(200).json(dados);
});

export const salvarEstatisticas = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.userId);
  const dados = await privacidadeService.salvarEstatisticasArena(req.params.userId, req.body || {});
  res.status(200).json(dados);
});

export const obterDetalhesPublico = asyncHandler(async (req, res) => {
  const solicitanteId = String(req.usuarioAuth?.perfilId || req.usuarioAuth?.sub || '').trim();
  if (!solicitanteId) {
    throw new ErroApi(401, 'Usuário autenticado inválido.', 'AUTH_OBRIGATORIA');
  }
  const dados = await privacidadeService.obterDetalhesJogadorPublico(req.params.alvoId, solicitanteId);
  res.status(200).json(dados);
});
