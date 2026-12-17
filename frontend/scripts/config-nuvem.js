/* =====================================================================
   PvP Livre — Bootstrap Universal de Configurações em Nuvem (Supabase / API)
   Carrega Firebase, PieSocket e chave PIX diretamente do Supabase
   (configuracoes_app) ou da API Express sem expor chaves no GitHub.
   Expõe window.PvpConfigNuvem.
   ===================================================================== */
(function () {
  'use strict';

  var SUPABASE_URL_PUBLICA = 'https://lbrgsbokfhijgeiuvimr.supabase.co';
  var SUPABASE_KEY_PUBLICA = 'sb_publishable_HF0iDWrTobTvfAMdLmSwyw_ngKDhsIt';

  if (typeof window === 'undefined') return;

  window.__PVP_ENV__ = window.__PVP_ENV__ || {};
  if (!window.__PVP_ENV__.SUPABASE_URL) {
    window.__PVP_ENV__.SUPABASE_URL = SUPABASE_URL_PUBLICA;
  }
  if (!window.__PVP_ENV__.SUPABASE_ANON_KEY) {
    window.__PVP_ENV__.SUPABASE_ANON_KEY = SUPABASE_KEY_PUBLICA;
  }

  var promessaCarregamento = null;

  function obterUrlsApi() {
    var env = window.__PVP_ENV__ || {};
    var urls = [];
    if (env.API_BASE_URL) {
      urls.push(String(env.API_BASE_URL).replace(/\/+$/, ''));
    }
    if (window.location) {
      var proto = window.location.protocol;
      var porta = window.location.port;
      if ((proto === 'http:' || proto === 'https:') && porta !== '5173' && porta !== '5500') {
        urls.push(window.location.origin.replace(/\/+$/, '') + '/api');
      }
    }
    if (urls.indexOf('http://localhost:3000/api') === -1) {
      urls.push('http://localhost:3000/api');
    }
    return urls;
  }

  function aplicarFirebase(fb) {
    if (!fb || typeof fb !== 'object') return;
    var env = window.__PVP_ENV__;
    if (fb.apiKey && !env.FIREBASE_API_KEY) env.FIREBASE_API_KEY = String(fb.apiKey);
    if (fb.authDomain && !env.FIREBASE_AUTH_DOMAIN) env.FIREBASE_AUTH_DOMAIN = String(fb.authDomain);
    if (fb.projectId && !env.FIREBASE_PROJECT_ID) env.FIREBASE_PROJECT_ID = String(fb.projectId);
    if (fb.storageBucket && !env.FIREBASE_STORAGE_BUCKET) env.FIREBASE_STORAGE_BUCKET = String(fb.storageBucket);
    if (fb.messagingSenderId && !env.FIREBASE_MESSAGING_SENDER_ID) {
      env.FIREBASE_MESSAGING_SENDER_ID = String(fb.messagingSenderId);
    }
    if (fb.appId && !env.FIREBASE_APP_ID) env.FIREBASE_APP_ID = String(fb.appId);
    if (fb.measurementId && !env.FIREBASE_MEASUREMENT_ID) env.FIREBASE_MEASUREMENT_ID = String(fb.measurementId);
  }

  function aplicarPieSocket(ps) {
    if (!ps || typeof ps !== 'object') return;
    var env = window.__PVP_ENV__;
    if (ps.clusterId && !env.PIESOCKET_CLUSTER_ID) env.PIESOCKET_CLUSTER_ID = String(ps.clusterId);
    if (ps.apiKey && !env.PIESOCKET_API_KEY) env.PIESOCKET_API_KEY = String(ps.apiKey);
  }

  function aplicarPix(pix) {
    if (!pix || typeof pix !== 'object') return;
    var env = window.__PVP_ENV__;
    if (pix.chave && !env.DOACAO_PIX_CHAVE) env.DOACAO_PIX_CHAVE = String(pix.chave);
  }

  function possuiTodasConfiguracoes() {
    var env = window.__PVP_ENV__ || {};
    return Boolean(
      env.SUPABASE_URL &&
      env.SUPABASE_ANON_KEY &&
      env.FIREBASE_API_KEY &&
      env.FIREBASE_PROJECT_ID &&
      env.PIESOCKET_CLUSTER_ID &&
      env.PIESOCKET_API_KEY &&
      env.DOACAO_PIX_CHAVE
    );
  }

  async function fetchComTimeout(url, opcoes, ms) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    try {
      var opts = Object.assign({}, opcoes || {}, ctrl ? { signal: ctrl.signal } : {});
      return await fetch(url, opts);
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async function tentarPeloBackend() {
    var urls = obterUrlsApi();
    for (var i = 0; i < urls.length; i++) {
      try {
        var resp = await fetchComTimeout(urls[i] + '/config/cliente', { method: 'GET' }, 1800);
        if (!resp || !resp.ok) continue;
        var cfg = await resp.json().catch(function () { return null; });
        if (!cfg || typeof cfg !== 'object') continue;
        if (cfg.supabase && cfg.supabase.url) window.__PVP_ENV__.SUPABASE_URL = String(cfg.supabase.url);
        if (cfg.supabase && cfg.supabase.anonKey) window.__PVP_ENV__.SUPABASE_ANON_KEY = String(cfg.supabase.anonKey);
        aplicarFirebase(cfg.firebase);
        aplicarPieSocket(cfg.piesocket);
        aplicarPix(cfg.doacaoPix);
        if (possuiTodasConfiguracoes()) return true;
      } catch (_err) {
        // Segue para próxima URL ou consulta direta ao Supabase
      }
    }
    return possuiTodasConfiguracoes();
  }

  async function tentarPeloSupabase() {
    var env = window.__PVP_ENV__ || {};
    var url = String(env.SUPABASE_URL || SUPABASE_URL_PUBLICA).replace(/\/+$/, '');
    var anonKey = String(env.SUPABASE_ANON_KEY || SUPABASE_KEY_PUBLICA).trim();
    if (!url || !anonKey) return false;

    try {
      var endpoint = url + '/rest/v1/configuracoes_app?select=chave,valor&publica=eq.true';
      var resp = await fetchComTimeout(
        endpoint,
        {
          method: 'GET',
          headers: {
            apikey: anonKey,
            Authorization: 'Bearer ' + anonKey,
            Accept: 'application/json'
          }
        },
        4000
      );
      if (!resp || !resp.ok) return false;
      var linhas = await resp.json().catch(function () { return []; });
      if (!Array.isArray(linhas)) return false;

      for (var i = 0; i < linhas.length; i++) {
        var item = linhas[i];
        if (!item || !item.chave) continue;
        if (item.chave === 'firebase_web') aplicarFirebase(item.valor);
        else if (item.chave === 'piesocket') aplicarPieSocket(item.valor);
        else if (item.chave === 'doacao_pix') aplicarPix(item.valor);
      }
      return possuiTodasConfiguracoes();
    } catch (_err) {
      return false;
    }
  }

  async function executarCarga() {
    if (possuiTodasConfiguracoes()) return { ok: true, fonte: 'env' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, offline: true };
    }

    var okBackend = await tentarPeloBackend();
    if (okBackend) return { ok: true, fonte: 'api' };

    var okSupa = await tentarPeloSupabase();
    return { ok: okSupa || possuiTodasConfiguracoes(), fonte: okSupa ? 'supabase' : 'parcial' };
  }

  function carregar(forcar) {
    if (!forcar && promessaCarregamento) return promessaCarregamento;
    promessaCarregamento = executarCarga().catch(function () {
      return { ok: false, fonte: 'erro' };
    });
    return promessaCarregamento;
  }

  window.PvpConfigNuvem = {
    carregar: carregar,
    possuiTodasConfiguracoes: possuiTodasConfiguracoes
  };
})();
