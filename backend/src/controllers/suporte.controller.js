/**
 * @file backend/src/controllers/suporte.controller.js
 * @description Controller HTTP para consulta e consumo de cotas de tokens da IA de suporte 24h.
 */

import { asyncHandler } from '../lib/erros.js';
import * as suporteService from '../services/suporte.service.js';

function extrairIp(req) {
  const encaminhado = req.headers?.['x-forwarded-for'];
  if (typeof encaminhado === 'string' && encaminhado.trim()) {
    return encaminhado.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

export const obterCota = asyncHandler(async (req, res) => {
  const cota = await suporteService.consultarCota({
    firebaseUid: req.query?.firebaseUid || req.headers?.['x-firebase-uid'],
    userId: req.query?.userId || req.headers?.['x-user-id'],
    deviceId: req.query?.deviceId || req.headers?.['x-device-id'],
    ip: extrairIp(req)
  });
  res.status(200).json(cota);
});

export const consumir = asyncHandler(async (req, res) => {
  const resultado = await suporteService.consumirCota({
    pergunta: req.body?.pergunta,
    resposta: req.body?.resposta,
    firebaseUid: req.body?.firebaseUid || req.headers?.['x-firebase-uid'],
    userId: req.body?.userId || req.headers?.['x-user-id'],
    deviceId: req.body?.deviceId || req.headers?.['x-device-id'],
    ip: extrairIp(req)
  });
  res.status(resultado.permitido ? 200 : 429).json(resultado);
});
