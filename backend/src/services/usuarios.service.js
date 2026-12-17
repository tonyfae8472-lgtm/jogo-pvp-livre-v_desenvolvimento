/**
 * @file backend/src/services/usuarios.service.js
 * @description Serviço de usuários e inventário persistidos no Supabase PostgreSQL via Prisma.
 */

import { ErroApi } from '../lib/erros.js';
import { prisma } from '../lib/prisma.js';
import { normalizarNome } from '../lib/validacao.js';

/**
 * Remove campos sensíveis (senhaHash) antes de retornar dados do usuário pela API.
 * @param {object|null} usuario
 * @returns {object|null}
 */
export function sanitizarUsuario(usuario) {
  if (!usuario) return null;
  const { senhaHash: _removido, ...publico } = usuario;
  return publico;
}

/**
 * Remove campos sensíveis e privados (senhaHash e e-mail) para listagens públicas.
 * @param {object|null} usuario
 * @returns {object|null}
 */
export function sanitizarUsuarioPublico(usuario) {
  if (!usuario) return null;
  const { senhaHash: _removidoSenha, email: _removidoEmail, ...publico } = usuario;
  return publico;
}

/**
 * Monta o inventário inicial com os itens marcados como iniciais em catalogo_itens.
 */
export async function criarInventarioInicial() {
  const iniciais = await prisma.itemCatalogo.findMany({
    where: { inicial: true },
    orderBy: { id: 'asc' }
  });

  const armas = iniciais.filter(i => i.categoria === 'armas').map(i => i.id);
  const escudos = iniciais.filter(i => i.categoria === 'escudos').map(i => i.id);
  const armaPadrao = armas[0] || 'espada_ferro';
  const escudoPadrao = escudos[0] || 'escudo_madeira';

  return {
    armas: armas.length ? armas : [armaPadrao],
    escudos: escudos.length ? escudos : [escudoPadrao],
    equipado: {
      arma: armaPadrao,
      escudo: escudoPadrao
    }
  };
}

function clonarInventario(inv) {
  const base = (inv && typeof inv === 'object') ? inv : {};
  return {
    armas: Array.isArray(base.armas) ? [...base.armas] : ['espada_ferro'],
    escudos: Array.isArray(base.escudos) ? [...base.escudos] : ['escudo_madeira'],
    equipado: {
      arma: base.equipado?.arma || 'espada_ferro',
      escudo: base.equipado?.escudo || 'escudo_madeira'
    }
  };
}

function clonarEstatisticas(est) {
  const base = (est && typeof est === 'object') ? est : {};
  return {
    partidas: Number(base.partidas) || 0,
    vitorias: Number(base.vitorias) || 0,
    derrotas: Number(base.derrotas) || 0
  };
}

async function buscarEntidadePorNome(nome) {
  const nomeLimpo = normalizarNome(nome);
  if (!nomeLimpo) {
    throw new ErroApi(404, 'Usuário não encontrado.');
  }
  const usuario = await prisma.usuario.findFirst({
    where: { nome: { equals: nomeLimpo, mode: 'insensitive' } }
  });
  if (!usuario) {
    throw new ErroApi(404, `Usuário "${nomeLimpo}" não encontrado.`);
  }
  return usuario;
}

export async function listar() {
  const usuarios = await prisma.usuario.findMany({
    orderBy: { criadoEm: 'asc' }
  });
  return usuarios.map(sanitizarUsuarioPublico);
}

export async function buscarPorNome(nome) {
  const usuario = await buscarEntidadePorNome(nome);
  return sanitizarUsuarioPublico(usuario);
}

export async function registrar({ nome, skin = 'guerreiro' }) {
  const nomeLimpo = normalizarNome(nome);
  if (!nomeLimpo) {
    throw new ErroApi(400, 'Nome do usuário é obrigatório.');
  }

  const existente = await prisma.usuario.findFirst({
    where: { nome: { equals: nomeLimpo, mode: 'insensitive' } }
  });

  if (existente) {
    const atualizado = await prisma.usuario.update({
      where: { id: existente.id },
      data: {
        nome: nomeLimpo,
        skin: skin || existente.skin,
        inventario: existente.inventario || (await criarInventarioInicial())
      }
    });
    return { criado: false, usuario: sanitizarUsuario(atualizado) };
  }

  const criado = await prisma.usuario.create({
    data: {
      nome: nomeLimpo,
      skin: skin || 'guerreiro',
      moedas: 0,
      inventario: await criarInventarioInicial(),
      estatisticas: { partidas: 0, vitorias: 0, derrotas: 0 }
    }
  });
  return { criado: true, usuario: sanitizarUsuario(criado) };
}

export async function adquirirItem(nome, { tipo, itemId, equipar = false, cobrarMoedas = false }) {
  if (tipo !== 'armas' && tipo !== 'escudos') {
    throw new ErroApi(400, 'Tipo de item inválido. Use "armas" ou "escudos".');
  }

  const item = await prisma.itemCatalogo.findFirst({
    where: { id: String(itemId || ''), categoria: tipo }
  });
  if (!item) {
    throw new ErroApi(404, `Item "${itemId}" não encontrado no catálogo de ${tipo}.`);
  }

  const usuario = await buscarEntidadePorNome(nome);
  const inventario = clonarInventario(usuario.inventario);
  let moedas = usuario.moedas || 0;

  if (!inventario[tipo].includes(itemId)) {
    if (cobrarMoedas) {
      if (moedas < (item.preco || 0)) {
        throw new ErroApi(400, 'Moedas insuficientes para adquirir este item.');
      }
      moedas -= item.preco || 0;
    }
    inventario[tipo].push(itemId);
  }

  if (equipar) {
    const chaveEquip = tipo === 'armas' ? 'arma' : 'escudo';
    inventario.equipado[chaveEquip] = itemId;
  }

  const atualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { moedas, inventario }
  });
  return sanitizarUsuario(atualizado);
}

export async function equiparItem(nome, { tipo, itemId }) {
  if (tipo !== 'armas' && tipo !== 'escudos') {
    throw new ErroApi(400, 'Tipo de item inválido. Use "armas" ou "escudos".');
  }

  const usuario = await buscarEntidadePorNome(nome);
  const inventario = clonarInventario(usuario.inventario);

  if (!inventario[tipo].includes(itemId)) {
    throw new ErroApi(400, `Usuário não possui o item "${itemId}" no inventário.`);
  }

  const chaveEquip = tipo === 'armas' ? 'arma' : 'escudo';
  inventario.equipado[chaveEquip] = itemId;

  const atualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { inventario }
  });
  return sanitizarUsuario(atualizado);
}

export async function registrarPartida(nome, { venceu }) {
  const usuario = await buscarEntidadePorNome(nome);
  const estatisticas = clonarEstatisticas(usuario.estatisticas);
  let moedas = usuario.moedas || 0;

  estatisticas.partidas += 1;
  if (venceu) {
    estatisticas.vitorias += 1;
    moedas += 25;
  } else {
    estatisticas.derrotas += 1;
    moedas += 10;
  }

  const atualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { moedas, estatisticas }
  });
  return sanitizarUsuario(atualizado);
}
