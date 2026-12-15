/**
 * @file backend/src/app.js
 * @description Configuração da aplicação Express (middlewares, rate limit, rotas da API e frontend estático).
 */

import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './lib/env.js';
import { tratarErros } from './lib/erros.js';
import { limitadorGeral } from './middlewares/rateLimit.middleware.js';
import rotasApi from './routes/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const RAIZ_PROJETO = resolve(__dirname, '../..');
export const PASTA_FRONTEND = join(RAIZ_PROJETO, 'frontend');

function configurarHeadersEstaticos(res, caminhoArquivo) {
  if (caminhoArquivo.endsWith('.webmanifest')) {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  }
}

/**
 * Cria e configura uma instância do Express.
 * @returns {import('express').Express}
 */
export function criarApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(cors({ origin: env.corsOrigin === '*' ? true : env.corsOrigin }));
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', limitadorGeral, rotasApi);
  app.use('/api', (_req, res) => {
    res.status(404).json({ erro: 'Endpoint da API não encontrado.' });
  });

  app.use('/', express.static(PASTA_FRONTEND, { setHeaders: configurarHeadersEstaticos }));

  app.use(tratarErros);
  return app;
}

/**
 * Cria o servidor HTTP Node envolvendo o app Express (útil para testes).
 * @returns {import('node:http').Server}
 */
export function criarServidor() {
  return http.createServer(criarApp());
}
