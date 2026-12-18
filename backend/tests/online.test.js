import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';
import { criarServidor } from '../src/app.js';

const servidor = criarServidor();
let baseUrl;
const chavesMatchmakingCriadas = [];
const replayIdsCriados = [];

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  const endereco = servidor.address();
  baseUrl = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  if (chavesMatchmakingCriadas.length) {
    await prisma.filaMatchmaking.deleteMany({
      where: { chaveJogador: { in: chavesMatchmakingCriadas } }
    });
  }
  if (replayIdsCriados.length) {
    await prisma.replayTutorialSuporte.deleteMany({
      where: { id: { in: replayIdsCriados } }
    });
  }
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close(erro => (erro ? reject(erro) : resolveClose()));
  });
});

test('matchmaking global pareia dois jogadores atomicamente e consulta/cancela tickets no Supabase', async () => {
  const sufixo = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const chaveA = `test_mm_a_${sufixo}`;
  const chaveB = `test_mm_b_${sufixo}`;
  const chaveSolo = `test_mm_solo_${sufixo}`;
  chavesMatchmakingCriadas.push(chaveA, chaveB, chaveSolo);

  const rA = await fetch(`${baseUrl}/api/online/matchmaking/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chaveJogador: chaveA, nome: 'GuerreiroA', skin: 'guerreiro' })
  });
  assert.equal(rA.status, 200);
  const jA = await rA.json();
  assert.equal(jA.ok, true);
  assert.equal(jA.pareado, false);
  assert.ok(jA.ticket_id);

  const rB = await fetch(`${baseUrl}/api/online/matchmaking/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chaveJogador: chaveB, nome: 'MagoB', skin: 'mago' })
  });
  assert.equal(rB.status, 200);
  const jB = await rB.json();
  assert.equal(jB.ok, true);
  assert.equal(jB.pareado, true);
  assert.ok(jB.sala_codigo && jB.sala_codigo.startsWith('MM'));
  assert.equal(jB.eh_host, false);

  const rStatusA = await fetch(`${baseUrl}/api/online/matchmaking/${encodeURIComponent(jA.ticket_id)}?chaveJogador=${encodeURIComponent(chaveA)}`);
  assert.equal(rStatusA.status, 200);
  const jStatusA = await rStatusA.json();
  assert.equal(jStatusA.pareado, true);
  assert.equal(jStatusA.sala_codigo, jB.sala_codigo);
  assert.equal(jStatusA.eh_host, true);

  // Cancelamento de fila aguardando
  const rSolo = await fetch(`${baseUrl}/api/online/matchmaking/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chaveJogador: chaveSolo, nome: 'Solo', skin: 'cyber' })
  });
  assert.equal(rSolo.status, 200);
  const jSolo = await rSolo.json();

  const rCancel = await fetch(`${baseUrl}/api/online/matchmaking/${encodeURIComponent(jSolo.ticket_id)}?chaveJogador=${encodeURIComponent(chaveSolo)}`, {
    method: 'DELETE'
  });
  assert.equal(rCancel.status, 200);
});

test('desafios abertos do ranking e envio voluntário de replays validam regras e consentimento no Supabase', async () => {
  const rDesafios = await fetch(`${baseUrl}/api/online/desafios-ranking`);
  assert.equal(rDesafios.status, 200);
  const jDesafios = await rDesafios.json();
  assert.ok(Array.isArray(jDesafios.desafios));

  const rSemConsent = await fetch(`${baseUrl}/api/online/replays-tutorial`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      modo: 'bot',
      resultado: 'vitoria',
      consentimentoConfirmado: false
    })
  });
  assert.equal(rSemConsent.status, 400);

  const rComConsent = await fetch(`${baseUrl}/api/online/replays-tutorial`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      autorNick: 'Tester',
      modo: 'bot',
      dificuldade: 'médio',
      resultado: 'vitoria',
      duracaoSeg: 18.4,
      consentimentoConfirmado: true,
      observacao: 'Teste automatizado de envio voluntário',
      framesAmostra: [[0, 300, 778, 1, 100, 1, 0, 1500, 778, -1, 100, 1, 0]],
      eventos: [{ t: 12, tipo: 'hit', autor: 'jogador', x: 600, y: 720, dir: 1, dano: 8 }]
    })
  });
  assert.equal(rComConsent.status, 201);
  const jReplay = await rComConsent.json();
  assert.equal(jReplay.ok, true);
  assert.ok(jReplay.id);
  replayIdsCriados.push(jReplay.id);
});
