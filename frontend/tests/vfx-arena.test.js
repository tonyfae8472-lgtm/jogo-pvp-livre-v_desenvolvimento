import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarMockElemento(id) {
  const classes = new Set(['hidden']);
  return {
    id,
    textContent: '',
    offsetWidth: 100,
    classList: {
      add: (...list) => list.forEach(c => classes.add(c)),
      remove: (...list) => list.forEach(c => classes.delete(c)),
      contains: (c) => classes.has(c)
    }
  };
}

function criarMockCanvasCtx() {
  const gradStub = { addColorStop: () => {} };
  return {
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    fill: () => {},
    stroke: () => {},
    strokeText: () => {},
    fillText: () => {},
    createLinearGradient: () => gradStub,
    createRadialGradient: () => gradStub
  };
}

async function carregarVfxContexto() {
  const codigo = await readFile(join(raizFrontend, 'scripts/vfx-arena.js'), 'utf8');
  const elementos = {
    'combo-hud': criarMockElemento('combo-hud'),
    'combo-num': criarMockElemento('combo-num'),
    'combo-label': criarMockElemento('combo-label')
  };
  const ctx = {
    window: null,
    document: {
      getElementById: (id) => elementos[id] || null
    },
    Math,
    Number,
    Array
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(codigo, ctx);
  return { vfx: ctx.PvpVfxArena, elementos };
}

test('PvpVfxArena gerencia combo (COMBO!, BRUTAL!, FINALIZADOR!), reset e expiração', async () => {
  const { vfx, elementos } = await carregarVfxContexto();

  assert.equal(vfx.registrarHitCombo('p1').nivel, 'nenhum');
  assert.equal(elementos['combo-hud'].classList.contains('hidden'), true);

  // 2x a 4x -> COMBO!
  const c2 = vfx.registrarHitCombo('p1');
  assert.equal(c2.contagem, 2);
  assert.equal(c2.rotulo, 'COMBO!');
  assert.equal(c2.nivel, 'normal');
  assert.equal(elementos['combo-hud'].classList.contains('hidden'), false);
  assert.equal(elementos['combo-num'].textContent, '2x');
  assert.equal(elementos['combo-label'].textContent, 'COMBO!');

  // 5x a 9x -> BRUTAL!
  vfx.registrarHitCombo('p1');
  vfx.registrarHitCombo('p1');
  const c5 = vfx.registrarHitCombo('p1');
  assert.equal(c5.contagem, 5);
  assert.equal(c5.rotulo, 'BRUTAL!');
  assert.equal(c5.nivel, 'brutal');
  assert.equal(elementos['combo-hud'].classList.contains('combo-brutal'), true);

  // 10x+ -> FINALIZADOR!
  for (let i = 0; i < 5; i++) vfx.registrarHitCombo('p1');
  const c10 = vfx.obterEstadoCombo();
  assert.equal(c10.contagem, 10);
  assert.equal(c10.rotulo, 'FINALIZADOR!');
  assert.equal(c10.nivel, 'finalizador');
  assert.equal(elementos['combo-hud'].classList.contains('combo-finalizador'), true);

  // Dano recebido pelo jogador reseta combo
  vfx.registrarHitCombo('p2');
  assert.equal(vfx.obterEstadoCombo().contagem, 0);
  assert.equal(elementos['combo-hud'].classList.contains('hidden'), true);

  // Expiração por tempo
  vfx.registrarHitCombo('p1');
  vfx.registrarHitCombo('p1');
  assert.equal(vfx.obterEstadoCombo().contagem, 2);
  for (let t = 0; t < 200; t++) vfx.atualizar(1);
  assert.equal(vfx.obterEstadoCombo().contagem, 0);
});

test('PvpVfxArena desenha rastros P1/P2, arcos de corte, explosão final, -999, BLOQUEOU! e burst de vitória sem falhas', async () => {
  const { vfx } = await carregarVfxContexto();
  const mockCtx = criarMockCanvasCtx();

  vfx.emitirRastroMovimento(400, 760, 17, -18, 'p1', { forcar: true, pulo: true });
  vfx.emitirRastroMovimento(1400, 760, -16, 0, 'p2', { forcar: true });
  vfx.emitirArcoCorte(500, 720, 1, -0.35, { lado: 'p1', forte: true });
  vfx.emitirNumeroDano(540, 700, 22, { forte: true });
  vfx.emitirBloqueio(510, 680);
  vfx.emitirFaiscasMetalicas(520, 720, 1, true);
  vfx.dispararExplosaoFinal(1100, 720, 1);
  vfx.emitirNumeroDano(1100, 660, 999, true, { final: true });

  vfx.atualizar(1);
  vfx.desenharMundo(mockCtx);
  vfx.desenharVitoriaBurst(mockCtx, 960, 260, 30, true);
  vfx.limpar();
});

test('contratos visuais de HUD glassmorphism, trava 16+ de sangue, derrubada, capa fluida e pôr do sol estão íntegros', async () => {
  const hudHtml = await readFile(join(raizFrontend, 'pages/hud.html'), 'utf8');
  for (const id of ['combo-hud', 'combo-num', 'combo-label', 'combo-flash-bg', 'hp-p1', 'hp-p2', 'btn-pausa']) {
    assert.ok(hudHtml.includes(`id="${id}"`), `ID ausente em hud.html: ${id}`);
  }

  const hudCss = await readFile(join(raizFrontend, 'css/hud.css'), 'utf8');
  assert.match(hudCss, /backdrop-filter:\s*blur\(/);
  assert.match(hudCss, /#hp-p1\s*\{/);
  assert.match(hudCss, /#hp-p2\s*\{/);
  assert.match(hudCss, /\.combo-hud\.combo-brutal/);
  assert.match(hudCss, /\.combo-hud\.combo-finalizador/);

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /function sanguePermitido\s*\(/);
  assert.match(motor, /!ehMenor16\(\)\s*&&\s*C\.video\.sangue!==false/);
  assert.match(motor, /emitirFaiscasMetalicas/);
  assert.match(motor, /derrubado/);
  assert.match(motor, /FighterRigV2/);
  assert.match(motor, /PvpVfxArena/);
  assert.match(motor, /desenharVitoriaBurst/);
  assert.match(motor, /particulasDouradas/);
});
