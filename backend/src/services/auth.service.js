/**
 * @file backend/src/services/auth.service.js
 * @description Serviço de registro, login com bcrypt e emissão de JWT persistido no Supabase (Prisma).
 */

import { ErroApi } from '../lib/erros.js';
import { gerarToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { compararSenha, gerarHashSenha } from '../lib/senha.js';
import { normalizarNome } from '../lib/validacao.js';
import { criarInventarioInicial, sanitizarUsuario } from './usuarios.service.js';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Registra uma conta com senha criptografada via bcrypt no Supabase e retorna token JWT.
 * @param {{nome: string, email: string, senha: string, skin?: string}} dados
 */
export async function registrarConta({ nome, email, senha, skin = 'guerreiro' }) {
  const nomeLimpo = normalizarNome(nome);
  const emailLimpo = String(email || '').trim().toLowerCase();
  const senhaTexto = String(senha || '');

  if (!nomeLimpo) {
    throw new ErroApi(400, 'Nome do usuário é obrigatório.');
  }
  if (!REGEX_EMAIL.test(emailLimpo)) {
    throw new ErroApi(400, 'Informe um e-mail válido.');
  }
  if (senhaTexto.length < 6) {
    throw new ErroApi(400, 'A senha deve ter pelo menos 6 caracteres.');
  }

  const existenteEmail = await prisma.usuario.findUnique({
    where: { email: emailLimpo }
  });
  if (existenteEmail) {
    throw new ErroApi(409, 'Este e-mail já está cadastrado.');
  }

  const existenteNome = await prisma.usuario.findFirst({
    where: { nome: { equals: nomeLimpo, mode: 'insensitive' } }
  });
  if (existenteNome) {
    throw new ErroApi(409, 'Este nome de usuário já está em uso.');
  }

  const senhaHash = await gerarHashSenha(senhaTexto);

  let usuario;
  try {
    usuario = await prisma.usuario.create({
      data: {
        nome: nomeLimpo,
        email: emailLimpo,
        senhaHash,
        skin: skin || 'guerreiro',
        moedas: 0,
        inventario: await criarInventarioInicial(),
        estatisticas: { partidas: 0, vitorias: 0, derrotas: 0 }
      }
    });
  } catch (erro) {
    if (erro && erro.code === 'P2002') {
      throw new ErroApi(409, 'E-mail ou nome de usuário já está em uso.');
    }
    throw erro;
  }

  const publico = sanitizarUsuario(usuario);
  const token = gerarToken({
    sub: publico.id,
    nome: publico.nome,
    email: publico.email
  });

  return { usuario: publico, token };
}

/**
 * Autentica uma conta via e-mail e senha (bcrypt) e emite JWT.
 * @param {{email: string, senha: string}} dados
 */
export async function autenticarConta({ email, senha }) {
  const emailLimpo = String(email || '').trim().toLowerCase();
  const senhaTexto = String(senha || '');

  if (!emailLimpo || !senhaTexto) {
    throw new ErroApi(400, 'Informe e-mail e senha.');
  }

  const usuario = await prisma.usuario.findUnique({
    where: { email: emailLimpo }
  });
  if (!usuario || !usuario.senhaHash) {
    throw new ErroApi(401, 'E-mail ou senha inválidos.');
  }

  const valida = await compararSenha(senhaTexto, usuario.senhaHash);
  if (!valida) {
    throw new ErroApi(401, 'E-mail ou senha inválidos.');
  }

  const publico = sanitizarUsuario(usuario);
  const token = gerarToken({
    sub: publico.id,
    nome: publico.nome,
    email: publico.email
  });

  return { usuario: publico, token };
}

/**
 * Retorna os dados atualizados do usuário autenticado a partir do payload JWT.
 * @param {{sub?: string, nome?: string, email?: string}} usuarioAuth
 */
export async function obterPerfilAutenticado(usuarioAuth) {
  if (!usuarioAuth) {
    throw new ErroApi(401, 'Usuário não autenticado.');
  }

  if (usuarioAuth.sub) {
    const porId = await prisma.usuario.findUnique({
      where: { id: usuarioAuth.sub }
    }).catch(() => null);
    if (porId) return sanitizarUsuario(porId);
  }
  if (usuarioAuth.email) {
    const porEmail = await prisma.usuario.findUnique({
      where: { email: String(usuarioAuth.email).toLowerCase() }
    });
    if (porEmail) return sanitizarUsuario(porEmail);
  }
  if (usuarioAuth.nome) {
    const porNome = await prisma.usuario.findFirst({
      where: { nome: { equals: usuarioAuth.nome, mode: 'insensitive' } }
    });
    if (porNome) return sanitizarUsuario(porNome);
  }

  return {
    id: usuarioAuth.sub || null,
    nome: usuarioAuth.nome || null,
    email: usuarioAuth.email || null
  };
}
