import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { criarServidor } from '../src/app.js';
import { gerarToken } from '../src/lib/jwt.js';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';
import { aplicarPontosSequencial, avaliarPartidaMaestria } from '../src/services/maestria-patentes.service.js';

const servidor = criarServidor();
let baseUrl;
let perfilTesteId = null;

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  if (perfilTesteId) {
    await prisma.perfil.deleteMany({ where: { id: perfilTesteId } });
  }
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close((erro) => (erro ? reject(erro) : resolveClose()));
  });
});

test('GET /api/maestria-patentes/escada retorna os 15 degraus piramidais e base 100', async () => {
  const resp = await fetch(`${baseUrl}/api/maestria-patentes/escada`);
  assert.equal(resp.status, 200);
  const body = await resp.json();
  assert.equal(body.basePrimeiroSubnivel, 100);
  assert.equal(body.totalDegraus, 15);
  assert.equal(body.degraus[0].codigo, 'R1');
  assert.equal(body.degraus[14].codigo, 'SB');
  assert.equal(body.regrasPontuacao.vitoria, 25);
  assert.equal(body.regrasPontuacao.derrotaLutaReal, 10);
  assert.equal(body.regrasPontuacao.bonusCombateMin, 5);
  assert.equal(body.regrasPontuacao.bonusCombateMax, 15);
  assert.equal(body.regrasPontuacao.tetoPorPartida, 40);
});

test('avaliarPartidaMaestria aplica teto +40, anti-farm 0 pts e transbordo 115→15', () => {
  assert.equal(avaliarPartidaMaestria({ venceu: true, duracaoSeg: 40, danoCausado: 120, ticksComAcaoJogador: 200 }).pontos, 40);
  assert.equal(avaliarPartidaMaestria({ venceu: false, duracaoSeg: 20, danoCausado: 45, ticksComAcaoJogador: 120 }).pontos, 19);
  assert.equal(avaliarPartidaMaestria({ venceu: true, duracaoSeg: 5, danoCausado: 100, ticksComAcaoJogador: 120 }).pontos, 0);
  assert.equal(avaliarPartidaMaestria({ venceu: true, duracaoSeg: 20, danoCausado: 100, ticksComAcaoJogador: 4 }).pontos, 0);
  assert.equal(avaliarPartidaMaestria({ venceu: false, duracaoSeg: 20, danoCausado: 0, ticksComAcaoJogador: 120 }).pontos, 0);

  const transbordo = aplicarPontosSequencial(
    { patente_atual: 'recruta', subnivel_atual: 1, pontos_patente: 0, historico_desbloqueios: [] },
    115,
    'teste_transbordo'
  );
  assert.equal(transbordo.estado.patente_atual, 'recruta');
  assert.equal(transbordo.estado.subnivel_atual, 2);
  assert.equal(transbordo.estado.pontos_patente, 15);
});

test('aplicarPontosSequencial avança sem pular subníveis', () => {
  const r = aplicarPontosSequencial(
    { patente_atual: 'recruta', subnivel_atual: 1, pontos_patente: 0, historico_desbloqueios: [] },
    230,
    'teste_unit'
  );
  assert.equal(r.subiuNivel, true);
  assert.deepEqual(r.novosDesbloqueios.map((d) => d.codigo), ['R2', 'R3']);
  assert.equal(r.estado.patente_atual, 'recruta');
  assert.equal(r.estado.subnivel_atual, 3);
  assert.equal(r.estado.pontos_patente, 10);
  assert.deepEqual(r.estado.historico_desbloqueios.map((h) => h.codigo), ['R1', 'R2', 'R3']);
});

test('tabela maestria_patentes existe com RLS ativa e API persiste isolado de perfis.pontuacao', async () => {
  const rls = await prisma.$queryRaw`
    SELECT relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'maestria_patentes'
  `;
  assert.equal(rls.length, 1);
  assert.equal(rls[0].relrowsecurity, true, 'RLS deve estar habilitada em public.maestria_patentes');

  const sufixo = crypto.randomBytes(4).toString('hex');
  const perfil = await prisma.perfil.create({
    data: {
      identificador: `pat_tst_${sufixo}`,
      nome: `PatenteTeste`,
      moedas: 0,
      vitoriasMultiplayer: 0
    },
    select: { id: true, pontuacao: true }
  });
  perfilTesteId = perfil.id;

  const tokenDono = gerarToken({ sub: perfilTesteId, nome: 'PatenteTeste' });
  const tokenOutro = gerarToken({ sub: crypto.randomUUID(), nome: 'Intruso' });
  const headersDono = { Authorization: `Bearer ${tokenDono}` };
  const headersOutro = { Authorization: `Bearer ${tokenOutro}` };

  /* Sem token deve retornar 401; outro usuário deve retornar 403 */
  assert.equal((await fetch(`${baseUrl}/api/maestria-patentes/${perfilTesteId}`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/maestria-patentes/${perfilTesteId}`, { headers: headersOutro })).status, 403);
  assert.equal((await fetch(`${baseUrl}/api/maestria-patentes/${perfilTesteId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headersOutro },
    body: JSON.stringify({ patente_atual: 'soberano', subnivel_atual: 1, pontos_patente: 999 })
  })).status, 403);

  const getInicial = await fetch(`${baseUrl}/api/maestria-patentes/${perfilTesteId}`, { headers: headersDono });
  assert.equal(getInicial.status, 200);
  const inicial = await getInicial.json();
  assert.equal(inicial.patente_atual, 'recruta');
  assert.equal(inicial.subnivel_atual, 1);
  assert.equal(inicial.pontos_patente, 0);

  const putResp = await fetch(`${baseUrl}/api/maestria-patentes/${perfilTesteId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headersDono },
    body: JSON.stringify({
      patente_atual: 'veterano',
      subnivel_atual: 2,
      pontos_patente: 77,
      historico_desbloqueios: [
        { codigo: 'R1', patente: 'recruta', subnivel: 1, nome: 'Recruta I' },
        { codigo: 'V2', patente: 'veterano', subnivel: 2, nome: 'Veterano II' }
      ]
    })
  });
  assert.equal(putResp.status, 200);
  const salvo = await putResp.json();
  assert.equal(salvo.patente_atual, 'veterano');
  assert.equal(salvo.subnivel_atual, 2);
  assert.equal(salvo.pontos_patente, 77);
  assert.equal(salvo.historico_desbloqueios.length, 11);

  /* Ranking Global (perfis.pontuacao) não pode ter sido alterado */
  const perfilApos = await prisma.perfil.findUnique({
    where: { id: perfilTesteId },
    select: { pontuacao: true }
  });
  assert.equal(perfilApos.pontuacao, perfil.pontuacao);

  /* Valida UUID inválido autenticado como o mesmo valor */
  const tokenInvalido = gerarToken({ sub: 'nao-e-uuid', nome: 'Invalido' });
  const invalido = await fetch(`${baseUrl}/api/maestria-patentes/nao-e-uuid`, {
    headers: { Authorization: `Bearer ${tokenInvalido}` }
  });
  assert.equal(invalido.status, 400);
});
