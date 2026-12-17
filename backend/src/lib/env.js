/**
 * @file backend/src/lib/env.js
 * @description Carregamento e centralização das variáveis de ambiente de backend/.env.
 */

import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CAMINHO_ENV = resolve(__dirname, '../../.env');

dotenv.config({ path: CAMINHO_ENV });

const SEGREDOS_PLACEHOLDER = new Set(['', 'TROQUE_POR_UM_SEGREDO_FORTE_EM_PRODUCAO']);
const nodeEnv = (process.env.NODE_ENV || 'development').trim();
const jwtBruto = (process.env.JWT_SECRET || '').trim();

if (nodeEnv === 'production' && (SEGREDOS_PLACEHOLDER.has(jwtBruto) || jwtBruto.length < 24)) {
  throw new Error('JWT_SECRET forte (mínimo 24 caracteres) é obrigatório em NODE_ENV=production.');
}

const jwtSecret = !SEGREDOS_PLACEHOLDER.has(jwtBruto)
  ? jwtBruto
  : randomBytes(32).toString('hex');

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 3000,
  corsOrigin: (process.env.CORS_ORIGIN || '*').trim(),
  jwtSecret,
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 120,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  firebaseProjectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
  piesocketClusterId: (process.env.PIESOCKET_CLUSTER_ID || '').trim(),
  piesocketApiKey: (process.env.PIESOCKET_API_KEY || '').trim(),
  doacaoPixChave: (process.env.DOACAO_PIX_CHAVE || '').trim()
};
