/**
 * @file backend/src/services/config.service.js
 * @description Fornece configurações centralizadas do Supabase (configuracoes_app) para o cliente sem chaves no código.
 */

import { env } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';

const CACHE_TTL_MS = 60 * 1000;
let cacheValor = null;
let cacheExpiraEm = 0;

/**
 * Busca configurações do jogo armazenadas no Supabase (com fallback para backend/.env).
 * @param {{forcar?: boolean}} [opcoes]
 */
export async function obterConfigCliente({ forcar = false } = {}) {
  const agora = Date.now();
  if (!forcar && cacheValor && agora < cacheExpiraEm) {
    return cacheValor;
  }

  const mapa = {};
  try {
    const linhas = await prisma.configuracaoApp.findMany({
      where: { chave: { in: ['piesocket', 'doacao_pix', 'firebase_web'] } }
    });
    for (const linha of linhas) {
      mapa[linha.chave] = linha.valor;
    }
  } catch {
    // Se a consulta falhar momentaneamente, cai no fallback de env
  }

  const piesocketDb = mapa.piesocket && typeof mapa.piesocket === 'object' ? mapa.piesocket : {};
  const pixDb = mapa.doacao_pix && typeof mapa.doacao_pix === 'object' ? mapa.doacao_pix : {};
  const fbDb = mapa.firebase_web && typeof mapa.firebase_web === 'object' ? mapa.firebase_web : {};

  const resultado = {
    piesocket: {
      clusterId: String(piesocketDb.clusterId || env.piesocketClusterId || ''),
      apiKey: String(piesocketDb.apiKey || env.piesocketApiKey || '')
    },
    doacaoPix: {
      chave: String(pixDb.chave || env.doacaoPixChave || '')
    },
    firebase: {
      apiKey: String(fbDb.apiKey || ''),
      authDomain: String(fbDb.authDomain || ''),
      projectId: String(fbDb.projectId || env.firebaseProjectId || ''),
      storageBucket: String(fbDb.storageBucket || ''),
      messagingSenderId: String(fbDb.messagingSenderId || ''),
      appId: String(fbDb.appId || ''),
      measurementId: String(fbDb.measurementId || '')
    },
    supabase: {
      url: env.supabaseUrl,
      anonKey: env.supabaseAnonKey
    }
  };

  cacheValor = resultado;
  cacheExpiraEm = agora + CACHE_TTL_MS;
  return resultado;
}

/**
 * Gera script JS público (/env.js) para o frontend hidratado pelo Express.
 * Nunca expõe segredos do servidor (JWT_SECRET, DATABASE_URL, SERVICE_ROLE_KEY).
 */
export async function obterEnvPublicoJs() {
  const cfg = await obterConfigCliente();
  const envPublico = {
    API_BASE_URL: '/api',
    SUPABASE_URL: cfg.supabase.url,
    SUPABASE_ANON_KEY: cfg.supabase.anonKey
  };
  if (cfg.firebase.apiKey) envPublico.FIREBASE_API_KEY = cfg.firebase.apiKey;
  if (cfg.firebase.authDomain) envPublico.FIREBASE_AUTH_DOMAIN = cfg.firebase.authDomain;
  if (cfg.firebase.projectId) envPublico.FIREBASE_PROJECT_ID = cfg.firebase.projectId;
  if (cfg.firebase.storageBucket) envPublico.FIREBASE_STORAGE_BUCKET = cfg.firebase.storageBucket;
  if (cfg.firebase.messagingSenderId) envPublico.FIREBASE_MESSAGING_SENDER_ID = cfg.firebase.messagingSenderId;
  if (cfg.firebase.appId) envPublico.FIREBASE_APP_ID = cfg.firebase.appId;
  if (cfg.firebase.measurementId) envPublico.FIREBASE_MEASUREMENT_ID = cfg.firebase.measurementId;

  return `window.__PVP_ENV__ = Object.assign({}, window.__PVP_ENV__ || {}, ${JSON.stringify(envPublico)});\n`;
}
