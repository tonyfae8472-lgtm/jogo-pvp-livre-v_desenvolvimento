import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { criarServidor } from '../src/app.js';
import { gerarToken } from '../src/lib/jwt.js';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';
import { aplicarViradaTemporadaMensal } from '../src/services/maestria-patentes.service.js';

const servidor = criarServidor();
let baseUrl;
const perfisCriados = [];

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  if (perfisCriados.length) {
    await prisma.perfil.deleteMany({ where: { id: { in: perfisCriados } } });
  }
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close((erro) => (erro ? reject(erro) : resolveClose()));
  });
});

test('virada mensal no backend registra temporada e aplica reset parcial -5 sem zerar histórico', () => {
  const res = aplicarViradaTemporadaMensal({
    patente_atual: 'veterano',
    subnivel_atual: 2, // V2 (indice 10)
    pontos_patente: 90,
    temporada_atual: '2026-11',
    pico_patente_temporada: 'veterano',
    pico_subnivel_temporada: 3, // V3
    pontos_temporada_atual: 1620,
    historico_desbloqueios: []
  }, new Date('2026-12-01T00:00:00Z'));

  assert.equal(res.virou, true);
  assert.equal(res.registroEncerrado.temporada_id, '2026-11');
  assert.equal(res.registroEncerrado.codigo_alcancado, 'V2');
  assert.equal(res.registroEncerrado.pico_codigo, 'V3');
  assert.equal(res.registroEncerrado.reset_aplicado_subniveis, 5);
  assert.equal(res.registroEncerrado.codigo_pos_reset, 'S1'); // 10 - 5 = 5 (S1)
  assert.equal(res.estado.patente_atual, 'soldado');
  assert.equal(res.estado.subnivel_atual, 1);
  assert.equal(res.estado.pontos_patente, 0);
});

test('RLS ativa nas novas tabelas + RPC segura bloqueia vazamento de dados privados e amigos dos amigos', async () => {
  const rlsRows = await prisma.$queryRaw`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('maestria_patentes_historico_mensal', 'privacidade_perfil', 'estatisticas_arena_jogador')
    ORDER BY c.relname
  `;
  assert.equal(rlsRows.length, 3);
  for (const r of rlsRows) {
    assert.equal(r.relrowsecurity, true, `RLS deve estar habilitada em ${r.relname}`);
  }

  const tag = crypto.randomBytes(4).toString('hex');
  const [pA, pB, pC] = await Promise.all([
    prisma.perfil.create({ data: { identificador: `priv_a_${tag}`, nome: 'JogadorA', moedas: 10 }, select: { id: true, pontuacao: true } }),
    prisma.perfil.create({ data: { identificador: `priv_b_${tag}`, nome: 'JogadorB', moedas: 777, equipados: { arma: 'espada_ferro', escudo: 'escudo_madeira', emote: 'cyber' } }, select: { id: true, pontuacao: true } }),
    prisma.perfil.create({ data: { identificador: `priv_c_${tag}`, nome: 'JogadorC', moedas: 55 }, select: { id: true, pontuacao: true } })
  ]);
  perfisCriados.push(pA.id, pB.id, pC.id);

  /* Amizade aceita entre B e C */
  await prisma.amizade.create({
    data: { solicitante: pB.id, destinatario: pC.id, status: 'aceita' }
  });

  /* Tokens individuais (impedem IDOR e spoofing de solicitanteId) */
  const authA = { Authorization: `Bearer ${gerarToken({ sub: pA.id, nome: 'JogadorA' })}` };
  const authB = { Authorization: `Bearer ${gerarToken({ sub: pB.id, nome: 'JogadorB' })}` };
  const authC = { Authorization: `Bearer ${gerarToken({ sub: pC.id, nome: 'JogadorC' })}` };

  /* Sem token -> 401; outro usuário -> 403 */
  assert.equal((await fetch(`${baseUrl}/api/privacidade/${pB.id}`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/privacidade/detalhes/${pB.id}`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/privacidade/${pB.id}`, { headers: authA })).status, 403);
  assert.equal((await fetch(`${baseUrl}/api/privacidade/${pB.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authA },
    body: JSON.stringify({ tudo_privado: false })
  })).status, 403);

  /* B tem maestria e histórico mensal — ranking global deve permanecer intacto */
  const putPat = await fetch(`${baseUrl}/api/maestria-patentes/${pB.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authB },
    body: JSON.stringify({
      patente_atual: 'soldado',
      subnivel_atual: 2,
      pontos_patente: 40,
      temporada_atual: '2026-12',
      pico_patente_temporada: 'soldado',
      pico_subnivel_temporada: 2,
      pontos_temporada_atual: 240,
      historico_mensal: [{
        temporada_id: '2026-11',
        patente_alcancada: 'recruta',
        subnivel_alcancado: 5,
        codigo_alcancado: 'R5',
        pico_patente: 'soldado',
        pico_subnivel: 1,
        pico_codigo: 'S1',
        pontos_obtidos_temporada: 610,
        reset_aplicado_subniveis: 4,
        patente_pos_reset: 'recruta',
        subnivel_pos_reset: 1,
        codigo_pos_reset: 'R1'
      }]
    })
  });
  assert.equal(putPat.status, 200);
  const pBApos = await prisma.perfil.findUnique({ where: { id: pB.id }, select: { pontuacao: true } });
  assert.equal(pBApos.pontuacao, pB.pontuacao, 'perfis.pontuacao não pode mudar por maestria_patentes');

  /* B salva estatísticas secretas */
  const putStats = await fetch(`${baseUrl}/api/privacidade/${pB.id}/estatisticas`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authB },
    body: JSON.stringify({
      partidas_totais: 42,
      vitorias_totais: 31,
      derrotas_totais: 11,
      vitorias_online: 9,
      derrotas_online: 3,
      dano_total_causado: 4242,
      sequencia_max_vitorias: 7,
      tempo_total_duelo_seg: 980
    })
  });
  assert.equal(putStats.status, 200);

  /* C ativa "Ocultar para amigos dos amigos" */
  await fetch(`${baseUrl}/api/privacidade/${pC.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authC },
    body: JSON.stringify({ ocultar_amigos_dos_amigos: true })
  });

  /* Cenário 1: B libera amigos, mas A NÃO pode ver C na lista de amigos de B (mesmo tentando spoofar query) */
  await fetch(`${baseUrl}/api/privacidade/${pB.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authB },
    body: JSON.stringify({
      tudo_privado: false,
      mostrar_laminacoins: false,
      mostrar_total_amigos: true
    })
  });
  const detA1 = await fetch(`${baseUrl}/api/privacidade/detalhes/${pB.id}?solicitanteId=${pB.id}`, { headers: authA });
  assert.equal(detA1.status, 200);
  const bodyA1 = await detA1.json();
  assert.equal(bodyA1.blocos.laminacoins.privado, true);
  assert.equal(bodyA1.blocos.laminacoins.dados, null, 'Não pode vazar saldo de moedas');
  assert.equal(bodyA1.blocos.emote_equipado.visivel, true);
  assert.equal(bodyA1.blocos.emote_equipado.dados.emote_id, 'cyber');
  assert.equal(bodyA1.blocos.amigos.visivel, true);
  const visiveisA1 = bodyA1.blocos.amigos.dados.amigos_visiveis || [];
  assert.equal(visiveisA1.some((a) => a.id === pC.id), false, 'C protegido não pode aparecer para A via B');

  /* Cenário 2: B ativa "Tudo privado" -> nenhum número real vaza no payload para A */
  await fetch(`${baseUrl}/api/privacidade/${pB.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authB },
    body: JSON.stringify({ tudo_privado: true })
  });
  const detA2 = await fetch(`${baseUrl}/api/privacidade/detalhes/${pB.id}`, { headers: authA });
  const bodyA2 = await detA2.json();
  const serial = JSON.stringify(bodyA2.blocos);
  for (const chave of Object.keys(bodyA2.blocos)) {
    assert.equal(bodyA2.blocos[chave].privado, true, `Bloco ${chave} deve estar privado`);
    assert.equal(bodyA2.blocos[chave].dados, null, `Bloco ${chave} não pode vazar dados`);
  }
  assert.equal(serial.includes('777'), false);
  assert.equal(serial.includes('4242'), false);
  assert.equal(serial.includes(`priv_c_${tag}`), false);

  /* Cenário 3: O próprio C inspeciona B enquanto B está público para amigos -> C pode ver a si mesmo */
  await fetch(`${baseUrl}/api/privacidade/${pB.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authB },
    body: JSON.stringify({ tudo_privado: false, mostrar_total_amigos: true })
  });
  const detC = await fetch(`${baseUrl}/api/privacidade/detalhes/${pB.id}`, { headers: authC });
  const bodyC = await detC.json();
  assert.equal(bodyC.blocos.amigos.dados.amigos_visiveis.some((a) => a.id === pC.id), true);
});
