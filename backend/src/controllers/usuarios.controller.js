/**
 * @file backend/controllers/usuarios.controller.js
 * @description Controller dos usuários e inventário local (database/usuarios.json).
 */

import { asyncHandler, ErroApi } from '../lib/erros.js';
import { normalizarNome } from '../lib/validacao.js';
import * as usuariosService from '../services/usuarios.service.js';

function exigirProprietario(req, nomeAlvo) {
  const nomeToken = normalizarNome(req.usuarioAuth?.nome).toLowerCase();
  const alvoLimpo = normalizarNome(nomeAlvo).toLowerCase();
  if (!nomeToken || !alvoLimpo || nomeToken !== alvoLimpo) {
    throw new ErroApi(403, 'Sem permissão para alterar dados de outro jogador.', 'PROIBIDO');
  }
}

export const listar = asyncHandler(async (_req, res) => {
  const usuarios = await usuariosService.listar();
  res.status(200).json({ usuarios });
});

export const buscarPorNome = asyncHandler(async (req, res) => {
  const usuario = await usuariosService.buscarPorNome(req.params.nome);
  res.status(200).json({ usuario });
});

export const registrar = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.body?.nome);
  const resultado = await usuariosService.registrar({
    nome: req.body?.nome,
    skin: req.body?.skin
  });
  res.status(resultado.criado ? 201 : 200).json(resultado);
});

export const adquirirItem = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.nome);
  const usuario = await usuariosService.adquirirItem(req.params.nome, {
    tipo: req.body?.tipo,
    itemId: req.body?.itemId,
    equipar: req.body?.equipar,
    cobrarMoedas: req.body?.cobrarMoedas
  });
  res.status(200).json({ usuario });
});

export const equiparItem = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.nome);
  const usuario = await usuariosService.equiparItem(req.params.nome, {
    tipo: req.body?.tipo,
    itemId: req.body?.itemId
  });
  res.status(200).json({ usuario });
});

export const registrarPartida = asyncHandler(async (req, res) => {
  exigirProprietario(req, req.params.nome);
  const usuario = await usuariosService.registrarPartida(req.params.nome, {
    venceu: req.body?.venceu
  });
  res.status(200).json({ usuario });
});
