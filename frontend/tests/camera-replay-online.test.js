import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarCameraContexto() {
  const codigo = await readFile(join(raizFrontend, 'scripts/camera-dinamica.js'), 'utf8');
  const ctx = {
    window: null,
    matchMedia: () => ({ matches: false }),
    Math,
    Number,
    Object
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(codigo, ctx);
  return ctx.PvpCamera;
}

async function carregarReplaysContexto() {
  const codigo = await readFile(join(raizFrontend, 'scripts/replays-locais.js'), 'utf8');
  const storeMem = new Map();
  let enviosChamados = 0;
  let ultimoPayloadEnviado = null;

  const ctx = {
    window: null,
    indexedDB: null,
    localStorage: {
      getItem: (k) => (storeMem.has(k) ? storeMem.get(k) : null),
      setItem: (k, v) => storeMem.set(k, String(v)),
      removeItem: (k) => storeMem.delete(k)
    },
    PvpNuvem: {
      enviarReplayTutorial: async (payload) => {
        enviosChamados++;
        ultimoPayloadEnviado = payload;
        return { ok: true, dados: { id: 'rep_cloud_1' } };
      }
    },
    Math,
    Number,
    Date,
    Array,
    String,
    JSON,
    Object
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(codigo, ctx);

  return {
    PvpReplays: ctx.PvpReplays,
    obterEnvios: () => ({ enviosChamados, ultimoPayloadEnviado })
  };
}

test('PvpCamera calcula ponto médio, aplica zoom lerp, decai shake direcional e respeita limites da arena 1920x1080', async () => {
  const cam = await carregarCameraContexto();
  assert.ok(cam && typeof cam.atualizar === 'function');

  cam.resetar();

  const p1 = { x: 820, y: 720, width: 85, height: 130 };
  const p2 = { x: 960, y: 720, width: 85, height: 130 };

  let tPrevZoom = cam.obterTransformacao().zoom;
  for (let i = 0; i < 40; i++) {
    cam.atualizar(p1, p2, { ativo: true, pausado: false });
  }
  const perto = cam.obterTransformacao();
  assert.ok(perto.zoom > tPrevZoom, 'Zoom deve aumentar suavemente quando lutadores se aproximam');
  assert.ok(perto.zoom <= 1.35, 'Zoom de combate não deve extrapolar limite');
  assert.ok(Math.abs(perto.x - 932.5) < 120, 'Centro focal deve acompanhar ponto médio dos lutadores');

  // Testa tremor direcional e confinamento estrito nos extremos da arena
  p1.x = 134; p1.y = 750;
  p2.x = 160; p2.y = 750;
  cam.tremer({ intensidade: 36, decaimento: 0.85, dirX: -1, dirY: 0.2, pesoDirecional: 0.75, ativo: true });

  let shakeInicial = 0;
  for (let i = 0; i < 25; i++) {
    const tr = cam.atualizar(p1, p2, { ativo: true, pausado: false });
    if (i === 0) shakeInicial = tr.shakeMag;
    const minTx = cam.V_WIDTH - cam.V_WIDTH * tr.zoom;
    const minTy = cam.V_HEIGHT - cam.V_HEIGHT * tr.zoom;
    assert.ok(tr.tx <= 0.001, `tx (${tr.tx}) não pode expor borda esquerda`);
    assert.ok(tr.tx >= minTx - 0.001, `tx (${tr.tx}) não pode expor borda direita (${minTx})`);
    assert.ok(tr.ty <= 0.001, `ty (${tr.ty}) não pode expor borda superior`);
    assert.ok(tr.ty >= minTy - 0.001, `ty (${tr.ty}) não pode expor borda inferior (${minTy})`);
  }
  assert.ok(shakeInicial > 10, 'Camera shake deve iniciar forte');
  assert.ok(cam.obterTransformacao().shakeMag < shakeInicial * 0.25, 'Camera shake deve decair exponencialmente');

  // Testa golpe final cinematográfico com foco e limites
  cam.iniciarGolpeFinal({
    impactoX: 1750,
    impactoY: 740,
    vencedorX: 1680,
    vencedorY: 740,
    dirX: 1,
    tremorAtivo: true
  });
  for (let i = 0; i < 20; i++) {
    const tr = cam.atualizar(p1, p2, { ativo: true, pausado: false });
    const minTx = cam.V_WIDTH - cam.V_WIDTH * tr.zoom;
    const minTy = cam.V_HEIGHT - cam.V_HEIGHT * tr.zoom;
    assert.ok(tr.tx <= 0.001 && tr.tx >= minTx - 0.001);
    assert.ok(tr.ty <= 0.001 && tr.ty >= minTy - 0.001);
    assert.equal(tr.golpeFinalAtivo, true);
  }
  assert.ok(cam.obterTransformacao().zoom > 1.32, 'Golpe final deve aplicar zoom dramático acima do zoom de combate');
});

test('PvpReplays armazena partidas 100% localmente e exige consentimento explícito para envio voluntário ao suporte', async () => {
  const { PvpReplays, obterEnvios } = await carregarReplaysContexto();

  const id = PvpReplays.iniciarGravacao({
    modo: 'bot',
    dificuldade: 'difícil',
    climaIdx: 1,
    jogadorNome: 'Cavaleiro',
    jogadorSkin: 'guerreiro',
    oponenteNome: 'Bot Difícil',
    oponenteSkin: 'cyber'
  });
  assert.ok(id && PvpReplays.estaGravando());

  for (let tick = 0; tick <= 30; tick++) {
    PvpReplays.capturarTick(
      tick,
      { x: 300 + tick * 6, y: 778, direcao: 1, hp: 100, slotAtivo: 1, atacando: tick === 15 },
      { x: 1500 - tick * 5, y: 778, direcao: -1, hp: 100 - tick, slotAtivo: 1, atacando: false }
    );
  }
  PvpReplays.registrarEvento(15, 'hit', { autor: 'jogador', x: 600, y: 720, dir: 1, dano: 8 });
  PvpReplays.registrarEvento(30, 'final', { autor: 'jogador', x: 620, y: 720, dir: 1, dano: 8 });

  const salvoId = await PvpReplays.finalizarGravacao({ venceu: true, duracaoSeg: 12.5, moedas: 8 });
  assert.equal(salvoId, id);
  assert.equal(PvpReplays.estaGravando(), false);
  assert.equal(obterEnvios().enviosChamados, 0, 'Nunca deve enviar gravação automaticamente para a nuvem');

  const listagem = await PvpReplays.listarReplays();
  assert.equal(listagem.itens.length, 1);
  assert.equal(listagem.itens[0].id, id);
  assert.ok(listagem.bytesTotais > 0);

  const completo = await PvpReplays.obterReplay(id);
  assert.ok(completo && Array.isArray(completo.frames) && completo.frames.length >= 10);
  assert.equal(completo.eventos.length, 2);

  // Recusa sem consentimento explícito
  const semConsentimento = await PvpReplays.enviarParaTutorialSuporte(id, { consentimentoConfirmado: false });
  assert.equal(semConsentimento.ok, false);
  assert.equal(obterEnvios().enviosChamados, 0);

  // Aceita com consentimento explícito
  const comConsentimento = await PvpReplays.enviarParaTutorialSuporte(id, {
    consentimentoConfirmado: true,
    observacao: 'Exemplo de contra-ataque rápido',
    autorNick: 'Cavaleiro'
  });
  assert.equal(comConsentimento.ok, true);
  assert.equal(obterEnvios().enviosChamados, 1);
  assert.equal(obterEnvios().ultimoPayloadEnviado.consentimentoConfirmado, true);
  assert.equal(obterEnvios().ultimoPayloadEnviado.modo, 'bot');

  await PvpReplays.apagarReplay(id);
  const aposApagar = await PvpReplays.listarReplays();
  assert.equal(aposApagar.itens.length, 0);
});

test('contratos HTML e JS para pós-partida/revanche, novos modos online e replays estão presentes', async () => {
  const hud = await readFile(join(raizFrontend, 'pages/hud.html'), 'utf8');
  for (const id of [
    'painel-pos-partida', 'btn-pos-revanche', 'btn-pos-menu', 'btn-pos-enviar-replay',
    'replay-controles-barra', 'btn-replay-playpause', 'replay-progresso', 'btn-replay-vel', 'btn-replay-sair'
  ]) {
    assert.ok(hud.includes(`id="${id}"`), `ID ausente em hud.html: ${id}`);
  }

  const botoes = await readFile(join(raizFrontend, 'pages/botoes.html'), 'utf8');
  for (const id of ['btn-server-random', 'radio-numero-input', 'btn-server-radio', 'screen-online-matchmaking']) {
    assert.ok(botoes.includes(`id="${id}"`), `ID ausente em botoes.html: ${id}`);
  }

  const nuvem = await readFile(join(raizFrontend, 'pages/nuvem.html'), 'utf8');
  for (const id of ['btn-ranking-desafiar', 'ranking-desafios-ativos']) {
    assert.ok(nuvem.includes(`id="${id}"`), `ID ausente em nuvem.html: ${id}`);
  }

  const missoes = await readFile(join(raizFrontend, 'pages/missoes.html'), 'utf8');
  for (const id of [
    'btn-replays', 'painel-replays', 'replays-lista', 'modal-consentimento-replay',
    'replay-consent-check', 'btn-replay-consent-confirmar'
  ]) {
    assert.ok(missoes.includes(`id="${id}"`), `ID ausente em missoes.html: ${id}`);
  }

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  for (const simbolo of [
    'PvpCamera', 'PvpReplays', 'golpeFinalCinematografico',
    'revanche_pronto', 'revanche_iniciar', 'revanche_sair',
    'radio_ping', 'iniciarMatchmakingAleatorio', 'conectarSalaRadio',
    'Gravação de Partidas Locais'
  ]) {
    assert.ok(motor.includes(simbolo), `Símbolo ausente em script.js: ${simbolo}`);
  }
  assert.match(motor, /function resetarEntidadeReplay\s*\(/);
  assert.match(motor, /jogador\.morto=false;\s*oponente\.morto=false;/);
});
