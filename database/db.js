/**
 * @file database/db.js
 * @description Camada de acesso a dados (persistência em arquivos JSON) do PvP Livre.
 * Armazena usuários cadastrados (nome, skin, moedas, estatísticas) e o inventário
 * de itens adquiridos no jogo (armas e escudos), além de gerenciar o catálogo base.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CAMINHO_USUARIOS = join(__dirname, 'usuarios.json');
const CAMINHO_CATALOGO = join(__dirname, 'catalogo.json');

const BANCO_PADRAO = { versao: 1, usuarios: [] };

/**
 * Normaliza o nome do jogador removendo o selo visual e espaços extras.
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
 * Garante que o arquivo de usuários exista no diretório database/.
 */
async function garantirArquivoUsuarios() {
  await mkdir(__dirname, { recursive: true });
  try {
    await readFile(CAMINHO_USUARIOS, 'utf8');
  } catch {
    await writeFile(CAMINHO_USUARIOS, JSON.stringify(BANCO_PADRAO, null, 2) + '\n', 'utf8');
  }
}

/**
 * Lê o catálogo oficial de armas e escudos em database/catalogo.json.
 * @returns {Promise<{versao: number, armas: Array, escudos: Array}>}
 */
export async function lerCatalogo() {
  const bruto = await readFile(CAMINHO_CATALOGO, 'utf8');
  return JSON.parse(bruto);
}

/**
 * Lê todo o banco de usuários em database/usuarios.json.
 * @returns {Promise<{versao: number, usuarios: Array}>}
 */
export async function lerBanco() {
  await garantirArquivoUsuarios();
  try {
    const bruto = await readFile(CAMINHO_USUARIOS, 'utf8');
    const dados = JSON.parse(bruto);
    if (!dados || !Array.isArray(dados.usuarios)) {
      return { versao: 1, usuarios: [] };
    }
    return dados;
  } catch {
    return { versao: 1, usuarios: [] };
  }
}

/**
 * Persiste o objeto de banco de usuários no disco.
 * @param {{versao: number, usuarios: Array}} dados
 */
export async function salvarBanco(dados) {
  await mkdir(__dirname, { recursive: true });
  await writeFile(CAMINHO_USUARIOS, JSON.stringify(dados, null, 2) + '\n', 'utf8');
}

/**
 * Monta o inventário inicial com a arma e o escudo marcados como iniciais no catálogo.
 * @returns {Promise<{armas: string[], escudos: string[], equipado: {arma: string, escudo: string}}>}
 */
async function criarInventarioInicial() {
  const catalogo = await lerCatalogo();
  const armasIniciais = (catalogo.armas || []).filter(i => i.inicial).map(i => i.id);
  const escudosIniciais = (catalogo.escudos || []).filter(i => i.inicial).map(i => i.id);
  const armaPadrao = armasIniciais[0] || 'espada_ferro';
  const escudoPadrao = escudosIniciais[0] || 'escudo_madeira';

  return {
    armas: armasIniciais.length ? armasIniciais : [armaPadrao],
    escudos: escudosIniciais.length ? escudosIniciais : [escudoPadrao],
    equipado: {
      arma: armaPadrao,
      escudo: escudoPadrao
    }
  };
}

/**
 * Lista todos os usuários cadastrados.
 * @returns {Promise<Array>}
 */
export async function listarUsuarios() {
  const banco = await lerBanco();
  return banco.usuarios;
}

/**
 * Busca um usuário pelo nome (comparação case-insensitive).
 * @param {string} nome
 * @returns {Promise<object|null>}
 */
export async function buscarUsuarioPorNome(nome) {
  const alvo = normalizarNome(nome).toLowerCase();
  if (!alvo) return null;
  const banco = await lerBanco();
  return banco.usuarios.find(u => u.nome.toLowerCase() === alvo) || null;
}

/**
 * Cadastra um novo usuário pelo nome ou atualiza o perfil existente (skin/acesso).
 * Ao cadastrar pela primeira vez, já inicializa o inventário com arma e escudo iniciais.
 * @param {{nome: string, skin?: string}} payload
 * @returns {Promise<{criado: boolean, usuario: object}>}
 */
export async function registrarOuAtualizarUsuario({ nome, skin = 'guerreiro' }) {
  const nomeLimpo = normalizarNome(nome);
  if (!nomeLimpo) {
    throw new Error('Nome do usuário é obrigatório.');
  }

  const banco = await lerBanco();
  const agora = new Date().toISOString();
  const existente = banco.usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());

  if (existente) {
    existente.nome = nomeLimpo;
    if (skin) existente.skin = skin;
    if (!existente.inventario) {
      existente.inventario = await criarInventarioInicial();
    }
    existente.atualizadoEm = agora;
    await salvarBanco(banco);
    return { criado: false, usuario: existente };
  }

  const novoUsuario = {
    id: 'usr_' + crypto.randomUUID().slice(0, 8),
    nome: nomeLimpo,
    skin: skin || 'guerreiro',
    moedas: 0,
    inventario: await criarInventarioInicial(),
    estatisticas: {
      partidas: 0,
      vitorias: 0,
      derrotas: 0
    },
    criadoEm: agora,
    atualizadoEm: agora
  };

  banco.usuarios.push(novoUsuario);
  await salvarBanco(banco);
  return { criado: true, usuario: novoUsuario };
}

/**
 * Adiciona uma arma ou escudo do catálogo ao inventário do usuário.
 * @param {string} nome
 * @param {{tipo: 'armas'|'escudos', itemId: string, equipar?: boolean, cobrarMoedas?: boolean}} opcoes
 * @returns {Promise<object>}
 */
export async function adquirirItemUsuario(nome, { tipo, itemId, equipar = false, cobrarMoedas = false }) {
  if (tipo !== 'armas' && tipo !== 'escudos') {
    throw new Error('Tipo de item inválido. Use "armas" ou "escudos".');
  }

  const catalogo = await lerCatalogo();
  const item = (catalogo[tipo] || []).find(x => x.id === itemId);
  if (!item) {
    throw new Error(`Item "${itemId}" não encontrado no catálogo de ${tipo}.`);
  }

  const nomeLimpo = normalizarNome(nome);
  const banco = await lerBanco();
  const usuario = banco.usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
  if (!usuario) {
    throw new Error(`Usuário "${nomeLimpo}" não encontrado.`);
  }

  const lista = usuario.inventario[tipo];
  if (!lista.includes(itemId)) {
    if (cobrarMoedas) {
      if ((usuario.moedas || 0) < (item.preco || 0)) {
        throw new Error('Moedas insuficientes para adquirir este item.');
      }
      usuario.moedas -= item.preco || 0;
    }
    lista.push(itemId);
  }

  if (equipar) {
    const chaveEquip = tipo === 'armas' ? 'arma' : 'escudo';
    usuario.inventario.equipado[chaveEquip] = itemId;
  }

  usuario.atualizadoEm = new Date().toISOString();
  await salvarBanco(banco);
  return usuario;
}

/**
 * Equipa uma arma ou escudo já presente no inventário do usuário.
 * @param {string} nome
 * @param {{tipo: 'armas'|'escudos', itemId: string}} opcoes
 * @returns {Promise<object>}
 */
export async function equiparItemUsuario(nome, { tipo, itemId }) {
  if (tipo !== 'armas' && tipo !== 'escudos') {
    throw new Error('Tipo de item inválido. Use "armas" ou "escudos".');
  }

  const nomeLimpo = normalizarNome(nome);
  const banco = await lerBanco();
  const usuario = banco.usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
  if (!usuario) {
    throw new Error(`Usuário "${nomeLimpo}" não encontrado.`);
  }

  if (!usuario.inventario[tipo].includes(itemId)) {
    throw new Error(`Usuário não possui o item "${itemId}" no inventário.`);
  }

  const chaveEquip = tipo === 'armas' ? 'arma' : 'escudo';
  usuario.inventario.equipado[chaveEquip] = itemId;
  usuario.atualizadoEm = new Date().toISOString();
  await salvarBanco(banco);
  return usuario;
}

/**
 * Registra o resultado de uma partida e recompensa moedas para futuras aquisições.
 * @param {string} nome
 * @param {{venceu: boolean}} resultado
 * @returns {Promise<object>}
 */
export async function registrarResultadoPartida(nome, { venceu }) {
  const nomeLimpo = normalizarNome(nome);
  const banco = await lerBanco();
  const usuario = banco.usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
  if (!usuario) {
    throw new Error(`Usuário "${nomeLimpo}" não encontrado.`);
  }

  usuario.estatisticas.partidas += 1;
  if (venceu) {
    usuario.estatisticas.vitorias += 1;
    usuario.moedas = (usuario.moedas || 0) + 25;
  } else {
    usuario.estatisticas.derrotas += 1;
    usuario.moedas = (usuario.moedas || 0) + 10;
  }

  usuario.atualizadoEm = new Date().toISOString();
  await salvarBanco(banco);
  return usuario;
}
