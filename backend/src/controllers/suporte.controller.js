/**
 * @file backend/src/controllers/suporte.controller.js
 * @description Controller HTTP para consulta, moderação e consumo de cotas de tokens da IA de suporte 24h.
 */

import { asyncHandler, ErroApi } from '../lib/erros.js';
import {
  moderarEntrada,
  moderarSaida,
  obterLogsModeracao,
  obterMetricasModeracao
} from '../lib/moderacao.js';
import * as suporteService from '../services/suporte.service.js';
import * as suporteComunitarioService from '../services/suporte-comunitario.service.js';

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
  res.status(resultado.permitido ? 200 : 429).json({
    ...resultado,
    ...(req.moderacaoSaida ? { respostaModerada: true, textoSeguro: req.body.resposta } : {})
  });
});

export const verificarModeracao = asyncHandler(async (req, res) => {
  const tipo = String(req.body?.tipo || 'entrada').toLowerCase();

  if (tipo === 'saida') {
    const resSaida = moderarSaida(req.body?.texto ?? req.body?.resposta ?? '', {
      origem: 'api_moderar_saida'
    });
    return res.status(200).json(resSaida);
  }

  if (tipo !== 'entrada') {
    throw new ErroApi(400, 'Tipo de moderação inválido. Use "entrada" ou "saida".');
  }

  const resEntrada = moderarEntrada(req.body?.texto ?? req.body?.pergunta ?? '', {
    origem: 'api_moderar_entrada'
  });
  return res.status(200).json(resEntrada);
});

export const obterMetricas = asyncHandler(async (_req, res) => {
  res.status(200).json({
    metricas: obterMetricasModeracao(),
    logsRecentes: obterLogsModeracao(25)
  });
});

/**
 * Ingestão anônima de mensagens do chat para a base secundária comunitária.
 * Extrai APENAS `texto` e `nomesConhecidos` — jamais repassa IP, UID, userId ou headers.
 */
export const ingerirComunitario = asyncHandler(async (req, res) => {
  const resultado = await suporteComunitarioService.ingerirMensagemComunitaria({
    texto: req.body?.texto,
    nomesConhecidos: req.body?.nomesConhecidos
  });
  if (!resultado.aceito) {
    return res.status(202).json(resultado);
  }
  return res.status(resultado.duplicado ? 200 : 201).json(resultado);
});

/**
 * Consulta pública com rate limit apenas de registros comunitários com `status = 'aprovado'`.
 */
export const listarComunitarioAprovado = asyncHandler(async (req, res) => {
  const dados = await suporteComunitarioService.listarConhecimentosComunitariosAprovados({
    topico: req.query?.topico,
    busca: req.query?.busca,
    limite: req.query?.limite
  });
  return res.status(200).json(dados);
});
