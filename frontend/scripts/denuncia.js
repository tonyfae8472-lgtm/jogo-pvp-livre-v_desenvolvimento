/* =====================================================================
   PvP Livre — Sistema de Denúncias de Jogadores (expõe window.PvpDenuncia)
   - Módulo isolado, sem leitura/escrita no loop de 60 Hz.
   - Persiste na tabela public.denuncias do Supabase (RLS: INSERT apenas).
   ===================================================================== */
(function (root) {
  'use strict';

  var MAX_CARACTERES = 800;
  var MIN_CARACTERES = 5;
  var COOLDOWN_MS = 30000;
  var TIMEOUT_REDE_MS = 6000;
  var CHAVE_COOLDOWN = 'pvp_livre_denuncia_ultimo_ms_v1';
  var MSG_INFO_INSUFICIENTE = 'A denúncia não pode ser feita, pois não temos informações suficientes para análise.';

  var estado = {
    inicializado: false,
    aberto: false,
    enviando: false,
    ultimoEnvioMs: 0,
    contextoAbertura: {},
    contextoPartidaRam: null,
    mensagensRecentesRam: [],
    toastFn: null,
    onFecharCb: null
  };

  function agoraPadrao() {
    return Date.now();
  }

  function limparTextoCurto(valor, maxLen) {
    if (valor === undefined || valor === null) return null;
    var s = String(valor).replace(/\s+/g, ' ').trim();
    if (!s) return null;
    return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function lerCooldownPersistido() {
    if (estado.ultimoEnvioMs > 0) return estado.ultimoEnvioMs;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        var bruto = Number(sessionStorage.getItem(CHAVE_COOLDOWN) || 0);
        if (Number.isFinite(bruto) && bruto > 0) {
          estado.ultimoEnvioMs = bruto;
        }
      }
    } catch (_e) {
      // Ignora indisponibilidade de sessionStorage
    }
    return estado.ultimoEnvioMs;
  }

  function salvarCooldown(ms) {
    estado.ultimoEnvioMs = ms;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        sessionStorage.setItem(CHAVE_COOLDOWN, String(ms));
      }
    } catch (_e) {
      // Ignora indisponibilidade de sessionStorage
    }
  }

  function cooldownRestanteSegundos(agoraMs) {
    var agora = typeof agoraMs === 'number' ? agoraMs : agoraPadrao();
    var ultimo = lerCooldownPersistido();
    if (!ultimo || agora < ultimo) return 0;
    var diff = COOLDOWN_MS - (agora - ultimo);
    if (diff <= 0) return 0;
    return Math.ceil(diff / 1000);
  }

  function validarDescricao(texto) {
    var limpo = typeof texto === 'string' ? texto.trim() : '';
    if (!limpo || limpo.length < MIN_CARACTERES) {
      return {
        valido: false,
        erro: MSG_INFO_INSUFICIENTE
      };
    }
    if (limpo.length > MAX_CARACTERES) {
      return {
        valido: false,
        erro: 'A denúncia pode ter no máximo ' + MAX_CARACTERES + ' caracteres.'
      };
    }
    return {
      valido: true,
      descricao: limpo
    };
  }

  function registrarContextoPartida(ctx) {
    if (!ctx || typeof ctx !== 'object') {
      estado.contextoPartidaRam = null;
      return;
    }
    estado.contextoPartidaRam = {
      modo: limparTextoCurto(ctx.modo, 40),
      sala_id: limparTextoCurto(ctx.sala_id, 16),
      denunciado_uid: limparTextoCurto(ctx.denunciado_uid, 120),
      denunciado_nick: limparTextoCurto(ctx.denunciado_nick, 80),
      resultado: limparTextoCurto(ctx.resultado, 30),
      timestamp_partida: ctx.timestamp_partida || null
    };
  }

  function sanitizarMensagens(lista) {
    if (!Array.isArray(lista)) return [];
    return lista
      .slice(-8)
      .map(function (item) {
        if (!item || typeof item !== 'object') return null;
        var conteudo = limparTextoCurto(item.conteudo || item.texto, 200);
        if (!conteudo) return null;
        return {
          autor: limparTextoCurto(item.autor || item.de, 60) || 'jogador',
          conteudo: conteudo,
          tipo: limparTextoCurto(item.tipo, 20) || 'texto',
          criada_em: item.criada_em || null
        };
      })
      .filter(Boolean);
  }

  function registrarMensagensRecentes(lista) {
    estado.mensagensRecentesRam = sanitizarMensagens(lista);
  }

  function obterIdentidadeDenunciante(extra) {
    if (extra && 'denunciante_uid' in extra) {
      return {
        uid: limparTextoCurto(extra.denunciante_uid, 120),
        nick: limparTextoCurto(extra.denunciante_nick, 80)
      };
    }

    var nuvem = root && root.PvpNuvem ? root.PvpNuvem : null;
    var fb = root && root.PvpFirebaseAuth ? root.PvpFirebaseAuth : null;
    var uid = null;
    var nick = null;

    if (nuvem && nuvem.perfil && nuvem.perfil.id) {
      uid = limparTextoCurto(nuvem.perfil.id, 120);
      nick = limparTextoCurto(nuvem.perfil.nome || nuvem.perfil.identificador, 80);
    } else if (nuvem && nuvem.usuario && nuvem.usuario.id) {
      uid = limparTextoCurto(nuvem.usuario.id, 120);
    } else if (fb && fb.usuario && fb.usuario.uid) {
      uid = limparTextoCurto(fb.usuario.uid, 120);
      nick = limparTextoCurto(fb.usuario.displayName, 80);
    }

    return { uid: uid, nick: nick };
  }

  function coletarContextoAutomatico(extra, agoraMs) {
    var dados = extra && typeof extra === 'object' ? extra : {};
    var partida = dados.usarContextoPartida === false ? null : estado.contextoPartidaRam;
    var identidade = obterIdentidadeDenunciante(dados);
    var agora = typeof agoraMs === 'number' ? agoraMs : agoraPadrao();

    var denunciadoUid = limparTextoCurto(
      dados.denunciado_uid !== undefined ? dados.denunciado_uid : (partida && partida.denunciado_uid),
      120
    );
    var denunciadoNick = limparTextoCurto(
      dados.denunciado_nick !== undefined ? dados.denunciado_nick : (partida && partida.denunciado_nick),
      80
    );

    var mensagens = Array.isArray(dados.mensagens_recentes)
      ? sanitizarMensagens(dados.mensagens_recentes)
      : (dados.incluirMensagensChat ? estado.mensagensRecentesRam.slice() : []);

    var tsPartida = dados.timestamp_partida || (partida && partida.timestamp_partida) || null;
    if (typeof tsPartida === 'number') {
      try { tsPartida = new Date(tsPartida).toISOString(); } catch (_e) { tsPartida = null; }
    }

    var contextoPartida = {
      origem: limparTextoCurto(dados.origem, 40) || 'menu',
      modo: limparTextoCurto(dados.modo || (partida && partida.modo), 40) || null,
      sala_id: limparTextoCurto(dados.sala_id || (partida && partida.sala_id), 16) || null,
      resultado: limparTextoCurto(dados.resultado || (partida && partida.resultado), 30) || null,
      timestamp_partida: tsPartida,
      timestamp_denuncia: new Date(agora).toISOString(),
      denunciante_nick: limparTextoCurto(dados.denunciante_nick || identidade.nick, 80)
    };

    if (mensagens.length > 0) {
      contextoPartida.mensagens_recentes = mensagens;
    }

    return {
      denunciante_uid: identidade.uid || null,
      denunciado_uid: denunciadoUid || null,
      denunciado_nick: denunciadoNick || null,
      contexto_partida: contextoPartida
    };
  }

  function resolverConfigSupabase(opcoes) {
    var env = (root && root.__PVP_ENV__) || {};
    var url = limparTextoCurto((opcoes && opcoes.supabaseUrl) || env.SUPABASE_URL, 300) || '';
    var anonKey = limparTextoCurto((opcoes && opcoes.supabaseAnonKey) || env.SUPABASE_ANON_KEY, 500) || '';
    return {
      url: url.replace(/\/+$/, ''),
      anonKey: anonKey
    };
  }

  async function obterAccessTokenOpcional() {
    try {
      var nuvem = root && root.PvpNuvem ? root.PvpNuvem : null;
      if (nuvem && nuvem.cliente && nuvem.cliente.auth && typeof nuvem.cliente.auth.getSession === 'function') {
        var sessao = await nuvem.cliente.auth.getSession();
        var token = sessao && sessao.data && sessao.data.session && sessao.data.session.access_token;
        if (token) return String(token);
      }
    } catch (_e) {
      // Usa anonKey como fallback seguro
    }
    return null;
  }

  async function enviarDenuncia(descricao, extra, opcoes) {
    var opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    var agoraMs = typeof opts.agoraMs === 'number' ? opts.agoraMs : agoraPadrao();

    var validacao = validarDescricao(descricao);
    if (!validacao.valido) {
      return { ok: false, erro: validacao.erro, codigo: 'validacao' };
    }

    var restante = cooldownRestanteSegundos(agoraMs);
    if (restante > 0) {
      return {
        ok: false,
        erro: 'Aguarde ' + restante + 's antes de enviar outra denúncia.',
        codigo: 'cooldown',
        restanteSegundos: restante
      };
    }

    if (estado.enviando) {
      return { ok: false, erro: 'Enviando denúncia anterior, aguarde um instante.', codigo: 'em_andamento' };
    }

    var cfg = resolverConfigSupabase(opts);
    if (!cfg.url || !cfg.anonKey) {
      return {
        ok: false,
        erro: 'Serviço de denúncias indisponível no momento. Tente novamente em instantes.',
        codigo: 'sem_config'
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false && !opts.fetchImpl) {
      return {
        ok: false,
        erro: 'Você está sem conexão com a internet no momento.',
        codigo: 'offline'
      };
    }

    var fetchFn = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return { ok: false, erro: 'Cliente HTTP indisponível neste navegador.', codigo: 'sem_fetch' };
    }

    var contexto = coletarContextoAutomatico(extra, agoraMs);
    var payload = {
      denunciante_uid: contexto.denunciante_uid,
      denunciado_uid: contexto.denunciado_uid,
      denunciado_nick: contexto.denunciado_nick,
      descricao: validacao.descricao,
      contexto_partida: contexto.contexto_partida,
      status: 'pendente',
      notas_analise: null
    };

    estado.enviando = true;
    var controlador = typeof AbortController === 'function' ? new AbortController() : null;
    var timerAbort = controlador
      ? setTimeout(function () { try { controlador.abort(); } catch (_e) {} }, opts.timeoutMs || TIMEOUT_REDE_MS)
      : null;

    try {
      var token = opts.accessToken || await obterAccessTokenOpcional();
      var resposta = await fetchFn(cfg.url + '/rest/v1/denuncias', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.anonKey,
          Authorization: 'Bearer ' + (token || cfg.anonKey),
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(payload),
        signal: controlador ? controlador.signal : undefined
      });

      if (!resposta || !resposta.ok) {
        var status = resposta ? resposta.status : 0;
        return {
          ok: false,
          erro: 'Não foi possível registrar sua denúncia agora (erro ' + (status || 'de rede') + '). Tente novamente.',
          codigo: 'http_erro',
          status: status
        };
      }

      salvarCooldown(agoraMs);
      return {
        ok: true,
        payload: payload
      };
    } catch (err) {
      var timeout = err && err.name === 'AbortError';
      return {
        ok: false,
        erro: timeout
          ? 'O envio demorou muito para responder. Verifique sua conexão e tente novamente.'
          : 'Erro de conexão ao enviar a denúncia. O jogo continua funcionando normalmente.',
        codigo: timeout ? 'timeout' : 'rede'
      };
    } finally {
      if (timerAbort) clearTimeout(timerAbort);
      estado.enviando = false;
    }
  }

  /* ------------------------- Controle de Modal UI ------------------------- */
  function el(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function mostrarFeedback(texto, ehErro) {
    var msgEl = el('denuncia-msg');
    if (!msgEl) return;
    if (!texto) {
      msgEl.textContent = '';
      msgEl.classList.add('hidden');
      msgEl.classList.remove('erro');
      return;
    }
    msgEl.textContent = texto;
    msgEl.classList.remove('hidden');
    msgEl.classList.toggle('erro', !!ehErro);
  }

  function atualizarContador() {
    var campo = el('denuncia-texto');
    var contador = el('denuncia-contador');
    if (!campo || !contador) return;
    var qtd = (campo.value || '').length;
    contador.textContent = qtd + ' / ' + MAX_CARACTERES;
    contador.classList.toggle('limite', qtd >= MAX_CARACTERES - 40);
  }

  function definirBotaoCarregando(carregando) {
    var btn = el('btn-denuncia-enviar');
    if (!btn) return;
    btn.disabled = !!carregando;
    btn.textContent = carregando ? 'Enviando...' : 'Enviar denúncia';
  }

  function abrir(extra) {
    inicializar();
    var painel = el('painel-denuncia');
    if (!painel) return false;

    var opts = extra && typeof extra === 'object' ? extra : {};
    estado.contextoAbertura = opts;
    estado.onFecharCb = typeof opts.onFechar === 'function' ? opts.onFechar : null;

    var campo = el('denuncia-texto');
    if (campo) {
      campo.value = '';
      atualizarContador();
    }

    var ctxPrev = coletarContextoAutomatico(opts);
    var alvoEl = el('denuncia-alvo');
    if (alvoEl) {
      if (ctxPrev.denunciado_nick) {
        alvoEl.textContent = 'Jogador denunciado: ' + ctxPrev.denunciado_nick;
        alvoEl.classList.remove('hidden');
      } else {
        alvoEl.textContent = '';
        alvoEl.classList.add('hidden');
      }
    }

    mostrarFeedback('', false);
    definirBotaoCarregando(false);
    painel.classList.remove('hidden');
    estado.aberto = true;

    var restante = cooldownRestanteSegundos();
    if (restante > 0) {
      mostrarFeedback('Você enviou uma denúncia recentemente. Aguarde ' + restante + 's para enviar outra.', true);
    }

    if (campo) {
      try { campo.focus(); } catch (_e) {}
    }
    return true;
  }

  function fechar(ignorarCallback) {
    var painel = el('painel-denuncia');
    if (painel) painel.classList.add('hidden');
    estado.aberto = false;
    var cb = estado.onFecharCb;
    estado.onFecharCb = null;
    estado.contextoAbertura = {};
    mostrarFeedback('', false);
    definirBotaoCarregando(false);
    if (!ignorarCallback && typeof cb === 'function') {
      try { cb(); } catch (_e) {}
    }
  }

  function estaAberto() {
    if (estado.aberto) return true;
    var painel = el('painel-denuncia');
    return !!(painel && !painel.classList.contains('hidden'));
  }

  function inicializar(opcoes) {
    if (opcoes && typeof opcoes.toast === 'function') {
      estado.toastFn = opcoes.toast;
    }
    if (estado.inicializado || typeof document === 'undefined') return;

    var painel = el('painel-denuncia');
    var form = el('denuncia-form');
    var campo = el('denuncia-texto');
    var btnCancelar = el('btn-denuncia-cancelar');
    var btnFechar = el('btn-denuncia-fechar');

    if (!painel || !form || !campo) return;
    estado.inicializado = true;

    campo.setAttribute('maxlength', String(MAX_CARACTERES));
    campo.addEventListener('input', function () {
      atualizarContador();
      if (validarDescricao(campo.value).valido) {
        mostrarFeedback('', false);
      }
    });

    campo.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        fechar();
        return;
      }
      ev.stopPropagation();
    });

    if (btnCancelar) {
      btnCancelar.addEventListener('click', function () {
        fechar();
      });
    }
    if (btnFechar) {
      btnFechar.addEventListener('click', function () {
        fechar();
      });
    }

    painel.addEventListener('click', function (ev) {
      if (ev.target === painel && !estado.enviando) {
        fechar();
      }
    });

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var texto = campo.value || '';
      var validacao = validarDescricao(texto);
      if (!validacao.valido) {
        mostrarFeedback(validacao.erro, true);
        try { campo.focus(); } catch (_e) {}
        return;
      }

      definirBotaoCarregando(true);
      mostrarFeedback('', false);

      var resultado = await enviarDenuncia(texto, estado.contextoAbertura);
      definirBotaoCarregando(false);

      if (!resultado.ok) {
        mostrarFeedback(resultado.erro, true);
        return;
      }

      campo.value = '';
      atualizarContador();
      if (typeof estado.toastFn === 'function') {
        estado.toastFn('Denúncia enviada para análise. Obrigado por ajudar a manter a arena justa.');
      }
      fechar();
    });
  }

  function resetarEstadoParaTeste() {
    estado.inicializado = false;
    estado.aberto = false;
    estado.enviando = false;
    estado.ultimoEnvioMs = 0;
    estado.contextoAbertura = {};
    estado.contextoPartidaRam = null;
    estado.mensagensRecentesRam = [];
    estado.toastFn = null;
    estado.onFecharCb = null;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        sessionStorage.removeItem(CHAVE_COOLDOWN);
      }
    } catch (_e) {}
  }

  var api = {
    MAX_CARACTERES: MAX_CARACTERES,
    MIN_CARACTERES: MIN_CARACTERES,
    COOLDOWN_MS: COOLDOWN_MS,
    MSG_INFO_INSUFICIENTE: MSG_INFO_INSUFICIENTE,
    validarDescricao: validarDescricao,
    cooldownRestanteSegundos: cooldownRestanteSegundos,
    registrarContextoPartida: registrarContextoPartida,
    registrarMensagensRecentes: registrarMensagensRecentes,
    coletarContextoAutomatico: coletarContextoAutomatico,
    enviarDenuncia: enviarDenuncia,
    inicializar: inicializar,
    abrir: abrir,
    fechar: fechar,
    estaAberto: estaAberto,
    resetarEstadoParaTeste: resetarEstadoParaTeste
  };

  if (root) {
    root.PvpDenuncia = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
