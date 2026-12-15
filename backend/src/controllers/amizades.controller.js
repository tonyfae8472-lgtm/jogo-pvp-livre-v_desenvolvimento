/**
 * @file backend/controllers/amizades.controller.js
 * @description Controller de amizades e solicitações no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import { extrairBearerToken } from '../lib/validacao.js';
import * as amizadesService from '../services/amizades.service.js';

export const listar = asyncHandler(async (req, res) => {
  const dados = await amizadesService.listarAmizades(req.params.userId, extrairBearerToken(req));
  res.status(200).json(dados);
});

export const solicitar = asyncHandler(async (req, res) => {
  const resultado = await amizadesService.solicitarAmizade(
    {
      solicitanteId: req.body?.solicitanteId,
      identificador: req.body?.identificador
    },
    extrairBearerToken(req)
  );
  res.status(201).json(resultado);
});

export const responder = asyncHandler(async (req, res) => {
  const resultado = await amizadesService.responderAmizade(
    req.params.id,
    Boolean(req.body?.aceitar),
    extrairBearerToken(req)
  );
  res.status(200).json(resultado);
});

export const remover = asyncHandler(async (req, res) => {
  const resultado = await amizadesService.removerAmizade(req.params.id, extrairBearerToken(req));
  res.status(200).json(resultado);
});
