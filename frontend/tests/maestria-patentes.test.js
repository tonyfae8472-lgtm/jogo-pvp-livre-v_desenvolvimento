import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function carregarPatentes(storageInicial = {}) {
  const codigo = await readFile(join(raizFrontend, 'scripts/patentes.js'), 'utf8');
  const memoria = new Map(Object.entries(storageInicial));
  const ctx = {
    window: null,
    document: {
      readyState: 'complete',
      getElementById: () => null,
      addEventListener: () => {}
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
  vm.runInContext(codigo, ctx);
  return { api: ctx.window.PvpMaestriaPatentes, memoria };
}

test('escada de maestria possui exatamente 5 patentes piramidais (15 degraus) e base de 100 pontos', async () => {
  const { api } = await carregarPatentes();
  assert.ok(api, 'window.PvpMaestriaPatentes deve existir');
  assert.equal(api.ESCADA_PATENTES.length, 15);

  const contagem = api.ESCADA_PATENTES.reduce((acc, d) => {
    acc[d.patente] = (acc[d.patente] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(contagem, {
    recruta: 5,
    soldado: 4,
    veterano: 3,
    campeao: 2,
    soberano: 1
  });

  assert.equal(api.ESCADA_PATENTES[0].nome, 'Recruta I');
  assert.equal(api.ESCADA_PATENTES[0].codigo, 'R1');
  assert.equal(api.ESCADA_PATENTES[0].meta, 100);
  assert.equal(api.CONFIG_PONTOS_MAESTRIA.basePrimeiroSubnivel, 100);
  assert.equal(api.ESCADA_PATENTES[14].nome, 'Soberano');
  assert.equal(api.ESCADA_PATENTES[14].codigo, 'SB');
  assert.equal(api.ESCADA_PATENTES[14].meta, null);
});

test('progressão avança sequencialmente sem pular subníveis e registra histórico completo', async () => {
  const { api, memoria } = await carregarPatentes();

  /* Ganho insuficiente mantém em Recruta I */
  const r1 = api.adicionarPontos(40, 'teste');
  assert.equal(r1.subiuNivel, false);
  assert.equal(r1.estado.patente_atual, 'recruta');
  assert.equal(r1.estado.subnivel_atual, 1);
  assert.equal(r1.estado.pontos_patente, 40);

  /* Ganho grande atravessa R2 (meta 100->60), R3 (120) e para em R4 sem pular nenhum */
  const r2 = api.adicionarPontos(210, 'combo_teste');
  assert.equal(r2.subiuNivel, true);
  assert.deepEqual([...r2.novosDesbloqueios.map((d) => d.codigo)], ['R2', 'R3']);
  assert.equal(r2.estado.patente_atual, 'recruta');
  assert.equal(r2.estado.subnivel_atual, 3);
  assert.equal(r2.estado.pontos_patente, 30);

  const histCodigos = [...r2.estado.historico_desbloqueios.map((h) => h.codigo)];
  assert.deepEqual(histCodigos, ['R1', 'R2', 'R3']);
  assert.ok(memoria.has(api.CHAVE_LOCAL), 'Deve persistir fallback local no localStorage');

  /* Onde estou calcula próximo degrau e pontos faltando com exatidão */
  const onde = api.obterOndeEstou();
  assert.equal(onde.degrauAtual.codigo, 'R3');
  assert.equal(onde.proximoDegrau.codigo, 'R4');
  assert.equal(onde.pontosAtuais, 30);
  assert.equal(onde.pontosMeta, 140);
  assert.equal(onde.pontosFaltando, 110);
});

test('Anterior/Próximo e Régua/Pirâmide funcionam sem alterar o progresso real', async () => {
  const { api } = await carregarPatentes();
  api.adicionarPontos(105, 'partida'); // R2 com 5 pts
  const antes = api.exportar();

  assert.equal(api.inspecionarProximo().codigo, 'R3');
  assert.equal(api.inspecionarProximo().codigo, 'R4');
  assert.equal(api.inspecionarAnterior().codigo, 'R3');
  assert.equal(api.inspecionarIndice(14).codigo, 'SB');
  assert.equal(api.inspecionarProximo().codigo, 'SB'); // trava no limite superior
  assert.equal(api.inspecionarIndice(0).codigo, 'R1');
  assert.equal(api.inspecionarAnterior().codigo, 'R1'); // trava no limite inferior

  assert.equal(api.obterVisualizacao(), 'piramide');
  assert.equal(api.definirVisualizacao('regua'), 'regua');
  assert.equal(api.alternarVisualizacao(), 'piramide');

  const depois = api.exportar();
  assert.equal(depois.patente_atual, antes.patente_atual);
  assert.equal(depois.subnivel_atual, antes.subnivel_atual);
  assert.equal(depois.pontos_patente, antes.pontos_patente);
  assert.equal(depois.historico_desbloqueios.length, antes.historico_desbloqueios.length);

  assert.equal(api.irParaOndeEstou().codigo, 'R2');
});

test('cada patente e subnível gera escudo SVG único com código e ornamentação própria', async () => {
  const { api } = await carregarPatentes();
  const svgs = new Set();

  for (const degrau of api.ESCADA_PATENTES) {
    const svg = api.renderizarEscudoSvg(degrau, 180);
    assert.match(svg, /^<svg /);
    assert.match(svg, new RegExp(`data-codigo="${degrau.codigo}"`));
    assert.match(svg, new RegExp(`data-patente="${degrau.patente}"`));
    assert.match(svg, new RegExp(`data-subnivel="${degrau.subnivel}"`));
    assert.ok(svg.includes(`>${degrau.codigo}</text>`), `Código curto ausente no SVG de ${degrau.nome}`);
    svgs.add(svg);
  }
  assert.equal(svgs.size, 15, 'Todos os 15 degraus devem produzir SVGs distintos');
});

test('hidratação preserva maior avanço sem perder histórico e sem acoplar ao Ranking Global', async () => {
  const { api } = await carregarPatentes();
  api.adicionarPontos(105, 'local'); // R2 com 5 pts

  const merged = api.hidratar({
    patente_atual: 'soldado',
    subnivel_atual: 2,
    pontos_patente: 44,
    historico_desbloqueios: [
      { patente: 'recruta', subnivel: 1, codigo: 'R1', nome: 'Recruta I' },
      { patente: 'soldado', subnivel: 2, codigo: 'S2', nome: 'Soldado II' }
    ]
  });
  assert.equal(merged.patente_atual, 'soldado');
  assert.equal(merged.subnivel_atual, 2);
  assert.equal(merged.pontos_patente, 44);
  assert.equal(merged.historico_desbloqueios.length, 7, 'R1..R5 + S1..S2 devem estar todos no histórico');

  /* Nunca regride se vier snapshot mais antigo */
  const aposAntigo = api.hidratar({
    patente_atual: 'recruta',
    subnivel_atual: 1,
    pontos_patente: 0,
    historico_desbloqueios: []
  });
  assert.equal(aposAntigo.patente_atual, 'soldado');
  assert.equal(aposAntigo.subnivel_atual, 2);

  /* Garante isolamento textual contra ranking_global / perfis.pontuacao (ignorando comentários) */
  const codigo = await readFile(join(raizFrontend, 'scripts/patentes.js'), 'utf8');
  const semComentarios = codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/\.pontuacao\b|carregarRanking|ranking\.service|ranking\.routes/i.test(semComentarios), false);
});

test('fórmula de pontos respeita vitória +25, derrota +10, bônus +5..+15, teto +40, anti-farm e transbordo 115→15', async () => {
  const { api } = await carregarPatentes();

  /* Vitória bot: base 25 + bônus mínimo 5 = 30 */
  const vMin = api.avaliarPartida({ modo: 'bot', venceu: true, duracaoSeg: 10, danoCausado: 20, ticksComAcaoJogador: 60 });
  assert.equal(vMin.bloqueadoAntiFarm, false);
  assert.equal(vMin.base, 25);
  assert.equal(vMin.bonusCombate, 5);
  assert.equal(vMin.pontos, 30);

  /* Vitória online intensa: base 25 + bônus máximo 15 = teto 40 */
  const vMax = api.avaliarPartida({ modo: 'online', venceu: true, duracaoSeg: 45, danoCausado: 150, ticksComAcaoJogador: 300 });
  assert.equal(vMax.base, 25);
  assert.equal(vMax.bonusCombate, 15);
  assert.equal(vMax.pontos, 40);

  /* Derrota com luta real: base 10 + bônus entre 5 e 15 */
  const dReal = api.avaliarPartida({ modo: 'bot', venceu: false, duracaoSeg: 22, danoCausado: 55, ticksComAcaoJogador: 180 });
  assert.equal(dReal.bloqueadoAntiFarm, false);
  assert.equal(dReal.base, 10);
  assert.equal(dReal.bonusCombate, 9);
  assert.equal(dReal.pontos, 19);

  /* Regra anti-farm: partida curta, inatividade ou zero dano = 0 pontos */
  assert.equal(api.registrarPartida({ modo: 'bot', venceu: true, duracaoSeg: 4, danoCausado: 100, ticksComAcaoJogador: 100 }).pontosAdicionados, 0);
  assert.equal(api.registrarPartida({ modo: 'bot', venceu: true, duracaoSeg: 20, danoCausado: 100, inativo: true }).pontosAdicionados, 0);
  assert.equal(api.registrarPartida({ modo: 'bot', venceu: true, duracaoSeg: 20, danoCausado: 100, ticksComAcaoJogador: 5 }).pontosAdicionados, 0);
  assert.equal(api.registrarPartida({ modo: 'bot', venceu: false, duracaoSeg: 20, danoCausado: 0, ticksComAcaoJogador: 120 }).pontosAdicionados, 0);
  assert.equal(api.exportar().pontos_patente, 0);

  /* Transbordo: 115 pts em Recruta I (meta 100) -> Recruta II com 15 pts */
  const transbordo = api.adicionarPontos(115, 'teste_transbordo');
  assert.equal(transbordo.subiuNivel, true);
  assert.equal(transbordo.estado.patente_atual, 'recruta');
  assert.equal(transbordo.estado.subnivel_atual, 2);
  assert.equal(transbordo.estado.pontos_patente, 15);
});

test('HTML da barra superior e modal contêm botão Patentes, controles Pirâmide/Régua, Onde estou e Histórico de Temporadas', async () => {
  const missoesHtml = await readFile(join(raizFrontend, 'pages/missoes.html'), 'utf8');
  assert.ok(missoesHtml.includes('id="btn-patentes"'));
  assert.ok(missoesHtml.includes('id="patentes-badge"'));

  const patentesHtml = await readFile(join(raizFrontend, 'pages/patentes.html'), 'utf8');
  for (const id of [
    'painel-patentes',
    'btn-fechar-patentes',
    'btn-patentes-aba-escada',
    'btn-patentes-aba-historico',
    'patentes-secao-escada',
    'patentes-secao-historico',
    'patentes-temporada-atual-card',
    'patentes-historico-lista',
    'btn-patentes-modo-piramide',
    'btn-patentes-modo-regua',
    'btn-patentes-onde-estou',
    'patentes-submenu-onde-estou',
    'btn-patente-anterior',
    'btn-patente-proximo',
    'patentes-escudo-palco',
    'patentes-escada-visao',
    'btn-patentes-ir-atual'
  ]) {
    assert.ok(patentesHtml.includes(`id="${id}"`), `ID ausente em patentes.html: ${id}`);
  }
});

test('virada mensal registra pico/pontos e aplica reset parcial de -5 subníveis sem zerar histórico', async () => {
  const { api } = await carregarPatentes({
    pvp_livre_maestria_patentes_v1: JSON.stringify({
      patente_atual: 'veterano',
      subnivel_atual: 1, // indice 9 (V1)
      pontos_patente: 80,
      temporada_atual: '2026-11',
      pico_patente_temporada: 'veterano',
      pico_subnivel_temporada: 2, // V2
      pontos_temporada_atual: 1450,
      historico_mensal: [],
      historico_desbloqueios: []
    })
  });

  const virada = api.verificarViradaTemporada(new Date('2026-12-01T00:05:00Z'));
  assert.equal(virada.virou, true);
  assert.equal(virada.registro.temporada_id, '2026-11');
  assert.equal(virada.registro.codigo_alcancado, 'V1');
  assert.equal(virada.registro.pico_codigo, 'V2');
  assert.equal(virada.registro.pontos_obtidos_temporada, 1450);
  assert.equal(virada.registro.reset_aplicado_subniveis, 5);
  assert.equal(virada.registro.codigo_pos_reset, 'R5'); // indice 9 - 5 = 4 (R5)
  assert.equal(virada.estado.patente_atual, 'recruta');
  assert.equal(virada.estado.subnivel_atual, 5);
  assert.equal(virada.estado.pontos_patente, 0);
  assert.equal(virada.estado.temporada_atual, '2026-12');
  assert.equal(api.obterHistoricoMensal().length, 1);

  /* Floor em R1: não cai abaixo do início e mantém histórico anterior intacto */
  const viradaFloor = api.verificarViradaTemporada(new Date('2027-01-01T00:05:00Z'));
  assert.equal(viradaFloor.virou, true);
  assert.equal(viradaFloor.estado.patente_atual, 'recruta');
  assert.equal(viradaFloor.estado.subnivel_atual, 1);
  assert.equal(viradaFloor.registro.reset_aplicado_subniveis, 4);
  assert.equal(api.obterHistoricoMensal().length, 2);

  assert.equal(api.definirAba('historico'), 'historico');
  assert.equal(api.obterAba(), 'historico');
});
