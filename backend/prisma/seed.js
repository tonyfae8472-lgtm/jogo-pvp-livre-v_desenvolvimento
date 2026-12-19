/**
 * @file backend/prisma/seed.js
 * @description Seed idempotente do Prisma ORM para popular catálogo, recompensas e usuário inicial no Supabase.
 */

import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, '../.env') });
const caminhoEnvFront = resolve(__dirname, '../../frontend/.env');
if (existsSync(caminhoEnvFront)) {
  dotenv.config({ path: caminhoEnvFront, override: false });
}

const prisma = new PrismaClient();

const RECOMPENSAS = [
  { posicao: 1, moedas: 500 },
  { posicao: 2, moedas: 300 },
  { posicao: 3, moedas: 150 }
];

const ITENS_CATALOGO = [
  {
    id: 'espada_ferro',
    categoria: 'armas',
    nome: 'Espada de Ferro',
    descricao: 'Lâmina padrão equilibrada para duelos rápidos.',
    dano: 8,
    alcance: 155,
    danoAtaque: null,
    reducaoDano: null,
    preco: 0,
    raridade: 'comum',
    inicial: true
  },
  {
    id: 'espada_aco_real',
    categoria: 'armas',
    nome: 'Espada de Aço Real',
    descricao: 'Forjada para maior alcance e golpes mais pesados.',
    dano: 10,
    alcance: 162,
    danoAtaque: null,
    reducaoDano: null,
    preco: 100,
    raridade: 'raro',
    inicial: false
  },
  {
    id: 'lamina_arcana',
    categoria: 'armas',
    nome: 'Lâmina Arcana',
    descricao: 'Espada rúnica imbuída em energia sombria.',
    dano: 11,
    alcance: 168,
    danoAtaque: null,
    reducaoDano: null,
    preco: 200,
    raridade: 'epico',
    inicial: false
  },
  {
    id: 'lamina_cibernetica',
    categoria: 'armas',
    nome: 'Lâmina Cibernética',
    descricao: 'Fio energizado de alta precisão com corte ampliado.',
    dano: 12,
    alcance: 170,
    danoAtaque: null,
    reducaoDano: null,
    preco: 250,
    raridade: 'epico',
    inicial: false
  },
  {
    id: 'escudo_madeira',
    categoria: 'escudos',
    nome: 'Escudo de Carvalho',
    descricao: 'Escudo exclusivamente defensivo que bloqueia 100% do dano frontal (vulnerável pelas costas).',
    dano: null,
    alcance: null,
    danoAtaque: 0,
    reducaoDano: 1.0,
    preco: 0,
    raridade: 'comum',
    inicial: true
  },
  {
    id: 'escudo_aco',
    categoria: 'escudos',
    nome: 'Escudo de Aço Reforçado',
    descricao: 'Escudo exclusivamente defensivo que bloqueia 100% do dano frontal (vulnerável pelas costas).',
    dano: null,
    alcance: null,
    danoAtaque: 0,
    reducaoDano: 1.0,
    preco: 120,
    raridade: 'raro',
    inicial: false
  },
  {
    id: 'egide_cibernetica',
    categoria: 'escudos',
    nome: 'Égide Cibernética',
    descricao: 'Escudo exclusivamente defensivo que bloqueia 100% do dano frontal (vulnerável pelas costas).',
    dano: null,
    alcance: null,
    danoAtaque: 0,
    reducaoDano: 1.0,
    preco: 280,
    raridade: 'epico',
    inicial: false
  }
];

async function executarSeed() {
  for (const r of RECOMPENSAS) {
    await prisma.recompensaRanking.upsert({
      where: { posicao: r.posicao },
      update: { moedas: r.moedas },
      create: r
    });
  }

  for (const item of ITENS_CATALOGO) {
    await prisma.itemCatalogo.upsert({
      where: { id: item.id },
      update: {
        categoria: item.categoria,
        nome: item.nome,
        descricao: item.descricao,
        dano: item.dano,
        alcance: item.alcance,
        danoAtaque: item.danoAtaque,
        reducaoDano: item.reducaoDano,
        preco: item.preco,
        raridade: item.raridade,
        inicial: item.inicial
      },
      create: item
    });
  }

  const senhaDemo = process.env.SEED_DEMO_PASSWORD || 'PvpLivre123!';
  const senhaHash = await bcrypt.hash(senhaDemo, 10);

  await prisma.usuario.upsert({
    where: { email: 'guardiao@pvplivre.local' },
    update: {},
    create: {
      nome: 'Guardiao',
      email: 'guardiao@pvplivre.local',
      senhaHash,
      skin: 'guerreiro',
      moedas: 50,
      inventario: {
        armas: ['espada_ferro'],
        escudos: ['escudo_madeira'],
        equipado: { arma: 'espada_ferro', escudo: 'escudo_madeira' }
      },
      estatisticas: { partidas: 0, vitorias: 0, derrotas: 0 }
    }
  });

  const configuracoesApp = [];
  if (process.env.PIESOCKET_CLUSTER_ID && process.env.PIESOCKET_API_KEY) {
    configuracoesApp.push({
      chave: 'piesocket',
      publica: true,
      valor: {
        clusterId: process.env.PIESOCKET_CLUSTER_ID.trim(),
        apiKey: process.env.PIESOCKET_API_KEY.trim()
      }
    });
  }
  if (process.env.DOACAO_PIX_CHAVE) {
    configuracoesApp.push({
      chave: 'doacao_pix',
      publica: true,
      valor: {
        chave: process.env.DOACAO_PIX_CHAVE.trim()
      }
    });
  }
  if (process.env.FIREBASE_API_KEY && process.env.FIREBASE_PROJECT_ID) {
    configuracoesApp.push({
      chave: 'firebase_web',
      publica: true,
      valor: {
        apiKey: process.env.FIREBASE_API_KEY.trim(),
        authDomain: (process.env.FIREBASE_AUTH_DOMAIN || '').trim(),
        projectId: process.env.FIREBASE_PROJECT_ID.trim(),
        storageBucket: (process.env.FIREBASE_STORAGE_BUCKET || '').trim(),
        messagingSenderId: (process.env.FIREBASE_MESSAGING_SENDER_ID || '').trim(),
        appId: (process.env.FIREBASE_APP_ID || '').trim(),
        measurementId: (process.env.FIREBASE_MEASUREMENT_ID || '').trim()
      }
    });
  }

  for (const cfg of configuracoesApp) {
    await prisma.configuracaoApp.upsert({
      where: { chave: cfg.chave },
      update: { valor: cfg.valor, publica: cfg.publica },
      create: cfg
    });
  }

  console.log(
    `[Seed] Concluído no Supabase: ${RECOMPENSAS.length} recompensas, ${ITENS_CATALOGO.length} itens de catálogo, ${configuracoesApp.length} configurações de app e usuário inicial verificados.`
  );
}

executarSeed()
  .catch((erro) => {
    console.error('[Seed] Erro ao popular banco:', erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
