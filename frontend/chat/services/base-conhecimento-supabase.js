/**
 * ============================================================================
 * 9B. CARREGAMENTO DA BASE DE CONHECIMENTO NO SUPABASE COM FALLBACK LOCAL
 * Mantém o motor da IA (chat/engine/*) 100% local e preserva chat/data/* como
 * backup automático caso o Supabase esteja offline ou indisponível.
 * ============================================================================
 */
(function () {
  'use strict';

  const TABELAS = {
    base: 'chat_base_conhecimento',
    variaveis: 'chat_respostas_variaveis',
    indefinidos: 'chat_topicos_indefinidos',
    dataset: 'chat_dataset_treino'
  };

  let clienteSupabase = null;
  let promessaSync = null;
  const statusAtual = {
    sincronizado: false,
    fonte: 'local_fallback',
    contagens: {
      chat_base_conhecimento: 0,
      chat_respostas_variaveis: 0,
      chat_topicos_indefinidos: 0,
      chat_dataset_treino: 0
    },
    erro: null,
    atualizadoEm: null
  };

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

  function obterCredenciaisSupabase() {
    const env = obterEnv();
    return {
      url: String(env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
      anonKey: String(env.SUPABASE_ANON_KEY || '').trim()
    };
  }

  function obterSupabase() {
    if (clienteSupabase) return clienteSupabase;
    if (typeof window === 'undefined' || !window.supabase || !window.supabase.createClient) {
      return null;
    }
    const { url, anonKey } = obterCredenciaisSupabase();
    if (!url || !anonKey) return null;
    clienteSupabase = window.supabase.createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    return clienteSupabase;
  }

  async function comTimeout(promise, ms) {
    let timerId = null;
    const timeoutPromise = new Promise(function (_resolve, reject) {
      timerId = setTimeout(function () {
        reject(new Error('Tempo limite esgotado ao consultar base no Supabase.'));
      }, ms);
    });
    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timerId !== null) clearTimeout(timerId);
    }
  }

  async function consultarTabelaViaSdk(sb, tabela, colunas) {
    const { data, error } = await sb
      .from(tabela)
      .select(colunas)
      .eq('ativo', true)
      .order('ordem', { ascending: true });
    if (error) throw new Error(error.message || 'Erro ao consultar ' + tabela);
    return Array.isArray(data) ? data : [];
  }

  async function consultarTabelaViaRest(tabela, colunas, timeoutMs) {
    if (typeof fetch !== 'function') {
      throw new Error('Fetch indisponível para consultar ' + tabela);
    }
    const { url, anonKey } = obterCredenciaisSupabase();
    if (!url || !anonKey) {
      throw new Error('Credenciais públicas do Supabase ausentes.');
    }
    const endpoint =
      url +
      '/rest/v1/' +
      tabela +
      '?select=' +
      encodeURIComponent(colunas) +
      '&ativo=eq.true&order=ordem.asc';

    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timerId = ctrl
      ? setTimeout(function () {
          ctrl.abort();
        }, timeoutMs)
      : null;

    try {
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: anonKey,
          Authorization: 'Bearer ' + anonKey,
          Accept: 'application/json'
        },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!resp.ok) {
        throw new Error('HTTP ' + resp.status + ' ao consultar ' + tabela);
      }
      const dados = await resp.json();
      return Array.isArray(dados) ? dados : [];
    } finally {
      if (timerId !== null) clearTimeout(timerId);
    }
  }

  async function buscarTabela(tabela, colunas, timeoutMs) {
    const sb = obterSupabase();
    if (sb) {
      return comTimeout(consultarTabelaViaSdk(sb, tabela, colunas), timeoutMs);
    }
    return consultarTabelaViaRest(tabela, colunas, timeoutMs);
  }

  function substituirObjetoInPlace(alvo, novoMapa) {
    if (!alvo || typeof alvo !== 'object') return;
    Object.keys(alvo).forEach(function (k) {
      delete alvo[k];
    });
    Object.keys(novoMapa).forEach(function (k) {
      alvo[k] = novoMapa[k];
    });
  }

  function aplicarDadosNoMotorLocal(linhasBase, linhasVar, linhasIndef, linhasDataset) {
    const novaBase = {};
    for (let i = 0; i < linhasBase.length; i++) {
      const item = linhasBase[i];
      if (!item || !item.slug) continue;
      novaBase[item.slug] = {
        titulo: String(item.titulo || ''),
        resumos: Array.isArray(item.resumos) ? item.resumos.slice() : [],
        detalhados: Array.isArray(item.detalhados) ? item.detalhados.slice() : []
      };
    }

    const novasVariaveis = {};
    for (let i = 0; i < linhasVar.length; i++) {
      const item = linhasVar[i];
      if (!item || !item.chave) continue;
      novasVariaveis[item.chave] = Array.isArray(item.variacoes) ? item.variacoes.slice() : [];
    }

    const novosIndefinidos = {};
    for (let i = 0; i < linhasIndef.length; i++) {
      const item = linhasIndef[i];
      if (!item || !item.slug) continue;
      novosIndefinidos[item.slug] = {
        titulo: String(item.titulo || ''),
        respostas: Array.isArray(item.respostas) ? item.respostas.slice() : []
      };
    }

    const novoDataset = [];
    for (let i = 0; i < linhasDataset.length; i++) {
      const item = linhasDataset[i];
      if (!item || !item.intent) continue;
      novoDataset.push({
        intent: String(item.intent),
        textos: Array.isArray(item.textos) ? item.textos.slice() : []
      });
    }

    if (
      !Object.keys(novaBase).length ||
      !Object.keys(novasVariaveis).length ||
      !Object.keys(novosIndefinidos).length ||
      !novoDataset.length
    ) {
      throw new Error('Base retornada pelo Supabase veio incompleta.');
    }

    if (typeof BASE !== 'undefined') {
      Object.keys(BASE).forEach(function (k) {
        if (!novaBase[k]) novaBase[k] = BASE[k];
      });
      substituirObjetoInPlace(BASE, novaBase);
    }
    if (typeof RESPOSTAS_VARIAVEIS !== 'undefined') {
      Object.keys(RESPOSTAS_VARIAVEIS).forEach(function (k) {
        if (!novasVariaveis[k]) novasVariaveis[k] = RESPOSTAS_VARIAVEIS[k];
      });
      substituirObjetoInPlace(RESPOSTAS_VARIAVEIS, novasVariaveis);
    }
    if (typeof INDEFINIDOS !== 'undefined') {
      Object.keys(INDEFINIDOS).forEach(function (k) {
        if (!novosIndefinidos[k]) novosIndefinidos[k] = INDEFINIDOS[k];
      });
      substituirObjetoInPlace(INDEFINIDOS, novosIndefinidos);
    }

    if (typeof DATASET_TREINO !== 'undefined' && Array.isArray(DATASET_TREINO)) {
      const mapaDataset = {};
      for (let i = 0; i < novoDataset.length; i++) {
        mapaDataset[novoDataset[i].intent] = novoDataset[i];
      }
      for (let i = 0; i < DATASET_TREINO.length; i++) {
        const localItem = DATASET_TREINO[i];
        if (localItem && localItem.intent && !mapaDataset[localItem.intent]) {
          novoDataset.push(localItem);
          mapaDataset[localItem.intent] = localItem;
        }
      }
      DATASET_TREINO.length = 0;
      for (let i = 0; i < novoDataset.length; i++) {
        DATASET_TREINO.push(novoDataset[i]);
      }
    }

    if (typeof PALAVRAS_CONHECIDAS !== 'undefined' && typeof normalizarBasico === 'function') {
      PALAVRAS_CONHECIDAS.clear();
      for (let i = 0; i < novoDataset.length; i++) {
        const textos = novoDataset[i].textos;
        for (let j = 0; j < textos.length; j++) {
          const palavras = normalizarBasico(textos[j]).split(' ');
          for (let k = 0; k < palavras.length; k++) {
            if (palavras[k]) PALAVRAS_CONHECIDAS.add(palavras[k]);
          }
        }
      }
      if (typeof LISTA_FUZZY !== 'undefined' && Array.isArray(LISTA_FUZZY)) {
        LISTA_FUZZY.length = 0;
        PALAVRAS_CONHECIDAS.forEach(function (w) {
          if (w.length >= 5) LISTA_FUZZY.push(w);
        });
      }
    }

    if (typeof RedeNeuralSuporte === 'function' && typeof redeNeural !== 'undefined' && redeNeural) {
      const novaRede = new RedeNeuralSuporte(novoDataset);
      Object.assign(redeNeural, novaRede);
    }
  }

  function registrarFallbackLocal(erro) {
    statusAtual.sincronizado = false;
    statusAtual.fonte = 'local_fallback';
    statusAtual.contagens = {
      chat_base_conhecimento: typeof BASE !== 'undefined' ? Object.keys(BASE).length : 0,
      chat_respostas_variaveis:
        typeof RESPOSTAS_VARIAVEIS !== 'undefined' ? Object.keys(RESPOSTAS_VARIAVEIS).length : 0,
      chat_topicos_indefinidos:
        typeof INDEFINIDOS !== 'undefined' ? Object.keys(INDEFINIDOS).length : 0,
      chat_dataset_treino:
        typeof DATASET_TREINO !== 'undefined' && Array.isArray(DATASET_TREINO)
          ? DATASET_TREINO.length
          : 0
    };
    statusAtual.erro = erro ? String(erro.message || erro) : null;
    statusAtual.atualizadoEm = new Date().toISOString();
    return obterStatus();
  }

  async function executarSincronizacao(timeoutMs) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return registrarFallbackLocal('Sem conexão com a internet. Usando backup local.');
    }

    const { url, anonKey } = obterCredenciaisSupabase();
    if (!url || !anonKey) {
      return registrarFallbackLocal('Configuração pública do Supabase ausente. Usando backup local.');
    }

    const limite = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 4500;

    try {
      const [linhasBase, linhasVar, linhasIndef, linhasDataset] = await Promise.all([
        buscarTabela(TABELAS.base, 'slug,titulo,resumos,detalhados,ordem', limite),
        buscarTabela(TABELAS.variaveis, 'chave,variacoes,ordem', limite),
        buscarTabela(TABELAS.indefinidos, 'slug,titulo,respostas,ordem', limite),
        buscarTabela(TABELAS.dataset, 'intent,textos,ordem', limite)
      ]);

      aplicarDadosNoMotorLocal(linhasBase, linhasVar, linhasIndef, linhasDataset);

      statusAtual.sincronizado = true;
      statusAtual.fonte = 'supabase';
      statusAtual.contagens = {
        chat_base_conhecimento: linhasBase.length,
        chat_respostas_variaveis: linhasVar.length,
        chat_topicos_indefinidos: linhasIndef.length,
        chat_dataset_treino: linhasDataset.length
      };
      statusAtual.erro = null;
      statusAtual.atualizadoEm = new Date().toISOString();
      return obterStatus();
    } catch (erro) {
      return registrarFallbackLocal(erro);
    }
  }

  function sincronizarDoSupabase(opcoes) {
    const forcar = Boolean(opcoes && opcoes.forcar);
    const timeoutMs = opcoes && opcoes.timeoutMs;
    if (!forcar && promessaSync) return promessaSync;
    promessaSync = executarSincronizacao(timeoutMs);
    return promessaSync;
  }

  function obterStatus() {
    return {
      sincronizado: statusAtual.sincronizado,
      fonte: statusAtual.fonte,
      contagens: Object.assign({}, statusAtual.contagens),
      erro: statusAtual.erro,
      atualizadoEm: statusAtual.atualizadoEm
    };
  }

  if (typeof window !== 'undefined') {
    window.PvpBaseConhecimentoSupabase = {
      TABELAS,
      sincronizarDoSupabase,
      obterStatus
    };
  }
})();
