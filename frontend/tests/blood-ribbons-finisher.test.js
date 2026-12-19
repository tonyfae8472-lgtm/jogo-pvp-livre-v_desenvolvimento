import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarMockCtxCanvas(chamadas) {
  const grad = { addColorStop: () => {} };
  const registrar = (nome) => {
    if (chamadas) chamadas.push(nome);
  };
  return {
    save: () => registrar('save'),
    restore: () => registrar('restore'),
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => registrar('ellipse'),
    fillRect: () => {},
    clip: () => {},
    fill: () => registrar('fill'),
    stroke: () => registrar('stroke'),
    strokeText: () => {},
    fillText: () => {},
    drawImage: () => registrar('drawImage'),
    clearRect: () => {},
    setTransform: () => {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad
  };
}

async function carregarModulosVfxContexto() {
  const bloodCodigo = await readFile(join(raizFrontend, 'scripts/bloodSystem.js'), 'utf8');
  const vfxCodigo = await readFile(join(raizFrontend, 'scripts/vfx-arena.js'), 'utf8');
  const rigCodigo = await readFile(join(raizFrontend, 'scripts/fighterRigV2.js'), 'utf8');
  const offscreenChamadas = [];
  const ctx = {
    window: null,
    document: {
      getElementById: () => null,
      createElement: () => ({
        width: 1920,
        height: 300,
        getContext: () => criarMockCtxCanvas(offscreenChamadas)
      })
    },
    Math,
    Number,
    Array,
    Set,
    Object
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(bloodCodigo, ctx);
  vm.runInNewContext(vfxCodigo, ctx);
  vm.runInNewContext(rigCodigo, ctx);
  return {
    blood: ctx.PvpBloodSystem,
    vfx: ctx.PvpVfxArena,
    rig: ctx.FighterRigV2,
    offscreenChamadas
  };
}

test('PvpBloodSystem respeita trava 16+, limita pool em 750 e acumula manchas no canvas offscreen', async () => {
  const { blood, offscreenChamadas } = await carregarModulosVfxContexto();

  assert.equal(blood.MAX_GOTAS, 750);
  assert.equal(blood.MAX_NEVOAS, 56);
  assert.equal(blood.MAX_JORROS, 12);

  // Com sangue bloqueado (16+ OFF), zero partículas/manchas podem ser criadas
  blood.emitirGota(700, 780, 1, 1, 3, 907, false);
  blood.emitirImpacto(700, 780, 1, { quantidade: 30, forca: 1.2, yChao: 907 }, false);
  blood.emitirRespingoCombo(700, 780, 1, 5, false);
  blood.emitirErupcaoFinal(700, 780, 1, false);
  blood.emitirPuffQueda(700, 903, false);
  blood.atualizar(907, false);
  const mOff = blood.obterMetricas();
  assert.equal(mOff.gotasAtivas, 0);
  assert.equal(mOff.nevoasAtivas, 0);
  assert.equal(mOff.jorrosAtivos, 0);
  assert.equal(mOff.possuiManchas, false);

  // emitirGota isolado (16+ ON) cria exatamente 1 gota e 0 névoas
  blood.emitirGota(710, 790, 2, 1, 3.2, 907, true);
  const mGota = blood.obterMetricas();
  assert.equal(mGota.gotasAtivas, 1);
  assert.equal(mGota.nevoasAtivas, 0);
  blood.limpar();

  const mockDesenhoOff = [];
  blood.desenharManchas(criarMockCtxCanvas(mockDesenhoOff), false);
  blood.desenharParticulas(criarMockCtxCanvas(mockDesenhoOff), false);
  assert.equal(mockDesenhoOff.length, 0);

  // Com sangue ativo (16+ ON) em 100%, object pool não ultrapassa 750 e manchas pintam o offscreen ao atingir o chão
  blood.definirIntensidade(100);
  blood.emitirImpacto(720, 820, 1, { quantidade: 36, forca: 1.25, yChao: 907 }, true);
  blood.emitirRespingoCombo(720, 800, 1, 6, true);
  blood.emitirErupcaoFinal(720, 810, 1, true);
  blood.emitirErupcaoFinal(720, 810, -1, true);
  blood.emitirErupcaoFinal(720, 810, 1, true);
  blood.emitirErupcaoFinal(720, 810, -1, true);

  const mPico = blood.obterMetricas();
  assert.ok(mPico.gotasAtivas > 200 && mPico.gotasAtivas <= 750, `Pool fora do limite: ${mPico.gotasAtivas}`);
  assert.ok(mPico.nevoasAtivas > 0, 'Névoa de sangue (Blood Mist) deveria estar ativa');
  assert.ok(mPico.jorrosAtivos > 0, 'Jorros arteriais pulsantes deveriam estar ativos');

  for (let i = 0; i < 65; i++) {
    blood.atualizar(907, true);
  }
  const mAposQueda = blood.obterMetricas();
  assert.equal(mAposQueda.possuiManchas, true, 'Gotas ao cair em yChao devem acumular manchas no canvas offscreen');
  assert.ok(offscreenChamadas.includes('ellipse'), 'Offscreen decal canvas deve receber elipses orgânicas');

  const mainDrawCalls = [];
  const mainCtx = criarMockCtxCanvas(mainDrawCalls);
  blood.desenharManchas(mainCtx, true);
  assert.ok(mainDrawCalls.includes('drawImage'), 'desenharManchas deve desenhar o buffer offscreen na arena');

  // Garante ausência de createRadialGradient dentro de desenharParticulas (sprite offscreen em cache)
  const bloodFonte = await readFile(join(raizFrontend, 'scripts/bloodSystem.js'), 'utf8');
  const blocoParticulas = bloodFonte.match(/function desenharParticulas[\s\S]*?\n    function limpar/);
  assert.ok(blocoParticulas);
  assert.equal(/createRadialGradient/.test(blocoParticulas[0]), false);

  blood.limpar();
  const mLimpo = blood.obterMetricas();
  assert.equal(mLimpo.gotasAtivas, 0);
  assert.equal(mLimpo.nevoasAtivas, 0);
  assert.equal(mLimpo.jorrosAtivos, 0);
  assert.equal(mLimpo.possuiManchas, false);
});

test('PvpVfxArena gera faixas azul/vermelha contínuas e explosão 360° de alta densidade no -999', async () => {
  const { vfx } = await carregarModulosVfxContexto();

  // Paletas oficiais das faixas P1 / P2
  const vfxFonte = await readFile(join(raizFrontend, 'scripts/vfx-arena.js'), 'utf8');
  assert.match(vfxFonte, /#e0f7ff/);
  assert.match(vfxFonte, /#00d4ff/);
  assert.match(vfxFonte, /#0066ff/);
  assert.match(vfxFonte, /#ff8a80/);
  assert.match(vfxFonte, /#ff1744/);
  assert.match(vfxFonte, /#b71c1c/);

  // Faixas de salto (corpo) e espada
  for (let i = 0; i < 12; i++) {
    vfx.atualizarFaixaCorpo('p1', 400 + i * 16, 760 - i * 12, true, 28);
    vfx.atualizarFaixaEspada('p1', 430 + i * 16, 700 - i * 8, 520 + i * 16, 650 - i * 12, true, false);
  }
  const cRibbons = vfx.obterContagens();
  assert.ok(cRibbons.faixaCorpoP1 >= 1 && cRibbons.faixaCorpoP1 <= 14);
  assert.ok(cRibbons.faixaEspadaP1 >= 1 && cRibbons.faixaEspadaP1 <= 8);

  // Dash gera 3 a 5 faixas horizontais
  vfx.limpar();
  vfx.emitirFaixasDash(600, 820, 1, 'p2');
  const cDash = vfx.obterContagens();
  assert.ok(cDash.rastros >= 3 && cDash.rastros <= 5, `Dash deveria gerar 3-5 faixas, gerou ${cDash.rastros}`);

  // Explosão -999 dispara 70-100 raios + 40-60 partículas flutuantes + detritos 10-16
  vfx.limpar();
  vfx.dispararExplosaoFinal(960, 740, 1, 'p1');
  vfx.emitirDetritos(960, 740, 1, 14);
  const cFim = vfx.obterContagens();
  assert.ok(cFim.raios >= 70 && cFim.raios <= 100, `Raios 360° esperados 70-100, obtido ${cFim.raios}`);
  assert.ok(cFim.fagulhas >= 40 && cFim.fagulhas <= 60, `Partículas flutuantes esperadas 40-60, obtido ${cFim.fagulhas}`);
  assert.ok(cFim.detritos >= 10 && cFim.detritos <= 16, `Detritos esperados 10-16, obtido ${cFim.detritos}`);

  const worldCalls = [];
  const worldCtx = criarMockCtxCanvas(worldCalls);
  vfx.atualizarFaixaCorpo('p1', 420, 760, true, 28);
  vfx.atualizarFaixaCorpo('p1', 440, 740, true, 28);
  vfx.atualizarFaixaCorpo('p1', 460, 720, false, 28); // quebra de continuidade
  vfx.atualizarFaixaCorpo('p1', 900, 760, true, 28);
  vfx.atualizarFaixaCorpo('p1', 920, 740, true, 28);
  vfx.atualizarFaixaEspada('p1', 430, 700, 520, 650, true, false);
  vfx.atualizarFaixaEspada('p1', 450, 710, 540, 660, false, false); // quebra entre golpes
  vfx.atualizarFaixaEspada('p1', 880, 700, 970, 650, true, false);
  vfx.atualizarFaixaEspada('p1', 900, 710, 990, 660, true, false);

  vfx.desenharFundoMundo(worldCtx);
  vfx.desenharMundo(worldCtx);
  assert.ok(worldCalls.includes('fill'));
});

test('FighterRigV2 fornece pontos da lâmina no mundo e timing ~0.75x consistente com script.js', async () => {
  const { rig } = await carregarModulosVfxContexto();

  const ent = {
    x: 500, y: 777, width: 85, height: 130, vx: 0, vy: 0,
    noChao: true, direcao: 1, fase: 0, mov: 0, slotAtivo: 1,
    animAtaque: 17, cooldownAtaque: 0, atacando: true, dashTicks: 0,
    derrubado: false, ehOponente: false, skin: 'guerreiro', trail: [],
    ataqueEstado: { ativo: true, tick: 7, inicioAtivo: 4, fimAtivo: 10, duracao: 17 }
  };
  ent.rigState = rig.criarEstado(ent);

  rig.atualizar(ent, { tempo: 10, vel: 0, dx: 0, dy: 0, animAtaqueDur: 17 });
  const pts = rig.obterPontosLaminaMundo(ent);
  assert.ok(pts && Number.isFinite(pts.bx) && Number.isFinite(pts.tx));
  assert.ok(Math.hypot(pts.tx - pts.bx, pts.ty - pts.by) > 40);

  // Espada caída não emite rastro de lâmina ativo
  ent.rigState.pose.espadaDropada = true;
  assert.equal(rig.obterPontosLaminaMundo(ent), null);

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /ANIM_ATAQUE_DUR=17/);
  assert.match(motor, /spinDuracao=20/);
  assert.match(motor, /congelamentoMs:\(choqueAereo\|\|golpeForte\|\|comboHit>=4\)\?75:45/);
  assert.match(motor, /congelamentoMs:130/);
  assert.match(motor, /if\(t===23\)/);
  assert.match(motor, /PvpBloodSystem\.emitirImpacto/);
  assert.match(motor, /PvpBloodSystem\.emitirErupcaoFinal/);
  assert.match(motor, /PvpBloodSystem\.desenharManchas/);
  assert.match(motor, /PvpVfxArena\.atualizarFaixaCorpo/);
  assert.match(motor, /PvpVfxArena\.atualizarFaixaEspada/);
  assert.match(motor, /PvpVfxArena\.desenharFundoMundo/);
  assert.match(motor, /ESTADOS\.FINISHER_APEX/);
  assert.match(motor, /ESTADOS\.FINISHER_SLASH/);
  assert.equal(/ESTADOS\.FINISHER\b(?!_)/.test(motor), false, 'Enum inválido ESTADOS.FINISHER não deve existir em script.js');
  assert.match(motor, /quantidadeSangue:5/);
  assert.match(motor, /r:'Quantidade de sangue'/);
  assert.match(motor, /5% é o recomendado para aparelhos mais fracos/);
  assert.match(motor, /desativado:\(\)=>!sanguePermitido\(\)/);
  assert.match(motor, /PvpBloodSystem\.definirIntensidade/);
});

test('PvpBloodSystem escala de 0% (mínimo anti-lag visível) a 100% (Banho de Sangue) sem violar trava 16+', async () => {
  const { blood } = await carregarModulosVfxContexto();

  assert.equal(blood.MIN_GOTAS_0PCT, 48);
  assert.equal(blood.obterIntensidade(), 5);

  // Em 0%: ainda exibe sangue (mínimo anti-lag), com teto reduzido (48) e sem jorros pesados
  blood.definirIntensidade(0);
  assert.equal(blood.obterIntensidade(), 0);
  blood.emitirImpacto(720, 820, 1, { quantidade: 36, forca: 1.25, yChao: 907 }, true);
  blood.emitirRespingoCombo(720, 800, 1, 5, true);
  const mImpacto0 = blood.obterMetricas();
  assert.equal(mImpacto0.limiteGotasAtual, 48);
  assert.ok(mImpacto0.gotasAtivas >= 4 && mImpacto0.gotasAtivas <= 48, `0% deve exibir sangue leve: ${mImpacto0.gotasAtivas}`);
  assert.equal(mImpacto0.jorrosAtivos, 0, '0% não deve gerar jorros contínuos para economizar CPU');

  blood.emitirErupcaoFinal(720, 810, 1, true);
  const mFinal0 = blood.obterMetricas();
  assert.ok(mFinal0.gotasAtivas >= 20 && mFinal0.gotasAtivas <= 48);

  for (let i = 0; i < 65; i++) blood.atualizar(907, true);
  assert.equal(blood.obterMetricas().possuiManchas, true, '0% ainda deve manchar a grama com o mínimo possível');

  // Em 100%: restaura o teto de 750 gotas (Banho de Sangue completo)
  blood.limpar();
  blood.definirIntensidade(100);
  blood.emitirImpacto(720, 820, 1, { quantidade: 36, forca: 1.25, yChao: 907 }, true);
  blood.emitirErupcaoFinal(720, 810, 1, true);
  const m100 = blood.obterMetricas();
  assert.equal(m100.limiteGotasAtual, 750);
  assert.ok(m100.gotasAtivas > mImpacto0.gotasAtivas * 3, `100% (${m100.gotasAtivas}) deve ter bem mais sangue que 0% (${mImpacto0.gotasAtivas})`);
  assert.ok(m100.jorrosAtivos > 0);

  // Mesmo com intensidade 100%, se permitido === false (conta <16 ou desligado nas configs) nada é criado
  blood.limpar();
  blood.emitirImpacto(720, 820, 1, { quantidade: 36, forca: 1.25, yChao: 907 }, false);
  blood.emitirErupcaoFinal(720, 810, 1, false);
  assert.equal(blood.obterMetricas().gotasAtivas, 0);
  assert.equal(blood.obterMetricas().nevoasAtivas, 0);
  assert.equal(blood.obterMetricas().jorrosAtivos, 0);
  assert.equal(blood.obterMetricas().possuiManchas, false);
});
