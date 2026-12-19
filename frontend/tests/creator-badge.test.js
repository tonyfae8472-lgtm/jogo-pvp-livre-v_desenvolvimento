import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarDomSimulado() {
  const todosNos = [];
  let doc = null;

  class FakeClassList {
    constructor() {
      this._set = new Set();
    }
    add(c) { this._set.add(c); }
    remove(c) { this._set.delete(c); }
    contains(c) { return this._set.has(c); }
  }

  class FakeElement {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
      this.textContent = '';
      this.value = '';
      this.style = {};
      this.dataset = {};
      this.attributes = {};
      this.children = [];
      this.parentNode = null;
      this.classList = new FakeClassList();
      this._listeners = {};
      this.ownerDocument = doc;
      todosNos.push(this);
    }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k.startsWith('data-')) {
        const key = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[key] = String(v);
      }
    }
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
    }
    appendChild(child) {
      if (child.parentNode && child.parentNode !== this) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      if (!this.children.includes(child)) this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
      child.parentNode = null;
      return child;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }
    addEventListener(tipo, fn) {
      if (!this._listeners[tipo]) this._listeners[tipo] = [];
      this._listeners[tipo].push(fn);
    }
    dispatchEvent(tipo, ev) {
      const lista = this._listeners[tipo] || [];
      for (const fn of lista) fn(ev || { stopPropagation() {}, preventDefault() {} });
    }
    querySelector(sel) {
      const lista = this.querySelectorAll(sel);
      return lista[0] || null;
    }
    querySelectorAll(sel) {
      const encontrados = [];
      const walking = (node) => {
        for (const ch of node.children) {
          if (corresponde(ch, sel)) encontrados.push(ch);
          walking(ch);
        }
      };
      walking(this);
      return encontrados;
    }
    focus() {}
    select() {}
  }

  function corresponde(el, sel) {
    const partes = sel.split(',').map((s) => s.trim()).filter(Boolean);
    return partes.some((p) => {
      if (p.startsWith('#')) return el.id === p.slice(1);
      if (p.startsWith('.')) return el.className.split(/\s+/).includes(p.slice(1));
      const m = p.match(/^\[([a-z0-9-]+)="([^"]+)"\]$/i);
      if (m) return el.getAttribute(m[1]) === m[2];
      return false;
    });
  }

  const body = new FakeElement('body');
  const gameContainer = new FakeElement('div');
  gameContainer.id = 'game-container';
  body.appendChild(gameContainer);

  doc = {
    body,
    createElement: (tag) => new FakeElement(tag),
    getElementById: (id) => {
      const busca = (node) => {
        if (node.id === id) return node;
        for (const ch of node.children) {
          const r = busca(ch);
          if (r) return r;
        }
        return null;
      };
      return busca(body);
    },
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    execCommand: () => true
  };
  body.ownerDocument = doc;
  gameContainer.ownerDocument = doc;

  return { doc, body, gameContainer };
}

async function carregarModuloBadge(opcoes = {}) {
  const codigo = await readFile(join(raizFrontend, 'scripts/creator-badge.js'), 'utf8');
  const { doc, gameContainer } = criarDomSimulado();
  const abertos = [];
  const toasts = [];
  const copiados = [];

  const navigatorMock = {
    clipboard: opcoes.semClipboard
      ? undefined
      : {
          writeText: async (txt) => {
            copiados.push(txt);
          }
        }
  };

  const sandbox = {
    window: null,
    document: doc,
    navigator: navigatorMock,
    toast: (msg) => toasts.push(msg),
    open: (url, target, features) => abertos.push({ url, target, features }),
    setTimeout,
    clearTimeout,
    Promise,
    Set,
    Object,
    Array,
    String
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(codigo, sandbox);

  return {
    api: sandbox.PvpCreatorBadge,
    doc,
    gameContainer,
    abertos,
    toasts,
    copiados
  };
}

test('PvpCreatorBadge resolve corretamente todos os estados de visibilidade', async () => {
  const { api } = await carregarModuloBadge();
  assert.equal(api.CREATOR_HANDLE, '@tony_game8472');

  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'screen-main', emPartida: false, pausado: false, fim: false }) },
    { state: 'menu', fase: 'menu', visivel: true }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'screen-loja', emPartida: false, pausado: false, fim: false }) },
    { state: 'menu', fase: 'menu', visivel: true }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'screen-pause', emPartida: true, pausado: true, fim: false }) },
    { state: 'paused', fase: 'pausa', visivel: true }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'game', emPartida: true, pausado: false, fim: true }) },
    { state: 'post_match', fase: 'fim', visivel: true }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'game', emPartida: true, pausado: false, fim: false }) },
    { state: 'in_match', fase: 'combate', visivel: false }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'game', emPartida: false, pausado: false, fim: false, modoReplay: true }) },
    { state: 'in_match', fase: 'combate', visivel: false }
  );
  assert.deepEqual(
    { ...api.resolverEstadoVisibilidade({ tela: 'screen-main', emPartida: false, pausado: false, fim: false, suporteAberto: true }) },
    { state: 'support_delegated', fase: 'suporte', visivel: false }
  );
});

test('PvpCreatorBadge desmonta 100% em combate ativo e nunca duplica após 25 transições', async () => {
  const { api, doc, gameContainer } = await carregarModuloBadge();

  const sequencia = [
    { tela: 'screen-main', emPartida: false, pausado: false, fim: false, esperado: 1, fase: 'menu' },
    { tela: 'screen-loja', emPartida: false, pausado: false, fim: false, esperado: 1, fase: 'menu' },
    { tela: 'screen-main', emPartida: false, pausado: false, fim: false, suporteAberto: true, esperado: 0, fase: 'suporte' },
    { tela: 'screen-main', emPartida: false, pausado: false, fim: false, suporteAberto: false, esperado: 1, fase: 'menu' },
    { tela: 'game', emPartida: true, pausado: false, fim: false, esperado: 0, fase: 'combate' },
    { tela: 'screen-pause', emPartida: true, pausado: true, fim: false, esperado: 1, fase: 'pausa' },
    { tela: 'game', emPartida: true, pausado: false, fim: false, esperado: 0, fase: 'combate' },
    { tela: 'game', emPartida: true, pausado: false, fim: true, esperado: 1, fase: 'fim' },
    { tela: 'screen-main', emPartida: false, pausado: false, fim: false, esperado: 1, fase: 'menu' },
    { tela: 'game', emPartida: false, pausado: false, fim: false, modoReplay: true, esperado: 0, fase: 'combate' }
  ];

  for (let ciclo = 0; ciclo < 3; ciclo++) {
    for (const passo of sequencia) {
      const res = api.sincronizarEstado(passo, gameContainer);
      const nos = doc.querySelectorAll('#creator-badge-tony');
      assert.equal(nos.length, passo.esperado, `Esperado ${passo.esperado} badge(s) em ${passo.tela}/${passo.fase}`);
      assert.equal(res.fase, passo.fase);
      if (passo.esperado === 1) {
        assert.equal(nos[0].getAttribute('data-fase'), passo.fase);
        assert.equal(api.estaMontado(gameContainer), true);
      } else {
        assert.equal(api.estaMontado(gameContainer), false);
      }
    }
  }
});

test('badge aponta para o site oficial do criador em nova aba segura', async () => {
  const { api, doc, gameContainer, abertos } = await carregarModuloBadge();
  const URL_ESPERADA = 'https://tonyfae8472-lgtm.github.io/-tony_game8472/';
  assert.equal(api.CREATOR_URL, URL_ESPERADA);

  api.sincronizarEstado({ tela: 'screen-main', emPartida: false, pausado: false, fim: false }, gameContainer);

  const badge = doc.getElementById('creator-badge-tony');
  assert.ok(badge, 'Badge deveria estar montado no menu');
  assert.equal(badge.tagName, 'A');
  assert.equal(badge.getAttribute('href'), URL_ESPERADA);
  assert.equal(badge.getAttribute('target'), '_blank');
  assert.equal(badge.getAttribute('rel'), 'noopener noreferrer');

  let propagou = false;
  badge.dispatchEvent('click', {
    stopPropagation() { propagou = true; },
    preventDefault() {}
  });
  assert.equal(propagou, true);

  const abriu = api.abrirSiteCriador();
  assert.equal(abriu, true);
  assert.deepEqual(abertos, [{ url: URL_ESPERADA, target: '_blank', features: 'noopener,noreferrer' }]);
});

test('contratos estáticos de carregamento, isolamento do loop 60Hz e presença em splash/suporte', async () => {
  const [jogoHtml, bundleMjs, swJs, scriptJs, diversosCss, indexHtml, suporteHtml, suporteCss] = await Promise.all([
    readFile(join(raizFrontend, 'pages/jogo.html'), 'utf8'),
    readFile(join(raizFrontend, 'scripts/build-bundle.mjs'), 'utf8'),
    readFile(join(raizFrontend, 'sw.js'), 'utf8'),
    readFile(join(raizFrontend, 'scripts/script.js'), 'utf8'),
    readFile(join(raizFrontend, 'css/diversos.css'), 'utf8'),
    readFile(join(raizFrontend, 'index.html'), 'utf8'),
    readFile(join(raizFrontend, 'chat/suporte.html'), 'utf8'),
    readFile(join(raizFrontend, 'chat/css/suporte.css'), 'utf8')
  ]);

  assert.match(jogoHtml, /ia-acoes-ui\.js[\s\S]*creator-badge\.js[\s\S]*script\.js/);
  assert.match(bundleMjs, /ia-acoes-ui\.js[\s\S]*creator-badge\.js[\s\S]*script\.js/);
  assert.match(swJs, /creator-badge\.js/);
  assert.match(scriptJs, /function\s+sincronizarBadgeCriador\s*\(/);
  assert.match(diversosCss, /#creator-badge-tony\.creator-badge/);
  assert.match(indexHtml, /@tony_game8472/);
  assert.match(indexHtml, /https:\/\/tonyfae8472-lgtm\.github\.io\/-tony_game8472\//);
  assert.match(suporteHtml, /@tony_game8472/);
  assert.match(suporteHtml, /https:\/\/tonyfae8472-lgtm\.github\.io\/-tony_game8472\//);
  assert.match(suporteCss, /\.creator-badge-suporte/);

  const inicioPasso = scriptJs.indexOf('function passoJogo(');
  const fimPasso = scriptJs.indexOf('\nfunction ', inicioPasso + 20);
  if (inicioPasso >= 0 && fimPasso > inicioPasso) {
    assert.equal(scriptJs.slice(inicioPasso, fimPasso).includes('sincronizarBadgeCriador'), false);
  }
  const inicioRender = scriptJs.indexOf('function render(');
  const fimRender = scriptJs.indexOf('\nfunction ', inicioRender + 20);
  if (inicioRender >= 0 && fimRender > inicioRender) {
    assert.equal(scriptJs.slice(inicioRender, fimRender).includes('sincronizarBadgeCriador'), false);
  }
});
