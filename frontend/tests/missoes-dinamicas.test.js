import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarSistemaMissoes({ nuvemMock = null } = {}) {
  const store = new Map();
  const elementos = {};
  const ctx = {
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    JSON,
    Promise,
    Set,
    Map,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(String(k), String(v)),
      removeItem: (k) => store.delete(String(k))
    },
    document: {
      readyState: 'loading',
      getElementById: (id) => elementos[id] || null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    PvpNuvem: nuvemMock
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.createContext(ctx);
  for (const rel of ['scripts/espada.js', 'scripts/escudo.js', 'scripts/moeda.js', 'scripts/missoes-dinamicas.js', 'scripts/missoes.js']) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
  }
  return { ctx, store };
}

test('gera 5 missões ativas com IDs únicos, 10 modelos oficiais e sem repetição', async () => {
  const { ctx } = await carregarSistemaMissoes();
  const md = ctx.MissoesDinamicas;

  assert.equal(Object.keys(md.MODELOS).length, 10);
  const ativas = md.listarAtivas();
  assert.equal(ativas.length, 5);
  assert.equal(ativas.filter((m) => m.ciclo === 'diaria').length, 3);
  assert.equal(ativas.filter((m) => m.ciclo.startsWith('reciclavel')).length, 2);

  const ids = new Set(ativas.map((m) => m.id));
  const modelos = new Set(ativas.map((m) => m.modeloId));
  assert.equal(ids.size, 5);
  assert.equal(modelos.size, 5);
});

test('Modelo 3 (Maestria) sorteia apenas equipamentos possuídos e não entra em loop com kit inicial', async () => {
  const { ctx } = await carregarSistemaMissoes();
  const md = ctx.MissoesDinamicas;

  // Jogador possui apenas guerreiro
  const invInicial = { espadas: ['guerreiro'], escudos: ['guerreiro'] };
  for (let i = 0; i < 15; i++) {
    const ctxGen = { rng: Math.random, inventario: invInicial, agora: Date.now() };
    const spec = md.MODELOS.maestria_equipamento.gerar(ctxGen);
    assert.equal(spec.params.equipamentoId, 'guerreiro');
    assert.ok(spec.recompensaMoedas >= 10 && spec.recompensaMoedas <= 20);
  }

  // Avaliação respeita tipo e ID do equipamento
  const missaoEspadaSolar = {
    params: { tipoEquipamento: 'espada', equipamentoId: 'solar', equipamentoNome: 'Lâmina Solar' }
  };
  assert.equal(md.MODELOS.maestria_equipamento.avaliar(missaoEspadaSolar, md.normalizarResumoPartida({ venceu: true, espadaId: 'cyber' })), false);
  assert.equal(md.MODELOS.maestria_equipamento.avaliar(missaoEspadaSolar, md.normalizarResumoPartida({ venceu: true, espadaId: 'solar' })), 1);
});

test('avalia corretamente todos os 10 modelos, trava de 15s, regra única de escudo/dano e streak', async () => {
  const { ctx } = await carregarSistemaMissoes();
  const md = ctx.MissoesDinamicas;
  const M = md.MODELOS;
  const norm = md.normalizarResumoPartida;

  // Modelo 1: Caçador de Bots
  const m1 = { params: { dificuldade: 'dificil' } };
  assert.equal(M.vitorias_bots.avaliar(m1, norm({ modo: 'bot', dificuldade: 'medio', venceu: true })), false);
  assert.equal(M.vitorias_bots.avaliar(m1, norm({ modo: 'bot', dificuldade: 'dificil', venceu: true })), 1);

  // Modelo 2: Online com trava < 15s anti-combine
  const m2 = { params: { duracaoMinSeg: 15 } };
  assert.equal(M.vitorias_online.avaliar(m2, norm({ modo: 'online', venceu: true, duracaoSeg: 14.9 })), false);
  assert.equal(M.vitorias_online.avaliar(m2, norm({ modo: 'online', venceu: true, duracaoSeg: 15 })), 1);

  // Modelo 4: Vitória rápida
  const m4 = { params: { alvo: 'bot_medio_mais', minNivel: 2, maxSegundos: 45 } };
  assert.equal(M.vitoria_rapida.avaliar(m4, norm({ modo: 'bot', dificuldade: 'medio', venceu: true, duracaoSeg: 46 })), false);
  assert.equal(M.vitoria_rapida.avaliar(m4, norm({ modo: 'bot', dificuldade: 'medio', venceu: true, duracaoSeg: 32 })), 1);

  // Modelo 5: Defesa Sólida (dano bloqueado no escudo NÃO entra em danoSofrido)
  const m5 = { params: { maxPerdaPct: 10, alvo: 'bot_medio_mais', minNivel: 2 } };
  assert.equal(M.defesa_solida.avaliar(m5, norm({ modo: 'bot', dificuldade: 'dificil', venceu: true, danoSofrido: 0, vidaMax: 100, usouEscudo: true })), 1);
  assert.equal(M.defesa_solida.avaliar(m5, norm({ modo: 'bot', dificuldade: 'dificil', venceu: true, danoSofrido: 16, vidaMax: 100 })), false);

  // Modelo 6: Streak (derrota reseta progresso se incompleta)
  const m6 = { params: { alvo: 'bots_medio_mais' } };
  assert.equal(M.sequencia_vitorias.avaliar(m6, norm({ modo: 'bot', dificuldade: 'medio', venceu: true })), 1);
  assert.equal(M.sequencia_vitorias.avaliar(m6, norm({ modo: 'bot', dificuldade: 'medio', venceu: false })), 'reset_se_incompleta');

  // Modelo 7: Dano acumulado
  const m7 = { params: { alvo: 'qualquer' } };
  assert.equal(M.dano_total.avaliar(m7, norm({ modo: 'bot', danoCausado: 120 })), 120);

  // Modelo 8: Sobrevivência alta (vitória ou derrota conta, requer >= tempo e dano mínimo)
  const m8 = { params: { dificuldade: 'impossivel', minSegundos: 60, danoMinimo: 10 } };
  assert.equal(M.sobrevivencia_alta.avaliar(m8, norm({ modo: 'bot', dificuldade: 'impossivel', venceu: false, duracaoSeg: 65, danoCausado: 24 })), 1);
  assert.equal(M.sobrevivencia_alta.avaliar(m8, norm({ modo: 'bot', dificuldade: 'impossivel', venceu: false, duracaoSeg: 65, danoCausado: 0 })), false);

  // Modelo 9: Engajamento (trava 15s, vitória ou derrota)
  const m9 = { params: { alvo: 'qualquer', duracaoMinSeg: 15 } };
  assert.equal(M.engajamento.avaliar(m9, norm({ modo: 'bot', venceu: false, duracaoSeg: 10 })), false);
  assert.equal(M.engajamento.avaliar(m9, norm({ modo: 'bot', venceu: false, duracaoSeg: 20 })), 1);

  // Modelo 10: Desafio extremo (usouEscudo=true falha sem_escudo; bloqueio não marca danoSofrido)
  const m10Escudo = { params: { dificuldade: 'dificil', restricao: 'sem_escudo' } };
  assert.equal(M.desafio_extremo.avaliar(m10Escudo, norm({ modo: 'bot', dificuldade: 'dificil', venceu: true, usouEscudo: true, danoSofrido: 0 })), false);
  assert.equal(M.desafio_extremo.avaliar(m10Escudo, norm({ modo: 'bot', dificuldade: 'dificil', venceu: true, usouEscudo: false, danoSofrido: 8 })), 1);

  const m10ZeroDano = { params: { dificuldade: 'impossivel', restricao: 'sem_dano' } };
  assert.equal(M.desafio_extremo.avaliar(m10ZeroDano, norm({ modo: 'bot', dificuldade: 'impossivel', venceu: true, usouEscudo: true, danoSofrido: 0 })), 1);
  assert.equal(M.desafio_extremo.avaliar(m10ZeroDano, norm({ modo: 'bot', dificuldade: 'impossivel', venceu: true, usouEscudo: false, danoSofrido: 8 })), false);
});

test('reciclagem automática substitui sem repetir modelo na vaga, e reset 24h renova diárias e cooldown online', async () => {
  const { ctx } = await carregarSistemaMissoes();
  const md = ctx.MissoesDinamicas;
  const t0 = 1700000000000;

  md.hidratar({
    versao: 1,
    streakAtual: 0,
    melhorStreak: 0,
    proximoResetDiario: t0 + md.INTERVALO_RESET_24H_MS,
    cooldownOnlineAte: null,
    ultimoModeloPorVaga: { diaria_1: 'vitorias_bots', reciclavel_1: 'vitorias_online' },
    ativas: [
      { id: 'd1', vaga: 'diaria_1', modeloId: 'vitorias_bots', titulo: 'Caçador', descricao: 'x', progresso: 1, meta: 1, recompensaMoedas: 10, recompensaTickets: 0, resgatada: false, params: { dificuldade: 'facil' } },
      { id: 'd2', vaga: 'diaria_2', modeloId: 'defesa_solida', titulo: 'Armadura', descricao: 'x', progresso: 0, meta: 2, recompensaMoedas: 15, recompensaTickets: 0, resgatada: false, params: { maxPerdaPct: 20, alvo: 'bot_medio_mais', minNivel: 2 } },
      { id: 'd3', vaga: 'diaria_3', modeloId: 'engajamento', titulo: 'Veterano', descricao: 'x', progresso: 0, meta: 3, recompensaMoedas: 5, recompensaTickets: 1, resgatada: false, params: { alvo: 'qualquer', duracaoMinSeg: 15 } },
      { id: 'r1', vaga: 'reciclavel_1', modeloId: 'vitorias_online', titulo: 'Gladiador', descricao: 'x', progresso: 0, meta: 1, recompensaMoedas: 15, recompensaTickets: 10, resgatada: false, params: { duracaoMinSeg: 15 } },
      { id: 'r2', vaga: 'reciclavel_2', modeloId: 'dano_total', titulo: 'Brutal', descricao: 'x', progresso: 0, meta: 300, recompensaMoedas: 10, recompensaTickets: 0, resgatada: false, params: { alvo: 'qualquer' } }
    ]
  }, t0);

  // Vencer partida online rápida (<15s) NÃO conta para Gladiador nem Veterano
  md.registrarPartida({ modo: 'online', venceu: true, duracaoSeg: 10, danoCausado: 100 }, t0 + 1000);
  let r1 = md.listarAtivas(t0 + 1000).find((m) => m.vaga === 'reciclavel_1');
  assert.equal(r1.progresso, 0);

  // Vencer partida online válida (>=15s) completa Gladiador
  md.registrarPartida({ modo: 'online', venceu: true, duracaoSeg: 22, danoCausado: 100 }, t0 + 2000);
  r1 = md.listarAtivas(t0 + 2000).find((m) => m.vaga === 'reciclavel_1');
  assert.equal(r1.progresso, 1);

  // Resgatar offline recicla reciclavel_1 por outro modelo (nunca vitorias_online seguido) e ativa cooldown 24h
  const resR1 = await md.resgatar('r1', { agora: t0 + 3000 });
  assert.equal(resR1.ok, true);
  assert.equal(resR1.validadoSupabase, false);
  assert.equal(resR1.reciclou, true);
  assert.notEqual(resR1.novaMissao.modeloId, 'vitorias_online');
  assert.equal(ctx.LaminaCoin.saldo(), 15);
  assert.equal(ctx.LaminaCoin.tickets(), 10);

  const estadoApos = md.exportar();
  assert.equal(estadoApos.cooldownOnlineAte, t0 + 3000 + md.INTERVALO_RESET_24H_MS);

  // Após 24h, reset diário renova as vagas diárias (sem repetir vitorias_bots em diaria_1)
  const mudou = md.verificarReset(t0 + md.INTERVALO_RESET_24H_MS + 1000);
  assert.equal(mudou, true);
  const novaD1 = md.listarAtivas(t0 + md.INTERVALO_RESET_24H_MS + 1000).find((m) => m.vaga === 'diaria_1');
  assert.notEqual(novaD1.id, 'd1');
  assert.notEqual(novaD1.modeloId, 'vitorias_bots');
});

test('quando conectado ao Supabase, resgate valida pela RPC antes de atualizar saldo e falha segura se RPC negar', async () => {
  let chamadasRpc = 0;
  let permitirRpc = true;
  const nuvemMock = {
    usuario: { id: 'user-uuid-1' },
    perfil: { id: 'user-uuid-1', moedas: 20, itens: { tickets: 2 } },
    async resgatarMissaoDinamica(payload) {
      chamadasRpc += 1;
      if (!permitirRpc) return { ok: false, erro: 'Recompensa recusada pelo servidor.' };
      return {
        ok: true,
        dados: {
          saldoMoedas: 20 + payload.moedas,
          saldoTickets: 2 + payload.tickets,
          missoesConcluidas: 1
        }
      };
    }
  };

  const { ctx } = await carregarSistemaMissoes({ nuvemMock });
  ctx.LaminaCoin.hidratar({ saldo: 20, tickets: 2, personagens: ['guerreiro'], espadas: ['guerreiro'], escudos: ['guerreiro'] });
  const md = ctx.MissoesDinamicas;
  const t0 = 1700000000000;

  md.hidratar({
    versao: 1,
    proximoResetDiario: t0 + md.INTERVALO_RESET_24H_MS,
    ativas: [
      { id: 'd_supa_1', vaga: 'diaria_1', modeloId: 'vitorias_bots', titulo: 'Caçador', descricao: 'x', progresso: 1, meta: 1, recompensaMoedas: 15, recompensaTickets: 0, resgatada: false, params: { dificuldade: 'facil' } }
    ]
  }, t0);

  // Caso 1: RPC nega -> não altera saldo nem marca resgatada
  permitirRpc = false;
  const negado = await md.resgatar('d_supa_1', { agora: t0 + 500 });
  assert.equal(negado.ok, false);
  assert.equal(ctx.LaminaCoin.saldo(), 20);
  assert.equal(md.listarAtivas(t0 + 500).find((m) => m.id === 'd_supa_1').resgatada, false);

  // Caso 2: RPC aprova -> atualiza saldo com valor retornado do servidor
  permitirRpc = true;
  const aprovado = await md.resgatar('d_supa_1', { agora: t0 + 600 });
  assert.equal(aprovado.ok, true);
  assert.equal(aprovado.validadoSupabase, true);
  assert.equal(chamadasRpc, 2);
  assert.equal(ctx.LaminaCoin.saldo(), 35);
  assert.equal(md.listarAtivas(t0 + 600).find((m) => m.id === 'd_supa_1').resgatada, true);
});

test('SQL e migration da RPC resgatar_missao_dinamica qualificam missoes_concluidas e definem #variable_conflict use_column', async () => {
  const raizBackend = resolve(raizFrontend, '..', 'backend');
  const sqlRef = await readFile(join(raizBackend, 'database/missoes-dinamicas-supabase.sql'), 'utf8');
  const sqlMig = await readFile(join(raizBackend, 'prisma/migrations/20261217000016_fix_rpc_resgatar_missao/migration.sql'), 'utf8');

  for (const sql of [sqlRef, sqlMig]) {
    assert.match(sql, /#variable_conflict use_column/);
    assert.match(sql, /select\s+p\.moedas,\s+p\.itens,\s+p\.missoes_concluidas,\s+p\.missoes/i);
    assert.match(sql, /from\s+public\.perfis\s+as\s+p/i);
    assert.match(sql, /update\s+public\.perfis\s+as\s+p/i);
  }
});
