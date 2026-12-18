import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarMotorChatCompleto() {
  const ctx = {
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    JSON,
    RegExp,
    Set,
    Map,
    Float32Array,
    Promise,
    setTimeout,
    clearTimeout,
    document: {
      getElementById: () => null
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  const arquivos = [
    'chat/data/base-conhecimento.js',
    'chat/data/dataset-treino.js',
    'chat/engine/filtro-respeito.js',
    'chat/engine/calculadora.js',
    'chat/engine/rede-neural.js',
    'chat/engine/memoria-contexto.js',
    'chat/engine/motor-decisao.js',
    'chat/services/acoes-interface.js'
  ];

  const t0 = Date.now();
  for (const rel of arquivos) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
  }
  const tempoCargaMs = Date.now() - t0;
  return { ctx, tempoCargaMs };
}

test('as 2 redes neurais inicializam rapidamente com alta acurácia no dataset', async () => {
  const { ctx, tempoCargaMs } = await carregarMotorChatCompleto();
  assert.ok(tempoCargaMs < 4000, `Tempo de carga + treino neural excessivo: ${tempoCargaMs}ms`);

  const acuracia = vm.runInContext(`
    (() => {
      let total = 0, acertos = 0;
      for (const g of DATASET_TREINO) {
        for (const t of g.textos) {
          total++;
          const pred = redeNeural.prever(t);
          if (pred.intent === g.intent) acertos++;
        }
      }
      return { total, acertos, taxa: acertos / Math.max(1, total) };
    })()
  `, ctx);

  assert.ok(acuracia.taxa >= 0.96, `Acurácia de treino esperada >= 96%, obtida ${(acuracia.taxa * 100).toFixed(1)}% (${acuracia.acertos}/${acuracia.total})`);
});

test('cobre todas as 12 falhas das capturas do usuário sem erros nem respostas incoerentes', async () => {
  const { ctx } = await carregarMotorChatCompleto();
  const perguntar = (q, opts = {}) => vm.runInContext(`
    (() => {
      const r = responderMensagem(${JSON.stringify(q)}, ${JSON.stringify(opts)});
      historicoConversa.push({ autor: 'user', texto: ${JSON.stringify(q)}, topico: ultimoTopicoBase });
      historicoConversa.push({ autor: 'bot', texto: r.texto, topico: ultimoTopicoBase });
      return r;
    })()
  `, ctx);

  const analisarUi = (q) => vm.runInContext(`PvpIaAcoesChat.analisarPedidoAcaoUi(${JSON.stringify(q)})`, ctx);

  // 1. "pode me falar tudo que tem na minha conta?"
  const p1 = analisarUi('pode me falar tudo que tem na minha conta?');
  assert.ok(p1 && p1.tipo === 'executar_ui', 'Captura 1 deve virar ação UI completa da conta');
  assert.ok(p1.acoes.some((a) => a.kind === 'conta') && p1.acoes.some((a) => a.kind === 'loja_auditoria'));

  // 2. "eu ja liberei op modo oline?"
  const p2 = analisarUi('eu ja liberei op modo oline?');
  assert.ok(p2 && p2.tipo === 'executar_ui', 'Captura 2 deve corrigir "op modo oline" e checar prontidão online');
  assert.ok(p2.acoes.some((a) => a.kind === 'saldo_online_ler'));

  // 3. "eu ja liberei o menu de missões?"
  const p3 = analisarUi('eu ja liberei o menu de missões?');
  assert.ok(p3 && p3.tipo === 'executar_ui', 'Captura 3 deve consultar status das missões');
  assert.equal(p3.acoes[0].kind, 'missoes_ler');
  assert.equal(p3.acoes[0].subConsulta, 'status_desbloqueio');

  // 4. "eu sou operador?"
  const p4 = analisarUi('eu sou operador?');
  assert.ok(p4 && p4.tipo === 'executar_ui', 'Captura 4 deve verificar status de operador via UI');
  assert.equal(p4.acoes[0].kind, 'operador_status');

  // 5. "o bot humano é pago?" -> Não deve cair em jogo_gratuito genérico; deve explicar Bot Humano grátis
  assert.equal(analisarUi('o bot humano é pago?'), null);
  const r5 = perguntar('o bot humano é pago?');
  assert.equal(r5.intentId, 'bot_humano');
  assert.match(r5.texto, /gratuito|grátis/i);

  // 6. "pode me falar mais sobre os goupes finais?" -> typos "goupes" -> golpes_finais_vfx
  assert.equal(analisarUi('pode me falar mais sobre os goupes finais?'), null);
  const r6 = perguntar('pode me falar mais sobre os goupes finais?');
  assert.equal(r6.intentId, 'golpes_finais_vfx');
  assert.match(r6.texto, /999|freeze|slow-motion|câmera lenta/i);

  // 7. "me de estrategias de luta?"
  assert.equal(analisarUi('me de estrategias de luta?'), null);
  const r7 = perguntar('me de estrategias de luta?');
  assert.equal(r7.intentId, 'dicas_combate_estrategia');
  assert.match(r7.texto, /Escudo|Espada|footsies/i);

  // 8. "pode me falar todos os jeitos de jogar oline?" -> inclui os novos modos (Rádio, Aleatório, Ranking)
  assert.equal(analisarUi('pode me falar todos os jeitos de jogar oline?'), null);
  const r8 = perguntar('pode me falar todos os jeitos de jogar oline?');
  assert.ok(r8.intentId === 'modos_online_novos' || r8.intentId === 'modo_online');
  assert.match(r8.texto, /Rádio/i);
  assert.match(r8.texto, /Aleatório|Matchmaking/i);
  assert.match(r8.texto, /Ranking/i);

  // 9. "quantos repleys eu tenho?" (UI) e pergunta teórica de replays
  const p9 = analisarUi('quantos repleys eu tenho?');
  assert.ok(p9 && p9.acoes[0].kind === 'replays_ler');
  const r9Teoria = perguntar('como funcionam os repleys locais?');
  assert.equal(r9Teoria.intentId, 'replays_locais');
  assert.match(r9Teoria.texto, /IndexedDB|100% loca/i);

  // 10. "pode me explicar como funciona a economia dessse jogo?"
  assert.equal(analisarUi('pode me explicar como funciona a economia dessse jogo?'), null);
  const r10 = perguntar('pode me explicar como funciona a economia dessse jogo?');
  assert.equal(r10.intentId, 'economia_jogo');
  assert.match(r10.texto, /LâminaCoins|Tickets|aluguel/i);

  // 11. "eu esrou muito confuso com esse jogo, pode fazer uma explicação para ficar mais claro?"
  assert.equal(analisarUi('eu esrou muito confuso com esse jogo, pode fazer uma explicação para ficar mais claro?'), null);
  const r11 = perguntar('eu esrou muito confuso com esse jogo, pode fazer uma explicação para ficar mais claro?', { modoBasico: true });
  assert.equal(r11.intentId, 'guia_iniciantes');
  assert.match(r11.texto, /100 HP|Bot Fácil/i);

  // 12. "qual foi a primeira mensagem que eu te mandei?" -> deve citar exatamente a primeira pergunta do histórico
  const r12 = perguntar('qual foi a primeira mensagem que eu te mandei?');
  assert.equal(r12.intentId, 'memoria_historico');
  assert.match(r12.texto, /o bot humano é pago\?/i);
});

test('prevê cenários extras: memória ordinal, nome, tokens, revanche, câmera dinâmica, combos e múltiplas variações', async () => {
  const { ctx } = await carregarMotorChatCompleto();
  const perguntar = (q, opts = {}) => vm.runInContext(`
    (() => {
      const r = responderMensagem(${JSON.stringify(q)}, ${JSON.stringify(opts)});
      historicoConversa.push({ autor: 'user', texto: ${JSON.stringify(q)}, topico: ultimoTopicoBase });
      historicoConversa.push({ autor: 'bot', texto: r.texto, topico: ultimoTopicoBase });
      return r;
    })()
  `, ctx);

  // Nome e memória ordinal
  const rNomeSet = perguntar('meu nome e Tony');
  assert.equal(rNomeSet.intentId, 'registro_nome');
  perguntar('como funciona o escudo?');
  const rSeg = perguntar('qual foi a segunda mensagem que eu mandei?');
  assert.equal(rSeg.intentId, 'memoria_historico');
  assert.match(rSeg.texto, /como funciona o escudo\?/i);

  const rNomeGet = perguntar('voce ainda lembra o meu nome?');
  assert.equal(rNomeGet.intentId, 'memoria_historico');
  assert.match(rNomeGet.texto, /Tony/i);

  const rQtd = perguntar('quantas mensagens eu te mandei nessa conversa?');
  assert.equal(rQtd.intentId, 'memoria_historico');
  assert.match(rQtd.texto, /4/);

  const rTokens = perguntar('quantos tokens eu ainda tenho?');
  assert.equal(rTokens.intentId, 'memoria_historico');
  assert.match(rTokens.texto, /10\.000/);

  // Novos sistemas do jogo
  assert.equal(perguntar('como funciona a revanche no modo online?').intentId, 'revanche_pos_partida');
  assert.equal(perguntar('como funciona a camera dinamica e o tremor de tela?').intentId, 'golpes_finais_vfx');
  assert.equal(perguntar('como entrar numa sala por numero estilo radio 8472?').intentId, 'modos_online_novos');
  assert.equal(perguntar('meus replays vao pra nuvem ou ficam so no pc?').intentId, 'replays_locais');
  assert.equal(perguntar('como mandar um replay para o tutorial do suporte?').intentId, 'replays_locais');
  assert.equal(perguntar('precisa pagar dinheiro real pra jogar contra o bot humano?').intentId, 'bot_humano');

  // Múltiplas variações não repetem duas vezes seguidas
  const v1 = perguntar('explica a economia desse jogo').texto;
  const v2 = perguntar('explica a economia desse jogo').texto;
  assert.notEqual(v1, v2, 'Respostas repetidas devem alternar entre múltiplas variações');

  // Pergunta com modoBasico sobre guia de iniciantes e golpes finais continua acessível
  assert.equal(perguntar('como funciona o golpe final?', { modoBasico: true }).intentId, 'golpes_finais_vfx');
});
