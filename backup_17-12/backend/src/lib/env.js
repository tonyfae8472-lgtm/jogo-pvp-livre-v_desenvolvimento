/**
 * @file backend/src/lib/env.js
 * @description Carregamento e centralização das variáveis de ambiente de backend/.env.
 */

import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CAMINHO_ENV = resolve(__dirname, '../../.env');

dotenv.config({ path: CAMINHO_ENV });

export const env = {
  port: Number(process.env.PORT) || 3000,
  corsOrigin: (process.env.CORS_ORIGIN || '*').trim(),
  jwtSecret: (process.env.JWT_SECRET || 'pvp-livre-dev-jwt-secret-local').trim(),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 120,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  databaseUrl: (process.env.DATABASE_URL || '').trim()
};
