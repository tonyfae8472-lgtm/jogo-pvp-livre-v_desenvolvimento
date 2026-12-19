/**
 * @file backend/src/app.js
 * @description Configuração da aplicação Express (middlewares, rate limit, rotas da API e frontend estático).
 */

import express from 'express';
import cors from 'cors';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './lib/env.js';
import { tratarErros } from './lib/erros.js';
import { limitadorGeral } from './middlewares/rateLimit.middleware.js';
import { obterEnvPublicoJs } from './services/config.service.js';
import rotasApi from './routes/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const RAIZ_PROJETO = resolve(__dirname, '../..');
export const PASTA_FRONTEND = join(RAIZ_PROJETO, 'frontend');

function configurarHeadersEstaticos(res, caminhoArquivo) {
  if (caminhoArquivo.endsWith('.webmanifest')) {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  }
}

function resolverOrigensCors() {
  if (!env.corsOrigin || env.corsOrigin === '*') return true;
  return env.corsOrigin.split(',').map(o => o.trim()).filter(Boolean);
}

/**
 * Cria e configura uma instância do Express.
 * @returns {import('express').Express}
 */
export function criarApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(cors({ origin: resolverOrigensCors() }));
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', limitadorGeral, rotasApi);
  app.use('/api', (_req, res) => {
    res.status(404).json({ erro: 'Endpoint da API não encontrado.' });
  });

  app.get('/env.js', async (_req, res, next) => {
    try {
      const scriptEnv = await obterEnvPublicoJs();
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(scriptEnv);
    } catch (erro) {
      next(erro);
    }
  });

  for (const rotaHtml of ['/pages/jogo.html', '/chat/suporte.html']) {
    app.get(rotaHtml, async (_req, res, next) => {
      try {
        const conteudo = await readFile(join(PASTA_FRONTEND, rotaHtml.replace(/^\/+/, '')), 'utf8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(conteudo.replace('</head>', '<script src="../env.js"></script>\n</head>'));
      } catch (erro) {
        next(erro);
      }
    });
  }

  app.use('/', express.static(PASTA_FRONTEND, { dotfiles: 'deny', setHeaders: configurarHeadersEstaticos }));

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
