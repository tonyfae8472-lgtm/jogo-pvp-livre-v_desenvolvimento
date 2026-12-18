import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarContextoProgressao({ incluirChat = false } = {}) {
  const store = new Map();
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
      getElementById: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  for (const rel of ['scripts/espada.js', 'scripts/escudo.js', 'scripts/moeda.js', 'scripts/progressao-economia.js', 'scripts/missoes-dinamicas.js', 'scripts/missoes.js']) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
  }

  if (incluirChat) {
    for (const rel of [
      'chat/data/base-conhecimento.js',
      'chat/data/dataset-treino.js',
      'chat/engine/filtro-respeito.js',
      'chat/engine/calculadora.js',
      'chat/engine/rede-neural.js',
      'chat/engine/memoria-contexto.js',
      'chat/engine/motor-decisao.js'
    ]) {
      vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
    }
  }

  return { ctx, store };
}

test('CONFIG_ECONOMIA centraliza preços e escada linear + visibilidade cega bloqueiam degraus futuros', async () => {
  const { ctx } = await carregarContextoProgressao();
  const { CONFIG_ECONOMIA: cfg, PvpProgressao: prog, LaminaCoin: lc } = ctx;

  assert.ok(cfg && cfg.bots && cfg.equipamentos && cfg.recursos);
  assert.equal(prog.botJogavel('fácil'), true);
  assert.equal(prog.botJogavel('médio'), false);

  // Visibilidade cega: apenas médio expõe preço; difícil e impossível ficam ocultos como bloqueado_cego
  const estMedio = prog.obterEstadoBot('médio');
  const estDificil = prog.obterEstadoBot('difícil');
  const estImpossivel = prog.obterEstadoBot('impossível');
  assert.equal(estMedio.status, 'proximo');
  assert.equal(estMedio.visivelPreco, true);
  assert.equal(estDificil.status, 'bloqueado_cego');
  assert.equal(estDificil.visivelPreco, false);
  assert.equal(estDificil.precoCompra, undefined);
  assert.equal(estImpossivel.status, 'bloqueado_cego');
  assert.equal(estImpossivel.visivelPreco, false);

  // Não permite comprar Difícil sem ter comprado Médio definitivamente
  lc.ganhar(500);
  const tentativaPular = prog.comprarBot('difícil');
  assert.equal(tentativaPular.ok, false);
  assert.equal(tentativaPular.motivo, 'ordem_linear');

  // Alugar Médio por 24h libera para jogar, MAS não libera compra de Difícil
  const t0 = 1700000000000;
  const aluguelMedio = prog.alugarBot('médio', { agora: t0 });
  assert.equal(aluguelMedio.ok, true);
  assert.equal(prog.botJogavel('médio', t0 + 1000), true);
  assert.equal(prog.obterEstadoBot('difícil', t0 + 1000).status, 'bloqueado_cego');

  // Após 24h UTC, aluguel expira e Médio volta a ficar bloqueado
  assert.equal(prog.botJogavel('médio', t0 + cfg.DURACAO_ALUGUEL_MS + 1), false);

  // Comprar Médio em definitivo revela e libera Difícil como próximo da fila
  assert.equal(prog.comprarBot('médio', { agora: t0 + cfg.DURACAO_ALUGUEL_MS + 2 }).ok, true);
  const novoDificil = prog.obterEstadoBot('difícil');
  assert.equal(novoDificil.status, 'proximo');
  assert.equal(novoDificil.visivelPreco, true);
  assert.equal(novoDificil.precoCompra, cfg.bots.precos['difícil'].compra);
});

test('aluguel 24h de equipamento libera uso temporário e expira após 24h UTC', async () => {
  const { ctx } = await carregarContextoProgressao();
  const { CONFIG_ECONOMIA: cfg, PvpProgressao: prog, LaminaCoin: lc } = ctx;
  const t0 = 1700010000000;

  lc.ganhar(20);
  assert.equal(prog.equipamentoDisponivel('espada', 'solar', t0), false);

  const alug = prog.alugarEquipamento('espada', 'solar', { agora: t0 });
  assert.equal(alug.ok, true);
  assert.equal(lc.saldo(), 20 - cfg.equipamentos.espada.solar.aluguel24h);
  assert.equal(prog.equipamentoDisponivel('espada', 'solar', t0 + 3600000), true);

  // Passadas 24h UTC, expiração limpa o aluguel e equipamento não está mais disponível
  const exp = prog.limparExpirados(t0 + cfg.DURACAO_ALUGUEL_MS + 1);
  assert.equal(exp.alterou, true);
  assert.equal(exp.equipamentosExpirados[0].id, 'solar');
  assert.equal(prog.equipamentoDisponivel('espada', 'solar', t0 + cfg.DURACAO_ALUGUEL_MS + 1), false);
});

test('PvP Online só libera quando todos os 4 bots estiverem liberados e derrotados (tutorialCompleto = true)', async () => {
  const { ctx } = await carregarContextoProgressao();
  const { PvpProgressao: prog, LaminaCoin: lc } = ctx;
  const t0 = 1700020000000;

  assert.equal(prog.podeJogarOnline(), false);
  lc.ganhar(1000);

  // Derrotar fácil apenas não libera
  let r = prog.registrarVitoriaBot('fácil', t0);
  assert.equal(r.tutorialRecemCompleto, false);
  assert.equal(prog.podeJogarOnline(), false);

  // Comprar médio, difícil e impossível e derrotar médio/difícil ainda não libera sem impossível
  assert.equal(prog.comprarBot('médio', { agora: t0 }).ok, true);
  assert.equal(prog.comprarBot('difícil', { agora: t0 }).ok, true);
  assert.equal(prog.comprarBot('impossível', { agora: t0 }).ok, true);
  prog.registrarVitoriaBot('médio', t0);
  prog.registrarVitoriaBot('difícil', t0);
  assert.equal(prog.podeJogarOnline(), false);

  // Derrotar impossível com todos os 4 liberados e derrotados completa o tutorial!
  r = prog.registrarVitoriaBot('impossível', t0);
  assert.equal(r.tutorialRecemCompleto, true);
  assert.equal(prog.podeJogarOnline(), true);
});

test('menu de Missões começa bloqueado sem acumular progresso e desbloqueia por compra fixa única', async () => {
  const { ctx } = await carregarContextoProgressao();
  const { CONFIG_ECONOMIA: cfg, PvpProgressao: prog, LaminaCoin: lc, Missoes: mis } = ctx;

  assert.equal(prog.missoesDesbloqueadas(), false);

  // Partida vencida enquanto missões estão bloqueadas NÃO acumula progresso
  mis.registrarPartida({ modo: 'bot', dificuldade: 'facil', venceu: true, duracaoSeg: 25, danoCausado: 100 });
  assert.equal(mis.exportar().vitoriasTotal, 0);

  // Compra sem saldo falha
  assert.equal(prog.comprarMissoes().ok, false);

  // Compra fixa com saldo suficiente desbloqueia permanentemente e permite progresso
  lc.ganhar(cfg.recursos.missoes.compra);
  const comp = prog.comprarMissoes();
  assert.equal(comp.ok, true);
  assert.equal(prog.missoesDesbloqueadas(), true);
  assert.equal(lc.saldo(), 0);

  mis.registrarPartida({ modo: 'bot', dificuldade: 'facil', venceu: true, duracaoSeg: 25, danoCausado: 100 });
  assert.equal(mis.exportar().vitoriasTotal, 1);
});

test('Suporte 24h Básico limita escopo gratuito e Suporte Completo libera toda a base', async () => {
  const { ctx } = await carregarContextoProgressao({ incluirChat: true });
  const { CONFIG_ECONOMIA: cfg, PvpProgressao: prog, LaminaCoin: lc } = ctx;

  // No modo Básico: controles / escudo / objetivo funcionam; ranking / preços avançados avisam sobre Suporte Completo
  const rBasicoControles = vm.runInContext('responderMensagem("quais sao os controles do jogo?", { modoBasico: true })', ctx);
  assert.ok(rBasicoControles && rBasicoControles.intentId !== 'suporte_basico_restrito');

  const rBasicoEscudo = vm.runInContext('responderMensagem("o que o escudo faz?", { modoBasico: true })', ctx);
  assert.ok(rBasicoEscudo && rBasicoEscudo.intentId !== 'suporte_basico_restrito');

  const rBasicoRanking = vm.runInContext('responderMensagem("como funciona o ranking global?", { modoBasico: true })', ctx);
  assert.equal(rBasicoRanking.intentId, 'suporte_basico_restrito');
  assert.match(rBasicoRanking.texto, /Suporte Completo/i);

  // No modo Básico, resumo do jogo e preços de loja também devem ser bloqueados
  const rBasicoResumo = vm.runInContext('responderMensagem("faça um resumo do jogo?", { modoBasico: true })', ctx);
  assert.equal(rBasicoResumo.intentId, 'suporte_basico_restrito');

  const rBasicoLoja = vm.runInContext('responderMensagem("quais espadas existem na loja?", { modoBasico: true })', ctx);
  assert.equal(rBasicoLoja.intentId, 'suporte_basico_restrito');

  // Dúvidas essenciais de iniciantes, combate, bloqueio, relíquias e dicas PvP funcionam no Básico
  assert.equal(vm.runInContext('responderMensagem("como joga?", { modoBasico: true }).intentId', ctx), 'guia_iniciantes');
  assert.equal(vm.runInContext('responderMensagem("como bloqueia?", { modoBasico: true }).intentId', ctx), 'combate_controles');
  assert.equal(vm.runInContext('responderMensagem("como muda os controles?", { modoBasico: true }).intentId', ctx), 'config_controles');
  assert.equal(vm.runInContext('responderMensagem("como funcionam as reliquias?", { modoBasico: true }).intentId', ctx), 'reliquias_combate');
  assert.equal(vm.runInContext('responderMensagem("quanto custam as reliquias?", { modoBasico: true }).intentId', ctx), 'suporte_basico_restrito');

  const rBasicoDicas = vm.runInContext('responderMensagem("me de dicas de combate no pvp", { modoBasico: true })', ctx);
  assert.equal(rBasicoDicas.intentId, 'dicas_combate_estrategia');

  // Comprar Suporte Completo com LâminaCoins desbloqueia acesso total
  assert.equal(prog.suporteCompletoDesbloqueado(), false);
  lc.ganhar(cfg.recursos.suporteCompleto.compra);
  assert.equal(prog.comprarSuporteCompleto().ok, true);
  assert.equal(prog.suporteCompletoDesbloqueado(), true);

  const rCompletoRanking = vm.runInContext('responderMensagem("como funciona o ranking global?", { modoBasico: false })', ctx);
  assert.notEqual(rCompletoRanking.intentId, 'suporte_basico_restrito');
});
