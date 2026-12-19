/**
 * @file frontend/scripts/dev-server.mjs
 * @description Servidor HTTP estático para o frontend do PvP Livre (lê frontend/.env).
 */

import dotenv from 'dotenv';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const RAIZ_FRONTEND = resolve(__dirname, '..');

dotenv.config({ path: join(RAIZ_FRONTEND, '.env') });

const CHAVES_PUBLICAS_ENV = [
  'API_BASE_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'FIREBASE_API_KEY',
  'FIREBASE_AUTH_DOMAIN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID',
  'FIREBASE_MEASUREMENT_ID'
];

function gerarScriptEnvPublico() {
  const envPublico = {};
  for (const chave of CHAVES_PUBLICAS_ENV) {
    if (process.env[chave]) envPublico[chave] = process.env[chave];
  }
  return `window.__PVP_ENV__ = Object.assign({}, window.__PVP_ENV__ || {}, ${JSON.stringify(envPublico)});\n`;
}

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

    if (url.pathname === '/env.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(gerarScriptEnvPublico());
      return;
    }

    const relativo = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const caminhoSeguro = resolve(RAIZ_FRONTEND, normalize(relativo));
    const dentroDaRaiz = caminhoSeguro === RAIZ_FRONTEND || caminhoSeguro.startsWith(RAIZ_FRONTEND + sep);
    const relNormalizado = dentroDaRaiz ? relative(RAIZ_FRONTEND, caminhoSeguro).replace(/\\/g, '/') : '';
    const segmentos = relNormalizado ? relNormalizado.split('/') : [];
    const ehArquivoBloqueado =
      segmentos.some(seg => seg.startsWith('.')) ||
      segmentos[0] === 'node_modules' ||
      segmentos[0] === 'tests' ||
      relNormalizado === 'package.json' ||
      relNormalizado === 'package-lock.json';

    if (!dentroDaRaiz || ehArquivoBloqueado) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Acesso negado.');
      return;
    }

    try {
      const info = await stat(caminhoSeguro);
      const destino = info.isDirectory() ? join(caminhoSeguro, 'index.html') : caminhoSeguro;
      let conteudo = await readFile(destino);
      const ext = extname(destino).toLowerCase();
      if (relativo === 'pages/jogo.html' || relativo === 'chat/suporte.html') {
        const html = conteudo.toString('utf8').replace('</head>', '<script src="../env.js"></script>\n</head>');
        conteudo = Buffer.from(html, 'utf8');
      }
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
