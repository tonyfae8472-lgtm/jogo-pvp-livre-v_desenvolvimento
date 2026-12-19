import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarMockCtxCanvas() {
  const grad = { addColorStop: () => {} };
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
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    fillRect: () => {},
    clip: () => {},
    fill: () => {},
    stroke: () => {},
    strokeText: () => {},
    fillText: () => {},
    drawImage: () => {},
    clearRect: () => {},
    setTransform: () => {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad
  };
}

async function carregarRigContexto() {
  const rigCodigo = await readFile(join(raizFrontend, 'scripts/fighterRigV2.js'), 'utf8');
  const vfxCodigo = await readFile(join(raizFrontend, 'scripts/vfx-arena.js'), 'utf8');
  const ctx = {
    window: null,
    document: {
      getElementById: () => null,
      createElement: () => ({ width: 400, height: 340, getContext: () => criarMockCtxCanvas() })
    },
    Math,
    Number,
    Array,
    Set,
    Object
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(vfxCodigo, ctx);
  vm.runInNewContext(rigCodigo, ctx);
  return { rig: ctx.FighterRigV2, vfx: ctx.PvpVfxArena };
}

test('sistema antigo foi removido e esfera azul/anel laranja eliminados por completo', async () => {
  assert.equal(existsSync(join(raizFrontend, 'scripts/animacao-procedural.js')), false);
  assert.equal(existsSync(join(raizFrontend, 'tests/animacao-procedural.test.js')), false);

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  for (const antigo of ['function desenharCorpo', 'function capsula', 'function membro', 'function ik(', 'function cabeca(', 'function tronco(', 'function capa(', 'PvpAnimacao']) {
    assert.equal(motor.includes(antigo), false, `Função/símbolo antigo ainda presente em script.js: ${antigo}`);
  }
  assert.match(motor, /FighterRigV2\.desenharLutador/);
  assert.match(motor, /FighterRigV2\.desenharOverlayMundo/);

  const efeitos = await readFile(join(raizFrontend, 'scripts/efeitos.js'), 'utf8');
  const efeitosCss = await readFile(join(raizFrontend, 'css/efeitos.css'), 'utf8');
  for (const classeEsfera of ['fx-clarao-radial', 'fx-onda-choque', 'fx-onda-choque-interna', 'fx-foco-final']) {
    assert.equal(efeitos.includes(classeEsfera), false, `Esfera/anel antigo ainda presente em efeitos.js: ${classeEsfera}`);
    assert.equal(efeitosCss.includes(classeEsfera), false, `Esfera/anel antigo ainda presente em efeitos.css: ${classeEsfera}`);
  }
});

test('FighterRigV2 interpola exatamente as 9 juntas obrigatórias e nunca altera x, y, vx ou vy', async () => {
  const { rig } = await carregarRigContexto();

  const criarEnt = () => ({
    x: 420, y: 740, width: 85, height: 130, vx: 0, vy: -21,
    noChao: false, direcao: 1, fase: 0, mov: 0, slotAtivo: 1,
    animAtaque: 0, cooldownAtaque: 0, atacando: false, dashTicks: 0,
    derrubado: false, ehOponente: false, skin: 'guerreiro', trail: [],
    ataqueEstado: null
  });

  const semAtaque = criarEnt();
  const comAtaqueAereo = criarEnt();
  semAtaque.rigState = rig.criarEstado(semAtaque);
  comAtaqueAereo.rigState = rig.criarEstado(comAtaqueAereo);

  const juntas = [
    'pelvisY', 'torsoDeg', 'headDeg',
    'frontThighDeg', 'frontShinDeg', 'backThighDeg', 'backShinDeg',
    'armDeg', 'swordDeg'
  ];
  for (const j of juntas) {
    assert.equal(typeof semAtaque.rigState.pose[j], 'number', `Junta ausente: ${j}`);
  }

  const GRAVIDADE = 1.16;
  const Y_CHAO = 907;
  for (let tick = 0; tick < 45; tick++) {
    [semAtaque, comAtaqueAereo].forEach((e) => {
      e.vy += GRAVIDADE;
      e.y += e.vy;
      if (e.y < 72) { e.y = 72; if (e.vy < 0) e.vy = 0; }
      if (e.y + e.height >= Y_CHAO) { e.y = Y_CHAO - e.height; e.vy = 0; e.noChao = true; }
    });

    comAtaqueAereo.atacando = true;
    comAtaqueAereo.animAtaque = 16;
    rig.atualizar(semAtaque, { tempo: tick, vel: 0, dx: 0, dy: semAtaque.vy });
    rig.atualizar(comAtaqueAereo, { tempo: tick, vel: 0, dx: 0, dy: comAtaqueAereo.vy });

    assert.equal(comAtaqueAereo.y, semAtaque.y);
    assert.equal(comAtaqueAereo.vy, semAtaque.vy);
  }
  assert.equal(comAtaqueAereo.noChao, true);
});

test('FighterRigV2 atinge keyframes exatos, giro 360°, capa travada <=70%, fantasma 80ms, finisher -999 e getup 4 poses', async () => {
  const { rig, vfx } = await carregarRigContexto();
  const mockCtx = criarMockCtxCanvas();
  const skin = {
    pele: '#c48a61', metal: '#98a4b2', metalEsc: '#4d545e', ouro: '#d8a63c',
    pano: '#8e2222', panoEsc: '#4a0f0f', couro: '#6b4526',
    emissivo: null, capa: true, capuz: false, penacho: '#c22a2a'
  };

  const ent = {
    x: 400, y: 777, width: 85, height: 130, vx: 0, vy: 0,
    noChao: true, direcao: 1, fase: 0, mov: 0, slotAtivo: 1,
    animAtaque: 0, cooldownAtaque: 0, atacando: false, dashTicks: 0,
    derrubado: false, ehOponente: false, skin: 'guerreiro', trail: [],
    ataqueEstado: null
  };
  ent.rigState = rig.criarEstado(ent);

  // 1. IDLE
  for (let i = 0; i < 20; i++) rig.atualizar(ent, { tempo: i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'IDLE');
  assert.ok(Math.abs(ent.rigState.pose.torsoDeg - 8) < 2.2);
  assert.ok(Math.abs(ent.rigState.pose.frontThighDeg - (-22)) < 1.5);

  // 2. RUN
  ent.mov = 1; ent.vx = 17;
  for (let i = 0; i < 20; i++) {
    ent.x += 17; ent.fase += 0.35;
    rig.atualizar(ent, { tempo: 20 + i, vel: 17, dx: 17, dy: 0 });
  }
  assert.equal(ent.rigState.estado, 'RUN');
  assert.ok(Math.abs(ent.rigState.pose.torsoDeg - 28) < 3.5);

  // 3. JUMP (subindo em tesoura)
  ent.noChao = false; ent.vy = -18;
  for (let i = 0; i < 16; i++) rig.atualizar(ent, { tempo: 40 + i, vel: 0, dx: 0, dy: -12 });
  assert.equal(ent.rigState.estado, 'JUMP');
  assert.ok(Math.abs(ent.rigState.pose.frontThighDeg - (-70)) < 3);
  assert.ok(Math.abs(ent.rigState.pose.frontShinDeg - 95) < 3);

  // 4. AIR_SPIN_SLASH (360° em ~333ms = 20 ticks + clone fantasma 80ms atrás)
  ent.atacando = true; ent.animAtaque = 20;
  ent.rigState.spinAtivo = true; ent.rigState.spinTick = 0; ent.rigState.spinDuracao = 20;
  for (let i = 0; i < 20; i++) {
    ent.x += 8;
    rig.atualizar(ent, { tempo: 60 + i, vel: 8, dx: 8, dy: 2, comboAtual: 4 });
  }
  assert.equal(ent.rigState.estado, 'AIR_SPIN_SLASH');
  assert.ok(ent.rigState.pose.bodySpinDeg >= 320, `Giro 360 esperado, obtido ${ent.rigState.pose.bodySpinDeg}`);
  assert.ok(ent.rigState.pose.frontThighDeg <= -85);
  assert.ok(ent.rigState.fantasmaVida > 0.5);
  rig.desenharOverlayMundo(mockCtx, ent, skin, { tempo: 80 });

  // 5. GROUND_SLASH (base baixa pelvisY: +12px)
  ent.rigState.spinAtivo = false; ent.noChao = true; ent.vy = 0;
  ent.ataqueEstado = { ativo: true, tick: 7, inicioAtivo: 5, fimAtivo: 11, duracao: 22 };
  for (let i = 0; i < 16; i++) rig.atualizar(ent, { tempo: 80 + i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'GROUND_SLASH');
  assert.ok(ent.rigState.pose.pelvisY > 9);
  assert.ok(Math.abs(ent.rigState.pose.torsoDeg - 32) < 4 || ent.rigState.pose.torsoDeg > 20);

  // 6. BLOCK (guarda de corpo inteiro vertical à frente, sem levantar o escudo acima da cabeça)
  ent.ataqueEstado = null; ent.atacando = false; ent.animAtaque = 0; ent.slotAtivo = 2;
  for (let i = 0; i < 20; i++) rig.atualizar(ent, { tempo: 100 + i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'BLOCK');
  assert.ok(Math.abs(ent.rigState.pose.torsoDeg - 4) < 2);
  assert.ok(Math.abs(ent.rigState.pose.armDeg - 8) < 2);
  assert.ok(Math.abs(ent.rigState.pose.swordDeg - 0) < 2);

  // 7. FINISHER_APEX -> FINISHER_SLASH
  ent.slotAtivo = 1;
  ent.rigState.finisherPapel = 'atacante';
  ent.rigState.finisherFase = 'apex';
  ent.rigState.finisherProgresso = 1;
  for (let i = 0; i < 18; i++) rig.atualizar(ent, { tempo: 120 + i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'FINISHER_APEX');
  assert.ok(Math.abs(ent.rigState.pose.torsoDeg - (-30)) < 2);
  assert.ok(Math.abs(ent.rigState.pose.armDeg - (-145)) < 2);
  assert.ok(Math.abs(ent.rigState.pose.swordDeg - (-165)) < 2);
  rig.desenharOverlayMundo(mockCtx, ent, skin, { tempo: 138 });

  ent.rigState.finisherFase = 'slash';
  ent.rigState.finisherProgresso = 1;
  for (let i = 0; i < 16; i++) rig.atualizar(ent, { tempo: 140 + i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'FINISHER_SLASH');
  assert.ok(ent.rigState.pose.torsoDeg > 28);
  assert.ok(ent.rigState.pose.armDeg > 45);

  // 8. DOWNED + CAPA travada em 70% do tronco + espada caída horizontal
  ent.rigState.finisherPapel = 'alvo';
  ent.rigState.finisherFase = 'downed';
  ent.derrubado = true;
  for (let i = 0; i < 20; i++) rig.atualizar(ent, { tempo: 160 + i, vel: 0, dx: 0, dy: 0 });
  assert.equal(ent.rigState.estado, 'DOWNED');
  assert.equal(ent.rigState.pose.espadaDropada, true);
  assert.ok(ent.rigState.pose.bodySpinDeg < -80);
  const pts = ent.rigState.capaPts;
  const distCapa = Math.hypot(pts[4].x - pts[0].x, pts[4].y - pts[0].y);
  const maxPermitido = ent.height * 0.48 * 0.70 + 3; // 70% da altura do tronco + tolerância numérica
  assert.ok(distCapa <= maxPermitido, `Capa excedeu 70% do tronco: ${distCapa.toFixed(1)} > ${maxPermitido.toFixed(1)}`);

  rig.desenharLutador(mockCtx, ent, skin, {
    tempo: 180,
    desenharEspada: () => {},
    desenharEscudo: () => {}
  });

  // 9. GETUP em 4 poses
  ent.derrubado = false;
  rig.iniciarGetUp(ent);
  const etapas = [];
  for (let t = 0; t < 76; t++) {
    rig.atualizar(ent, { tempo: 190 + t, vel: 0, dx: 0, dy: 0 });
    const st = ent.rigState.estado;
    if (etapas[etapas.length - 1] !== st) etapas.push(st);
  }
  assert.deepEqual(etapas, ['GETUP_SIT', 'GETUP_KNEEL', 'GETUP_STAND', 'GETUP_READY', 'IDLE']);

  // 10. VFX arco em foice no finalizador sem esfera azul
  vfx.emitirArcoFoice(900, 740, 1, 'p1');
  vfx.dispararExplosaoFinal(900, 740, 1, 'p1');
  vfx.atualizar(1);
  vfx.desenharMundo(mockCtx);
  vfx.desenharVitoriaBurst(mockCtx, 960, 260, 25, true);
});

test('script.js aplica pushbox (>=52px), danos de espada (8, 14, 16), escudo apenas defensivo frontal/costas, teto anti-voo, margem de derrota e pontuação de vida no HUD', async () => {
  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /BODY_PUSH_MIN_DIST\s*=\s*56/);
  assert.match(motor, /TETO_ARENA_Y\s*=\s*72/);
  assert.match(motor, /MARGEM_DERROTA_X\s*=\s*LARG_BARREIRA\s*\+\s*90/);
  assert.match(motor, /function\s+aplicarSeparacaoCorpos/);
  assert.match(motor, /function\s+aplicarKnockbackGolpe/);
  assert.match(motor, /function\s+escudoBloqueiaAtaque/);
  assert.match(motor, /let dano\s*=\s*8;/);
  assert.match(motor, /dano\s*=\s*14;/);
  assert.match(motor, /dano\s*=\s*16;/);
  assert.equal(/dano\s*=\s*atk\.tipo==='forte'\s*\?\s*5\s*:\s*2;/.test(motor), false, 'Escudo não deve mais causar dano 2/5');
  assert.match(motor, /if\(entidade\.slotAtivo\s*!==\s*1\)\s*return;/);
  assert.match(motor, /if\(entidade\.slotAtivo\s*===\s*2\)\s*return;/);
  assert.match(motor, /hp-txt-p1/);
  assert.match(motor, /hp-txt-p2/);

  // Valida lógica pura de escudoBloqueiaAtaque (frontal bloqueia, costas fura)
  const mEscudo = motor.match(/function escudoBloqueiaAtaque\([\s\S]*?\n\}/);
  assert.ok(mEscudo);
  const escudoBloqueiaAtaque = vm.runInNewContext(`(${mEscudo[0]})`);
  const alvoDir = { x: 500, width: 85, direcao: 1, slotAtivo: 2 };
  const alvoEsq = { x: 500, width: 85, direcao: -1, slotAtivo: 2 };
  assert.equal(escudoBloqueiaAtaque({ x: 650, width: 85 }, alvoDir), true, 'Frente direita deve bloquear');
  assert.equal(escudoBloqueiaAtaque({ x: 350, width: 85 }, alvoDir), false, 'Costas direita deve furar');
  assert.equal(escudoBloqueiaAtaque({ x: 350, width: 85 }, alvoEsq), true, 'Frente esquerda deve bloquear');
  assert.equal(escudoBloqueiaAtaque({ x: 650, width: 85 }, alvoEsq), false, 'Costas esquerda deve furar');
  assert.equal(escudoBloqueiaAtaque({ x: 650, width: 85 }, { ...alvoDir, slotAtivo: 1 }), false, 'Sem escudo não bloqueia');

  const hudHtml = await readFile(join(raizFrontend, 'pages/hud.html'), 'utf8');
  assert.ok(hudHtml.includes('id="hp-txt-p1"'), 'ID ausente no HUD: hp-txt-p1');
  assert.ok(hudHtml.includes('id="hp-txt-p2"'), 'ID ausente no HUD: hp-txt-p2');
  assert.ok(hudHtml.includes('100 / 100'));

  // Nunca altera vy do atacante dentro de executarAtaque
  const mAtaque = motor.match(/function executarAtaque\([\s\S]*?\nfunction processarBotIA/);
  assert.ok(mAtaque);
  assert.equal(/entidade\.vy\s*=|jogador\.vy\s*=/.test(mAtaque[0]), false);
});
