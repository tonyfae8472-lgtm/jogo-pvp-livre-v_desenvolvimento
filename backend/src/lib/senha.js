/**
 * @file backend/src/lib/senha.js
 * @description Hash e comparação segura de senhas utilizando bcrypt.
 */

import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

/**
 * Gera hash bcrypt seguro para uma senha em texto puro.
 * @param {string} senha
 * @returns {Promise<string>}
 */
export async function gerarHashSenha(senha) {
  return bcrypt.hash(String(senha), SALT_ROUNDS);
}

/**
 * Compara uma senha em texto puro com o hash armazenado.
 * @param {string} senha
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export async function compararSenha(senha, hash) {
  if (!hash) return false;
  return bcrypt.compare(String(senha), String(hash));
}
