/* =====================================================================
   PvP Livre — Cliente Supabase (script clássico, expõe window.PvpNuvem)
   Requer a CDN do supabase-js ANTES deste arquivo.
   Único dado no localStorage: identificador do dispositivo (pvp_device_id).
   ===================================================================== */
(function () {
  'use strict';

  var ENV = (typeof window !== 'undefined' && window.__PVP_ENV__) || {};
  var SUPABASE_URL = String(ENV.SUPABASE_URL || '').trim();
  var SUPABASE_ANON_KEY = String(ENV.SUPABASE_ANON_KEY || '').trim();
  var CHAVE_DEVICE = 'pvp_device_id';
  var BUCKET_AVATARES = 'avatares';
  var REGEX_ID = /^[a-z0-9_]{3,20}$/;
  var REGEX_LINK = /(https?:|ftp:|www\.|data:|[a-z0-9-]+\.(com|net|org|br|io|gg|ly|me|xyz|app|dev|co|info|ru|tk)(\/|\s|$))/i;

  if (!window.supabase || !window.supabase.createClient || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.warn('[PvpNuvem] SDK ou configuração pública do Supabase não carregados.');
    return;
  }

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  /* ------------------------------ Estado ------------------------------ */
  var estado = {
    usuario: null,        // auth user
    perfil: null,         // linha de public.perfis (cache local em memória)
    cadastroPendente: null,
    canalChat: null,
    canalAmizades: null,
    timerSalvar: null,
    sujo: {}              // campos alterados aguardando gravação
  };
  var ouvintes = {};

  function on(evento, fn) { (ouvintes[evento] = ouvintes[evento] || []).push(fn); }
  function emitir(evento, dados) {
    (ouvintes[evento] || []).forEach(function (fn) { try { fn(dados); } catch (e) { console.error(e); } });
  }

  function msgErro(error) {
    if (!error) return null;
    var m = error.message || String(error);
    if (error.code === '23505' || /duplicate key|unique/i.test(m)) return 'Esse @identificador já está em uso.';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/User already registered/i.test(m)) return 'Este e-mail já possui conta.';
    if (/Email not confirmed/i.test(m)) return 'E-mail não confirmado. Desative "Confirm email" no Supabase (Auth → Providers → Email).';
    if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/row-level security/i.test(m)) return 'Sem permissão para esta ação.';
    if (/Invalid API key/i.test(m)) return 'Chave da API do Supabase inválida ou de outro projeto (atualize SUPABASE_ANON_KEY).';
    if (/Failed to fetch|NetworkError|ENOTFOUND|fetch failed/i.test(m)) return 'Não foi possível conectar ao servidor Supabase no momento.';
    return m;
  }
  function ok(dados) { return { ok: true, dados: dados }; }
  function falha(texto) { return { ok: false, erro: texto }; }

  /* --------------------- Dispositivo / IP / punições -------------------- */
  function idDispositivo() {
    var id = null;
    try { id = localStorage.getItem(CHAVE_DEVICE); } catch (e) {}
    if (!id) {
      var bytes = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      id = 'dev_' + Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      try { localStorage.setItem(CHAVE_DEVICE, id); } catch (e) {}
    }
    return id;
  }

  function obterIP() {
    var controle = new AbortController();
    var t = setTimeout(function () { controle.abort(); }, 4000);
    return fetch('https://api.ipify.org?format=json', { signal: controle.signal })
      .then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j.ip || ''; })
      .catch(function () { clearTimeout(t); return ''; });
  }

  function formatarRestante(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600);  s -= h * 3600;
    var m = Math.floor(s / 60);    s -= m * 60;
    var partes = [];
    if (d) partes.push(d + 'd');
    if (h) partes.push(h + 'h');
    if (m) partes.push(m + 'min');
    if (!d && !h) partes.push(s + 's');
    return partes.join(' ');
  }

  /** Retorna { bloqueado:false } ou { bloqueado:true, tipo, motivo, expiraEm, restante, permanente } */
  async function verificarPunicao() {
    var ip = await obterIP();
    var device = idDispositivo();
    var r = await sb.rpc('verificar_punicao', { p_ip: ip, p_device: device });
    if (r.error) {
      console.warn('[PvpNuvem] verificarPunicao:', r.error.message);
      return { bloqueado: false, ip: ip, device: device, aviso: msgErro(r.error) };
    }
    var p = r.data && r.data[0];
    if (!p) return { bloqueado: false, ip: ip, device: device };
    var expira = p.expira_em ? new Date(p.expira_em) : null;
    return {
      bloqueado: true, ip: ip, device: device,
      tipo: p.tipo, motivo: p.motivo, expiraEm: expira,
      permanente: !expira,
      restante: expira ? formatarRestante(expira.getTime() - Date.now()) : 'Permanente'
    };
  }

  async function registrarDispositivo() {
    if (!estado.usuario) return;
    var ip = await obterIP();
    await sb.from('dispositivos').upsert(
      { user_id: estado.usuario.id, ip: ip || null, device_id: idDispositivo(), visto_em: new Date().toISOString() },
      { onConflict: 'user_id,device_id' });
  }

  /* ------------------------------ Perfil ------------------------------ */
  async function carregarPerfil() {
    if (!estado.usuario) { estado.perfil = null; return null; }
    var r = await sb.from('perfis').select('*').eq('id', estado.usuario.id).maybeSingle();
    if (r.error) { console.error(r.error); return null; }
    estado.perfil = r.data || null;
    if (estado.perfil) emitir('perfil', estado.perfil);
    return estado.perfil;
  }

  function validarIdentificador(id) {
    id = String(id || '').trim().replace(/^@/, '').toLowerCase();
    return REGEX_ID.test(id) ? id : null;
  }

  async function verificarIdentificador(id) {
    var limpo = validarIdentificador(id);
    if (!limpo) return { ok: false, invalido: true, erro: '@identificador inválido (3–20 letras minúsculas, números ou _).' };
    try {
      var r = await sb.rpc('identificador_disponivel', { p_identificador: limpo });
      if (r.error) return { ok: false, erro: msgErro(r.error) };
      return { ok: true, disponivel: r.data === true };
    } catch (e) {
      return { ok: false, erro: msgErro(e) };
    }
  }

  async function identificadorDisponivel(id) {
    var v = await verificarIdentificador(id);
    return v.ok ? v.disponivel : null;
  }

  /** Primeiro login sem perfil: cria Nome + @identificador. */
  async function completarPerfil(nome, identificador, firebaseUid) {
    if (!estado.usuario) return falha('Faça login primeiro.');
    var id = validarIdentificador(identificador);
    nome = String(nome || '').trim().slice(0, 24);
    if (!id) return falha('@identificador inválido (3–20 letras minúsculas, números ou _).');
    if (!nome) return falha('Informe seu nome.');
    var payload = { id: estado.usuario.id, identificador: id, nome: nome };
    if (firebaseUid) payload.firebase_uid = String(firebaseUid);
    var r = await sb.from('perfis').insert(payload).select().single();
    if (r.error) return falha(msgErro(r.error));
    estado.perfil = r.data;
    emitir('perfil', estado.perfil);
    return ok(r.data);
  }

  /** Vincula firebase_uid ao perfil Supabase atual (ignora silenciosamente se já vinculado ou em conflito). */
  async function vincularFirebaseUid(uid) {
    if (!estado.usuario || !estado.perfil || !uid) return ok(null);
    uid = String(uid);
    if (estado.perfil.firebase_uid === uid) return ok(estado.perfil);
    var r = await sb.from('perfis').update({ firebase_uid: uid }).eq('id', estado.usuario.id).select().single();
    if (r.error) return falha(msgErro(r.error));
    estado.perfil = r.data;
    emitir('perfil', estado.perfil);
    return ok(r.data);
  }

  /** Define a idade (uma única vez). <16 => sangue e gore desativados e travados (também pelo trigger no banco). */
  async function definirIdade(idade) {
    if (!estado.perfil) return falha('Perfil não carregado.');
    if (estado.perfil.idade != null) return falha('A idade já foi definida e não pode ser alterada.');
    idade = parseInt(idade, 10);
    if (!(idade >= 5 && idade <= 120)) return falha('Idade inválida.');
    var r = await sb.from('perfis').update({ idade: idade }).eq('id', estado.usuario.id).select().single();
    if (r.error) return falha(msgErro(r.error));
    estado.perfil = r.data;
    emitir('perfil', estado.perfil);
    return ok(r.data);
  }

  function restricaoIdade() { return !!(estado.perfil && estado.perfil.menor_16); }

  /** Aplica a trava parental sobre um objeto de configurações (C.video.sangue / C.video.gore). */
  function aplicarRestricaoConfig(config) {
    config = config || {};
    if (restricaoIdade()) {
      config.video = config.video || {};
      config.video.sangue = false;
      config.video.gore = false;
    }
    return config;
  }

  async function enviarAvatar(arquivo) {
    if (!estado.usuario) return falha('Faça login primeiro.');
    if (!arquivo) return falha('Nenhum arquivo selecionado.');
    var tipos = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
    var ext = tipos[arquivo.type];
    if (!ext) return falha('Use uma imagem PNG, JPG ou WEBP.');
    if (arquivo.size > 2 * 1024 * 1024) return falha('A imagem deve ter no máximo 2 MB.');
    var caminho = estado.usuario.id + '/avatar.' + ext;
    var up = await sb.storage.from(BUCKET_AVATARES).upload(caminho, arquivo, { upsert: true, contentType: arquivo.type, cacheControl: '3600' });
    if (up.error) return falha(msgErro(up.error));
    var url = sb.storage.from(BUCKET_AVATARES).getPublicUrl(caminho).data.publicUrl + '?v=' + Date.now();
    var r = await sb.from('perfis').update({ avatar_url: url }).eq('id', estado.usuario.id).select().single();
    if (r.error) return falha(msgErro(r.error));
    estado.perfil = r.data;
    emitir('perfil', estado.perfil);
    return ok(url);
  }

  /* ------------------------ Progresso em nuvem ------------------------- */
  var CAMPOS_PROGRESSO = ['moedas', 'vitorias_multiplayer', 'vitorias_bot_1', 'vitorias_bot_2', 'vitorias_bot_3',
    'vitorias_bot_4', 'missoes_concluidas', 'itens', 'equipados', 'missoes', 'configuracoes', 'nome'];

  /** Altera o cache local e agenda gravação no Supabase (debounce de 1,5 s). */
  function salvarProgresso(parcial) {
    if (!estado.perfil) return;
    Object.keys(parcial || {}).forEach(function (k) {
      if (CAMPOS_PROGRESSO.indexOf(k) < 0) return;
      estado.perfil[k] = parcial[k];
      estado.sujo[k] = parcial[k];
    });
    if (estado.perfil.configuracoes) aplicarRestricaoConfig(estado.perfil.configuracoes);
    emitir('perfil', estado.perfil);
    clearTimeout(estado.timerSalvar);
    estado.timerSalvar = setTimeout(descarregarProgresso, 1500);
  }

  async function descarregarProgresso() {
    clearTimeout(estado.timerSalvar);
    if (!estado.usuario || !Object.keys(estado.sujo).length) return ok();
    var lote = estado.sujo; estado.sujo = {};
    var r = await sb.from('perfis').update(lote).eq('id', estado.usuario.id);
    if (r.error) {
      Object.keys(lote).forEach(function (k) { if (!(k in estado.sujo)) estado.sujo[k] = lote[k]; });
      console.warn('[PvpNuvem] falha ao salvar progresso:', r.error.message);
      return falha(msgErro(r.error));
    }
    return ok();
  }

  function adicionarMoedas(n) {
    if (!estado.perfil) return;
    salvarProgresso({ moedas: Math.max(0, (estado.perfil.moedas || 0) + (n | 0)) });
  }

  /** modo: 'multiplayer' | 1 | 2 | 3 | 4 (nível do bot) */
  function registrarVitoria(modo) {
    if (!estado.perfil) return;
    var campo = modo === 'multiplayer' ? 'vitorias_multiplayer' : 'vitorias_bot_' + parseInt(modo, 10);
    if (CAMPOS_PROGRESSO.indexOf(campo) < 0) return;
    var parcial = {}; parcial[campo] = (estado.perfil[campo] || 0) + 1;
    salvarProgresso(parcial);
  }

  function concluirMissao() {
    if (!estado.perfil) return;
    salvarProgresso({ missoes_concluidas: (estado.perfil.missoes_concluidas || 0) + 1 });
  }

  function comprarItem(tipo, idItem, preco) {
    if (!estado.perfil) return falha('Perfil não carregado.');
    var itens = JSON.parse(JSON.stringify(estado.perfil.itens || { armas: [], escudos: [], skins: [] }));
    itens[tipo] = itens[tipo] || [];
    if (itens[tipo].indexOf(idItem) >= 0) return falha('Você já possui este item.');
    if ((estado.perfil.moedas || 0) < preco) return falha('Moedas insuficientes.');
    itens[tipo].push(idItem);
    salvarProgresso({ itens: itens, moedas: estado.perfil.moedas - preco });
    return ok(itens);
  }

  /** Cálculo idêntico ao do banco (para exibir sem esperar o servidor). */
  function calcularPontuacao(p) {
    p = p || estado.perfil || {};
    return Math.min(p.moedas || 0, p.vitorias_multiplayer || 0, p.vitorias_bot_1 || 0, p.vitorias_bot_2 || 0,
      p.vitorias_bot_3 || 0, p.vitorias_bot_4 || 0, p.missoes_concluidas || 0);
  }

  /* ------------------------------- Auth -------------------------------- */
  async function iniciarSessao() {
    var r = await sb.auth.getSession();
    estado.usuario = r.data && r.data.session ? r.data.session.user : null;
    if (estado.usuario) { await carregarPerfil(); registrarDispositivo(); }
    return { logado: !!estado.usuario, perfil: estado.perfil, precisaPerfil: !!estado.usuario && !estado.perfil,
             precisaIdade: !!estado.perfil && estado.perfil.idade == null };
  }

  async function entrar(email, senha) {
    var r = await sb.auth.signInWithPassword({ email: String(email || '').trim(), password: senha });
    if (r.error) return falha(msgErro(r.error));
    estado.usuario = r.data.user;
    await carregarPerfil();
    registrarDispositivo();
    return ok({ precisaPerfil: !estado.perfil, precisaIdade: !!estado.perfil && estado.perfil.idade == null });
  }

  async function sair() {
    await descarregarProgresso();
    await sairDoChat();
    await sb.auth.signOut();
    estado.usuario = null; estado.perfil = null;
    emitir('sair');
  }

  async function esqueciSenha(email) {
    var redirect = location.protocol === 'file:' ? undefined : location.origin + location.pathname;
    var r = await sb.auth.resetPasswordForEmail(String(email || '').trim(), redirect ? { redirectTo: redirect } : undefined);
    return r.error ? falha(msgErro(r.error)) : ok();
  }

  /** Chamar após o usuário abrir o link do e-mail (evento 'recuperacao'). */
  async function definirNovaSenha(novaSenha) {
    var r = await sb.auth.updateUser({ password: novaSenha });
    return r.error ? falha(msgErro(r.error)) : ok();
  }

  sb.auth.onAuthStateChange(function (evento, sessao) {
    if (evento === 'PASSWORD_RECOVERY') emitir('recuperacao', sessao);
    if (evento === 'SIGNED_OUT') { estado.usuario = null; estado.perfil = null; }
  });

  /* ------------- Cadastro com código de 6 dígitos (FormSubmit) ---------- */
  function gerarCodigo6() {
    var n = new Uint32Array(1);
    window.crypto.getRandomValues(n);
    return String(100000 + (n[0] % 900000));
  }

  /** Passo 1: valida campos, gera o código e envia por e-mail. */
  async function iniciarCadastro(dados) {
    var email = String(dados.email || '').trim().toLowerCase();
    var id = validarIdentificador(dados.identificador);
    var nome = String(dados.nome || '').trim().slice(0, 24);
    var senha = String(dados.senha || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return falha('E-mail inválido.');
    if (!id) return falha('@identificador inválido (3–20 letras minúsculas, números ou _).');
    if (!nome) return falha('Informe seu nome.');
    if (senha.length < 6) return falha('A senha precisa ter pelo menos 6 caracteres.');
    var verId = await verificarIdentificador(id);
    if (!verId.ok) return falha(verId.erro);
    if (!verId.disponivel) return falha('Esse @identificador já está em uso.');

    var codigo = gerarCodigo6();
    try {
      var resp = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(email), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: 'PvP Livre — seu código de verificação',
          _captcha: 'false',
          _template: 'box',
          name: 'PvP Livre',
          message: 'Olá, ' + nome + '! Seu código de verificação é: ' + codigo + ' (válido por 10 minutos).'
        })
      });
      var json = await resp.json().catch(function () { return {}; });
      if (!resp.ok || json.success === 'false' || json.success === false) {
        return falha(json.message || 'Não foi possível enviar o e-mail de verificação.');
      }
    } catch (e) {
      return falha('Falha de rede ao enviar o código de verificação.');
    }
    estado.cadastroPendente = { email: email, identificador: id, nome: nome, senha: senha, codigo: codigo, expira: Date.now() + 10 * 60 * 1000, tentativas: 0 };
    return ok({ email: email });
  }

  async function reenviarCodigo() {
    var p = estado.cadastroPendente;
    if (!p) return falha('Inicie o cadastro novamente.');
    estado.cadastroPendente = null;
    return iniciarCadastro({ email: p.email, identificador: p.identificador, nome: p.nome, senha: p.senha });
  }

  /** Passo 2: confere o código e cria conta + perfil. Depois chame definirIdade(). */
  async function confirmarCodigo(codigoDigitado) {
    var p = estado.cadastroPendente;
    if (!p) return falha('Inicie o cadastro novamente.');
    if (Date.now() > p.expira) { estado.cadastroPendente = null; return falha('Código expirado. Peça um novo.'); }
    if (++p.tentativas > 5) { estado.cadastroPendente = null; return falha('Muitas tentativas. Reinicie o cadastro.'); }
    if (String(codigoDigitado || '').trim() !== p.codigo) return falha('Código incorreto.');

    var r = await sb.auth.signUp({ email: p.email, password: p.senha, options: { data: { identificador: p.identificador, nome: p.nome } } });
    if (r.error) return falha(msgErro(r.error));
    var sessao = r.data.session;
    if (!sessao) {
      var l = await sb.auth.signInWithPassword({ email: p.email, password: p.senha });
      if (l.error) return falha(msgErro(l.error));
      sessao = l.data.session;
    }
    estado.usuario = sessao.user;
    var pr = await completarPerfil(p.nome, p.identificador);
    if (!pr.ok) return pr;
    estado.cadastroPendente = null;
    registrarDispositivo();
    return ok({ precisaIdade: true });
  }

  /** Cadastro direto (sem código FormSubmit): cria usuário no Supabase Auth + perfil. */
  async function cadastrarDireto(dados) {
    dados = dados || {};
    var email = String(dados.email || '').trim().toLowerCase();
    var id = validarIdentificador(dados.identificador);
    var nome = String(dados.nome || '').trim().slice(0, 24);
    var senha = String(dados.senha || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return falha('E-mail inválido.');
    if (!id) return falha('@identificador inválido (3–20 letras minúsculas, números ou _).');
    if (!nome) return falha('Informe seu nome.');
    if (senha.length < 6) return falha('A senha precisa ter pelo menos 6 caracteres.');
    var verId = await verificarIdentificador(id);
    if (!verId.ok) return falha(verId.erro);
    if (!verId.disponivel) return falha('Esse @identificador já está em uso.');

    var r = await sb.auth.signUp({ email: email, password: senha, options: { data: { identificador: id, nome: nome } } });
    if (r.error) return falha(msgErro(r.error));
    var sessao = r.data.session;
    if (!sessao) {
      var l = await sb.auth.signInWithPassword({ email: email, password: senha });
      if (l.error) return falha(msgErro(l.error));
      sessao = l.data.session;
    }
    estado.usuario = sessao.user;
    var pr = await completarPerfil(nome, id, dados.firebaseUid);
    if (!pr.ok) return pr;
    registrarDispositivo();
    return ok({ precisaIdade: true, perfil: pr.dados });
  }

  /* ------------------------------ Ranking ------------------------------ */
  async function carregarRanking(limite) {
    var lim = limite || 50;
    var lista = null;
    if (estado.usuario) {
      var rpc = await sb.rpc('listar_ranking_publico', { p_limite: lim });
      if (!rpc.error && Array.isArray(rpc.data)) {
        lista = rpc.data.map(function (p, i) {
          p.posicao = Number(p.posicao) || (i + 1);
          return p;
        });
      }
    }
    if (!lista) {
      var r = await sb.from('perfis')
        .select('id, identificador, nome, avatar_url, pontuacao, moedas, vitorias_multiplayer, missoes_concluidas')
        .order('pontuacao', { ascending: false }).order('criado_em', { ascending: true })
        .limit(lim);
      if (r.error) return falha(msgErro(r.error));
      lista = r.data.map(function (p, i) { p.posicao = i + 1; return p; });
    }
    var rec = await sb.from('recompensas_ranking').select('posicao, moedas').order('posicao');
    var recompensas = {};
    (rec.data || []).forEach(function (x) { recompensas[x.posicao] = x.moedas; });
    return ok({ lista: lista, top3: lista.slice(0, 3), recompensas: recompensas });
  }

  /* ------------------------------ Amizades ----------------------------- */
  async function buscarPorIdentificador(id) {
    var limpo = validarIdentificador(id);
    if (!limpo) return falha('@identificador inválido.');
    var r = await sb.from('perfis').select('id, identificador, nome, avatar_url, pontuacao').ilike('identificador', limpo).maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    if (!r.data) return falha('Jogador não encontrado.');
    return ok(r.data);
  }

  async function adicionarAmigo(identificador) {
    if (!estado.usuario) return falha('Faça login primeiro.');
    var b = await buscarPorIdentificador(identificador);
    if (!b.ok) return b;
    if (b.dados.id === estado.usuario.id) return falha('Você não pode adicionar a si mesmo.');
    var r = await sb.from('amizades').insert({ solicitante: estado.usuario.id, destinatario: b.dados.id, status: 'pendente' });
    if (r.error) return falha(r.error.code === '23505' ? 'Já existe uma amizade ou pedido com este jogador.' : msgErro(r.error));
    return ok(b.dados);
  }

  async function responderPedido(idAmizade, aceitar) {
    var r = aceitar
      ? await sb.from('amizades').update({ status: 'aceita' }).eq('id', idAmizade)
      : await sb.from('amizades').delete().eq('id', idAmizade);
    return r.error ? falha(msgErro(r.error)) : ok();
  }

  async function removerAmigo(idAmizade) {
    var r = await sb.from('amizades').delete().eq('id', idAmizade);
    return r.error ? falha(msgErro(r.error)) : ok();
  }

  /** Retorna { amigos:[{amizadeId, id, nome, identificador, avatar_url, pontuacao}], recebidos:[...], enviados:[...] } */
  async function listarAmigos() {
    if (!estado.usuario) return falha('Faça login primeiro.');
    var eu = estado.usuario.id;
    var r = await sb.from('amizades').select('id, solicitante, destinatario, status');
    if (r.error) return falha(msgErro(r.error));
    var ids = {};
    r.data.forEach(function (a) { ids[a.solicitante === eu ? a.destinatario : a.solicitante] = true; });
    var lista = Object.keys(ids);
    var perfis = {};
    if (lista.length) {
      var p = await sb.from('perfis').select('id, identificador, nome, avatar_url, pontuacao').in('id', lista);
      if (p.error) return falha(msgErro(p.error));
      p.data.forEach(function (x) { perfis[x.id] = x; });
    }
    var saida = { amigos: [], recebidos: [], enviados: [] };
    r.data.forEach(function (a) {
      var outro = perfis[a.solicitante === eu ? a.destinatario : a.solicitante];
      if (!outro) return;
      var item = Object.assign({ amizadeId: a.id }, outro);
      if (a.status === 'aceita') saida.amigos.push(item);
      else if (a.destinatario === eu) saida.recebidos.push(item);
      else saida.enviados.push(item);
    });
    saida.amigos.sort(function (a, b) { return b.pontuacao - a.pontuacao; });
    return ok(saida);
  }

  /* ------------------------- Chat (Realtime) -------------------------- */
  /** Aceita só texto simples (até 300 caracteres, sem links) ou convite de partida. */
  function validarTextoChat(texto) {
    texto = String(texto || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    if (!texto) return { erro: 'Mensagem vazia.' };
    if (texto.length > 300) return { erro: 'Máximo de 300 caracteres.' };
    if (REGEX_LINK.test(texto)) return { erro: 'Links, imagens e arquivos não são permitidos no chat.' };
    return { texto: texto };
  }

  async function enviarMensagem(idAmigo, texto) {
    var v = validarTextoChat(texto);
    if (v.erro) return falha(v.erro);
    var r = await sb.from('mensagens').insert({ de: estado.usuario.id, para: idAmigo, tipo: 'texto', conteudo: v.texto }).select().single();
    if (r.error) return falha(msgErro(r.error));
    // Contribuição comunitária 100% anônima (best-effort): envia APENAS o texto puro, sem headers de conta
    try {
      var env = (typeof window !== 'undefined' && window.__PVP_ENV__) || {};
      var apiBase = String(env.API_BASE_URL || '').trim().replace(/\/+$/, '');
      if (apiBase && typeof fetch === 'function') {
        fetch(apiBase + '/suporte/comunitario/ingerir', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texto: v.texto })
        }).catch(function () {});
      }
    } catch (_err) {
      // Silencioso para nunca interromper o chat entre amigos
    }
    return ok(r.data);
  }

  async function enviarConvitePartida(idAmigo, sala) {
    var conteudo = String(sala || 'Vamos jogar uma partida?').slice(0, 60);
    var r = await sb.from('mensagens').insert({ de: estado.usuario.id, para: idAmigo, tipo: 'convite', conteudo: conteudo }).select().single();
    return r.error ? falha(msgErro(r.error)) : ok(r.data);
  }

  async function historicoChat(idAmigo, limite) {
    var eu = estado.usuario.id;
    var filtro = 'and(de.eq.' + eu + ',para.eq.' + idAmigo + '),and(de.eq.' + idAmigo + ',para.eq.' + eu + ')';
    var r = await sb.from('mensagens').select('*').or(filtro).order('criada_em', { ascending: false }).limit(limite || 50);
    return r.error ? falha(msgErro(r.error)) : ok(r.data.reverse());
  }

  /** Assina mensagens recebidas em tempo real. aoReceber(msg) é chamado para cada nova mensagem para mim. */
  async function entrarNoChat(aoReceber) {
    await sairDoChat();
    if (!estado.usuario) return;
    estado.canalChat = sb.channel('chat-' + estado.usuario.id)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensagens', filter: 'para=eq.' + estado.usuario.id },
        function (payload) { try { aoReceber(payload.new); } catch (e) { console.error(e); } })
      .subscribe();
  }

  async function sairDoChat() {
    if (estado.canalChat) { await sb.removeChannel(estado.canalChat); estado.canalChat = null; }
    if (estado.canalAmizades) { await sb.removeChannel(estado.canalAmizades); estado.canalAmizades = null; }
  }

  async function entrarEmAmizades(aoAlterar) {
    if (estado.canalAmizades) { await sb.removeChannel(estado.canalAmizades); estado.canalAmizades = null; }
    if (!estado.usuario) return;
    estado.canalAmizades = sb.channel('amizades-' + estado.usuario.id)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'amizades' },
        function (payload) { try { if (typeof aoAlterar === 'function') aoAlterar(payload); } catch (e) { console.error(e); } })
      .subscribe();
  }

  async function carregarPacoteOperador() {
    if (!estado.usuario || !estado.perfil || estado.perfil.operador !== true) {
      return ok(null);
    }
    var r = await sb
      .from('pacotes_operador')
      .select('id, nome, html_personagem, html_espada, html_escudo, css, js, selo_token')
      .eq('id', 'operador_padrao')
      .eq('ativo', true)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || null);
  }

  /* ------------------ Permissões Granulares e Logs da IA ----------------- */
  async function carregarPermissoesIA() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('ia_permissoes_usuario')
      .select('user_id, ia_interacao_habilitada, permissoes, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));

    var logs = [];
    var rl = await sb
      .from('ia_permissoes_logs')
      .select('id, escopo, escopo_rotulo, acao, decisao, detalhes, criado_em')
      .eq('user_id', estado.usuario.id)
      .order('criado_em', { ascending: false })
      .limit(30);
    if (!rl.error && Array.isArray(rl.data)) {
      logs = rl.data;
    }

    return ok({
      registro: r.data || null,
      logs: logs
    });
  }

  async function salvarPermissoesIA(habilitada, permissoes) {
    if (!estado.usuario || !estado.perfil) return falha('Entre na sua conta em nuvem para sincronizar na nuvem.');
    var limpo = {};
    if (permissoes && typeof permissoes === 'object') {
      Object.keys(permissoes).forEach(function (k) {
        if (typeof permissoes[k] === 'boolean') limpo[k] = permissoes[k];
      });
    }
    var r = await sb
      .from('ia_permissoes_usuario')
      .upsert({
        user_id: estado.usuario.id,
        ia_interacao_habilitada: !!habilitada,
        permissoes: limpo,
        atualizado_em: new Date().toISOString()
      }, { onConflict: 'user_id' })
      .select('user_id, ia_interacao_habilitada, permissoes, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  async function registrarLogPermissaoIA(dados) {
    if (!estado.usuario || !estado.perfil) return falha('Sem conta autenticada no Supabase.');
    var item = dados && typeof dados === 'object' ? dados : {};
    var payload = {
      user_id: estado.usuario.id,
      escopo: String(item.escopo || 'geral').slice(0, 64),
      escopo_rotulo: String(item.escopoRotulo || item.escopo_rotulo || item.escopo || 'Geral').slice(0, 120),
      acao: String(item.acao || 'Interação na interface').slice(0, 240),
      decisao: String(item.decisao || 'negado').slice(0, 32),
      detalhes: (item.detalhes && typeof item.detalhes === 'object' && !Array.isArray(item.detalhes)) ? item.detalhes : {}
    };
    var r = await sb
      .from('ia_permissoes_logs')
      .insert(payload)
      .select('id, escopo, escopo_rotulo, acao, decisao, detalhes, criado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  async function listarLogsPermissoesIA(limite) {
    if (!estado.usuario || !estado.perfil) return ok([]);
    var max = Math.max(1, Math.min(50, parseInt(limite, 10) || 20));
    var r = await sb
      .from('ia_permissoes_logs')
      .select('id, escopo, escopo_rotulo, acao, decisao, detalhes, criado_em')
      .eq('user_id', estado.usuario.id)
      .order('criado_em', { ascending: false })
      .limit(max);
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || []);
  }

  /* ------------------ Missões Dinâmicas (Validação RPC) ---------------- */
  async function resgatarMissaoDinamica(dados) {
    if (!estado.usuario || !estado.perfil) {
      return falha('Entre na sua conta em nuvem para validar o resgate no Supabase.');
    }
    var item = dados && typeof dados === 'object' ? dados : {};
    var r = await sb.rpc('resgatar_missao_dinamica', {
      p_missao_id: String(item.missaoId || ''),
      p_modelo_id: String(item.modeloId || ''),
      p_moedas: Math.max(0, Math.floor(Number(item.moedas) || 0)),
      p_tickets: Math.max(0, Math.floor(Number(item.tickets) || 0)),
      p_estado_missoes: item.estadoMissoes && typeof item.estadoMissoes === 'object' ? item.estadoMissoes : null
    });
    if (r.error) return falha(msgErro(r.error));
    var linha = Array.isArray(r.data) ? r.data[0] : r.data;
    if (!linha || linha.ok !== true) {
      return falha((linha && linha.erro) || 'Não foi possível validar o resgate no servidor.');
    }
    estado.perfil.moedas = Number(linha.saldo_moedas) || 0;
    estado.perfil.missoes_concluidas = Number(linha.missoes_concluidas) || 0;
    estado.perfil.itens = estado.perfil.itens || { armas: [], escudos: [], skins: [] };
    estado.perfil.itens.tickets = Number(linha.saldo_tickets) || 0;
    if (item.estadoMissoes && typeof item.estadoMissoes === 'object') {
      estado.perfil.missoes = item.estadoMissoes;
    }
    emitir('perfil', estado.perfil);
    return ok({
      saldoMoedas: Number(linha.saldo_moedas) || 0,
      saldoTickets: Number(linha.saldo_tickets) || 0,
      missoesConcluidas: Number(linha.missoes_concluidas) || 0
    });
  }

  /* -------------- Progressão Econômica, Aluguéis e Desbloqueios ---------- */
  async function carregarProgressaoEconomia() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('progressao_economia')
      .select('user_id, bots_comprados, bots_alugados, equipamentos_alugados, bots_derrotados, tutorial_completo, missoes_desbloqueadas, suporte_completo_desbloqueado, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || null);
  }

  async function salvarProgressaoEconomia(dados) {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var p = dados && typeof dados === 'object' ? dados : {};
    var payload = {
      user_id: estado.usuario.id,
      bots_comprados: Array.isArray(p.botsComprados) ? p.botsComprados : ['fácil'],
      bots_alugados: p.botsAlugados && typeof p.botsAlugados === 'object' ? p.botsAlugados : {},
      equipamentos_alugados: p.equipamentosAlugados && typeof p.equipamentosAlugados === 'object'
        ? p.equipamentosAlugados : { personagem: {}, espada: {}, escudo: {} },
      bots_derrotados: p.botsDerrotados && typeof p.botsDerrotados === 'object'
        ? p.botsDerrotados : { 'fácil': false, 'médio': false, 'difícil': false, 'impossível': false },
      tutorial_completo: Boolean(p.tutorialCompleto),
      missoes_desbloqueadas: Boolean(p.missoesDesbloqueadas),
      suporte_completo_desbloqueado: Boolean(p.suporteCompletoDesbloqueado),
      atualizado_em: new Date().toISOString()
    };
    var r = await sb
      .from('progressao_economia')
      .upsert(payload, { onConflict: 'user_id' })
      .select('user_id, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  /* --------- Relíquias Especiais (Slots 1..5) & Controles Prim/Sec ------- */
  function sanitizarReliquiasControlesPayload(dados) {
    var d = dados && typeof dados === 'object' ? dados : {};
    var slots = parseInt(d.relicSlots !== undefined ? d.relicSlots : d.relic_slots, 10);
    if (!Number.isFinite(slots) || slots < 1) slots = 1;
    if (slots > 5) slots = 5;

    var rawCompradas = Array.isArray(d.reliquiasCompradas) ? d.reliquiasCompradas
      : (Array.isArray(d.reliquias_compradas) ? d.reliquias_compradas : []);
    var compradas = [];
    rawCompradas.forEach(function (id) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 36 && compradas.indexOf(id) < 0) {
        compradas.push(id);
      }
    });

    var rawEquipadas = Array.isArray(d.reliquiasEquipadas) ? d.reliquiasEquipadas
      : (Array.isArray(d.reliquias_equipadas) ? d.reliquias_equipadas : []);
    var equipadas = [null, null, null, null, null];
    for (var i = 0; i < 5; i++) {
      var idEq = rawEquipadas[i];
      if (i < slots && typeof idEq === 'string' && idEq.length > 0 && compradas.indexOf(idEq) >= 0) {
        if (equipadas.indexOf(idEq) < 0) equipadas[i] = idEq;
      }
    }

    var controles = {};
    if (d.controles && typeof d.controles === 'object' && !Array.isArray(d.controles)) {
      Object.keys(d.controles).forEach(function (acao) {
        var entry = d.controles[acao];
        if (typeof entry === 'string') {
          controles[acao] = { p: entry.slice(0, 32), s: '' };
        } else if (entry && typeof entry === 'object') {
          controles[acao] = {
            p: typeof entry.p === 'string' ? entry.p.slice(0, 32) : '',
            s: typeof entry.s === 'string' ? entry.s.slice(0, 32) : ''
          };
        }
      });
    }

    return {
      relic_slots: slots,
      reliquias_compradas: compradas,
      reliquias_equipadas: equipadas,
      controles: controles
    };
  }

  async function carregarReliquiasControles() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('jogador_reliquias_controles')
      .select('user_id, relic_slots, reliquias_compradas, reliquias_equipadas, controles, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || null);
  }

  async function salvarReliquiasControles(dados) {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var limpo = sanitizarReliquiasControlesPayload(dados);
    var payload = {
      user_id: estado.usuario.id,
      relic_slots: limpo.relic_slots,
      reliquias_compradas: limpo.reliquias_compradas,
      reliquias_equipadas: limpo.reliquias_equipadas,
      controles: limpo.controles,
      atualizado_em: new Date().toISOString()
    };
    var r = await sb
      .from('jogador_reliquias_controles')
      .upsert(payload, { onConflict: 'user_id' })
      .select('user_id, relic_slots, reliquias_compradas, reliquias_equipadas, controles, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  /* -------- Patentes de Maestria Individual (isolado do Ranking Global) ---- */
  function sanitizarMaestriaPatentesPayload(dados) {
    var limites = { recruta: 5, soldado: 4, veterano: 3, campeao: 2, soberano: 1 };
    var d = dados && typeof dados === 'object' ? dados : {};
    var patente = String(d.patente_atual || d.patenteAtual || 'recruta').trim().toLowerCase();
    if (!limites[patente]) patente = 'recruta';

    var sub = parseInt(d.subnivel_atual !== undefined ? d.subnivel_atual : d.subnivelAtual, 10);
    if (!Number.isFinite(sub) || sub < 1) sub = 1;
    if (sub > limites[patente]) sub = limites[patente];

    var pontos = parseInt(d.pontos_patente !== undefined ? d.pontos_patente : d.pontosPatente, 10);
    if (!Number.isFinite(pontos) || pontos < 0) pontos = 0;
    if (pontos > 1000000) pontos = 1000000;

    var rawHist = Array.isArray(d.historico_desbloqueios) ? d.historico_desbloqueios
      : (Array.isArray(d.historicoDesbloqueios) ? d.historicoDesbloqueios : []);
    var hist = [];
    var vistos = {};
    rawHist.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var patItem = String(item.patente || item.patente_atual || '').trim().toLowerCase();
      var subItem = parseInt(item.subnivel !== undefined ? item.subnivel : item.subnivel_atual, 10);
      if (!limites[patItem] || !Number.isFinite(subItem) || subItem < 1 || subItem > limites[patItem]) return;
      var chave = patItem + ':' + subItem;
      if (vistos[chave]) return;
      vistos[chave] = true;
      hist.push({
        codigo: typeof item.codigo === 'string' ? item.codigo.slice(0, 6) : '',
        patente: patItem,
        subnivel: subItem,
        nome: typeof item.nome === 'string' ? item.nome.slice(0, 40) : '',
        desbloqueado_em: typeof item.desbloqueado_em === 'string' ? item.desbloqueado_em.slice(0, 40) : new Date().toISOString(),
        origem: typeof item.origem === 'string' ? item.origem.slice(0, 60) : 'progressao'
      });
    });

    var reTemp = /^\d{4}-(0[1-9]|1[0-2])$/;
    var nowTemp = new Date();
    var tempDefault = nowTemp.getUTCFullYear() + '-' + String(nowTemp.getUTCMonth() + 1).padStart(2, '0');
    var temporadaAtual = reTemp.test(String(d.temporada_atual || d.temporadaAtual || ''))
      ? String(d.temporada_atual || d.temporadaAtual)
      : tempDefault;
    var picoPat = String(d.pico_patente_temporada || d.picoPatenteTemporada || patente).trim().toLowerCase();
    if (!limites[picoPat]) picoPat = patente;
    var picoSub = parseInt(d.pico_subnivel_temporada !== undefined ? d.pico_subnivel_temporada : d.picoSubnivelTemporada, 10);
    if (!Number.isFinite(picoSub) || picoSub < 1) picoSub = sub;
    if (picoSub > limites[picoPat]) picoSub = limites[picoPat];
    var pontosTemp = parseInt(d.pontos_temporada_atual !== undefined ? d.pontos_temporada_atual : d.pontosTemporadaAtual, 10);
    if (!Number.isFinite(pontosTemp) || pontosTemp < 0) pontosTemp = 0;
    if (pontosTemp > 1000000) pontosTemp = 1000000;

    return {
      patente_atual: patente,
      subnivel_atual: sub,
      pontos_patente: pontos,
      temporada_atual: temporadaAtual,
      pico_patente_temporada: picoPat,
      pico_subnivel_temporada: picoSub,
      pontos_temporada_atual: pontosTemp,
      historico_desbloqueios: hist.slice(0, 15)
    };
  }

  async function carregarHistoricoMensalPatentes() {
    if (!estado.usuario || !estado.perfil) return ok([]);
    var r = await sb
      .from('maestria_patentes_historico_mensal')
      .select('temporada_id, patente_alcancada, subnivel_alcancado, codigo_alcancado, pico_patente, pico_subnivel, pico_codigo, pontos_obtidos_temporada, reset_aplicado_subniveis, patente_pos_reset, subnivel_pos_reset, codigo_pos_reset, encerrado_em')
      .eq('user_id', estado.usuario.id)
      .order('temporada_id', { ascending: false });
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || []);
  }

  async function salvarHistoricoMensalPatentes(lista) {
    if (!estado.usuario || !estado.perfil || !Array.isArray(lista) || !lista.length) return ok([]);
    var reTemp = /^\d{4}-(0[1-9]|1[0-2])$/;
    var linhas = [];
    lista.forEach(function (h) {
      if (!h || typeof h !== 'object') return;
      var tid = String(h.temporada_id || '').trim();
      if (!reTemp.test(tid)) return;
      linhas.push({
        user_id: estado.usuario.id,
        temporada_id: tid,
        patente_alcancada: String(h.patente_alcancada || 'recruta'),
        subnivel_alcancado: Math.max(1, parseInt(h.subnivel_alcancado, 10) || 1),
        codigo_alcancado: String(h.codigo_alcancado || 'R1').slice(0, 6),
        pico_patente: String(h.pico_patente || 'recruta'),
        pico_subnivel: Math.max(1, parseInt(h.pico_subnivel, 10) || 1),
        pico_codigo: String(h.pico_codigo || 'R1').slice(0, 6),
        pontos_obtidos_temporada: Math.max(0, parseInt(h.pontos_obtidos_temporada, 10) || 0),
        reset_aplicado_subniveis: Math.max(0, Math.min(5, parseInt(h.reset_aplicado_subniveis, 10) || 0)),
        patente_pos_reset: String(h.patente_pos_reset || 'recruta'),
        subnivel_pos_reset: Math.max(1, parseInt(h.subnivel_pos_reset, 10) || 1),
        codigo_pos_reset: String(h.codigo_pos_reset || 'R1').slice(0, 6),
        encerrado_em: typeof h.encerrado_em === 'string' && h.encerrado_em ? h.encerrado_em : new Date().toISOString()
      });
    });
    if (!linhas.length) return ok([]);
    var r = await sb
      .from('maestria_patentes_historico_mensal')
      .upsert(linhas, { onConflict: 'user_id,temporada_id' });
    if (r.error) return falha(msgErro(r.error));
    return ok(linhas);
  }

  async function carregarMaestriaPatentes() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('maestria_patentes')
      .select('user_id, patente_atual, subnivel_atual, pontos_patente, temporada_atual, pico_patente_temporada, pico_subnivel_temporada, pontos_temporada_atual, historico_desbloqueios, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    var h = await carregarHistoricoMensalPatentes();
    if (!r.data && (!h.ok || !h.dados || !h.dados.length)) return ok(null);
    var saida = r.data ? Object.assign({}, r.data) : {};
    saida.historico_mensal = (h.ok && Array.isArray(h.dados)) ? h.dados : [];
    return ok(saida);
  }

  async function salvarMaestriaPatentes(dados) {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var limpo = sanitizarMaestriaPatentesPayload(dados);
    var payload = {
      user_id: estado.usuario.id,
      patente_atual: limpo.patente_atual,
      subnivel_atual: limpo.subnivel_atual,
      pontos_patente: limpo.pontos_patente,
      temporada_atual: limpo.temporada_atual,
      pico_patente_temporada: limpo.pico_patente_temporada,
      pico_subnivel_temporada: limpo.pico_subnivel_temporada,
      pontos_temporada_atual: limpo.pontos_temporada_atual,
      historico_desbloqueios: limpo.historico_desbloqueios,
      atualizado_em: new Date().toISOString()
    };
    var r = await sb
      .from('maestria_patentes')
      .upsert(payload, { onConflict: 'user_id' })
      .select('user_id, patente_atual, subnivel_atual, pontos_patente, temporada_atual, pico_patente_temporada, pico_subnivel_temporada, pontos_temporada_atual, historico_desbloqueios, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    if (dados && Array.isArray(dados.historico_mensal) && dados.historico_mensal.length) {
      await salvarHistoricoMensalPatentes(dados.historico_mensal);
    }
    return ok(r.data);
  }

  /* -------- Privacidade, Estatísticas de Arena e Inspeção Pública --------- */
  async function carregarPrivacidadePerfil() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('privacidade_perfil')
      .select('user_id, tudo_privado, mostrar_patente_atual, mostrar_historico_patentes, mostrar_ranking_global, mostrar_laminacoins, mostrar_partidas_totais, mostrar_partidas_online, mostrar_bots_detalhado, mostrar_total_amigos, mostrar_metricas_extras, ocultar_amigos_dos_amigos, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || null);
  }

  async function salvarPrivacidadePerfil(dados) {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var d = dados && typeof dados === 'object' ? dados : {};
    var payload = {
      user_id: estado.usuario.id,
      tudo_privado: !!d.tudo_privado,
      mostrar_patente_atual: d.mostrar_patente_atual !== false,
      mostrar_historico_patentes: d.mostrar_historico_patentes !== false,
      mostrar_ranking_global: d.mostrar_ranking_global !== false,
      mostrar_laminacoins: d.mostrar_laminacoins !== false,
      mostrar_partidas_totais: d.mostrar_partidas_totais !== false,
      mostrar_partidas_online: d.mostrar_partidas_online !== false,
      mostrar_bots_detalhado: d.mostrar_bots_detalhado !== false,
      mostrar_total_amigos: d.mostrar_total_amigos !== false,
      mostrar_metricas_extras: d.mostrar_metricas_extras !== false,
      ocultar_amigos_dos_amigos: !!d.ocultar_amigos_dos_amigos,
      atualizado_em: new Date().toISOString()
    };
    var r = await sb
      .from('privacidade_perfil')
      .upsert(payload, { onConflict: 'user_id' })
      .select('user_id, tudo_privado, mostrar_patente_atual, mostrar_historico_patentes, mostrar_ranking_global, mostrar_laminacoins, mostrar_partidas_totais, mostrar_partidas_online, mostrar_bots_detalhado, mostrar_total_amigos, mostrar_metricas_extras, ocultar_amigos_dos_amigos, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  async function carregarEstatisticasArena() {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var r = await sb
      .from('estatisticas_arena_jogador')
      .select('user_id, partidas_totais, vitorias_totais, derrotas_totais, vitorias_online, derrotas_online, bot_facil_vitorias, bot_facil_derrotas, bot_medio_vitorias, bot_medio_derrotas, bot_dificil_vitorias, bot_dificil_derrotas, bot_impossivel_vitorias, bot_impossivel_derrotas, sequencia_atual_vitorias, sequencia_max_vitorias, dano_total_causado, tempo_total_duelo_seg, atualizado_em')
      .eq('user_id', estado.usuario.id)
      .maybeSingle();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || null);
  }

  async function salvarEstatisticasArena(dados) {
    if (!estado.usuario || !estado.perfil) return ok(null);
    var d = dados && typeof dados === 'object' ? dados : {};
    var nInt = function (v) { var n = parseInt(v, 10); return (Number.isFinite(n) && n >= 0) ? Math.min(100000000, n) : 0; };
    var payload = {
      user_id: estado.usuario.id,
      partidas_totais: nInt(d.partidas_totais),
      vitorias_totais: nInt(d.vitorias_totais),
      derrotas_totais: nInt(d.derrotas_totais),
      vitorias_online: nInt(d.vitorias_online),
      derrotas_online: nInt(d.derrotas_online),
      bot_facil_vitorias: nInt(d.bot_facil_vitorias),
      bot_facil_derrotas: nInt(d.bot_facil_derrotas),
      bot_medio_vitorias: nInt(d.bot_medio_vitorias),
      bot_medio_derrotas: nInt(d.bot_medio_derrotas),
      bot_dificil_vitorias: nInt(d.bot_dificil_vitorias),
      bot_dificil_derrotas: nInt(d.bot_dificil_derrotas),
      bot_impossivel_vitorias: nInt(d.bot_impossivel_vitorias),
      bot_impossivel_derrotas: nInt(d.bot_impossivel_derrotas),
      sequencia_atual_vitorias: nInt(d.sequencia_atual_vitorias),
      sequencia_max_vitorias: nInt(d.sequencia_max_vitorias),
      dano_total_causado: nInt(d.dano_total_causado),
      tempo_total_duelo_seg: Math.max(0, Number(d.tempo_total_duelo_seg) || 0),
      atualizado_em: new Date().toISOString()
    };
    var r = await sb
      .from('estatisticas_arena_jogador')
      .upsert(payload, { onConflict: 'user_id' })
      .select('user_id, partidas_totais, vitorias_totais, derrotas_totais, vitorias_online, derrotas_online, bot_facil_vitorias, bot_facil_derrotas, bot_medio_vitorias, bot_medio_derrotas, bot_dificil_vitorias, bot_dificil_derrotas, bot_impossivel_vitorias, bot_impossivel_derrotas, sequencia_atual_vitorias, sequencia_max_vitorias, dano_total_causado, tempo_total_duelo_seg, atualizado_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  async function obterDetalhesJogadorPublico(alvoId) {
    if (!estado.usuario) return falha('Entre na sua conta para ver detalhes de outros jogadores.');
    var r = await sb.rpc('obter_detalhes_jogador_publico', { p_alvo_id: alvoId });
    if (r.error) return falha(msgErro(r.error));
    if (!r.data || r.data.ok === false) return falha((r.data && r.data.erro) || 'Jogador não encontrado.');
    return ok(r.data);
  }

  /* -------- Matchmaking Global, Desafio no Ranking e Replays Voluntários --- */
  function chaveMatchmakingAtual() {
    if (estado.usuario && estado.usuario.id) return 'usr_' + estado.usuario.id;
    return 'dev_' + idDispositivo();
  }

  async function entrarFilaMatchmaking(nome, skin) {
    if (!sb) return falha('Cliente Supabase indisponível.');
    var r = await sb.rpc('entrar_fila_matchmaking', {
      p_chave_jogador: chaveMatchmakingAtual(),
      p_nome: String(nome || 'Jogador').slice(0, 28),
      p_skin: String(skin || 'guerreiro').slice(0, 40)
    });
    if (r.error) return falha(msgErro(r.error));
    var dados = r.data;
    if (!dados || dados.ok === false) return falha((dados && dados.erro) || 'Falha ao entrar na fila.');
    return ok(dados);
  }

  async function consultarFilaMatchmaking(ticketId) {
    if (!sb || !ticketId) return falha('Ticket de matchmaking inválido.');
    var r = await sb.rpc('consultar_fila_matchmaking', {
      p_ticket_id: ticketId,
      p_chave_jogador: chaveMatchmakingAtual()
    });
    if (r.error) return falha(msgErro(r.error));
    var dados = r.data;
    if (!dados || dados.ok === false) return falha((dados && dados.erro) || 'Falha ao consultar fila.');
    return ok(dados);
  }

  async function sairFilaMatchmaking(ticketId) {
    if (!sb || !ticketId) return ok({ ok: true });
    var r = await sb.rpc('sair_fila_matchmaking', {
      p_ticket_id: ticketId,
      p_chave_jogador: chaveMatchmakingAtual()
    });
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || { ok: true });
  }

  async function listarDesafiosRanking() {
    if (!sb) return ok([]);
    var r = await sb
      .from('desafios_ranking')
      .select('id, user_id, nome, identificador, sala_codigo, criado_em, expira_em')
      .eq('ativo', true)
      .gt('expira_em', new Date().toISOString())
      .order('criado_em', { ascending: false })
      .limit(50);
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data || []);
  }

  async function publicarDesafioRanking(salaCodigo) {
    if (!sb || !estado.usuario || !estado.perfil) {
      return falha('Entre na sua conta em nuvem para lançar desafio no Ranking.');
    }
    var codigo = String(salaCodigo || '').trim().toUpperCase().slice(0, 16);
    if (codigo.length < 3) return falha('Código de sala inválido.');
    var agora = Date.now();
    var payload = {
      user_id: estado.usuario.id,
      nome: estado.perfil.nome || 'Jogador',
      identificador: estado.perfil.identificador || 'jogador',
      sala_codigo: codigo,
      ativo: true,
      criado_em: new Date(agora).toISOString(),
      expira_em: new Date(agora + 5 * 60 * 1000).toISOString()
    };
    var r = await sb
      .from('desafios_ranking')
      .upsert(payload, { onConflict: 'user_id' })
      .select('id, user_id, nome, identificador, sala_codigo, expira_em')
      .single();
    if (r.error) return falha(msgErro(r.error));
    return ok(r.data);
  }

  async function cancelarDesafioRanking() {
    if (!sb || !estado.usuario) return ok(null);
    var r = await sb
      .from('desafios_ranking')
      .update({ ativo: false })
      .eq('user_id', estado.usuario.id);
    if (r.error) return falha(msgErro(r.error));
    return ok(true);
  }

  async function enviarReplayTutorial(payload) {
    if (!sb) return falha('Cliente Supabase indisponível.');
    if (!payload || payload.consentimentoConfirmado !== true) {
      return falha('Consentimento explícito obrigatório.');
    }
    var registro = {
      enviado_por_uid: (estado.usuario && estado.usuario.id) || payload.enviadoPorUid || null,
      autor_nick: String(payload.autorNick || 'Jogador').slice(0, 32),
      modo: String(payload.modo || 'bot').slice(0, 24),
      dificuldade: payload.dificuldade ? String(payload.dificuldade).slice(0, 24) : null,
      resultado: String(payload.resultado || 'indefinido').slice(0, 24),
      duracao_seg: Number(payload.duracaoSeg) || 0,
      consentimento_confirmado: true,
      observacao_jogador: payload.observacao ? String(payload.observacao).slice(0, 400) : null,
      resumo: payload.resumo && typeof payload.resumo === 'object' ? payload.resumo : {},
      frames_amostra: Array.isArray(payload.framesAmostra) ? payload.framesAmostra.slice(0, 900) : [],
      eventos: Array.isArray(payload.eventos) ? payload.eventos.slice(0, 200) : []
    };
    var r = await sb
      .from('replays_tutorial_suporte')
      .insert(registro);
    if (r.error) return falha(msgErro(r.error));
    return ok({ enviado: true });
  }

  /* --------------------------- Salvar ao fechar ------------------------ */
  window.addEventListener('pagehide', function () { descarregarProgresso(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) descarregarProgresso(); });

  /* ----------------------------- API pública --------------------------- */
  window.PvpNuvem = {
    cliente: sb,
    on: on,
    estado: estado,
    get perfil() { return estado.perfil; },
    get usuario() { return estado.usuario; },
    // inicialização / punições
    verificarPunicao: verificarPunicao,
    idDispositivo: idDispositivo,
    iniciarSessao: iniciarSessao,
    // conta
    entrar: entrar, sair: sair, esqueciSenha: esqueciSenha, definirNovaSenha: definirNovaSenha,
    iniciarCadastro: iniciarCadastro, reenviarCodigo: reenviarCodigo, confirmarCodigo: confirmarCodigo,
    cadastrarDireto: cadastrarDireto, vincularFirebaseUid: vincularFirebaseUid,
    verificarIdentificador: verificarIdentificador, identificadorDisponivel: identificadorDisponivel, completarPerfil: completarPerfil,
    definirIdade: definirIdade, restricaoIdade: restricaoIdade, aplicarRestricaoConfig: aplicarRestricaoConfig,
    enviarAvatar: enviarAvatar,
    // progresso / IA na interface
    carregarPacoteOperador: carregarPacoteOperador,
    carregarPermissoesIA: carregarPermissoesIA,
    salvarPermissoesIA: salvarPermissoesIA,
    registrarLogPermissaoIA: registrarLogPermissaoIA,
    listarLogsPermissoesIA: listarLogsPermissoesIA,
    resgatarMissaoDinamica: resgatarMissaoDinamica,
    carregarProgressaoEconomia: carregarProgressaoEconomia,
    salvarProgressaoEconomia: salvarProgressaoEconomia,
    carregarReliquiasControles: carregarReliquiasControles,
    salvarReliquiasControles: salvarReliquiasControles,
    carregarMaestriaPatentes: carregarMaestriaPatentes,
    salvarMaestriaPatentes: salvarMaestriaPatentes,
    carregarHistoricoMensalPatentes: carregarHistoricoMensalPatentes,
    salvarHistoricoMensalPatentes: salvarHistoricoMensalPatentes,
    carregarPrivacidadePerfil: carregarPrivacidadePerfil,
    salvarPrivacidadePerfil: salvarPrivacidadePerfil,
    carregarEstatisticasArena: carregarEstatisticasArena,
    salvarEstatisticasArena: salvarEstatisticasArena,
    obterDetalhesJogadorPublico: obterDetalhesJogadorPublico,
    salvarProgresso: salvarProgresso, descarregarProgresso: descarregarProgresso,
    adicionarMoedas: adicionarMoedas, registrarVitoria: registrarVitoria, concluirMissao: concluirMissao,
    comprarItem: comprarItem, calcularPontuacao: calcularPontuacao,
    // novos modos online & replay voluntário
    entrarFilaMatchmaking: entrarFilaMatchmaking,
    consultarFilaMatchmaking: consultarFilaMatchmaking,
    sairFilaMatchmaking: sairFilaMatchmaking,
    listarDesafiosRanking: listarDesafiosRanking,
    publicarDesafioRanking: publicarDesafioRanking,
    cancelarDesafioRanking: cancelarDesafioRanking,
    enviarReplayTutorial: enviarReplayTutorial,
    // ranking / amigos / chat
    carregarRanking: carregarRanking,
    buscarPorIdentificador: buscarPorIdentificador, adicionarAmigo: adicionarAmigo,
    responderPedido: responderPedido, removerAmigo: removerAmigo, listarAmigos: listarAmigos,
    validarTextoChat: validarTextoChat, enviarMensagem: enviarMensagem, enviarConvitePartida: enviarConvitePartida,
    historicoChat: historicoChat, entrarNoChat: entrarNoChat, sairDoChat: sairDoChat,
    entrarEmAmizades: entrarEmAmizades
  };
})();
