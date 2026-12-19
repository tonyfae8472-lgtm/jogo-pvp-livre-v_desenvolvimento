/**
 * @file backend/lib/erros.js
 * @description Padronização de erros da API, mapeamento do Supabase e middleware Express.
 */

import { env } from './env.js';

/**
 * Erro de domínio/aplicação com código HTTP explícito.
 */
export class ErroApi extends Error {
  /**
   * @param {number} status
   * @param {string} mensagem
   * @param {string} [codigo]
   * @param {unknown} [detalhes]
   */
  constructor(status, mensagem, codigo = undefined, detalhes = undefined) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status || 400;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

/**
 * Envolve controllers assíncronos para repassar exceções ao middleware de erro do Express.
 * @param {import('express').RequestHandler} fn
 * @returns {import('express').RequestHandler}
 */
export function asyncHandler(fn) {
  return function manipuladorAssincrono(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Traduz erros do Supabase/PostgREST para instâncias de ErroApi amigáveis.
 * @param {{message?: string, code?: string, status?: number}} error
 * @param {string} [mensagemPadrao]
 * @returns {ErroApi}
 */
export function mapearErroSupabase(error, mensagemPadrao = 'Falha ao consultar o Supabase.') {
  if (error instanceof ErroApi) return error;
  const msg = (error && error.message) ? String(error.message) : mensagemPadrao;
  const code = error && error.code ? String(error.code) : undefined;

  if (code === '23505' || /duplicate key|unique/i.test(msg)) {
    return new ErroApi(409, 'Registro já existe ou identificador já está em uso.', code);
  }
  if (code === '22P02' || /invalid input syntax/i.test(msg)) {
    return new ErroApi(400, 'Formato de parâmetro inválido.', code);
  }
  if (code === '23503' || /foreign key/i.test(msg)) {
    return new ErroApi(400, 'Referência inválida para registro relacionado.', code);
  }
  if (code === '23514' || /check constraint/i.test(msg)) {
    return new ErroApi(400, 'Dados violam restrição de validação do banco.', code);
  }
  if (code === 'PGRST116') {
    return new ErroApi(404, 'Registro não encontrado.', code);
  }
  if (/row-level security|permission denied/i.test(msg)) {
    return new ErroApi(403, 'Sem permissão para executar esta operação no Supabase.', code);
  }
  if (/Invalid API key/i.test(msg)) {
    return new ErroApi(502, 'Chave da API do Supabase inválida.', code);
  }
  if (/Failed to fetch|NetworkError|ENOTFOUND|fetch failed|ECONNREFUSED|AbortError/i.test(msg)) {
    return new ErroApi(503, 'Não foi possível conectar ao Supabase no momento.', code);
  }

  return new ErroApi(error && error.status >= 400 ? error.status : 400, msg, code);
}

/**
 * Middleware final de tratamento de erros do Express.
 * @type {import('express').ErrorRequestHandler}
 */
export function tratarErros(err, _req, res, _next) {
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
    return;
  }
  if (err && err.type === 'entity.too.large') {
    res.status(413).json({ erro: 'Corpo da requisição excede o limite permitido.' });
    return;
  }

  const status = err instanceof ErroApi ? err.status : (Number(err?.status) || 500);
  const ocultarDetalheInterno = status >= 500 && env.nodeEnv === 'production';
  const resposta = {
    erro: ocultarDetalheInterno
      ? 'Erro interno no servidor.'
      : ((err && err.message) ? err.message : 'Erro interno no servidor.')
  };
  if (!ocultarDetalheInterno && err instanceof ErroApi && err.codigo) resposta.codigo = err.codigo;
  if (!ocultarDetalheInterno && err instanceof ErroApi && err.detalhes !== undefined) resposta.detalhes = err.detalhes;

  res.status(status).json(resposta);
}
