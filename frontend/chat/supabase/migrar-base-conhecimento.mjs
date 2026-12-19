/**
 * @file frontend/chat/supabase/migrar-base-conhecimento.mjs
 * @description Aplica a modelagem SQL e realiza upsert idempotente da base de
 * conhecimento (frontend/chat/data) no Supabase PostgreSQL, mantendo os arquivos
 * locais intactos e sem subir o motor da IA (frontend/chat/engine).
 */

import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PASTA_CHAT = resolve(__dirname, '..');
const PASTA_DATA = join(PASTA_CHAT, 'data');
const PASTA_MEMORY = join(PASTA_CHAT, 'memory');
const RAIZ_PROJETO = resolve(PASTA_CHAT, '..', '..');
const CAMINHO_SQL = join(__dirname, 'supabase_chat_knowledge.sql');

function carregarEnvArquivo(caminhoEnv) {
  return readFile(caminhoEnv, 'utf8').then((conteudo) => {
    const vars = {};
    for (const linhaBruta of conteudo.split(/\r?\n/)) {
      const linha = linhaBruta.trim();
      if (!linha || linha.startsWith('#')) continue;
      const idx = linha.indexOf('=');
      if (idx <= 0) continue;
      const chave = linha.slice(0, idx).trim();
      let valor = linha.slice(idx + 1).trim();
      if (
        (valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'"))
      ) {
        valor = valor.slice(1, -1);
      }
      vars[chave] = valor;
    }
    return vars;
  });
}

function classificarCategoria(slug) {
  if (
    slug.startsWith('loja_') ||
    slug === 'itens_operador' ||
    slug === 'missoes' ||
    slug === 'missoes_dinamicas' ||
    slug === 'missao_reciclada' ||
    slug === 'tickets_online' ||
    slug === 'economia_jogo' ||
    slug === 'progressao_alugueis' ||
    slug === 'farm_moedas_tickets' ||
    slug === 'combinacao_mistura_louca' ||
    slug === 'emotes_pos_luta'
  ) {
    return 'loja';
  }
  if (slug.startsWith('bot_') || slug.startsWith('bots_') || slug === 'modo_bots') return 'bots';
  if (slug.startsWith('config_') || slug === 'controles_mobile' || slug === 'otimizacao_desempenho' || slug === 'replays_locais') return 'configuracoes';
  if (slug.startsWith('modo_') || slug.startsWith('modos_') || slug === 'resgate_codigo' || slug === 'tela_final_partida' || slug === 'revanche_pos_partida') return 'modos';
  if (slug.startsWith('combate_') || slug.startsWith('arena_') || slug === 'golpes_finais_vfx' || slug === 'dicas_combate_estrategia' || slug === 'guia_iniciantes' || slug === 'reliquias_combate') return 'combate';
  if (
    slug.startsWith('amigos_') ||
    slug === 'ranking' ||
    slug.startsWith('conta_') ||
    slug === 'recuperar_senha' ||
    slug === 'sistema_denuncia' ||
    slug === 'privacidade_inspecao' ||
    slug === 'maestria_patentes'
  ) {
    return 'social';
  }
  if (
    slug.startsWith('sobre_') ||
    slug.startsWith('historia_') ||
    slug.startsWith('resumo_') ||
    slug.startsWith('detalhado_') ||
    slug.startsWith('visao_') ||
    slug === 'ia_acoes_interface'
  ) {
    return 'sobre';
  }
  return 'geral';
}

function extrairDadosLocais(caminhoBase, caminhoDataset) {
  return Promise.all([readFile(caminhoBase, 'utf8'), readFile(caminhoDataset, 'utf8')]).then(
    ([srcBase, srcDataset]) => {
      const contexto = vm.createContext({});
      vm.runInContext(
        `${srcBase}\n${srcDataset}\nglobalThis.__DADOS__ = { BASE, RESPOSTAS_VARIAVEIS, INDEFINIDOS, DATASET_TREINO };`,
        contexto
      );
      return contexto.__DADOS__;
    }
  );
}

function extrairComandosSql(sqlTexto) {
  const semComentarios = sqlTexto
    .split(/\r?\n/)
    .filter((linha) => !linha.trim().startsWith('--'))
    .join('\n');

  return semComentarios
    .split(';')
    .map((cmd) => cmd.trim())
    .filter(Boolean);
}

async function main() {
  const caminhoEnvBackend = join(RAIZ_PROJETO, 'backend', '.env');
  const envBackend = existsSync(caminhoEnvBackend) ? await carregarEnvArquivo(caminhoEnvBackend) : {};
  const databaseUrl =
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL ||
    envBackend.DIRECT_URL ||
    envBackend.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DIRECT_URL/DATABASE_URL não encontrado em process.env nem em backend/.env.');
  }

  const arquivosMemory = existsSync(PASTA_MEMORY) ? await readdir(PASTA_MEMORY) : [];
  console.log(
    `[Migracao] chat/memory verificada: ${arquivosMemory.length} arquivo(s) encontrado(s).`
  );

  const { BASE, RESPOSTAS_VARIAVEIS, INDEFINIDOS, DATASET_TREINO } = await extrairDadosLocais(
    join(PASTA_DATA, 'base-conhecimento.js'),
    join(PASTA_DATA, 'dataset-treino.js')
  );

  const requireBackend = createRequire(join(RAIZ_PROJETO, 'backend', 'package.json'));
  const { PrismaClient } = requireBackend('@prisma/client');
  const prisma = new PrismaClient({
    datasourceUrl: databaseUrl
  });

  try {
    const sqlConteudo = await readFile(CAMINHO_SQL, 'utf8');
    const comandos = extrairComandosSql(sqlConteudo);
    for (const cmd of comandos) {
      await prisma.$executeRawUnsafe(cmd);
    }
    console.log(`[Migracao] DDL + RLS executados com sucesso (${comandos.length} comandos).`);

    const entradasBase = Object.entries(BASE);
    for (let i = 0; i < entradasBase.length; i++) {
      const [slug, entrada] = entradasBase[i];
      const categoria = classificarCategoria(slug);
      const resumosJson = JSON.stringify(entrada.resumos || []);
      const detalhadosJson = JSON.stringify(entrada.detalhados || []);

      await prisma.$executeRaw`
        insert into public.chat_base_conhecimento (
          slug, titulo, categoria, resumos, detalhados, ordem, ativo, atualizado_em
        ) values (
          ${slug},
          ${entrada.titulo},
          ${categoria},
          ${resumosJson}::jsonb,
          ${detalhadosJson}::jsonb,
          ${i + 1},
          true,
          now()
        )
        on conflict (slug) do update set
          titulo = excluded.titulo,
          categoria = excluded.categoria,
          resumos = excluded.resumos,
          detalhados = excluded.detalhados,
          ordem = excluded.ordem,
          ativo = excluded.ativo,
          atualizado_em = now()
      `;
    }

    const entradasVariaveis = Object.entries(RESPOSTAS_VARIAVEIS);
    for (let i = 0; i < entradasVariaveis.length; i++) {
      const [chave, variacoes] = entradasVariaveis[i];
      const variacoesJson = JSON.stringify(variacoes || []);

      await prisma.$executeRaw`
        insert into public.chat_respostas_variaveis (
          chave, variacoes, ordem, ativo, atualizado_em
        ) values (
          ${chave},
          ${variacoesJson}::jsonb,
          ${i + 1},
          true,
          now()
        )
        on conflict (chave) do update set
          variacoes = excluded.variacoes,
          ordem = excluded.ordem,
          ativo = excluded.ativo,
          atualizado_em = now()
      `;
    }

    const entradasIndefinidos = Object.entries(INDEFINIDOS);
    for (let i = 0; i < entradasIndefinidos.length; i++) {
      const [slug, item] = entradasIndefinidos[i];
      const respostasJson = JSON.stringify(item.respostas || []);

      await prisma.$executeRaw`
        insert into public.chat_topicos_indefinidos (
          slug, titulo, respostas, ordem, ativo, atualizado_em
        ) values (
          ${slug},
          ${item.titulo},
          ${respostasJson}::jsonb,
          ${i + 1},
          true,
          now()
        )
        on conflict (slug) do update set
          titulo = excluded.titulo,
          respostas = excluded.respostas,
          ordem = excluded.ordem,
          ativo = excluded.ativo,
          atualizado_em = now()
      `;
    }

    for (let i = 0; i < DATASET_TREINO.length; i++) {
      const item = DATASET_TREINO[i];
      const textosJson = JSON.stringify(item.textos || []);

      await prisma.$executeRaw`
        insert into public.chat_dataset_treino (
          intent, textos, ordem, ativo, atualizado_em
        ) values (
          ${item.intent},
          ${textosJson}::jsonb,
          ${i + 1},
          true,
          now()
        )
        on conflict (intent) do update set
          textos = excluded.textos,
          ordem = excluded.ordem,
          ativo = excluded.ativo,
          atualizado_em = now()
      `;
    }

    const [contagemBase] = await prisma.$queryRaw`select count(*)::int as total from public.chat_base_conhecimento`;
    const [contagemVar] = await prisma.$queryRaw`select count(*)::int as total from public.chat_respostas_variaveis`;
    const [contagemIndef] = await prisma.$queryRaw`select count(*)::int as total from public.chat_topicos_indefinidos`;
    const [contagemDataset] = await prisma.$queryRaw`select count(*)::int as total from public.chat_dataset_treino`;

    console.log('[Migracao] Upsert concluído sem duplicatas:', {
      chat_base_conhecimento: contagemBase?.total ?? 0,
      chat_respostas_variaveis: contagemVar?.total ?? 0,
      chat_topicos_indefinidos: contagemIndef?.total ?? 0,
      chat_dataset_treino: contagemDataset?.total ?? 0
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro) => {
  console.error('[Migracao] Erro:', erro);
  process.exitCode = 1;
});
