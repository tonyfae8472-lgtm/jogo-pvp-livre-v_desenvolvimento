/**
 * @file backend/src/services/auth.service.js
 * @description Serviço de registro, login com bcrypt e emissão de JWT persistido no Supabase (Prisma).
 */

import { ErroApi } from '../lib/erros.js';
import { gerarToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { compararSenha, gerarHashSenha } from '../lib/senha.js';
import { normalizarNome, REGEX_UUID, validarIdentificador } from '../lib/validacao.js';
import { criarInventarioInicial, sanitizarUsuario } from './usuarios.service.js';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SKINS_BASE = new Set(['guerreiro', 'cyber', 'mago']);

function montarBaseIdentificador(preferido, email, nome, uid) {
  const prefValido = validarIdentificador(preferido);
  if (prefValido) return prefValido;

  const fonte = (email ? email.split('@')[0] : '') || nome || `jog_${uid}`;
  let limpo = String(fonte)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  if (limpo.length < 3) {
    const sufixoUid = String(uid).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'usr';
    limpo = `${limpo || 'jog'}_${sufixoUid}`.slice(0, 20);
    if (limpo.length < 3) limpo = 'jogador';
  }

  return limpo.slice(0, 20);
}

async function gerarIdentificadorUnico(preferido, email, nome, uid) {
  const base = montarBaseIdentificador(preferido, email, nome, uid);
  let tentativa = base;

  for (let i = 0; i < 40; i++) {
    const existente = await prisma.perfil.findFirst({
      where: { identificador: { equals: tentativa, mode: 'insensitive' } },
      select: { id: true }
    });
    if (!existente) return tentativa;

    const sufixo = i === 0
      ? `_${String(uid).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4) || '1'}`
      : `_${i}`;
    tentativa = `${base.slice(0, Math.max(3, 20 - sufixo.length))}${sufixo}`.slice(0, 20);
  }

  return `u_${Date.now().toString(36).slice(-10)}`.slice(0, 20);
}

async function gerarNomeUsuarioUnico(nomeBase, email, uid) {
  const fallback = email ? email.split('@')[0] : `Usr_${String(uid).slice(0, 8)}`;
  const base = normalizarNome(nomeBase) || normalizarNome(fallback) || 'Jogador';
  let tentativa = base;

  for (let i = 0; i < 40; i++) {
    const existente = await prisma.usuario.findFirst({
      where: { nome: { equals: tentativa, mode: 'insensitive' } },
      select: { id: true }
    });
    if (!existente) return tentativa;

    const sufixo = i === 0
      ? `_${String(uid).replace(/[^a-zA-Z0-9]/g, '').slice(0, 3) || '1'}`
      : `_${i}`;
    tentativa = `${base.slice(0, Math.max(1, 16 - sufixo.length))}${sufixo}`;
  }

  return `Usr_${Date.now().toString(36).slice(-8)}`.slice(0, 16);
}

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

/**
 * Garante backup automático no Supabase (tabelas `perfis` e `usuarios`) para todo usuário salvo no Firebase.
 * @param {{uid: string, email?: string, nome?: string, fotoUrl?: string, provedor?: string, identificador?: string, supabaseId?: string, skin?: string}} dados
 */
export async function sincronizarUsuarioFirebase({
  uid,
  email,
  nome,
  fotoUrl,
  identificador,
  supabaseId,
  skin = 'guerreiro'
}) {
  const uidLimpo = String(uid || '').trim();
  if (!uidLimpo || uidLimpo.length > 128) {
    throw new ErroApi(400, 'UID do Firebase é obrigatório.');
  }

  const emailLimpo = email ? String(email).trim().toLowerCase() : '';
  if (emailLimpo && !REGEX_EMAIL.test(emailLimpo)) {
    throw new ErroApi(400, 'Informe um e-mail válido.');
  }

  const nomeBruto = String(nome || '').replace(/\u2714\uFE0F?/g, '').trim().slice(0, 24);
  const nomePerfil = nomeBruto || (emailLimpo ? emailLimpo.split('@')[0].slice(0, 24) : '') || 'Jogador';
  const fotoLimpa = fotoUrl ? String(fotoUrl).trim().slice(0, 500) : '';
  const skinValida = SKINS_BASE.has(String(skin || '')) ? String(skin) : 'guerreiro';

  let perfil = await prisma.perfil.findUnique({
    where: { firebaseUid: uidLimpo }
  });

  if (!perfil && supabaseId && REGEX_UUID.test(String(supabaseId).trim())) {
    perfil = await prisma.perfil.findUnique({
      where: { id: String(supabaseId).trim() }
    });
  }

  if (perfil) {
    const atualizacoes = {};
    if (!perfil.firebaseUid) atualizacoes.firebaseUid = uidLimpo;
    if (!perfil.nome && nomePerfil) atualizacoes.nome = nomePerfil;
    if (fotoLimpa && !perfil.avatarUrl) atualizacoes.avatarUrl = fotoLimpa;
    if (Object.keys(atualizacoes).length > 0) {
      perfil = await prisma.perfil.update({
        where: { id: perfil.id },
        data: atualizacoes
      });
    }
  } else {
    const idUnico = await gerarIdentificadorUnico(identificador, emailLimpo, nomePerfil, uidLimpo);
    try {
      perfil = await prisma.perfil.create({
        data: {
          firebaseUid: uidLimpo,
          identificador: idUnico,
          nome: nomePerfil,
          avatarUrl: fotoLimpa || null
        }
      });
    } catch (erro) {
      if (erro && erro.code === 'P2002') {
        perfil = await prisma.perfil.findUnique({ where: { firebaseUid: uidLimpo } });
        if (!perfil) {
          const idAlternativo = await gerarIdentificadorUnico(null, '', nomePerfil, `${uidLimpo}_${Date.now()}`);
          perfil = await prisma.perfil.create({
            data: {
              firebaseUid: uidLimpo,
              identificador: idAlternativo,
              nome: nomePerfil,
              avatarUrl: fotoLimpa || null
            }
          });
        }
      } else {
        throw erro;
      }
    }
  }

  let usuario = null;
  if (emailLimpo) {
    usuario = await prisma.usuario.findUnique({
      where: { email: emailLimpo }
    });
  }
  if (!usuario) {
    const nomeBusca = normalizarNome(nomePerfil);
    if (nomeBusca && !emailLimpo) {
      usuario = await prisma.usuario.findFirst({
        where: { nome: { equals: nomeBusca, mode: 'insensitive' } }
      });
    }
  }

  if (!usuario) {
    const nomeUnico = await gerarNomeUsuarioUnico(nomePerfil, emailLimpo, uidLimpo);
    try {
      usuario = await prisma.usuario.create({
        data: {
          nome: nomeUnico,
          email: emailLimpo || null,
          senhaHash: null,
          skin: skinValida,
          moedas: 0,
          inventario: await criarInventarioInicial(),
          estatisticas: { partidas: 0, vitorias: 0, derrotas: 0 }
        }
      });
    } catch (erro) {
      if (erro && erro.code === 'P2002' && emailLimpo) {
        usuario = await prisma.usuario.findUnique({ where: { email: emailLimpo } });
      } else {
        throw erro;
      }
    }
  }

  return {
    sincronizado: true,
    perfil,
    usuario: sanitizarUsuario(usuario)
  };
}
