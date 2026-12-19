import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarPrivacidade(storageInicial = {}) {
  const codigo = await readFile(join(raizFrontend, 'scripts/privacidade.js'), 'utf8');
  const memoria = new Map(Object.entries(storageInicial));
  const ctx = {
    window: null,
    localStorage: {
      getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
      setItem: (k, v) => { memoria.set(k, String(v)); },
      removeItem: (k) => { memoria.delete(k); }
    },
    Math, Number, Array, Object, String, JSON, parseInt, isFinite
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  return { api: ctx.window.PvpPrivacidade, memoria };
}

test('PvpPrivacidade gerencia Tudo privado, todos os 9 controles individuais e ocultar_amigos_dos_amigos', async () => {
  const { api, memoria } = await carregarPrivacidade();
  assert.ok(api, 'window.PvpPrivacidade deve existir');
  assert.equal(api.OPCOES_PRIVACIDADE.length, 9);

  const ini = api.obterConfig();
  assert.equal(ini.tudo_privado, false);
  assert.equal(ini.ocultar_amigos_dos_amigos, false);

  api.definirTudoPrivado(true);
  assert.equal(api.obterConfig().tudo_privado, true);
  api.definirCampo('mostrar_laminacoins', false);
  api.definirCampo('ocultar_amigos_dos_amigos', true);

  const salvo = JSON.parse(memoria.get(api.CHAVE_PRIV));
  assert.equal(salvo.tudo_privado, true);
  assert.equal(salvo.mostrar_laminacoins, false);
  assert.equal(salvo.ocultar_amigos_dos_amigos, true);

  /* Filtro anti-exposição no frontend remove terceiros protegidos e mantém o próprio viewer */
  const filtrados = api.filtrarAmigosVisiveis([
    { id: 'c', nome: 'AmigoC', ocultar_amigos_dos_amigos: true },
    { id: 'd', nome: 'AmigoD', ocultar_amigos_dos_amigos: false },
    { id: 'viewer', nome: 'EuMesmo', ocultar_amigos_dos_amigos: true }
  ], 'viewer');
  assert.deepEqual([...filtrados.map((x) => x.id)], ['d', 'viewer']);
});

test('PvpPrivacidade registra partidas online e por dificuldade de bot com métricas extras', async () => {
  const { api } = await carregarPrivacidade();
  api.registrarPartidaArena({ modo: 'bot', dificuldade: 'facil', venceu: true, danoCausado: 100, duracaoSeg: 18 });
  api.registrarPartidaArena({ modo: 'bot', dificuldade: 'medio', venceu: true, danoCausado: 100, duracaoSeg: 25 });
  api.registrarPartidaArena({ modo: 'bot', dificuldade: 'dificil', venceu: false, danoCausado: 40, duracaoSeg: 30 });
  api.registrarPartidaArena({ modo: 'online', venceu: true, danoCausado: 100, duracaoSeg: 42 });

  const s = api.obterEstatisticas();
  assert.equal(s.partidas_totais, 4);
  assert.equal(s.vitorias_totais, 3);
  assert.equal(s.derrotas_totais, 1);
  assert.equal(s.vitorias_online, 1);
  assert.equal(s.bot_facil_vitorias, 1);
  assert.equal(s.bot_medio_vitorias, 1);
  assert.equal(s.bot_dificil_derrotas, 1);
  assert.equal(s.sequencia_max_vitorias, 2);
  assert.equal(s.sequencia_atual_vitorias, 1);
  assert.equal(s.dano_total_causado, 340);
  assert.equal(s.tempo_total_duelo_seg, 115);
  assert.equal(api.calcularTaxaVitoria(s), 75);
  assert.equal(api.formatarTempoDuelo(s.tempo_total_duelo_seg), '1m 55s');
});

test('contratos HTML/JS da aba Privacidade e do modal Ver detalhes estão íntegros', async () => {
  const nuvemHtml = await readFile(join(raizFrontend, 'pages/nuvem.html'), 'utf8');
  for (const id of [
    'modal-detalhes-jogador',
    'btn-fechar-detalhes-jogador',
    'detalhes-jogador-corpo',
    'detalhes-jogador-nick',
    'detalhes-jogador-id'
  ]) {
    assert.ok(nuvemHtml.includes(`id="${id}"`), `ID ausente em nuvem.html: ${id}`);
  }

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /\['privacidade','Privacidade'\]/);
  assert.match(motor, /btn-priv-tudo-privado/);
  assert.match(motor, /btn-priv-ocultar-amigos-dos-amigos/);
  assert.match(motor, /abrirDetalhesJogador/);
  assert.match(motor, /filtrarAmigosVisiveis/);
});
