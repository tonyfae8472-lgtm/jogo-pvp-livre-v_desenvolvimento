import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { criarServidorFrontend } from '../scripts/dev-server.mjs';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarStorageMemoria() {
  const mapa = new Map();
  return {
    getItem(k) { return mapa.has(k) ? mapa.get(k) : null; },
    setItem(k, v) { mapa.set(String(k), String(v)); },
    removeItem(k) { mapa.delete(k); },
    clear() { mapa.clear(); }
  };
}

function criarContextoBase(storage = criarStorageMemoria()) {
  const elementos = new Map();
  const ouvintesDoc = {};
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    Map,
    Set,
    Date,
    JSON,
    Math,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    navigator: { onLine: true },
    localStorage: storage,
    document: {
      readyState: 'complete',
      getElementById(id) {
        if (!elementos.has(id)) {
          elementos.set(id, {
            id,
            textContent: '',
            style: {},
            classList: { toggle() {}, add() {}, remove() {} },
            addEventListener() {},
            appendChild() {}
          });
        }
        return elementos.get(id);
      },
      querySelectorAll() { return []; },
      createElement() {
        return {
          className: '',
          textContent: '',
          disabled: false,
          style: {},
          setAttribute() {},
          appendChild() {},
          addEventListener() {}
        };
      },
      createTextNode(t) { return { textContent: t }; },
      addEventListener(ev, fn) { ouvintesDoc[ev] = fn; }
    },
    addEventListener() {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  return { ctx: vm.createContext(ctx), storage };
}

test('firebase-auth.js persiste sessão em localStorage, suporta Google, e-mail/senha, reset e logout', async () => {
  const codigo = await readFile(join(raizFrontend, 'scripts/firebase-auth.js'), 'utf8');
  const { ctx, storage } = criarContextoBase();

  let persistenciaUsada = null;
  let emailResetEnviado = null;
  let authListener = null;

  const userFake = {
    uid: 'fb_uid_teste_1',
    email: 'guerreiro@pvplivre.local',
    displayName: 'Guerreiro Teste',
    photoURL: 'https://exemplo.com/foto.png',
    emailVerified: true,
    providerData: [{ providerId: 'password' }],
    async updateProfile(p) { this.displayName = p.displayName; },
    async getIdToken() { return 'id-token-teste'; }
  };

  const authInstance = {
    languageCode: 'en',
    currentUser: null,
    async setPersistence(mode) { persistenciaUsada = mode; },
    onAuthStateChanged(fn) { authListener = fn; },
    async getRedirectResult() { return { user: null }; },
    async signInWithEmailAndPassword(email) {
      this.currentUser = { ...userFake, email };
      return { user: this.currentUser };
    },
    async createUserWithEmailAndPassword(email) {
      this.currentUser = { ...userFake, email, displayName: '' };
      return { user: this.currentUser };
    },
    async sendPasswordResetEmail(email) { emailResetEnviado = email; },
    async signInWithPopup() {
      this.currentUser = {
        ...userFake,
        providerData: [{ providerId: 'google.com' }]
      };
      return { user: this.currentUser };
    },
    async signOut() { this.currentUser = null; }
  };

  ctx.firebase = {
    apps: [],
    initializeApp() { return { name: '[DEFAULT]' }; },
    auth: Object.assign(() => authInstance, {
      Auth: { Persistence: { LOCAL: 'local' } },
      GoogleAuthProvider: function () { this.setCustomParameters = () => {}; },
      GithubAuthProvider: function () {}
    })
  };

  vm.runInContext(codigo, ctx);
  assert.equal(persistenciaUsada, 'local');

  const cad = await ctx.PvpFirebaseAuth.cadastrarComEmail('novo@pvplivre.local', 'Senha123', 'NovoHerói');
  assert.equal(cad.ok, true);
  assert.equal(cad.dados.email, 'novo@pvplivre.local');

  const salvoBruto = storage.getItem('pvp_livre_usuario_v1');
  assert.ok(salvoBruto);
  assert.equal(salvoBruto.includes('Senha123'), false, 'Senha nunca deve ser salva no localStorage');
  assert.equal(JSON.parse(salvoBruto).uid, 'fb_uid_teste_1');

  // Simula recarregamento da página antes mesmo do onAuthStateChanged responder
  const { ctx: ctxRecarregado } = criarContextoBase(storage);
  ctxRecarregado.firebase = ctx.firebase;
  vm.runInContext(codigo, ctxRecarregado);
  assert.equal(ctxRecarregado.PvpFirebaseAuth.usuario.uid, 'fb_uid_teste_1');
  assert.equal(ctxRecarregado.PvpFirebaseAuth.usuario.email, 'novo@pvplivre.local');

  const googleRes = await ctxRecarregado.PvpFirebaseAuth.entrarComGoogle();
  assert.equal(googleRes.ok, true);
  assert.equal(googleRes.dados.provedor, 'google.com');

  const resetInvalido = await ctxRecarregado.PvpFirebaseAuth.redefinirSenha('invalido');
  assert.equal(resetInvalido.ok, false);
  const resetOk = await ctxRecarregado.PvpFirebaseAuth.redefinirSenha('novo@pvplivre.local');
  assert.equal(resetOk.ok, true);
  assert.equal(emailResetEnviado, 'novo@pvplivre.local');

  await ctxRecarregado.PvpFirebaseAuth.sair();
  assert.equal(storage.getItem('pvp_livre_usuario_v1'), null);
  assert.equal(ctxRecarregado.PvpFirebaseAuth.usuario, null);
  assert.equal(typeof authListener, 'function');
});

test('moeda.js, missoes.js, espada.js e escudo.js persistem estado e respeitam regras de economia', async () => {
  const { ctx, storage } = criarContextoBase();
  for (const arq of ['scripts/espada.js', 'scripts/escudo.js', 'scripts/moeda.js', 'scripts/missoes.js']) {
    vm.runInContext(await readFile(join(raizFrontend, arq), 'utf8'), ctx);
  }

  assert.equal(ctx.LaminaCoin.calcularRecompensa('bot', 'impossível', 100), 10);
  assert.equal(ctx.LaminaCoin.calcularRecompensa('bot', 'fácil', 50), 4);
  ctx.LaminaCoin.ganhar(50);
  assert.equal(ctx.LaminaCoin.saldo(), 50);

  const compra = ctx.LaminaCoin.comprar('espada', 'cyber', 30);
  assert.equal(compra.ok, true);
  assert.equal(ctx.LaminaCoin.saldo(), 20);
  assert.equal(ctx.LaminaCoin.possui('espada', 'cyber'), true);

  ctx.Missoes.registrarPartida({ venceu: true, modo: 'bot', dificuldade: 'fácil', skin: 'guerreiro', espada: 'cyber', escudo: 'mago' });
  ctx.Missoes.registrarPartida({ venceu: true, modo: 'bot', dificuldade: 'médio', skin: 'guerreiro', espada: 'cyber', escudo: 'mago' });
  ctx.Missoes.registrarPartida({ venceu: true, modo: 'bot', dificuldade: 'difícil', skin: 'guerreiro', espada: 'cyber', escudo: 'mago' });
  assert.equal(ctx.Missoes.resgatar('aquecimento'), true);
  assert.equal(ctx.LaminaCoin.saldo(), 35);
  assert.ok(storage.getItem('pvp_livre_loja_v1'));
  assert.ok(storage.getItem('pvp_livre_missoes_v1'));
});

test('script.js aciona /auth/firebase-sync e dev-server injeta env.js em pages/jogo.html', async () => {
  const motor = await readFile(join(raizFrontend, 'scripts/script.js'), 'utf8');
  assert.match(motor, /sincronizarBackupFirebaseSupabase/);
  assert.match(motor, /\/auth\/firebase-sync/);
  assert.match(motor, /pvp_livre_usuario_v1/);

  const servidor = criarServidorFrontend();
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  try {
    const { port } = servidor.address();
    const resp = await fetch(`http://127.0.0.1:${port}/pages/jogo.html`);
    assert.equal(resp.status, 200);
    const html = await resp.text();
    assert.match(html, /<script src="\.\.\/env\.js"><\/script>/);
  } finally {
    await new Promise(resolveClose => servidor.close(resolveClose));
  }
});
