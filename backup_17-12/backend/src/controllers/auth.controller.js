/**
 * @file backend/src/controllers/auth.controller.js
 * @description Controller de autenticação (registro, login e perfil autenticado via JWT).
 */

import { asyncHandler } from '../lib/erros.js';
import * as authService from '../services/auth.service.js';

export const registrar = asyncHandler(async (req, res) => {
  const resultado = await authService.registrarConta({
    nome: req.body?.nome,
    email: req.body?.email,
    senha: req.body?.senha,
    skin: req.body?.skin
  });
  res.status(201).json(resultado);
});

export const login = asyncHandler(async (req, res) => {
  const resultado = await authService.autenticarConta({
    email: req.body?.email,
    senha: req.body?.senha
  });
  res.status(200).json(resultado);
});

export const me = asyncHandler(async (req, res) => {
  const usuario = await authService.obterPerfilAutenticado(req.usuarioAuth);
  res.status(200).json({ usuario });
});

export const sincronizarFirebase = asyncHandler(async (req, res) => {
  const resultado = await authService.sincronizarUsuarioFirebase({
    uid: req.body?.uid,
    email: req.body?.email,
    nome: req.body?.nome,
    fotoUrl: req.body?.fotoUrl,
    provedor: req.body?.provedor,
    identificador: req.body?.identificador,
    supabaseId: req.body?.supabaseId,
    skin: req.body?.skin
  });
  res.status(200).json(resultado);
});
