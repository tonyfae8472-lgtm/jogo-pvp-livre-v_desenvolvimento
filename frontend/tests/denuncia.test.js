import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MSG_EXATA = 'A denúncia não pode ser feita, pois não temos informações suficientes para análise.';

async function carregarModuloDenuncia(extrasContexto = {}) {
  const codigo = await readFile(join(raizFrontend, 'scripts/denuncia.js'), 'utf8');
  const memoriaSession = new Map();
  const contexto = {
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    JSON,
    Promise,
    setTimeout,
    clearTimeout,
    AbortController,
    navigator: { onLine: true },
    sessionStorage: {
      getItem: (k) => (memoriaSession.has(k) ? memoriaSession.get(k) : null),
      setItem: (k, v) => memoriaSession.set(String(k), String(v)),
      removeItem: (k) => memoriaSession.delete(String(k))
    },
    __PVP_ENV__: {},
    ...extrasContexto
  };
  contexto.window = contexto;
  contexto.globalThis = contexto;

  vm.createContext(contexto);
  vm.runInContext(codigo, contexto, { filename: 'denuncia.js' });
  return { PvpDenuncia: contexto.PvpDenuncia, contexto };
}

test('rejeita descrição vazia, só espaços ou menor que 5 caracteres sem chamar Supabase', async () => {
  const { PvpDenuncia } = await carregarModuloDenuncia();
  let chamadasFetch = 0;
  const fetchMock = async () => {
    chamadasFetch += 1;
    return { ok: true, status: 201 };
  };

  for (const entrada of ['', '   ', '\n\t  ', 'oi', 'abcd', ' a b ']) {
    const res = await PvpDenuncia.enviarDenuncia(
      entrada,
      { origem: 'chat' },
      { supabaseUrl: 'https://exemplo.supabase.co', supabaseAnonKey: 'anon-teste', fetchImpl: fetchMock }
    );
    assert.equal(res.ok, false);
    assert.equal(res.codigo, 'validacao');
    assert.equal(res.erro, MSG_EXATA);
  }

  assert.equal(chamadasFetch, 0);
});

test('envia denúncia válida com contexto automático, Prefer return=minimal e suporta conta autenticada e convidado', async () => {
  const requisicoes = [];
  const fetchMock = async (url, init) => {
    requisicoes.push({ url, init });
    return { ok: true, status: 201 };
  };

  // Cenário 1: modo convidado + contexto de partida e chat
  const { PvpDenuncia: modConvidado } = await carregarModuloDenuncia();
  modConvidado.registrarContextoPartida({
    modo: 'online',
    sala_id: 'AB12',
    denunciado_nick: 'RivalTeste',
    resultado: 'derrota',
    timestamp_partida: 1700000000000
  });
  modConvidado.registrarMensagensRecentes([
    { autor: 'RivalTeste', tipo: 'texto', conteudo: 'mensagem ofensiva de teste', criada_em: '2026-12-17T10:00:00Z' }
  ]);

  const res1 = await modConvidado.enviarDenuncia(
    '  Jogador usou ofensa e abandonou a sala.  ',
    { origem: 'chat', incluirMensagensChat: true, denunciado_uid: 'uid-rival-1' },
    {
      supabaseUrl: 'https://exemplo.supabase.co',
      supabaseAnonKey: 'anon-teste',
      fetchImpl: fetchMock,
      agoraMs: 1700000050000
    }
  );

  assert.equal(res1.ok, true);
  assert.equal(requisicoes.length, 1);
  assert.equal(requisicoes[0].url, 'https://exemplo.supabase.co/rest/v1/denuncias');
  assert.equal(requisicoes[0].init.method, 'POST');
  assert.equal(requisicoes[0].init.headers.Prefer, 'return=minimal');

  const body1 = JSON.parse(requisicoes[0].init.body);
  assert.equal(body1.denunciante_uid, null);
  assert.equal(body1.denunciado_uid, 'uid-rival-1');
  assert.equal(body1.denunciado_nick, 'RivalTeste');
  assert.equal(body1.descricao, 'Jogador usou ofensa e abandonou a sala.');
  assert.equal(body1.status, 'pendente');
  assert.equal(body1.notas_analise, null);
  assert.equal(body1.contexto_partida.modo, 'online');
  assert.equal(body1.contexto_partida.sala_id, 'AB12');
  assert.equal(body1.contexto_partida.resultado, 'derrota');
  assert.equal(body1.contexto_partida.mensagens_recentes.length, 1);

  // Cenário 2: usuário autenticado no PvpNuvem
  const { PvpDenuncia: modAuth } = await carregarModuloDenuncia({
    PvpNuvem: { perfil: { id: 'perfil-uuid-123', nome: 'GuerreiroLegal' } }
  });
  const res2 = await modAuth.enviarDenuncia(
    'Comportamento abusivo na sala.',
    { origem: 'fim_partida', modo: 'online', sala_id: 'XY99', denunciado_nick: 'Oponente2' },
    {
      supabaseUrl: 'https://exemplo.supabase.co',
      supabaseAnonKey: 'anon-teste',
      fetchImpl: fetchMock,
      agoraMs: 1700000090000
    }
  );
  assert.equal(res2.ok, true);
  const body2 = JSON.parse(requisicoes[1].init.body);
  assert.equal(body2.denunciante_uid, 'perfil-uuid-123');
  assert.equal(body2.contexto_partida.denunciante_nick, 'GuerreiroLegal');
});

test('aplica cooldown de 30 segundos entre envios e libera após expirar', async () => {
  const { PvpDenuncia } = await carregarModuloDenuncia();
  let chamadas = 0;
  const fetchMock = async () => {
    chamadas += 1;
    return { ok: true, status: 201 };
  };
  const cfg = { supabaseUrl: 'https://exemplo.supabase.co', supabaseAnonKey: 'anon-teste', fetchImpl: fetchMock };

  const t0 = 1700001000000;
  const r1 = await PvpDenuncia.enviarDenuncia('Denúncia legítima número um.', { origem: 'suporte' }, { ...cfg, agoraMs: t0 });
  assert.equal(r1.ok, true);

  const r2 = await PvpDenuncia.enviarDenuncia('Tentativa rápida de spam.', { origem: 'suporte' }, { ...cfg, agoraMs: t0 + 10000 });
  assert.equal(r2.ok, false);
  assert.equal(r2.codigo, 'cooldown');
  assert.equal(r2.restanteSegundos, 20);
  assert.equal(chamadas, 1);

  const r3 = await PvpDenuncia.enviarDenuncia('Denúncia após o cooldown completo.', { origem: 'suporte' }, { ...cfg, agoraMs: t0 + 30001 });
  assert.equal(r3.ok, true);
  assert.equal(chamadas, 2);
});

test('trata falhas de rede ou HTTP sem lançar exceção', async () => {
  const { PvpDenuncia } = await carregarModuloDenuncia();
  const fetchErroRede = async () => {
    throw new Error('Falha de rede simulada');
  };
  const rRede = await PvpDenuncia.enviarDenuncia(
    'Relato válido durante queda de rede.',
    { origem: 'fim_partida' },
    { supabaseUrl: 'https://exemplo.supabase.co', supabaseAnonKey: 'anon-teste', fetchImpl: fetchErroRede }
  );
  assert.equal(rRede.ok, false);
  assert.equal(rRede.codigo, 'rede');

  const fetchHttpErro = async () => ({ ok: false, status: 500 });
  const rHttp = await PvpDenuncia.enviarDenuncia(
    'Relato válido com erro HTTP 500.',
    { origem: 'fim_partida' },
    { supabaseUrl: 'https://exemplo.supabase.co', supabaseAnonKey: 'anon-teste', fetchImpl: fetchHttpErro }
  );
  assert.equal(rHttp.ok, false);
  assert.equal(rHttp.codigo, 'http_erro');
  assert.equal(rHttp.status, 500);
});
