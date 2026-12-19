/**
 * @file scripts/build-bundle.mjs
 * @description Gera os bundles finais de CSS e JS em dist/ sem dependências externas.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(__dirname, '..');
const PASTA_DIST = join(RAIZ, 'dist');

const ARQUIVOS_CSS = ['css/style.css'];
const ARQUIVOS_JS = [
  'scripts/config-nuvem.js',
  'scripts/firebase-auth.js',
  'scripts/supabase-client.js',
  'scripts/moeda.js',
  'scripts/progressao-economia.js',
  'scripts/missoes-dinamicas.js',
  'scripts/missoes.js',
  'scripts/patentes.js',
  'scripts/privacidade.js',
  'scripts/espada.js',
  'scripts/escudo.js',
  'scripts/emotes.js',
  'scripts/reliquias.js',
  'scripts/controles.js',
  'scripts/efeitos.js',
  'scripts/vfx-arena.js',
  'scripts/bloodSystem.js',
  'scripts/fighterRigV2.js',
  'scripts/camera-dinamica.js',
  'scripts/replays-locais.js',
  'scripts/bot-humano.js',
  'scripts/denuncia.js',
  'scripts/ia-acoes-ui.js',
  'scripts/creator-badge.js',
  'scripts/script.js'
];

function minificarCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function compactarJs(js) {
  return js
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0 && !linha.startsWith('//'))
    .join('\n');
}

async function resolverImportsCss(caminhoAbsoluto, visitados = new Set()) {
  if (visitados.has(caminhoAbsoluto)) return '';
  visitados.add(caminhoAbsoluto);
  const conteudo = await readFile(caminhoAbsoluto, 'utf8');
  const dirBase = dirname(caminhoAbsoluto);
  const linhas = conteudo.split(/\r?\n/);
  const saida = [];
  for (const linha of linhas) {
    const match = linha.match(/^\s*@import\s+url\(['"]?([^'")]+)['"]?\)\s*;?\s*$/);
    if (match) {
      const alvo = resolve(dirBase, match[1]);
      saida.push(await resolverImportsCss(alvo, visitados));
    } else {
      saida.push(linha);
    }
  }
  return saida.join('\n');
}

async function gerarBundle() {
  await mkdir(PASTA_DIST, { recursive: true });

  const partesCss = await Promise.all(
    ARQUIVOS_CSS.map((rel) => resolverImportsCss(join(RAIZ, rel)))
  );
  const cssFinal = minificarCss(partesCss.join('\n'));
  await writeFile(join(PASTA_DIST, 'bundle.min.css'), cssFinal, 'utf8');

  const partesJs = await Promise.all(
    ARQUIVOS_JS.map(async (rel) => {
      const conteudo = await readFile(join(RAIZ, rel), 'utf8');
      return `/* === ${rel} === */\n${compactarJs(conteudo)}`;
    })
  );
  const jsFinal = partesJs.join('\n;\n') + '\n';
  await writeFile(join(PASTA_DIST, 'bundle.min.js'), jsFinal, 'utf8');

  console.log(
    `[Bundle] Gerado em dist/: bundle.min.css (${cssFinal.length} bytes) e bundle.min.js (${jsFinal.length} bytes)`
  );
}

gerarBundle();
