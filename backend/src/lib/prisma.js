/**
 * @file backend/src/lib/prisma.js
 * @description Instância compartilhada do Prisma Client conectada ao PostgreSQL do Supabase.
 */

import './env.js';
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/**
 * Testa a conexão ativa com o PostgreSQL do Supabase via Prisma.
 * @returns {Promise<{conectado: boolean, erro?: string}>}
 */
export async function testarConexaoPrisma() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { conectado: true };
  } catch (erro) {
    return {
      conectado: false,
      erro: erro instanceof Error ? erro.message : String(erro)
    };
  }
}

/**
 * Fecha a pool de conexões do Prisma (usado ao encerrar scripts/testes).
 */
export async function desconectarPrisma() {
  await prisma.$disconnect();
}
