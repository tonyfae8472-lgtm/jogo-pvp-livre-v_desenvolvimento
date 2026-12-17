import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarStorageRastreado() {
  const mapa = new Map();
  let leituras = 0;
  let escritas = 0;
  return {
    getItem(k) {
      leituras++;
      return mapa.has(k) ? mapa.get(k) : null;
    },
    setItem(k, v) {
      escritas++;
      mapa.set(String(k), String(v));
    },
    removeItem(k) {
      mapa.delete(k);
    },
    rawGet(k) {
      return mapa.has(k) ? mapa.get(k) : null;
    },
    rawSet(k, v) {
      mapa.set(String(k), String(v));
    },
    contadores() {
      return { leituras, escritas };
    },
    resetarContadores() {
      leituras = 0;
      escritas = 0;
    }
  };
}

function criarContextoBot({ storage = criarStorageRastreado(), fetchMock } = {}) {
  let chamadasFetch = 0;
  const ctx = {
    console,
    Date,
    JSON,
    Math,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    setTimeout,
    clearTimeout,
    AbortController,
    navigator: { onLine: true },
    localStorage: storage,
    __PVP_ENV__: {
      SUPABASE_URL: 'https://exemplo-supabase.supabase.co',
      SUPABASE_ANON_KEY: 'chave-anon-teste'
    },
    fetch: async (...args) => {
      chamadasFetch++;
      if (fetchMock) return fetchMock(...args);
      return { ok: true, status: 200, json: async () => [] };
    },
    contarFetch: () => chamadasFetch,
    resetarFetch: () => { chamadasFetch = 0; }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

test('bot-humano.js aplica schemaVersion e clamping em dados adulterados da nuvem e LocalStorage', async () => {
  const codigo = await readFile(join(raizFrontend, 'scripts/bot-humano.js'), 'utf8');
  const storage = criarStorageRastreado();
  const ctx = criarContextoBot({ storage });
  vm.runInContext(codigo, ctx);

  // Baseline corrompido / versão incompatível cai para DEFAULT_BASELINE
  const baseVersaoErrada = ctx.PvpBotHumano.sanitizarBaseline({ schemaVersion: 99, reacaoMinTicks: 0 });
  assert.equal(baseVersaoErrada.schemaVersion, ctx.PvpBotHumano.SCHEMA_VERSION);
  assert.equal(baseVersaoErrada.reacaoMinTicks, ctx.PvpBotHumano.DEFAULT_BASELINE.reacaoMinTicks);

  // Baseline com valores extremos sofre clamping dentro de LIMITES
  const baseExtrema = ctx.PvpBotHumano.sanitizarBaseline({
    schemaVersion: 1,
    reacaoMinTicks: 1,
    reacaoMaxTicks: 999,
    agressividadeBase: 99,
    usoEscudoBase: -5,
    taxaErroWhiff: 10
  });
  assert.equal(baseExtrema.reacaoMinTicks, ctx.PvpBotHumano.LIMITES.reacaoMinTicks[0]);
  assert.equal(baseExtrema.reacaoMaxTicks, ctx.PvpBotHumano.LIMITES.reacaoMaxTicks[1]);
  assert.equal(baseExtrema.agressividadeBase, ctx.PvpBotHumano.LIMITES.agressividadeBase[1]);
  assert.equal(baseExtrema.usoEscudoBase, ctx.PvpBotHumano.LIMITES.usoEscudoBase[0]);
  assert.equal(baseExtrema.taxaErroWhiff, ctx.PvpBotHumano.LIMITES.taxaErroWhiff[1]);

  // Perfil adulterado no LocalStorage sofre clamping e é isolado por UID
  storage.rawSet('pvp_livre_bot_perfil_v1_user_123', JSON.stringify({
    schemaVersion: 1,
    partidas: 10,
    vitoriasBot: 500,
    deltas: { agressividade: 50, usoEscudo: -99, distanciaFootsies: 9000 },
    ema: { taxaAtaque: 5, distancia: -10 }
  }));

  const perfil = ctx.PvpBotHumano.carregarPerfilLocal('user_123');
  assert.equal(perfil.vitoriasBot, 10);
  assert.equal(perfil.deltas.agressividade, ctx.PvpBotHumano.LIMITES.deltaAgressividade[1]);
  assert.equal(perfil.deltas.usoEscudo, ctx.PvpBotHumano.LIMITES.deltaUsoEscudo[0]);
  assert.equal(perfil.deltas.distanciaFootsies, ctx.PvpBotHumano.LIMITES.deltaDistanciaFootsies[1]);
  assert.equal(perfil.ema.taxaAtaque, 1);
  assert.equal(perfil.ema.distancia, ctx.PvpBotHumano.LIMITES.emaDistancia[0]);
});

test('bot-humano.js baixa baseline com fallback e executa 600 ticks a 60Hz 100% em RAM sem I/O', async () => {
  const codigo = await readFile(join(raizFrontend, 'scripts/bot-humano.js'), 'utf8');
  const storage = criarStorageRastreado();
  const ctx = criarContextoBot({
    storage,
    fetchMock: async (url) => {
      if (String(url).includes('bot_humano_baseline')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{
            versao: 2,
            schema_version: 1,
            parametros: { reacaoMinTicks: 12, reacaoMaxTicks: 19, distanciaFootsies: 155 }
          }]
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    }
  });
  vm.runInContext(codigo, ctx);

  await ctx.PvpBotHumano.inicializarBaselineNuvem(true);
  const debugBase = ctx.PvpBotHumano.obterEstadoDebug();
  assert.equal(debugBase.baselineCarregadoDe, 'supabase');
  assert.equal(debugBase.baseline.versao, 2);

  // Inicia partida (lê storage 1 vez), depois zera contadores para provar 0 I/O no loop 60Hz
  ctx.PvpBotHumano.iniciarPartida({ uid: 'uid_ram_teste', menor16: false, telemetriaOptIn: false });
  storage.resetarContadores();
  ctx.resetarFetch();

  const jogador = { x: 320, y: 740, vx: 0, vy: 0, noChao: true, slotAtivo: 1, atacando: false, hp: 100 };
  const oponente = { x: 640, y: 740, vx: 0, vy: 0, noChao: true, slotAtivo: 1, atacando: false, cooldownAtaque: 0, direcao: -1, hp: 100 };
  let ataquesBot = 0;
  let pulosBot = 0;
  const estadosVistos = new Set();

  for (let t = 0; t < 600; t++) {
    if (t % 45 === 10) { jogador.atacando = true; ctx.PvpBotHumano.registrarAtaque({ autor: 'jogador', acertou: false, slot: 1 }); }
    else { jogador.atacando = false; }
    if (t % 80 === 20) { jogador.slotAtivo = jogador.slotAtivo === 1 ? 2 : 1; ctx.PvpBotHumano.registrarTrocaSlot('jogador', jogador.slotAtivo); }
    jogador.x += (t % 60 < 30 ? 4 : -3);

    const resTick = ctx.PvpBotHumano.atualizarTick({
      jogador,
      oponente,
      velAndar: 17,
      forcaPulo: -21,
      aoAtacar: (ent) => { ent.atacando = true; ent.cooldownAtaque = 9; ataquesBot++; },
      aoPular: () => { pulosBot++; }
    });
    estadosVistos.add(resTick.estadoTatico);
  }

  assert.equal(storage.contadores().leituras, 0, 'Não deve ler LocalStorage em ticks de 60 Hz');
  assert.equal(storage.contadores().escritas, 0, 'Não deve gravar LocalStorage em ticks de 60 Hz');
  assert.equal(ctx.contarFetch(), 0, 'Não deve fazer chamadas de rede em ticks de 60 Hz');
  assert.ok(estadosVistos.size >= 2, 'Máquina de estados deve alternar comportamentos humanos');

  const fim = ctx.PvpBotHumano.finalizarPartida({ venceu: true });
  assert.equal(fim.salvoLocal, true);
  assert.equal(storage.contadores().escritas, 1, 'Deve persistir no LocalStorage exatamente 1x em finalizarPartida()');
  assert.ok(storage.rawGet('pvp_livre_bot_perfil_v1_uid_ram_teste'));
  assert.equal(fim.telemetria.enviado, false);
  assert.equal(fim.telemetria.motivo, 'opt_out');
});

test('bot-humano.js bloqueia telemetria para menor_16 e remove PII quando opt-in ativo', async () => {
  const codigo = await readFile(join(raizFrontend, 'scripts/bot-humano.js'), 'utf8');
  const storage = criarStorageRastreado();
  const payloadsRecebidos = [];

  const ctx = criarContextoBot({
    storage,
    fetchMock: async (url, init) => {
      if (String(url).includes('bot_humano_enviar_telemetria')) {
        payloadsRecebidos.push(JSON.parse(init.body));
        return { ok: true, status: 200, json: async () => [{ id: 'tel_1' }] };
      }
      return { ok: true, status: 200, json: async () => [] };
    }
  });
  vm.runInContext(codigo, ctx);

  const jogador = { x: 400, y: 740, vx: 0, vy: 0, noChao: true, slotAtivo: 1, atacando: false, hp: 100 };
  const oponente = { x: 520, y: 740, vx: 0, vy: 0, noChao: true, slotAtivo: 1, atacando: false, cooldownAtaque: 0, direcao: -1, hp: 100 };

  // 1. Menor de 16 anos: bloqueio total MESMO se telemetriaOptIn vier true
  ctx.PvpBotHumano.iniciarPartida({ uid: 'menor_uid', menor16: true, telemetriaOptIn: true });
  for (let i = 0; i < 18; i++) {
    ctx.PvpBotHumano.atualizarTick({ jogador, oponente, velAndar: 17, forcaPulo: -21 });
  }
  const fimMenor = ctx.PvpBotHumano.finalizarPartida({ venceu: false, menor16: true, telemetriaOptIn: true });
  assert.equal(fimMenor.telemetria.enviado, false);
  assert.equal(fimMenor.telemetria.motivo, 'bloqueado_menor_16');
  assert.equal(payloadsRecebidos.length, 0);

  // 2. Maior de 16 com Opt-in: envia apenas vetores relativos anônimos sem nenhum PII
  ctx.PvpBotHumano.iniciarPartida({ uid: 'adulto_uid_secreto', menor16: false, telemetriaOptIn: true });
  for (let i = 0; i < 24; i++) {
    ctx.PvpBotHumano.atualizarTick({ jogador, oponente, velAndar: 17, forcaPulo: -21 });
  }
  const fimAdulto = ctx.PvpBotHumano.finalizarPartida({ venceu: true, menor16: false, telemetriaOptIn: true });
  assert.equal(fimAdulto.telemetria.enviado, true);
  await fimAdulto.telemetria.promessa;

  assert.equal(payloadsRecebidos.length, 1);
  const serializado = JSON.stringify(payloadsRecebidos[0]);
  assert.equal(serializado.includes('adulto_uid_secreto'), false, 'Telemetria nunca deve conter uid');
  assert.equal(serializado.includes('user_id'), false);
  assert.equal(serializado.includes('device_id'), false);
  assert.equal(serializado.includes('email'), false);
  assert.equal(payloadsRecebidos[0].p_resultado, 'jogador_venceu');
  assert.ok(Array.isArray(payloadsRecebidos[0].p_amostras) && payloadsRecebidos[0].p_amostras.length > 0);
});
