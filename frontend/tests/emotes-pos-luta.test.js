import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarMockCanvas(contadores) {
  const grad = { addColorStop: () => {} };
  const ctx = {
    save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
    beginPath: () => {}, closePath: () => {}, moveTo: () => {}, lineTo: () => {},
    quadraticCurveTo: () => {}, arc: () => {}, ellipse: () => {}, fillRect: () => {},
    clearRect: () => {}, setTransform: () => {}, fill: () => {}, stroke: () => {},
    fillText: () => {}, drawImage: () => { if (contadores) contadores.drawImage++; },
    createRadialGradient: () => { if (contadores) contadores.gradientes++; return grad; }
  };
  return ctx;
}

async function carregarAmbienteEmotes(storageInicial = {}) {
  const emotesJs = await readFile(join(raizFrontend, 'scripts/emotes.js'), 'utf8');
  const moedaJs = await readFile(join(raizFrontend, 'scripts/moeda.js'), 'utf8');
  const privJs = await readFile(join(raizFrontend, 'scripts/privacidade.js'), 'utf8');
  const contadoresOffscreen = { gradientes: 0, drawImage: 0 };
  const contadoresOverlay = { gradientes: 0, drawImage: 0 };
  const memoria = new Map(Object.entries(storageInicial));

  const ctx = {
    window: null,
    document: {
      getElementById: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ width: 220, height: 220, getContext: () => criarMockCanvas(contadoresOffscreen) })
    },
    localStorage: {
      getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
      setItem: (k, v) => { memoria.set(k, String(v)); },
      removeItem: (k) => { memoria.delete(k); }
    },
    Math, Number, Array, Object, String, JSON, Date, parseInt, isFinite
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(moedaJs, ctx);
  vm.runInContext(emotesJs, ctx);
  vm.runInContext(privJs, ctx);
  return {
    emotes: ctx.window.PvpEmotes,
    moeda: ctx.window.LaminaCoin,
    priv: ctx.window.PvpPrivacidade,
    memoria,
    contadoresOffscreen,
    contadoresOverlay
  };
}

test('catálogo possui exatamente 3 emotes cosméticos compráveis/equipáveis com LâminaCoins', async () => {
  const { emotes, moeda, memoria } = await carregarAmbienteEmotes();
  assert.deepEqual([...emotes.WHITELIST_EMOTES], ['guerreiro', 'mago', 'cyber']);
  assert.equal(emotes.emoteInfo('guerreiro').preco, 0);
  assert.equal(emotes.emoteInfo('mago').preco, 35);
  assert.equal(emotes.emoteInfo('cyber').preco, 50);

  moeda.ganhar(60);
  const comp = moeda.comprar('emote', 'mago', emotes.emoteInfo('mago').preco);
  assert.equal(comp.ok, true);
  assert.equal(moeda.possui('emote', 'mago'), true);
  assert.equal(moeda.saldo(), 25);

  const semSaldo = moeda.comprar('emote', 'cyber', emotes.emoteInfo('cyber').preco);
  assert.equal(semSaldo.ok, false);
  assert.equal(semSaldo.motivo, 'saldo');

  moeda.equipar('emote', 'mago');
  assert.equal(moeda.equipado('emote'), 'mago');
  const salvo = JSON.parse(memoria.get('pvp_livre_loja_v1'));
  assert.equal(salvo.emote, 'mago');
  assert.ok(salvo.emotes.includes('mago'));
});

test('disparo automático 60 Hz usa sprite em cache (zero gradientes no overlay) e respeita janela anti-skip', async () => {
  const { emotes, contadoresOffscreen, contadoresOverlay } = await carregarAmbienteEmotes();
  const overlayCtx = criarMockCanvas(contadoresOverlay);

  assert.equal(emotes.resolverEmoteBot({ skin: 'cyber' }), 'cyber');
  assert.equal(emotes.resolverEmoteBot({ skin: 'mago' }), 'mago');
  assert.equal(emotes.resolverEmoteBot({ skin: 'guerreiro' }), 'guerreiro');
  assert.ok(emotes.obterJanelaAntiSkipMs({}) >= 3000);

  emotes.iniciar('cyber', { lado: 'p1', nomeVencedor: 'Eu' });
  for (let i = 0; i < 60; i++) {
    emotes.atualizar(1);
    emotes.desenharOverlay(overlayCtx, 1920, 1080, { x: 600, y: 760, width: 85 });
  }
  assert.equal(contadoresOverlay.gradientes, 0, 'Overlay 60Hz nunca deve criar gradientes por frame');
  assert.equal(contadoresOffscreen.gradientes, 1, 'Sprite offscreen deve ser criado uma única vez em cache');
  assert.equal(contadoresOverlay.drawImage, 60);

  emotes.limpar();
  assert.equal(emotes.obterEstadoAtivo().ativo, false);
});

test('validação online fim_emote aplica whitelist estrita e cooldown anti-spam', async () => {
  const { emotes } = await carregarAmbienteEmotes();
  emotes.resetarCooldownRemoto();

  const pct = emotes.criarPacoteOnline('mago', 240);
  assert.equal(pct.tipo, 'fim_emote');
  assert.equal(pct.emoteId, 'mago');
  assert.equal(pct.tick, 240);

  assert.equal(emotes.validarPacoteRemoto({ tipo: 'fim_emote', emoteId: 'hack', tick: 10 }, 1000).ok, false);
  assert.equal(emotes.validarPacoteRemoto({ tipo: 'fim_emote', emoteId: 'mago', tick: -5 }, 1000).ok, false);
  assert.equal(emotes.validarPacoteRemoto(pct, 5000).ok, true);
  assert.equal(emotes.validarPacoteRemoto(pct, 6000).motivo, 'cooldown');
  assert.equal(emotes.validarPacoteRemoto(pct, 8000).ok, true);
});

test('privacidade local do Ranking suporta "tampar específico" e "tampar tudo" persistidos', async () => {
  const { priv, memoria } = await carregarAmbienteEmotes();
  assert.equal(priv.jogadorEstaTampado('u1'), false);

  priv.alternarTamparJogadorRanking('u1');
  assert.equal(priv.jogadorTampadoEspecifico('u1'), true);
  assert.equal(priv.jogadorEstaTampado('u1'), true);
  assert.equal(priv.jogadorEstaTampado('u2'), false);

  priv.definirTamparTudoRanking(true);
  assert.equal(priv.jogadorEstaTampado('u2'), true);

  const salvo = JSON.parse(memoria.get(priv.CHAVE_RANKING_TAMPAR));
  assert.equal(salvo.tampar_tudo, true);
  assert.deepEqual([...salvo.jogadores_tampados], ['u1']);

  priv.definirTamparTudoRanking(false);
  assert.equal(priv.jogadorEstaTampado('u1'), true);
  assert.equal(priv.jogadorEstaTampado('u2'), false);
});

test('contratos HTML/JS de emotes na Loja, PieSocket e Ranking estão presentes', async () => {
  const emoteHtml = await readFile(join(raizFrontend, 'pages/emote.html'), 'utf8');
  for (const id of ['guerreiro', 'mago', 'cyber']) {
    assert.ok(emoteHtml.includes(`data-loja-id="${id}"`), `Card ausente em emote.html: ${id}`);
  }
  const personagemHtml = await readFile(join(raizFrontend, 'pages/personagem.html'), 'utf8');
  assert.ok(personagemHtml.includes('data-loja-aba="emote"'));

  const nuvemHtml = await readFile(join(raizFrontend, 'pages/nuvem.html'), 'utf8');
  assert.ok(nuvemHtml.includes('id="btn-ranking-tampar-tudo"'));
  assert.ok(nuvemHtml.includes('id="btn-detalhes-tampar-jogador"'));

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /tipo==="fim_emote"/);
  assert.match(motor, /rivalEmote:/);
  assert.match(motor, /btn-ranking-tampar-tudo/);
  assert.match(motor, /btn-detalhes-tampar-jogador/);
  assert.match(motor, /dispararEmoteVitoriaSePronto/);
});
