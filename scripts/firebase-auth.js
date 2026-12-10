/* =====================================================================
   PvP Livre — Autenticação Firebase (E-mail/Senha + Login Social)
   Requer as CDNs compat do Firebase ANTES deste script:
     https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js
     https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js
   Expõe window.PvpFirebaseAuth.
   ===================================================================== */
(function () {
  'use strict';

  // Substitua pelos dados do seu projeto no Firebase Console
  var FIREBASE_CONFIG = {
    apiKey: 'SUA_FIREBASE_API_KEY',
    authDomain: 'SEU_PROJETO.firebaseapp.com',
    projectId: 'SEU_PROJETO',
    storageBucket: 'SEU_PROJETO.appspot.com',
    messagingSenderId: 'SEU_MESSAGING_SENDER_ID',
    appId: 'SEU_APP_ID'
  };

  if (!window.firebase || !window.firebase.auth) {
    console.warn('[PvpFirebaseAuth] SDK compat do Firebase não carregado.');
    return;
  }

  var app = window.firebase.apps && window.firebase.apps.length
    ? window.firebase.app()
    : window.firebase.initializeApp(FIREBASE_CONFIG);

  var auth = window.firebase.auth(app);
  auth.languageCode = 'pt';

  var ouvintes = [];
  var usuarioAtual = null;

  auth.onAuthStateChanged(function (user) {
    usuarioAtual = user ? normalizarUsuario(user) : null;
    ouvintes.forEach(function (fn) {
      try { fn(usuarioAtual); } catch (e) { console.error(e); }
    });
  });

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
    if (code === 'auth/account-exists-with-different-credential') {
      return 'Já existe uma conta com este e-mail usando outro método de login.';
    }
    return (err && err.message) || 'Erro na autenticação Firebase.';
  }

  function ok(dados) { return { ok: true, dados: dados }; }
  function falha(erro) { return { ok: false, erro: erro }; }

  async function entrarComEmail(email, senha) {
    try {
      var cred = await auth.signInWithEmailAndPassword(String(email || '').trim(), String(senha || ''));
      return ok(normalizarUsuario(cred.user));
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
      return ok(normalizarUsuario(cred.user));
    } catch (err) {
      return falha(msgErro(err));
    }
  }

  async function redefinirSenha(email) {
    try {
      await auth.sendPasswordResetEmail(String(email || '').trim());
      return ok();
    } catch (err) {
      return falha(msgErro(err));
    }
  }

  async function loginSocial(provider) {
    try {
      var cred = await auth.signInWithPopup(provider);
      return ok(normalizarUsuario(cred.user));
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
    await auth.signOut();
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
    auth: auth,
    get usuario() { return usuarioAtual; },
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
