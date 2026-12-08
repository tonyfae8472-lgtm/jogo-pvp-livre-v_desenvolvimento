/**
 * @file api/rotas-usuarios.js
 * @description Rotas REST para cadastro de usuários, consulta do catálogo e
 * gerenciamento de inventário (armas e escudos adquiridos/equipados).
 */

import {
  adquirirItemUsuario,
  buscarUsuarioPorNome,
  equiparItemUsuario,
  lerCatalogo,
  listarUsuarios,
  registrarOuAtualizarUsuario,
  registrarResultadoPartida
} from '../database/db.js';

/**
 * Envia uma resposta JSON padronizada.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} dados
 */
export function responderJson(res, status, dados) {
  const corpo = JSON.stringify(dados, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(corpo);
}

/**
 * Lê e interpreta o corpo JSON de uma requisição HTTP.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<object>}
 */
function lerCorpoJson(req) {
  return new Promise((resolve, reject) => {
    let bruto = '';
    req.on('data', chunk => {
      bruto += chunk;
      if (bruto.length > 1024 * 64) {
        reject(new Error('Corpo da requisição excede 64 KB.'));
      }
    });
    req.on('end', () => {
      if (!bruto.trim()) return resolve({});
      try {
        resolve(JSON.parse(bruto));
      } catch {
        reject(new Error('JSON inválido no corpo da requisição.'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Processa todas as rotas sob o prefixo /api/.
 * Retorna true se a rota foi tratada, ou false para responder 404.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} url
 * @returns {Promise<boolean>}
 */
export async function tratarRotasApi(req, res, url) {
  const metodo = (req.method || 'GET').toUpperCase();
  const caminho = url.pathname;

  try {
    if (metodo === 'GET' && caminho === '/api/health') {
      responderJson(res, 200, { ok: true, servico: 'pvp-livre-api', timestamp: new Date().toISOString() });
      return true;
    }

    if (metodo === 'GET' && caminho === '/api/catalogo') {
      const catalogo = await lerCatalogo();
      responderJson(res, 200, catalogo);
      return true;
    }

    if (metodo === 'GET' && caminho === '/api/usuarios') {
      const usuarios = await listarUsuarios();
      responderJson(res, 200, { usuarios });
      return true;
    }

    if (metodo === 'POST' && caminho === '/api/usuarios') {
      const corpo = await lerCorpoJson(req);
      const resultado = await registrarOuAtualizarUsuario({
        nome: corpo.nome,
        skin: corpo.skin
      });
      responderJson(res, resultado.criado ? 201 : 200, resultado);
      return true;
    }

    const matchUsuario = caminho.match(/^\/api\/usuarios\/([^/]+)$/);
    if (metodo === 'GET' && matchUsuario) {
      const nome = decodeURIComponent(matchUsuario[1]);
      const usuario = await buscarUsuarioPorNome(nome);
      if (!usuario) {
        responderJson(res, 404, { erro: 'Usuário não encontrado.' });
        return true;
      }
      responderJson(res, 200, { usuario });
      return true;
    }

    const matchInventario = caminho.match(/^\/api\/usuarios\/([^/]+)\/inventario$/);
    if (metodo === 'POST' && matchInventario) {
      const nome = decodeURIComponent(matchInventario[1]);
      const corpo = await lerCorpoJson(req);
      const usuario = await adquirirItemUsuario(nome, {
        tipo: corpo.tipo,
        itemId: corpo.itemId,
        equipar: Boolean(corpo.equipar),
        cobrarMoedas: Boolean(corpo.cobrarMoedas)
      });
      responderJson(res, 200, { usuario });
      return true;
    }

    const matchEquipar = caminho.match(/^\/api\/usuarios\/([^/]+)\/equipar$/);
    if (metodo === 'PATCH' && matchEquipar) {
      const nome = decodeURIComponent(matchEquipar[1]);
      const corpo = await lerCorpoJson(req);
      const usuario = await equiparItemUsuario(nome, {
        tipo: corpo.tipo,
        itemId: corpo.itemId
      });
      responderJson(res, 200, { usuario });
      return true;
    }

    const matchPartida = caminho.match(/^\/api\/usuarios\/([^/]+)\/partida$/);
    if (metodo === 'POST' && matchPartida) {
      const nome = decodeURIComponent(matchPartida[1]);
      const corpo = await lerCorpoJson(req);
      const usuario = await registrarResultadoPartida(nome, {
        venceu: Boolean(corpo.venceu)
      });
      responderJson(res, 200, { usuario });
      return true;
    }

    return false;
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : 'Erro interno na API.';
    const status = mensagem.includes('não encontrado') ? 404 : 400;
    responderJson(res, status, { erro: mensagem });
    return true;
  }
}
