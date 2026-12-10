/**
 * @file api/server.js
 * @description Servidor HTTP local (Node.js nativo, sem dependências externas) do PvP Livre.
 * Serve os arquivos estáticos do jogo (index.html, pages/, css/, scripts/, api/) e expõe a API REST
 * em /api/* conectada ao banco em arquivos JSON da pasta database/.
 *
 * Uso:
 *   node api/server.js
 *   PORT=8080 node api/server.js
 */

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { responderJson, tratarRotasApi } from './rotas-usuarios.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ_PROJETO = resolve(__dirname, '..');
const PORTA = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

/**
 * Serve arquivos estáticos garantindo que não haja traversal fora da raiz.
 * @param {import('node:http').ServerResponse} res
 * @param {string} pathname
 */
async function servirArquivoEstatico(res, pathname) {
  const relativo = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const caminhoSeguro = resolve(RAIZ_PROJETO, normalize(relativo));

  if (!caminhoSeguro.startsWith(RAIZ_PROJETO)) {
    responderJson(res, 403, { erro: 'Acesso negado.' });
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
}

export function criarServidor() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (url.pathname.startsWith('/api/')) {
      const tratada = await tratarRotasApi(req, res, url);
      if (!tratada) {
        responderJson(res, 404, { erro: 'Endpoint da API não encontrado.' });
      }
      return;
    }

    await servirArquivoEstatico(res, url.pathname);
  });
}

const ehExecucaoDireta = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehExecucaoDireta) {
  const server = criarServidor();
  server.listen(PORTA, () => {
    console.log(`[PvP Livre] Servidor e API ativos em http://localhost:${PORTA}`);
  });
}
