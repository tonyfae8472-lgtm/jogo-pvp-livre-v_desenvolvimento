/**
 * @file backend/src/lib/jwt.js
 * @description Utilitários para assinatura e validação de tokens JWT.
 */

import jwt from 'jsonwebtoken';
import { env } from './env.js';
import { ErroApi } from './erros.js';

/**
 * Gera um token JWT assinado com o segredo configurado no backend.
 * @param {object} payload
 * @param {import('jsonwebtoken').SignOptions} [opcoes]
 * @returns {string}
 */
export function gerarToken(payload, opcoes = {}) {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    ...opcoes
  });
}

/**
 * Valida e decodifica um token JWT, lançando ErroApi(401) se inválido ou expirado.
 * @param {string} token
 * @returns {object}
 */
export function verificarToken(token) {
  try {
    return jwt.verify(String(token || ''), env.jwtSecret);
  } catch {
    throw new ErroApi(401, 'Token JWT inválido ou expirado.', 'JWT_INVALIDO');
  }
}
