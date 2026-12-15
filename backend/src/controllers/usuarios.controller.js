/**
 * @file backend/controllers/usuarios.controller.js
 * @description Controller dos usuários e inventário local (database/usuarios.json).
 */

import { asyncHandler } from '../lib/erros.js';
import * as usuariosService from '../services/usuarios.service.js';

export const listar = asyncHandler(async (_req, res) => {
  const usuarios = await usuariosService.listar();
  res.status(200).json({ usuarios });
});

export const buscarPorNome = asyncHandler(async (req, res) => {
  const usuario = await usuariosService.buscarPorNome(req.params.nome);
  res.status(200).json({ usuario });
});

export const registrar = asyncHandler(async (req, res) => {
  const resultado = await usuariosService.registrar({
    nome: req.body?.nome,
    skin: req.body?.skin
  });
  res.status(resultado.criado ? 201 : 200).json(resultado);
});

export const adquirirItem = asyncHandler(async (req, res) => {
  const usuario = await usuariosService.adquirirItem(req.params.nome, {
    tipo: req.body?.tipo,
    itemId: req.body?.itemId,
    equipar: req.body?.equipar,
    cobrarMoedas: req.body?.cobrarMoedas
  });
  res.status(200).json({ usuario });
});

export const equiparItem = asyncHandler(async (req, res) => {
  const usuario = await usuariosService.equiparItem(req.params.nome, {
    tipo: req.body?.tipo,
    itemId: req.body?.itemId
  });
  res.status(200).json({ usuario });
});

export const registrarPartida = asyncHandler(async (req, res) => {
  const usuario = await usuariosService.registrarPartida(req.params.nome, {
    venceu: req.body?.venceu
  });
  res.status(200).json({ usuario });
});
