import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarModulosReliquiasControles() {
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

  for (const rel of ['scripts/moeda.js', 'scripts/reliquias.js', 'scripts/controles.js']) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
  }
  return { ctx, store };
}

test('PvpReliquias inicia com 1 slot, expande ate 5 com LaminaCoins e suporta novas reliquias nos slots 4 e 5', async () => {
  const { ctx } = await carregarModulosReliquiasControles();
  const { PvpReliquias: rel, LaminaCoin: lc } = ctx;

  assert.equal(rel.slotsDesbloqueados(), 1);
  assert.equal(rel.obterListaCatalogo().length, 3);
  assert.ok(rel.obterInfo('orbe_eter'));
  assert.ok(rel.obterInfo('sigilo_ferro'));
  assert.ok(rel.obterInfo('nucleo_sobrecarga'));

  // Sem saldo não expande slot
  const semSaldo = rel.desbloquearProximoSlot(lc);
  assert.equal(semSaldo.ok, false);
  assert.equal(semSaldo.motivo, 'saldo');

  // Expansão progressiva 1 -> 5
  lc.ganhar(600);
  for (let esperado = 2; esperado <= 5; esperado++) {
    const res = rel.desbloquearProximoSlot(lc);
    assert.equal(res.ok, true);
    assert.equal(res.slotsDesbloqueados, esperado);
  }
  assert.equal(rel.desbloquearProximoSlot(lc).motivo, 'limite_maximo');

  // Compra e equipa as 3 iniciais
  assert.equal(rel.comprar('orbe_eter', lc).ok, true);
  assert.equal(rel.comprar('sigilo_ferro', lc).ok, true);
  assert.equal(rel.comprar('nucleo_sobrecarga', lc).ok, true);
  const slots = rel.obterSlots();
  assert.equal(slots[0].id, 'orbe_eter');
  assert.equal(slots[1].id, 'sigilo_ferro');
  assert.equal(slots[2].id, 'nucleo_sobrecarga');

  // Extensível para slots 4 e 5
  assert.equal(rel.registrarReliquia({ id: 'chama_solar', nome: 'Chama Solar', preco: 70, cooldownTicks: 600 }), true);
  assert.equal(rel.comprar('chama_solar', lc).ok, true);
  assert.equal(rel.obterSlots()[3].id, 'chama_solar');
});

test('PvpReliquias combate 60Hz aplica cooldowns, absorcao do Sigilo de Ferro (normal e parry) e overclock', async () => {
  const { ctx } = await carregarModulosReliquiasControles();
  const { PvpReliquias: rel, LaminaCoin: lc } = ctx;
  lc.ganhar(500);
  rel.desbloquearProximoSlot(lc);
  rel.desbloquearProximoSlot(lc);
  rel.comprar('orbe_eter', lc);
  rel.comprar('sigilo_ferro', lc);
  rel.comprar('nucleo_sobrecarga', lc);

  const st = rel.criarEstadoCombate();
  // Ativar Orbe no slot 0
  const a0 = rel.ativarSlotCombate(st, 0);
  assert.equal(a0.ok, true);
  assert.ok(st.ativos.orbe_eter > 0);
  assert.equal(rel.ativarSlotCombate(st, 0).motivo, 'recarga');

  // Simula parry recente -> Sigilo de Ferro reforçado (36 HP absorção)
  st.parrySucessoTicks = 60;
  const a1 = rel.ativarSlotCombate(st, 1);
  assert.equal(a1.ok, true);
  assert.equal(a1.reforcado, true);
  assert.equal(st.escudoAbsorcao, 36);

  const abs1 = rel.absorverDano(st, 14);
  assert.equal(abs1.absorvido, 14);
  assert.equal(abs1.danoFinal, 0);
  assert.equal(st.escudoAbsorcao, 22);

  // Avança ticks até cooldown zerar
  for (let t = 0; t < 900; t++) rel.atualizarCombateTick(st);
  assert.equal(st.cooldowns[0], 0);
  assert.equal(st.escudoAbsorcao, 0);
});

test('PvpControles suporta primaria/secundaria por code, conflito Trocar/Substituir, limpeza e flags 60Hz', async () => {
  const { ctx } = await carregarModulosReliquiasControles();
  const { PvpControles: ctrl } = ctx;

  let mapa = ctrl.padraoMapa();
  assert.equal(mapa.jump.p, 'Space');
  assert.equal(mapa.jump.s, 'KeyW');
  assert.equal(mapa.relic_1.p, 'Digit1');
  assert.equal(mapa.relic_5.p, 'Digit5');

  // Escape cancela
  assert.equal(ctrl.processarCaptura(mapa, 'jump', 'p', 'Escape').status, 'cancelado');

  // Backspace limpa secundária, mas bloqueia deixar ação essencial sem nenhuma tecla
  const limpaSec = ctrl.processarCaptura(mapa, 'jump', 's', 'Backspace');
  assert.equal(limpaSec.status, 'ok');
  assert.equal(limpaSec.mapa.jump.s, '');
  mapa = limpaSec.mapa;

  const bloqEssencial = ctrl.processarCaptura(mapa, 'jump', 'p', 'Delete');
  assert.equal(bloqEssencial.status, 'bloqueado_essencial');

  // Conflito: tentar colocar KeyD (de right) em ataqueForte
  const conf = ctrl.processarCaptura(mapa, 'ataqueForte', 'p', 'KeyD');
  assert.equal(conf.status, 'conflito');
  assert.equal(conf.conflito.conflitoAcao, 'right');

  // Trocar funciona mantendo 'right' com 'KeyK'
  const trocado = ctrl.resolverConflito(mapa, conf.conflito, 'trocar');
  assert.equal(trocado.ok, true);
  assert.equal(trocado.mapa.ataqueForte.p, 'KeyD');
  assert.equal(trocado.mapa.right.p, 'KeyK');

  // Se 'right' só tiver uma tecla, Substituir é bloqueado por ser essencial
  const mapaSemSecRight = ctrl.processarCaptura(trocado.mapa, 'right', 's', 'Backspace').mapa;
  const conf2 = ctrl.processarCaptura(mapaSemSecRight, 'dash', 'p', 'KeyK');
  assert.equal(conf2.status, 'conflito');
  const subBloq = ctrl.resolverConflito(mapaSemSecRight, conf2.conflito, 'substituir');
  assert.equal(subBloq.ok, false);
  assert.equal(subBloq.motivo, 'essencial_sem_tecla');

  // Coletor de flags abstratas por tick 60Hz (ambas teclas primária/secundária funcionam)
  const coletor = ctrl.criarColetorAcoes();
  coletor.registrarKeyDown('KeyW', ctrl.padraoMapa(), false);
  coletor.registrarKeyDown('Digit3', ctrl.padraoMapa(), false);
  const tick1 = coletor.resolverTick(ctrl.padraoMapa());
  assert.equal(tick1.jump, true);
  assert.equal(tick1.relics[2], true);
  const tick2 = coletor.resolverTick(ctrl.padraoMapa());
  assert.equal(tick2.relics[2], false);
  coletor.registrarKeyUp('KeyW');
  const tick3 = coletor.resolverTick(ctrl.padraoMapa());
  assert.equal(tick3.jump, false);
});
