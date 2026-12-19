/**
 * @file frontend/chat/tools/avaliar-e-treinar-rede.mjs
 * @description Avalia a rede neural de suporte com:
 *  - Validação cruzada estratificada 5-fold (acurácia out-of-sample)
 *  - Benchmark real não visto (frontend/chat/data/dataset-avaliacao.json)
 *  - Matriz de confusão (top pares confundidos) e taxa de rejeição OOD
 *  - Exportação opcional (--exportar) dos pesos quantizados Int16/Base64:
 *      frontend/chat/data/pesos-rede-neural.json
 *      frontend/chat/data/pesos-rede-neural.js
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PASTA_CHAT = resolve(__dirname, '..');
const PASTA_DATA = join(PASTA_CHAT, 'data');
const EXPORTAR = process.argv.includes('--exportar');
const FOLDS = 5;

async function carregarContexto({ forcarTreino = true } = {}) {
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
    Int16Array,
    Uint8Array,
    Promise,
    setTimeout,
    clearTimeout,
    document: { getElementById: () => null }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  const arquivos = [
    'data/base-conhecimento.js',
    'data/dataset-treino.js',
    'engine/filtro-respeito.js',
    'engine/calculadora.js',
    'engine/rede-neural.js',
    'engine/memoria-contexto.js',
    'engine/motor-decisao.js'
  ];

  for (const rel of arquivos) {
    let codigo = await readFile(join(PASTA_CHAT, rel), 'utf8');
    if (forcarTreino && rel === 'engine/rede-neural.js') {
      codigo = codigo.replace(
        'const redeNeural = new RedeNeuralSuporte(DATASET_TREINO);',
        'const redeNeural = new RedeNeuralSuporte(DATASET_TREINO, { forcarTreino: true });'
      );
    }
    vm.runInContext(codigo, ctx);
  }
  return ctx;
}

function executarCrossValidation(ctx, folds = FOLDS) {
  return vm.runInContext(`
    (() => {
      const k = ${folds};
      const grupos = DATASET_TREINO.map((g) => ({ intent: g.intent, textos: g.textos.slice() }));
      let total = 0;
      let acertos = 0;
      const confusoes = {};

      for (let f = 0; f < k; f++) {
        const treino = [];
        const teste = [];
        for (const g of grupos) {
          const trTextos = [];
          for (let i = 0; i < g.textos.length; i++) {
            if (g.textos.length >= 2 && i % k === f) {
              teste.push({ intent: g.intent, texto: g.textos[i] });
            } else {
              trTextos.push(g.textos[i]);
            }
          }
          if (trTextos.length) treino.push({ intent: g.intent, textos: trTextos });
        }
        const modelo = new RedeNeuralSuporte(treino, { forcarTreino: true });
        for (const item of teste) {
          total++;
          const pred = modelo.prever(item.texto);
          if (pred.intent === item.intent) {
            acertos++;
          } else {
            const par = item.intent + ' -> ' + (pred.intent || 'null');
            confusoes[par] = (confusoes[par] || 0) + 1;
          }
        }
      }

      const topConfusoes = Object.entries(confusoes)
        .map(([par, qtd]) => ({ par, qtd }))
        .sort((a, b) => b.qtd - a.qtd)
        .slice(0, 12);

      return { folds: k, total, acertos, acuracia: total ? acertos / total : 0, topConfusoes };
    })()
  `, ctx);
}

function avaliarBenchmarkReal(ctx, bench) {
  const errosNeural = [];
  const errosPipeline = [];
  const falhasOod = [];
  let acertosNeural = 0;
  let acertosPipeline = 0;
  let rejeitadosOod = 0;
  const confusoesPipeline = {};

  for (const caso of bench.casosDominio) {
    const pred = vm.runInContext(`redeNeural.prever(${JSON.stringify(caso.texto)})`, ctx);
    if (pred.intent === caso.intent) {
      acertosNeural++;
    } else {
      errosNeural.push({
        texto: caso.texto,
        esperado: caso.intent,
        obtido: pred.intent,
        confianca: Number((pred.confianca || 0).toFixed(3)),
        margem: Number((pred.margem || 0).toFixed(3))
      });
    }

    const res = vm.runInContext(
      `(() => { ultimoTopicoBase = null; historicoConversa.length = 0; return responderMensagem(${JSON.stringify(caso.texto)}); })()`,
      ctx
    );
    const tituloEsperado = vm.runInContext(
      `(BASE[${JSON.stringify(caso.intent)}] && BASE[${JSON.stringify(caso.intent)}].titulo) || null`,
      ctx
    );
    const acertouMulti =
      !res.intentId &&
      tituloEsperado &&
      Array.isArray(res.tags) &&
      res.tags.some((t) => t && t.texto && String(t.texto).startsWith(tituloEsperado));
    if (res.intentId === caso.intent || acertouMulti) {
      acertosPipeline++;
    } else {
      const obtidoLabel = res.intentId || (Array.isArray(res.tags) ? res.tags.map((t) => t.texto).join(' + ') : 'null');
      const par = `${caso.intent} -> ${obtidoLabel}`;
      confusoesPipeline[par] = (confusoesPipeline[par] || 0) + 1;
      errosPipeline.push({
        texto: caso.texto,
        esperado: caso.intent,
        obtido: obtidoLabel,
        confNeural: Number((pred.confianca || 0).toFixed(3))
      });
    }
  }

  for (const frase of bench.casosForaDominio) {
    const res = vm.runInContext(
      `(() => { ultimoTopicoBase = null; historicoConversa.length = 0; return responderMensagem(${JSON.stringify(frase)}); })()`,
      ctx
    );
    if (res.intentId === 'fora_mapeamento') {
      rejeitadosOod++;
    } else {
      const pred = vm.runInContext(`redeNeural.prever(${JSON.stringify(frase)})`, ctx);
      falhasOod.push({
        texto: frase,
        obtido: res.intentId,
        confNeural: Number((pred.confianca || 0).toFixed(3))
      });
    }
  }

  return {
    totalDominio: bench.casosDominio.length,
    acertosNeural,
    acuraciaNeural: acertosNeural / Math.max(1, bench.casosDominio.length),
    acertosPipeline,
    acuraciaPipeline: acertosPipeline / Math.max(1, bench.casosDominio.length),
    totalOod: bench.casosForaDominio.length,
    rejeitadosOod,
    taxaRejeicaoOod: rejeitadosOod / Math.max(1, bench.casosForaDominio.length),
    errosNeural,
    errosPipeline,
    falhasOod,
    topConfusoesPipeline: Object.entries(confusoesPipeline)
      .map(([par, qtd]) => ({ par, qtd }))
      .sort((a, b) => b.qtd - a.qtd)
  };
}

async function main() {
  const bench = JSON.parse(await readFile(join(PASTA_DATA, 'dataset-avaliacao.json'), 'utf8'));
  const ctx = await carregarContexto({ forcarTreino: true });
  const diag = vm.runInContext('redeNeural.obterDiagnostico()', ctx);
  const cv = executarCrossValidation(ctx, FOLDS);
  const aval = avaliarBenchmarkReal(ctx, bench);

  console.log('\n=== DIAGNÓSTICO DO MODELO (TREINO LOCAL) ===');
  console.log(JSON.stringify(diag, null, 2));

  console.log(`\n=== VALIDAÇÃO CRUZADA ${cv.folds}-FOLD (REDE PURA OUT-OF-SAMPLE) ===`);
  console.log(`Acurácia: ${(cv.acuracia * 100).toFixed(1)}% (${cv.acertos}/${cv.total})`);
  if (cv.topConfusoes.length) {
    console.log('Top pares confundidos (CV):');
    for (const c of cv.topConfusoes) console.log(`  - ${c.par} (${c.qtd}x)`);
  }

  console.log('\n=== BENCHMARK REAL NÃO VISTO (dataset-avaliacao.json) ===');
  console.log(`Rede neural pura: ${(aval.acuraciaNeural * 100).toFixed(1)}% (${aval.acertosNeural}/${aval.totalDominio})`);
  console.log(`Pipeline completo: ${(aval.acuraciaPipeline * 100).toFixed(1)}% (${aval.acertosPipeline}/${aval.totalDominio})`);
  console.log(`Rejeição fora de domínio (OOD): ${(aval.taxaRejeicaoOod * 100).toFixed(1)}% (${aval.rejeitadosOod}/${aval.totalOod})`);

  if (aval.errosPipeline.length) {
    console.log('\nErros no Pipeline Completo:');
    for (const e of aval.errosPipeline) {
      console.log(`  ✗ [${e.esperado} -> ${e.obtido}] (conf=${e.confNeural}) "${e.texto}"`);
    }
  }
  if (aval.errosNeural.length) {
    console.log('\nErros apenas na Rede Neural Pura:');
    for (const e of aval.errosNeural.slice(0, 20)) {
      console.log(`  · [${e.esperado} -> ${e.obtido}] (conf=${e.confianca}, margem=${e.margem}) "${e.texto}"`);
    }
  }
  if (aval.falhasOod.length) {
    console.log('\nFalsos positivos fora de domínio (OOD):');
    for (const e of aval.falhasOod) {
      console.log(`  ! [${e.obtido}] (conf=${e.confNeural}) "${e.texto}"`);
    }
  }

  if (EXPORTAR) {
    const pacote = vm.runInContext(
      `redeNeural.exportarPesos(${JSON.stringify({
        cvAcuracia: Number(cv.acuracia.toFixed(4)),
        benchNeuralAcuracia: Number(aval.acuraciaNeural.toFixed(4)),
        benchPipelineAcuracia: Number(aval.acuraciaPipeline.toFixed(4)),
        rejeicaoOod: Number(aval.taxaRejeicaoOod.toFixed(4))
      })})`,
      ctx
    );

    const jsonStr = JSON.stringify(pacote);
    const caminhoJson = join(PASTA_DATA, 'pesos-rede-neural.json');
    const caminhoJs = join(PASTA_DATA, 'pesos-rede-neural.js');
    const jsWrapper =
      '/* Gerado automaticamente por chat/tools/avaliar-e-treinar-rede.mjs — NÃO edite manualmente. */\n' +
      'globalThis.PESOS_REDE_NEURAL_PRETREINADA = ' + jsonStr + ';\n';

    await writeFile(caminhoJson, jsonStr + '\n', 'utf8');
    await writeFile(caminhoJs, jsWrapper, 'utf8');

    // Mede tempo real de hidratação a partir do cache recém-exportado
    const t0 = Date.now();
    const hidratado = vm.runInContext(
      `new RedeNeuralSuporte(DATASET_TREINO, { pesosPreTreinados: ${jsonStr} }).obterDiagnostico()`,
      ctx
    );
    const tempoHidratacaoMs = Date.now() - t0;

    console.log('\n=== PESOS PRÉ-TREINADOS EXPORTADOS ===');
    console.log(`JSON: ${caminhoJson} (${(jsonStr.length / 1024).toFixed(1)} KB)`);
    console.log(`JS:   ${caminhoJs} (${(jsWrapper.length / 1024).toFixed(1)} KB)`);
    console.log(`Hash: ${pacote.datasetHash} | Boot via cache: ${tempoHidratacaoMs} ms (fonte=${hidratado.fonteTreino})`);
  }
}

main().catch((err) => {
  console.error('[IA Avaliar/Treinar] Erro:', err);
  process.exit(1);
});
