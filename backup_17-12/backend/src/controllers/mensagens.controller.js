/**
 * @file backend/controllers/mensagens.controller.js
 * @description Controller de mensagens de chat entre amigos no Supabase.
 */

import { asyncHandler } from '../lib/erros.js';
import { extrairBearerToken } from '../lib/validacao.js';
import * as mensagensService from '../services/mensagens.service.js';

export const listarConversa = asyncHandler(async (req, res) => {
  const mensagens = await mensagensService.listarConversa(
    req.params.userId,
    req.params.amigoId,
    req.query.limite,
    extrairBearerToken(req)
  );
  res.status(200).json({ mensagens });
});

export const enviar = asyncHandler(async (req, res) => {
  const mensagem = await mensagensService.enviarMensagem(
    {
      de: req.body?.de,
      para: req.body?.para,
      tipo: req.body?.tipo,
      conteudo: req.body?.conteudo
    },
    extrairBearerToken(req)
  );
  res.status(201).json({ mensagem });
});
