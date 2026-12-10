import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarServidor } from '../api/server.js';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const servidor = criarServidor();
let baseUrl;

async function listarJavaScript(diretorio) {
    const encontrados = [];
    for (const entrada of await readdir(diretorio, { withFileTypes: true })) {
        const caminho = join(diretorio, entrada.name);
        if (entrada.isDirectory()) encontrados.push(...await listarJavaScript(caminho));
        else if (entrada.isFile() && entrada.name.endsWith('.js')) encontrados.push(caminho);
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
        servidor.close(erro => erro ? reject(erro) : resolveClose());
    });
});

test('todos os arquivos JavaScript passam a verificação de sintaxe', async () => {
    const diretorios = ['scripts', 'api', 'database', 'tests'];
    const arquivos = (await Promise.all(diretorios.map(dir => listarJavaScript(join(raiz, dir))))).flat();

    for (const arquivo of arquivos) {
        const resultado = spawnSync(process.execPath, ['--check', arquivo], { encoding: 'utf8' });
        assert.equal(resultado.status, 0, `${arquivo}\n${resultado.stderr || resultado.stdout}`);
    }
});

test('servidor entrega a página e o motor estável por caminhos relativos', async () => {
    const entrada = await fetch(`${baseUrl}/`);
    assert.equal(entrada.status, 200);
    assert.match(await entrada.text(), /pages\/jogo\.html/);

    const pagina = await fetch(`${baseUrl}/pages/jogo.html`);
    assert.equal(pagina.status, 200);
    assert.match(await pagina.text(), /\.\.\/scripts\/script\.js/);

    const motor = await fetch(`${baseUrl}/scripts/script.js`);
    assert.equal(motor.status, 200);
    assert.match(motor.headers.get('content-type'), /javascript/);

    const estilo = await fetch(`${baseUrl}/css/style.css`);
    assert.equal(estilo.status, 200);

    const manifest = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(manifest.status, 200);
    assert.match(manifest.headers.get('content-type'), /manifest\+json/);
    const manifestJson = await manifest.json();
    assert.equal(manifestJson.display, 'standalone');

    const sw = await fetch(`${baseUrl}/sw.js`);
    assert.equal(sw.status, 200);

    const icone = await fetch(`${baseUrl}/icons/icon-192.png`);
    assert.equal(icone.status, 200);
});

test('API local responde saúde e catálogo padrão', async () => {
    const saude = await fetch(`${baseUrl}/api/health`);
    assert.equal(saude.status, 200);
    assert.equal((await saude.json()).ok, true);

    const respostaCatalogo = await fetch(`${baseUrl}/api/catalogo`);
    assert.equal(respostaCatalogo.status, 200);
    const catalogo = await respostaCatalogo.json();
    assert.equal(catalogo.armas.find(item => item.id === 'espada_ferro').dano, 8);
    assert.equal(catalogo.armas.find(item => item.id === 'espada_ferro').alcance, 155);
    assert.equal(catalogo.escudos.find(item => item.id === 'escudo_madeira').danoAtaque, 2);
    assert.equal(catalogo.escudos.find(item => item.id === 'escudo_madeira').reducaoDano, 1);
});
