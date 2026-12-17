/* =====================================================================
   PvP Livre — Autenticação Firebase (E-mail/Senha, Google, GitHub e Senha)
   Requer as CDNs compat do Firebase ANTES deste script:
     https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js
     https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js
   Expõe window.PvpFirebaseAuth e persiste sessão em localStorage.
   ===================================================================== */
(function () {
  'use strict';

  var CHAVE_USUARIO_LOCAL = 'pvp_livre_usuario_v1';
  var ENV = window.__PVP_ENV__ || {};

  var FIREBASE_CONFIG = {
    apiKey: ENV.FIREBASE_API_KEY || 'AIzaSyDbQtBqNRcKLBr0S9UCHDuhl-lDXVa3vb0',
    authDomain: ENV.FIREBASE_AUTH_DOMAIN || 'pvp-livre.firebaseapp.com',
    projectId: ENV.FIREBASE_PROJECT_ID || 'pvp-livre',
    storageBucket: ENV.FIREBASE_STORAGE_BUCKET || 'pvp-livre.firebasestorage.app',
    messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID || '1030694692205',
    appId: ENV.FIREBASE_APP_ID || '1:1030694692205:web:7e492394113cf130a1a664',
    measurementId: ENV.FIREBASE_MEASUREMENT_ID || 'G-8XEZ5MRPSL'
  };

  function lerUsuarioLocal() {
    try {
      var bruto = localStorage.getItem(CHAVE_USUARIO_LOCAL);
      if (!bruto) return null;
      var parsed = JSON.parse(bruto);
      if (!parsed || typeof parsed !== 'object') return null;
      if (!parsed.uid && !parsed.email) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function salvarUsuarioLocal(dados) {
    if (!dados || typeof dados !== 'object') return null;
    var atual = lerUsuarioLocal() || {};
    var limpo = {
      uid: String(dados.uid || atual.uid || ''),
      supabaseId: String(dados.supabaseId || atual.supabaseId || ''),
      email: String(dados.email || atual.email || ''),
      nome: String(dados.nome || atual.nome || '').slice(0, 24),
      identificador: String(dados.identificador || atual.identificador || ''),
      fotoUrl: String(dados.fotoUrl || atual.fotoUrl || ''),
      provedor: String(dados.provedor || atual.provedor || 'password'),
      emailVerificado: typeof dados.emailVerificado === 'boolean' ? dados.emailVerificado : !!atual.emailVerificado,
      origem: String(dados.origem || atual.origem || 'firebase'),
      salvoEm: new Date().toISOString()
    };
    try { localStorage.setItem(CHAVE_USUARIO_LOCAL, JSON.stringify(limpo)); } catch (e) {}
    return limpo;
  }

  function limparUsuarioLocal() {
    try { localStorage.removeItem(CHAVE_USUARIO_LOCAL); } catch (e) {}
  }

  if (!window.firebase || !window.firebase.auth) {
    console.warn('[PvpFirebaseAuth] SDK compat do Firebase não carregado.');
    return;
  }

  var app = window.firebase.apps && window.firebase.apps.length
    ? window.firebase.app()
    : window.firebase.initializeApp(FIREBASE_CONFIG);

  var analytics = null;
  if (typeof window.firebase.analytics === 'function') {
    try { analytics = window.firebase.analytics(app); } catch (e) {}
  }

  var auth = window.firebase.auth(app);
  auth.languageCode = 'pt';
  try {
    if (window.firebase.auth.Auth && window.firebase.auth.Auth.Persistence) {
      auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    }
  } catch (e) {}

  var ouvintes = [];
  var usuarioAtual = lerUsuarioLocal();

  function notificarOuvintes() {
    ouvintes.forEach(function (fn) {
      try { fn(usuarioAtual); } catch (e) { console.error(e); }
    });
  }

  auth.onAuthStateChanged(function (user) {
    if (user) {
      usuarioAtual = salvarUsuarioLocal(normalizarUsuario(user));
    } else if (navigator.onLine !== false) {
      usuarioAtual = null;
      limparUsuarioLocal();
    }
    notificarOuvintes();
  });

  if (typeof auth.getRedirectResult === 'function') {
    auth.getRedirectResult().then(function (res) {
      if (res && res.user) {
        usuarioAtual = salvarUsuarioLocal(normalizarUsuario(res.user));
        notificarOuvintes();
      }
    }).catch(function () {});
  }

  function normalizarUsuario(user) {
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email || '',
      nome: user.displayName || '',
      fotoUrl: user.photoURL || '',
      provedor: (user.providerData && user.providerData[0] && user.providerData[0].providerId) || 'password',
      emailVerificado: !!user.emailVerified
    };
  }

  function msgErro(err) {
    var code = err && err.code ? err.code : '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'E-mail ou senha incorretos.';
    }
    if (code === 'auth/email-already-in-use') return 'Este e-mail já está cadastrado.';
    if (code === 'auth/weak-password') return 'A senha precisa ter pelo menos 6 caracteres.';
    if (code === 'auth/invalid-email') return 'E-mail inválido.';
    if (code === 'auth/popup-closed-by-user') return 'Login social cancelado pelo usuário.';
    if (code === 'auth/popup-blocked') return 'Pop-up bloqueado pelo navegador. Autorize pop-ups para entrar.';
    if (code === 'auth/too-many-requests') return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
    if (code === 'auth/missing-email') return 'Informe um e-mail válido.';
    if (code === 'auth/network-request-failed') return 'Sem conexão com a internet para autenticar no Firebase.';
    if (code === 'auth/account-exists-with-different-credential') {
      return 'Já existe uma conta com este e-mail usando outro método de login.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Este domínio não está autorizado no Firebase (Authentication → Settings → Authorized domains).';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Provedor de login social desativado no painel do Firebase.';
    }
    if (code === 'auth/configuration-not-found') {
      return 'Firebase Authentication não está ativado no projeto pvp-livre.';
    }
    return (err && err.message) || 'Erro na autenticação Firebase.';
  }

  function ok(dados) { return { ok: true, dados: dados }; }
  function falha(erro) { return { ok: false, erro: erro }; }

  async function entrarComEmail(email, senha) {
    try {
      var cred = await auth.signInWithEmailAndPassword(String(email || '').trim(), String(senha || ''));
      usuarioAtual = salvarUsuarioLocal(normalizarUsuario(cred.user));
      return ok(usuarioAtual);
    } catch (err) {
      return falha(msgErro(err));
    }
  }

  async function cadastrarComEmail(email, senha, nome) {
    try {
      var cred = await auth.createUserWithEmailAndPassword(String(email || '').trim(), String(senha || ''));
      if (nome && cred.user && cred.user.updateProfile) {
        await cred.user.updateProfile({ displayName: String(nome).trim().slice(0, 24) });
      }
      usuarioAtual = salvarUsuarioLocal(normalizarUsuario(cred.user));
      return ok(usuarioAtual);
    } catch (err) {
      return falha(msgErro(err));
    }
  }

  async function redefinirSenha(email) {
    var emailLimpo = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) {
      return falha('Informe um e-mail válido para redefinir a senha.');
    }
    try {
      await auth.sendPasswordResetEmail(emailLimpo);
      return ok();
    } catch (err) {
      return falha(msgErro(err));
    }
  }

  async function loginSocial(provider) {
    try {
      var cred = await auth.signInWithPopup(provider);
      usuarioAtual = salvarUsuarioLocal(normalizarUsuario(cred.user));
      return ok(usuarioAtual);
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
        await auth.signInWithRedirect(provider);
        return ok({ redirecionando: true });
      }
      return falha(msgErro(err));
    }
  }

  function entrarComGoogle() {
    var provider = new window.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return loginSocial(provider);
  }

  function entrarComGithub() {
    var provider = new window.firebase.auth.GithubAuthProvider();
    return loginSocial(provider);
  }

  async function sair() {
    limparUsuarioLocal();
    usuarioAtual = null;
    try { await auth.signOut(); } catch (e) {}
    notificarOuvintes();
    return ok();
  }

  async function obterToken() {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }

  function aoMudarEstado(fn) {
    if (typeof fn === 'function') ouvintes.push(fn);
  }

  window.PvpFirebaseAuth = {
    CHAVE_USUARIO_LOCAL: CHAVE_USUARIO_LOCAL,
    auth: auth,
    analytics: analytics,
    get usuario() { return usuarioAtual; },
    obterUsuarioLocal: lerUsuarioLocal,
    salvarUsuarioLocal: salvarUsuarioLocal,
    limparUsuarioLocal: limparUsuarioLocal,
    entrarComEmail: entrarComEmail,
    cadastrarComEmail: cadastrarComEmail,
    redefinirSenha: redefinirSenha,
    entrarComGoogle: entrarComGoogle,
    entrarComGithub: entrarComGithub,
    sair: sair,
    obterToken: obterToken,
    aoMudarEstado: aoMudarEstado
  };
})();
