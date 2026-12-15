/**
 * @file backend/lib/validacao.js
 * @description Validadores e sanitizadores compartilhados pelos serviços e controllers.
 */

import { ErroApi } from './erros.js';

export const REGEX_IDENTIFICADOR = /^[a-z0-9_]{3,20}$/;
export const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const REGEX_LINK = /(https?:|ftp:|www\.|data:|[a-z0-9-]+\.(com|net|org|br|io|gg|ly|me|xyz|app|dev|co|info|ru|tk)(\/|\s|$))/i;

/**
 * Normaliza nome de jogador local removendo selos e espaços excedentes.
 * @param {string} nome
 * @returns {string}
 */
export function normalizarNome(nome) {
  return String(nome || '')
    .replace(/\u2714\uFE0F?/g, '')
    .trim()
    .slice(0, 16);
}

/**
 * Normaliza e valida um @identificador (3-20 caracteres: a-z, 0-9, _).
 * @param {string} id
 * @returns {string|null}
 */
export function validarIdentificador(id) {
  const limpo = String(id || '').trim().replace(/^@/, '').toLowerCase();
  return REGEX_IDENTIFICADOR.test(limpo) ? limpo : null;
}

/**
 * Exige um @identificador válido ou lança ErroApi(400).
 * @param {string} id
 * @returns {string}
 */
export function exigirIdentificador(id) {
  const limpo = validarIdentificador(id);
  if (!limpo) {
    throw new ErroApi(400, '@identificador inválido (use 3 a 20 letras minúsculas, números ou _).');
  }
  return limpo;
}

/**
 * Valida se o valor informado é um UUID v4/genérico válido.
 * @param {string} valor
 * @param {string} [rotulo]
 * @returns {string}
 */
export function exigirUuid(valor, rotulo = 'ID') {
  const texto = String(valor || '').trim();
  if (!REGEX_UUID.test(texto)) {
    throw new ErroApi(400, `${rotulo} inválido. Informe um UUID válido.`);
  }
  return texto;
}

/**
 * Valida texto simples de chat (1 a 300 chars, sem links).
 * @param {string} texto
 * @returns {string}
 */
export function validarTextoChat(texto) {
  const limpo = String(texto || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!limpo) {
    throw new ErroApi(400, 'Mensagem vazia.');
  }
  if (limpo.length > 300) {
    throw new ErroApi(400, 'A mensagem deve ter no máximo 300 caracteres.');
  }
  if (REGEX_LINK.test(limpo)) {
    throw new ErroApi(400, 'Links, imagens e arquivos não são permitidos no chat.');
  }
  return limpo;
}

/**
 * Extrai o token Bearer do cabeçalho Authorization, se enviado.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
export function extrairBearerToken(req) {
  const cabecalho = req.headers?.authorization || '';
  const match = String(cabecalho).match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
