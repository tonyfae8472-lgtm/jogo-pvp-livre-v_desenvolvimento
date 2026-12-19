/**
 * @file backend/src/middlewares/rateLimit.middleware.js
 * @description Middlewares de limitação de taxa (express-rate-limit) para a API.
 */

import { rateLimit } from 'express-rate-limit';
import { env } from '../lib/env.js';

export const limitadorGeral = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Muitas requisições deste IP. Tente novamente em instantes.',
    codigo: 'RATE_LIMIT'
  }
});

export const limitadorAuth = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Muitas tentativas de autenticação. Aguarde antes de tentar novamente.',
    codigo: 'AUTH_RATE_LIMIT'
  }
});

export const limitadorComunitario = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: Math.max(30, Math.min(120, env.rateLimitMax)),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Limite de envios comunitários atingido. Tente novamente em instantes.',
    codigo: 'COMUNITARIO_RATE_LIMIT'
  }
});
