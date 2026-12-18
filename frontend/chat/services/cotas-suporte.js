/**
 * ============================================================================
 * 9. SERVIÇO ANTI-BURLA DE COTAS DA IA NO SUPABASE
 * Limites: 10.000 tokens/dia e 100.000 tokens/semana (reset semanal completo
 * após 7 dias corridos, restaurando 10.000 diários e 100.000 semanais).
 * ============================================================================
 */
(function () {
  'use strict';

  const CHAVE_SESSAO_LOCAL = 'pvp_livre_usuario_v1';
  const CHAVE_DEVICE = 'pvp_device_id';
  const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  let clienteSupabase = null;

  function obterEnv() {
    if (typeof window !== 'undefined' && window.__PVP_ENV__) return window.__PVP_ENV__;
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      try {
        if (window.parent.__PVP_ENV__) return window.parent.__PVP_ENV__;
      } catch (_err) {
        // Ignora bloqueio cross-origin em iframe
      }
    }
    return {};
  }

  function obterUrlsApi() {
    const env = obterEnv();
    const urls = [];
    if (env.API_BASE_URL) {
      urls.push(String(env.API_BASE_URL).replace(/\/+$/, ''));
    }
    if (typeof window !== 'undefined' && window.location) {
      const proto = window.location.protocol;
      const porta = window.location.port;
      if ((proto === 'http:' || proto === 'https:') && porta !== '5173' && porta !== '5500') {
        urls.push(window.location.origin.replace(/\/+$/, '') + '/api');
      }
    }
    if (!urls.includes('http://localhost:3000/api')) {
      urls.push('http://localhost:3000/api');
    }
    return urls;
  }

  function obterSupabase() {
    if (clienteSupabase) return clienteSupabase;
    if (typeof window === 'undefined' || !window.supabase || !window.supabase.createClient) {
      return null;
    }
    const env = obterEnv();
    const url = String(env.SUPABASE_URL || '').trim();
    const anonKey = String(env.SUPABASE_ANON_KEY || '').trim();
    if (!url || !anonKey) return null;
    clienteSupabase = window.supabase.createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    return clienteSupabase;
  }

  function obterSessaoLocal() {
    try {
      const bruto = localStorage.getItem(CHAVE_SESSAO_LOCAL);
      if (!bruto) return null;
      return JSON.parse(bruto);
    } catch (_err) {
      return null;
    }
  }

  function obterDeviceId() {
    try {
      let dev = localStorage.getItem(CHAVE_DEVICE);
      if (dev && dev.trim()) return dev.trim().slice(0, 128);
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        dev = 'dev_' + crypto.randomUUID();
      } else {
        dev = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      }
      localStorage.setItem(CHAVE_DEVICE, dev);
      return dev;
    } catch (_err) {
      return 'dev_sessao_temporaria';
    }
  }

  function obterIdentidade() {
    const sessao = obterSessaoLocal() || {};
    const firebaseUid = String(sessao.firebaseUid || sessao.uid || '').trim().slice(0, 128) || null;
    const candidatoUser = String(sessao.userId || sessao.supabaseId || sessao.id || '').trim();
    const userId = REGEX_UUID.test(candidatoUser) ? candidatoUser : null;
    const deviceId = obterDeviceId();
    const tokenJwt = String(sessao.token || sessao.accessToken || sessao.jwt || '').trim() || null;

    let chave = 'dev:' + deviceId;
    if (firebaseUid) chave = 'uid:' + firebaseUid;
    else if (userId) chave = 'supa:' + userId;

    return { chave, firebaseUid, userId, deviceId, tokenJwt };
  }

  function montarHeaders(identidade) {
    const headers = { 'Content-Type': 'application/json' };
    if (identidade.firebaseUid) headers['x-firebase-uid'] = identidade.firebaseUid;
    if (identidade.userId) headers['x-user-id'] = identidade.userId;
    if (identidade.deviceId) headers['x-device-id'] = identidade.deviceId;
    if (identidade.tokenJwt) headers['Authorization'] = 'Bearer ' + identidade.tokenJwt;
    return headers;
  }

  function suportaCompletoLocal() {
    try {
      const bruto = localStorage.getItem('pvp_livre_progressao_v1');
      if (!bruto) return false;
      const parsed = JSON.parse(bruto);
      return Boolean(parsed && parsed.suporteCompletoDesbloqueado);
    } catch (_err) {
      return false;
    }
  }

  function normalizarCota(dados, fonte) {
    const completo = suportaCompletoLocal();
    const fallbackDia = completo ? 10000 : 1000;
    const fallbackSem = completo ? 100000 : 10000;
    const limiteDia = Number(dados.limiteDia ?? dados.limite_dia ?? fallbackDia);
    const limiteSemana = Number(dados.limiteSemana ?? dados.limite_semana ?? fallbackSem);
    const tokensDia = Number(dados.tokensDia ?? dados.tokens_dia ?? 0);
    const tokensSemana = Number(dados.tokensSemana ?? dados.tokens_semana ?? 0);
    const bloqueado = Boolean(
      typeof dados.bloqueado === 'boolean' ? dados.bloqueado : dados.permitido === false
    );
    return {
      ok: true,
      fonte: fonte || 'api',
      permitido: !bloqueado,
      bloqueado,
      motivo: String(dados.motivo || (bloqueado ? 'BLOQUEADO' : 'OK')),
      tokensGastos: Number(dados.tokensGastos ?? dados.tokens_gastos ?? 0),
      tokensDia,
      tokensSemana,
      limiteDia,
      limiteSemana,
      restanteDia: Number(dados.restanteDia ?? dados.restante_dia ?? Math.max(0, limiteDia - tokensDia)),
      restanteSemana: Number(
        dados.restanteSemana ?? dados.restante_semana ?? Math.max(0, limiteSemana - tokensSemana)
      ),
      diaReferencia: dados.diaReferencia ?? dados.dia_referencia ?? null,
      semanaInicio: dados.semanaInicio ?? dados.semana_inicio ?? null,
      proximoResetDia: dados.proximoResetDia ?? dados.proximo_reset_dia ?? null,
      proximoResetSemana: dados.proximoResetSemana ?? dados.proximo_reset_semana ?? null
    };
  }

  function respostaSemConexao(erro) {
    const completo = suportaCompletoLocal();
    return {
      ok: false,
      offline: true,
      permitido: false,
      bloqueado: true,
      motivo: 'SEM_CONEXAO',
      tokensGastos: 0,
      tokensDia: 0,
      tokensSemana: 0,
      limiteDia: completo ? 10000 : 1000,
      limiteSemana: completo ? 100000 : 10000,
      restanteDia: 0,
      restanteSemana: 0,
      diaReferencia: null,
      semanaInicio: null,
      proximoResetDia: null,
      proximoResetSemana: null,
      erro: erro || 'Conexão com o Supabase necessária para validar a cota diária/semanal.'
    };
  }

  function calcularTokensLocal(pergunta, resposta) {
    const p = String(pergunta || '').trim();
    const r = String(resposta || '').trim();
    const bruto = Math.ceil((p.length + r.length) / 4);
    return Math.max(12, Math.min(10000, bruto));
  }

  async function tentarApi(caminho, opcoes) {
    const urls = obterUrlsApi();
    for (let i = 0; i < urls.length; i++) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 2200) : null;
      try {
        const res = await fetch(
          urls[i] + caminho,
          Object.assign({}, opcoes || {}, ctrl ? { signal: ctrl.signal } : {})
        );
        if (res.status === 200 || res.status === 429) {
          const json = await res.json();
          if (json && (typeof json.permitido === 'boolean' || typeof json.bloqueado === 'boolean')) {
            return normalizarCota(json, 'api');
          }
        }
      } catch (_err) {
        // Tenta próxima URL ou RPC direta do Supabase
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    }
    return null;
  }

  async function consultarCota() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return respostaSemConexao('Você está offline. Conecte-se para consultar seus tokens.');
    }
    const id = obterIdentidade();
    const params = new URLSearchParams();
    if (id.firebaseUid) params.set('firebaseUid', id.firebaseUid);
    if (id.userId) params.set('userId', id.userId);
    if (id.deviceId) params.set('deviceId', id.deviceId);

    const viaApi = await tentarApi('/suporte/cota?' + params.toString(), {
      method: 'GET',
      headers: montarHeaders(id)
    });
    if (viaApi) return viaApi;

    const sb = obterSupabase();
    if (sb) {
      try {
        const { data, error } = await sb.rpc('suporte_ia_consultar_cota', {
          p_chave: id.chave,
          p_user_id: id.userId,
          p_firebase_uid: id.firebaseUid,
          p_device_id: id.deviceId,
          p_ip_hash: null
        });
        if (!error && Array.isArray(data) && data[0]) {
          return normalizarCota(data[0], 'supabase_rpc');
        }
      } catch (_err) {
        // Cai no bloqueio seguro abaixo
      }
    }

    return respostaSemConexao();
  }

  async function consumirTokens(pergunta, resposta) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return respostaSemConexao('Sem conexão para validar sua cota no Supabase.');
    }
    const id = obterIdentidade();
    const viaApi = await tentarApi('/suporte/consumir', {
      method: 'POST',
      headers: montarHeaders(id),
      body: JSON.stringify({
        pergunta: String(pergunta || ''),
        resposta: String(resposta || ''),
        firebaseUid: id.firebaseUid,
        userId: id.userId,
        deviceId: id.deviceId
      })
    });
    if (viaApi) return viaApi;

    const sb = obterSupabase();
    if (sb) {
      try {
        const { data, error } = await sb.rpc('suporte_ia_consumir_tokens', {
          p_chave: id.chave,
          p_tokens: calcularTokensLocal(pergunta, resposta),
          p_user_id: id.userId,
          p_firebase_uid: id.firebaseUid,
          p_device_id: id.deviceId,
          p_ip_hash: null
        });
        if (!error && Array.isArray(data) && data[0]) {
          return normalizarCota(data[0], 'supabase_rpc');
        }
      } catch (_err) {
        // Cai no bloqueio seguro abaixo
      }
    }

    return respostaSemConexao();
  }

  window.PvpSuporteCotas = {
    LIMITE_DIARIO_BASICO: 1000,
    LIMITE_SEMANAL_BASICO: 10000,
    LIMITE_DIARIO: 10000,
    LIMITE_SEMANAL: 100000,
    calcularTokensLocal,
    obterIdentidade,
    consultarCota,
    consumirTokens
  };
})();
