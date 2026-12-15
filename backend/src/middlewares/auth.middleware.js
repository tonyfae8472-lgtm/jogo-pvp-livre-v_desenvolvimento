/**
 * @file backend/src/middlewares/auth.middleware.js
 * @description Middlewares Express para autenticação via Bearer JWT.
 */

import { ErroApi } from '../lib/erros.js';
import { verificarToken } from '../lib/jwt.js';
import { extrairBearerToken } from '../lib/validacao.js';

/**
 * Exige um JWT válido no cabeçalho Authorization: Bearer <token>.
 */
export function exigirAuth(req, _res, next) {
  const token = extrairBearerToken(req);
  if (!token) {
    next(new ErroApi(401, 'Token de autenticação não fornecido.', 'AUTH_OBRIGATORIA'));
    return;
  }

  try {
    req.usuarioAuth = verificarToken(token);
    next();
  } catch (erro) {
    next(erro);
  }
}

/**
 * Anexa req.usuarioAuth quando houver um Bearer JWT válido, sem bloquear requisições anônimas.
 */
export function authOpcional(req, _res, next) {
  const token = extrairBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    req.usuarioAuth = verificarToken(token);
  } catch {
    req.usuarioAuth = null;
  }
  next();
}
