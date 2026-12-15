/**
 * @file backend/controllers/perfis.controller.js
 * @description Controller dos perfis de jogadores no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import { extrairBearerToken } from '../lib/validacao.js';
import * as perfisService from '../services/perfis.service.js';

export const verificarIdentificador = asyncHandler(async (req, res) => {
  const resultado = await perfisService.verificarDisponibilidadeIdentificador(req.params.identificador);
  res.status(200).json(resultado);
});

export const buscarPorIdentificador = asyncHandler(async (req, res) => {
  const perfil = await perfisService.buscarPerfilPorIdentificador(
    req.params.identificador,
    extrairBearerToken(req)
  );
  res.status(200).json({ perfil });
});

export const buscarPorId = asyncHandler(async (req, res) => {
  const perfil = await perfisService.buscarPerfilPorId(req.params.id, extrairBearerToken(req));
  res.status(200).json({ perfil });
});

export const criar = asyncHandler(async (req, res) => {
  const perfil = await perfisService.criarPerfil(
    {
      id: req.body?.id,
      identificador: req.body?.identificador,
      nome: req.body?.nome,
      firebaseUid: req.body?.firebaseUid
    },
    extrairBearerToken(req)
  );
  res.status(201).json({ perfil });
});

export const atualizarProgresso = asyncHandler(async (req, res) => {
  const perfil = await perfisService.atualizarProgresso(
    req.params.id,
    req.body,
    extrairBearerToken(req)
  );
  res.status(200).json({ perfil });
});

export const definirIdade = asyncHandler(async (req, res) => {
  const perfil = await perfisService.definirIdade(
    req.params.id,
    req.body?.idade,
    extrairBearerToken(req)
  );
  res.status(200).json({ perfil });
});

export const registrarVitoria = asyncHandler(async (req, res) => {
  const perfil = await perfisService.registrarVitoria(
    req.params.id,
    req.body?.modo,
    extrairBearerToken(req)
  );
  res.status(200).json({ perfil });
});
