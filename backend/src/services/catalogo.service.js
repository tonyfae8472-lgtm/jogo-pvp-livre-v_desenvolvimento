/**
 * @file backend/src/services/catalogo.service.js
 * @description Serviço de leitura do catálogo oficial de armas e escudos no Supabase (Prisma).
 */

import { prisma } from '../lib/prisma.js';

/**
 * Retorna o catálogo completo de armas e escudos diretamente do Supabase.
 * @returns {Promise<{versao: number, armas: Array, escudos: Array}>}
 */
export async function obterCatalogo() {
  const itens = await prisma.itemCatalogo.findMany({
    orderBy: [{ preco: 'asc' }, { id: 'asc' }]
  });

  const armas = [];
  const escudos = [];

  for (const item of itens) {
    if (item.categoria === 'armas') {
      armas.push({
        id: item.id,
        nome: item.nome,
        descricao: item.descricao,
        dano: item.dano,
        alcance: item.alcance,
        preco: item.preco,
        raridade: item.raridade,
        inicial: item.inicial
      });
    } else if (item.categoria === 'escudos') {
      escudos.push({
        id: item.id,
        nome: item.nome,
        descricao: item.descricao,
        danoAtaque: item.danoAtaque,
        reducaoDano: item.reducaoDano,
        preco: item.preco,
        raridade: item.raridade,
        inicial: item.inicial
      });
    }
  }

  return { versao: 1, armas, escudos };
}
