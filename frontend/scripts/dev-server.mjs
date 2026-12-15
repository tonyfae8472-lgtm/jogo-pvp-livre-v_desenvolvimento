/**
 * @file frontend/scripts/dev-server.mjs
 * @description Servidor HTTP estático para o frontend do PvP Livre (lê frontend/.env).
 */

import dotenv from 'dotenv';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const RAIZ_FRONTEND = resolve(__dirname, '..');

dotenv.config({ path: join(RAIZ_FRONTEND, '.env') });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

/**
 * Cria servidor HTTP estático isolado para os arquivos de frontend/.
 * @returns {import('node:http').Server}
 */
export function criarServidorFrontend() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const relativo = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const caminhoSeguro = resolve(RAIZ_FRONTEND, normalize(relativo));

    if (!caminhoSeguro.startsWith(RAIZ_FRONTEND)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Acesso negado.');
      return;
    }

    try {
      const info = await stat(caminhoSeguro);
      const destino = info.isDirectory() ? join(caminhoSeguro, 'index.html') : caminhoSeguro;
      const conteudo = await readFile(destino);
      const ext = extname(destino).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(conteudo);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Arquivo não encontrado.');
    }
  });
}

const ehExecucaoDireta = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehExecucaoDireta) {
  const porta = Number(process.env.PORT) || 5173;
  const server = criarServidorFrontend();
  server.listen(porta, () => {
    console.log(`[PvP Livre] Frontend ativo em http://localhost:${porta}`);
  });
}
