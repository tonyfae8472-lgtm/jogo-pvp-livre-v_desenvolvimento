/**
 * @file backend/src/middlewares/moderacao.middleware.js
 * @description Middleware Express desacoplado para moderação de entrada e saída do suporte IA.
 */

import { moderarEntrada, moderarSaida } from '../lib/moderacao.js';

/**
 * Pré-processamento da mensagem e pós-processamento da resposta em /api/suporte/consumir.
 */
export function moderarEntradaSuporte(req, res, next) {
  const pergunta = req.body?.pergunta;
  if (typeof pergunta === 'string' && pergunta.trim()) {
    const analiseEntrada = moderarEntrada(pergunta, {
      origem: 'api_suporte_consumir',
      direcao: 'entrada'
    });

    if (!analiseEntrada.permitido) {
      return res.status(400).json({
        permitido: false,
        bloqueadoPorModeracao: true,
        motivo: 'MODERACAO_BLOQUEADA',
        categoria: analiseEntrada.categoria,
        codigoRegra: analiseEntrada.codigoRegra,
        mensagem: analiseEntrada.respostaPadrao
      });
    }
  }

  const resposta = req.body?.resposta;
  if (typeof resposta === 'string' && resposta.trim()) {
    const analiseSaida = moderarSaida(resposta, {
      origem: 'api_suporte_consumir'
    });
    if (!analiseSaida.permitido) {
      req.body.resposta = analiseSaida.textoSeguro;
      req.moderacaoSaida = analiseSaida;
    }
  }

  return next();
}
