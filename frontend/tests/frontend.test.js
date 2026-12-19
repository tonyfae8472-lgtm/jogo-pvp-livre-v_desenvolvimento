import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarServidorFrontend } from '../scripts/dev-server.mjs';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const servidor = criarServidorFrontend();
let baseUrl;

async function listarJs(diretorio) {
  const encontrados = [];
  for (const entrada of await readdir(diretorio, { withFileTypes: true })) {
    const caminho = join(diretorio, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...await listarJs(caminho));
    else if (entrada.isFile() && (entrada.name.endsWith('.js') || entrada.name.endsWith('.mjs'))) {
      encontrados.push(caminho);
    }
  }
  return encontrados;
}

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  const endereco = servidor.address();
  baseUrl = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await new Promise((resolveClose, reject) => {
    servidor.close(erro => (erro ? reject(erro) : resolveClose()));
  });
});

test('todos os scripts do frontend passam na verificação de sintaxe', async () => {
  const arquivos = [
    join(raizFrontend, 'sw.js'),
    ...(await listarJs(join(raizFrontend, 'scripts'))),
    ...(await listarJs(join(raizFrontend, 'tests')))
  ];

  for (const arquivo of arquivos) {
    const resultado = spawnSync(process.execPath, ['--check', arquivo], { encoding: 'utf8' });
    assert.equal(resultado.status, 0, `${arquivo}\n${resultado.stderr || resultado.stdout}`);
  }
});

test('frontend entrega HTML principal, fragmentos, CSS, scripts, manifesto PWA e ícones', async () => {
  const entrada = await fetch(`${baseUrl}/`);
  assert.equal(entrada.status, 200);
  assert.match(await entrada.text(), /pages\/jogo\.html/);

  const pagina = await fetch(`${baseUrl}/pages/jogo.html`);
  assert.equal(pagina.status, 200);
  const paginaHtml = await pagina.text();
  assert.match(paginaHtml, /\.\.\/scripts\/config-nuvem\.js/);
  assert.match(paginaHtml, /\.\.\/scripts\/script\.js/);
  assert.match(paginaHtml, /\.\.\/scripts\/firebase-auth\.js/);
  assert.match(paginaHtml, /\.\.\/scripts\/supabase-client\.js/);

  const fragmentos = [
    'hud.html', 'controles-mobile.html', 'caixa-de-texto.html', 'botoes.html',
    'personagem.html', 'espada.html', 'escudo.html', 'emote.html', 'reliquias.html', 'configuracoes.html',
    'telas-info.html', 'moeda.html', 'missoes.html', 'patentes.html', 'nuvem.html'
  ];
  for (const arq of fragmentos) {
    const resp = await fetch(`${baseUrl}/pages/${arq}`);
    assert.equal(resp.status, 200, `Falha ao servir /pages/${arq}`);
  }

  for (const rota of [
    '/css/style.css', '/css/reliquias.css', '/css/emotes.css', '/css/patentes.css', '/css/nuvem.css', '/css/efeitos.css', '/css/responsivo-mobile.css',
    '/scripts/config-nuvem.js', '/scripts/firebase-auth.js', '/scripts/supabase-client.js',
    '/scripts/moeda.js', '/scripts/progressao-economia.js', '/scripts/missoes-dinamicas.js', '/scripts/missoes.js', '/scripts/patentes.js', '/scripts/privacidade.js',
    '/scripts/espada.js', '/scripts/escudo.js', '/scripts/emotes.js', '/scripts/reliquias.js', '/scripts/controles.js', '/scripts/efeitos.js', '/scripts/vfx-arena.js', '/scripts/bloodSystem.js', '/scripts/fighterRigV2.js', '/scripts/camera-dinamica.js', '/scripts/replays-locais.js', '/scripts/bot-humano.js', '/scripts/denuncia.js', '/scripts/ia-acoes-ui.js', '/scripts/creator-badge.js', '/scripts/script.js',
    '/sw.js', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon.svg'
  ]) {
    const resp = await fetch(`${baseUrl}${rota}`);
    assert.equal(resp.status, 200, `Falha ao servir ${rota}`);
  }

  const manifest = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type'), /manifest\+json/);
  const manifestJson = await manifest.json();
  assert.equal(manifestJson.display, 'standalone');

  for (const bloqueada of ['/.env', '/.env.example', '/.gitignore', '/package.json', '/package-lock.json', '/tests/frontend.test.js']) {
    const respBloq = await fetch(`${baseUrl}${bloqueada}`);
    assert.equal(respBloq.status, 403, `Rota sensível deveria retornar 403: ${bloqueada}`);
  }
});

test('contratos críticos do motor estável e HTML permanecem íntegros', async () => {
  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /function\s+skinLiberada|const\s+skinLiberada\s*=/);
  assert.match(motor, /pvp_livre_v3/);

  const hud = await readFile(join(raizFrontend, 'pages/hud.html'), 'utf8');
  for (const id of ['hp-p1', 'hp-p2', 'name-p1', 'name-p2', 'p1-s1', 'p1-s2', 'p2-s1', 'p2-s2', 'btn-tela-cheia', 'btn-pular-fim']) {
    assert.ok(hud.includes(`id="${id}"`), `ID ausente no HUD: ${id}`);
  }

  const hudCss = await readFile(join(raizFrontend, 'css/hud.css'), 'utf8');
  assert.match(hudCss, /\.btn-pular-fim\s*\{/);

  assert.match(motor, /FIM_DURACAO_MS\s*=\s*10000/);
  assert.match(motor, /FIM_BLOQUEIO_MS\s*=\s*3000/);
  assert.match(motor, /function\s+limparTimersFim/);
  assert.match(motor, /btn-pular-fim/);

  const styleCss = await readFile(join(raizFrontend, 'css/style.css'), 'utf8');
  assert.match(styleCss, /responsivo-mobile\.css/);

  const moedaCss = await readFile(join(raizFrontend, 'css/moeda.css'), 'utf8');
  assert.match(moedaCss, /\.btn-suporte-ia\s*\{[\s\S]*min-width:\s*0/);

  const bundleCssPath = join(raizFrontend, 'dist/bundle.min.css');
  if (existsSync(bundleCssPath)) {
    const bundleCss = await readFile(bundleCssPath, 'utf8');
    assert.match(bundleCss, /calc\([^)]*\s\+\s/);
  }

  const cfg = await readFile(join(raizFrontend, 'pages/configuracoes.html'), 'utf8');
  assert.ok(cfg.includes('id="cfg-abas"'));
  assert.ok(cfg.includes('id="cfg-corpo"'));

  const envResp = await fetch(`${baseUrl}/env.js`);
  assert.equal(envResp.status, 200);
  assert.match(envResp.headers.get('content-type'), /javascript/);
  const envJs = await envResp.text();
  assert.match(envJs, /FIREBASE_PROJECT_ID/);
  assert.match(envJs, /pvp-livre/);
  assert.equal(envJs.includes('JWT_SECRET'), false);

  const firebaseAuth = await readFile(join(raizFrontend, 'scripts/firebase-auth.js'), 'utf8');
  assert.match(firebaseAuth, /pvp_livre_usuario_v1/);
  assert.match(firebaseAuth, /sendPasswordResetEmail/);
  assert.match(firebaseAuth, /Persistence\.LOCAL/);

  const nuvemHtml = await readFile(join(raizFrontend, 'pages/nuvem.html'), 'utf8');
  assert.ok(nuvemHtml.includes('id="btn-conta-esqueci-link"'));
  assert.ok(nuvemHtml.includes('id="painel-denuncia"'));
  assert.ok(nuvemHtml.includes('id="denuncia-texto"'));
  assert.ok(nuvemHtml.includes('id="btn-chat-denunciar"'));

  const botoesHtml = await readFile(join(raizFrontend, 'pages/botoes.html'), 'utf8');
  assert.ok(botoesHtml.includes('id="btn-comprar-ticket"'));
  assert.ok(botoesHtml.includes('data-ticket-saldo'));
  assert.ok(botoesHtml.includes('data-diff="humano"'));
  assert.ok(botoesHtml.includes('id="btn-pause-denunciar"'));
  assert.ok(botoesHtml.includes('id="modal-tutorial-completo"'));
  assert.match(motor, /PvpBotHumano/);
  assert.match(motor, /PvpDenuncia/);
  assert.match(motor, /Permitir que a IA interaja com minha conta/);
  assert.match(motor, /PvpIaAcoesUi/);
  assert.match(motor, /PvpProgressao/);

  const hudFinalHtml = await readFile(join(raizFrontend, 'pages/hud.html'), 'utf8');
  assert.ok(hudFinalHtml.includes('id="btn-fim-denunciar"'));

  const moedaHtml = await readFile(join(raizFrontend, 'pages/moeda.html'), 'utf8');
  assert.ok(moedaHtml.includes('data-ticket-saldo'));
  assert.ok(moedaHtml.includes('id="btn-suporte-denunciar"'));

  const missoesJs = await readFile(join(raizFrontend, 'scripts/missoes.js'), 'utf8');
  assert.match(missoesJs, /tipo:\s*'reciclada'/);
  assert.match(missoesJs, /24 \* 60 \* 60 \* 1000/);

  assert.match(motor, /ticketDescontadoNaPartida/);
  assert.match(motor, /sem_ticket/);
  assert.match(motor, /verificarTicketOnline/);
  assert.match(motor, /resumoPartida/);
  assert.match(motor, /metricasPartida/);
  assert.match(motor, /MissoesDinamicas/);

  const rootIndexPath = join(raizFrontend, '..', 'index.html');
  assert.ok(existsSync(rootIndexPath), 'index.html deve existir na raiz do repositório');
  const rootIndex = await readFile(rootIndexPath, 'utf8');
  assert.ok(rootIndex.includes('frontend/pages/jogo.html'));
  assert.ok(rootIndex.includes('frontend/manifest.webmanifest'));
  assert.ok(rootIndex.includes('frontend/icons/icon.svg'));
  assert.ok(rootIndex.includes('./frontend/sw.js'));
});

test('pacote exclusivo de operador não existe no frontend nem no bundle público', async () => {
  assert.equal(existsSync(join(raizFrontend, 'css/celo.css')), false, 'celo.css não deve existir no frontend');

  const cliente = await readFile(join(raizFrontend, 'scripts/supabase-client.js'), 'utf8');
  assert.match(cliente, /carregarPacoteOperador/);

  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /aplicarPacoteOperador/);

  const proibidos = [
    ['minecraft', 'azul'].join('_'),
    ['MC', 'PAL'].join('_'),
    ['MC', 'TEX'].join('_'),
    ['mc', 'Espada'].join(''),
    ['desenhar', 'Minecraft'].join(''),
    ['celo', 'css'].join('.'),
    ['Espada', 'de', 'Diamante'].join(' '),
    ['Escudo', 'Azul'].join(' '),
    ['539042d3', '1bdb243a'].join('')
  ];

  const arquivos = [];
  for (const pasta of ['scripts', 'pages', 'css', 'dist']) {
    const dir = join(raizFrontend, pasta);
    if (!existsSync(dir)) continue;
    for (const nome of await readdir(dir)) {
      if (/\.(js|html|css)$/i.test(nome)) arquivos.push(join(dir, nome));
    }
  }
  for (const extra of ['index.html', 'sw.js']) {
    const caminho = join(raizFrontend, extra);
    if (existsSync(caminho)) arquivos.push(caminho);
  }

  for (const caminho of arquivos) {
    const conteudo = await readFile(caminho, 'utf8');
    for (const termo of proibidos) {
      assert.equal(conteudo.includes(termo), false, `Termo restrito encontrado em ${caminho}`);
    }
  }
});

test('código-fonte público do frontend não contém chaves literais ou dados sensíveis hardcoded', async () => {
  const padroesChaves = [
    ['AIza', 'Sy'].join(''),
    ['bGCBKT', '2f'].join(''),
    ['713cf2f2', '-4771'].join(''),
    ['sb_sec', 'ret_'].join(''),
    ['pvp-livre-dev-jwt-', 'secret-local'].join('')
  ];

  const destinos = [
    ...(await listarJs(join(raizFrontend, 'scripts'))),
    ...(await listarJs(join(raizFrontend, 'chat', 'services'))),
    ...(await listarJs(join(raizFrontend, 'chat', 'ui'))),
    join(raizFrontend, 'pages', 'telas-info.html'),
    join(raizFrontend, 'dist', 'bundle.min.js')
  ].filter(p => existsSync(p));

  for (const arq of destinos) {
    const texto = await readFile(arq, 'utf8');
    for (const p of padroesChaves) {
      assert.equal(texto.includes(p), false, `Dado sensível hardcoded encontrado em ${arq}`);
    }
  }
});
