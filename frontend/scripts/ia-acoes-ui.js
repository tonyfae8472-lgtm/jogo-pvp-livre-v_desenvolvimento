/* =====================================================================
   PvP Livre — Driver Real de Ações da IA na Interface (window.PvpIaAcoesUi)
   - NÃO acessa variáveis internas do motor (C, LaminaCoin, PvpNuvem, showScreen).
   - Lê apenas o conteúdo visível no DOM e dispara cliques/rolagens/seleções reais.
   - Respeita todas as travas visuais e validações da interface.
   ===================================================================== */
(function (root) {
  'use strict';

  var DELAY_PASSO_MS = 220;
  var DELAY_SCROLL_MS = 90;
  var TIMEOUT_ESPERA_MS = 5500;
  var MAX_VOLTAR = 5;

  var ROTULOS_PROIBIDOS = [
    'permitir que a ia interaja com minha conta',
    'apagar tudo e recomecar',
    'restaurar',
    'sair da conta',
    'conta e nuvem',
    'mudar o nick',
    'verificacao de idade'
  ];

  function normalizarTexto(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function esperar(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, Math.max(0, ms || 0));
    });
  }

  function getDoc(opcoes) {
    return (opcoes && opcoes.documentRef) || (typeof document !== 'undefined' ? document : null);
  }

  function elementoVisivel(el, doc) {
    if (!el) return false;
    var atual = el;
    while (atual && atual.nodeType === 1) {
      if (atual.classList && atual.classList.contains('hidden')) return false;
      if (typeof getComputedStyle === 'function' && (!doc || atual.ownerDocument === doc)) {
        try {
          var cs = getComputedStyle(atual);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
        } catch (_e) {}
      }
      atual = atual.parentElement;
    }
    return true;
  }

  function destacarElemento(el) {
    if (!el || !el.classList) return;
    try {
      el.classList.add('ia-foco-ui');
      setTimeout(function () {
        try { el.classList.remove('ia-foco-ui'); } catch (_e) {}
      }, 420);
    } catch (_e) {}
  }

  function clicarElementoReal(el, doc) {
    if (!el) return { ok: false, erro: 'Elemento não encontrado na interface.' };
    if (!elementoVisivel(el, doc)) return { ok: false, erro: 'Elemento não está visível na tela atual.' };
    if (el.disabled) return { ok: false, erro: 'Opção bloqueada ou desativada na interface.' };

    destacarElemento(el);
    if (typeof el.scrollIntoView === 'function') {
      try { el.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } catch (_e) {}
    }

    if (typeof el.click === 'function') {
      el.click();
    } else if (typeof MouseEvent === 'function' && typeof el.dispatchEvent === 'function') {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    } else {
      return { ok: false, erro: 'Não foi possível disparar o clique real neste elemento.' };
    }
    return { ok: true };
  }

  function dispararEventoInputChange(el) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    var EventCtor = typeof Event === 'function' ? Event : null;
    if (!EventCtor) return;
    el.dispatchEvent(new EventCtor('input', { bubbles: true }));
    el.dispatchEvent(new EventCtor('change', { bubbles: true }));
  }

  async function aguardarCondicao(fn, timeoutMs) {
    var inicio = Date.now();
    var limite = typeof timeoutMs === 'number' ? timeoutMs : TIMEOUT_ESPERA_MS;
    while (Date.now() - inicio < limite) {
      if (fn()) return true;
      await esperar(80);
    }
    return !!fn();
  }

  async function rolarProgressivamente(container, passos, onProgresso, rotuloBase, delayScrollMs) {
    if (!container) return;
    var total = Math.max(1, passos || 3);
    var alturaMax = Math.max(0, (container.scrollHeight || 0) - (container.clientHeight || 0));
    for (var i = 1; i <= total; i++) {
      if (alturaMax > 0) {
        container.scrollTop = Math.round((alturaMax * i) / total);
      }
      if (typeof onProgresso === 'function') {
        onProgresso((rotuloBase || 'Rolando lista...') + ' (' + i + '/' + total + ')');
      }
      await esperar(delayScrollMs);
    }
    if (container.scrollTop > 0) {
      container.scrollTop = 0;
    }
  }

  function verificarAmbienteSeguro(doc) {
    if (!doc) return { ok: false, erro: 'Interface HTML indisponível.' };
    var hud = doc.getElementById('hud');
    if (hud && elementoVisivel(hud, doc)) {
      return { ok: false, erro: 'Não é possível navegar nos menus durante uma partida ativa.' };
    }
    var punicao = doc.getElementById('screen-punicao');
    if (punicao && elementoVisivel(punicao, doc)) {
      return { ok: false, erro: 'Acesso bloqueado na tela de punição.' };
    }
    var idade = doc.getElementById('screen-idade');
    if (idade && elementoVisivel(idade, doc)) {
      return { ok: false, erro: 'Conclua ou feche a verificação de idade antes de usar ações da IA.' };
    }
    return { ok: true };
  }

  async function voltarParaMenuPrincipal(doc, delayPassoMs, onProgresso) {
    var painelReplays = doc.getElementById('painel-replays');
    if (painelReplays && elementoVisivel(painelReplays, doc)) {
      var btnFecharReplays = doc.getElementById('btn-fechar-replays');
      if (btnFecharReplays) {
        clicarElementoReal(btnFecharReplays, doc);
        await esperar(delayPassoMs);
      }
    }

    var painelMissoes = doc.getElementById('painel-missoes');
    if (painelMissoes && elementoVisivel(painelMissoes, doc)) {
      var btnFecharMissoes = doc.getElementById('btn-fechar-missoes');
      if (btnFecharMissoes) {
        clicarElementoReal(btnFecharMissoes, doc);
        await esperar(delayPassoMs);
      }
    }

    var main = doc.getElementById('screen-main');
    if (main && elementoVisivel(main, doc)) return { ok: true };

    for (var i = 0; i < MAX_VOLTAR; i++) {
      if (main && elementoVisivel(main, doc)) return { ok: true };
      var btnVoltar = doc.querySelector('.screen:not(.hidden) .btn-back');
      if (!btnVoltar) break;
      if (typeof onProgresso === 'function') {
        onProgresso('Voltando ao menu principal...');
      }
      var cl = clicarElementoReal(btnVoltar, doc);
      if (!cl.ok) break;
      await esperar(delayPassoMs);
    }

    if (main && elementoVisivel(main, doc)) return { ok: true };
    return { ok: false, erro: 'Não foi possível alcançar o menu principal clicando em Voltar.' };
  }

  async function lerRankingViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var delayScroll = opts.delayScrollMs;
    var onProgresso = opts.onProgresso;

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    var btnRanking = doc.getElementById('btn-goto-ranking');
    if (onProgresso) onProgresso('Abrindo menu Rankings...');
    var cl = clicarElementoReal(btnRanking, doc);
    if (!cl.ok) return cl;

    await esperar(delayPasso);

    var telaRanking = doc.getElementById('screen-ranking');
    if (!elementoVisivel(telaRanking, doc)) {
      return { ok: false, erro: 'A tela de Ranking Global não abriu.' };
    }

    if (onProgresso) onProgresso('Aguardando carregamento do Top 50...');
    await aguardarCondicao(function () {
      var msg = doc.getElementById('ranking-msg');
      var txt = msg ? normalizarTexto(msg.textContent) : '';
      return txt !== 'carregando ranking...';
    }, opts.timeoutEsperaMs);

    var listaEl = doc.getElementById('ranking-lista');
    var msgEl = doc.getElementById('ranking-msg');
    var msgTexto = (msgEl && elementoVisivel(msgEl, doc)) ? msgEl.textContent.trim() : '';

    if (onProgresso) onProgresso('Lendo Top 50...');
    await rolarProgressivamente(telaRanking, 4, onProgresso, 'Rolando e lendo Top 50...', delayScroll);
    if (listaEl && (listaEl.scrollHeight || 0) > (listaEl.clientHeight || 0)) {
      await rolarProgressivamente(listaEl, 3, onProgresso, 'Lendo lista do Top 50...', delayScroll);
    }

    var minhaPontEl = doc.getElementById('ranking-minha-pontuacao');
    var minhaPontuacao = minhaPontEl ? minhaPontEl.textContent.trim() : '0';

    var registros = [];
    var cardsPodio = doc.querySelectorAll('#ranking-podio .podio-card');
    Array.prototype.forEach.call(cardsPodio, function (card) {
      var pos = card.querySelector('.podio-pos');
      var nome = card.querySelector('.podio-nome');
      var id = card.querySelector('.podio-id');
      var pts = card.querySelector('.podio-pts');
      if (nome) {
        registros.push({
          posicao: pos ? pos.textContent.trim() : '#' + (registros.length + 1),
          nome: nome.textContent.trim(),
          identificador: id ? id.textContent.trim() : '',
          pontuacao: pts ? pts.textContent.trim() : '',
          ehVoce: false
        });
      }
    });

    var meuRanking = null;
    var linhas = doc.querySelectorAll('#ranking-lista .ranking-linha');
    Array.prototype.forEach.call(linhas, function (row) {
      var pos = row.querySelector('.ranking-pos');
      var nome = row.querySelector('.item-nome');
      var id = row.querySelector('.item-sub');
      var pts = row.querySelector('.ranking-pts');
      var meta = row.querySelector('.ranking-meta');
      var posTxt = pos ? pos.textContent.trim() : '';
      var idTxt = id ? id.textContent.trim() : '';
      var ehEu = !!(row.classList && row.classList.contains('eu'));

      var regPodio = null;
      for (var pIdx = 0; pIdx < registros.length; pIdx++) {
        if (registros[pIdx].identificador && idTxt && registros[pIdx].identificador === idTxt) {
          regPodio = registros[pIdx];
          break;
        }
      }
      if (regPodio && ehEu) {
        regPodio.ehVoce = true;
      }

      if (ehEu && nome) {
        var posNumMatch = posTxt.match(/\d+/);
        var posNum = posNumMatch ? parseInt(posNumMatch[0], 10) : (regPodio ? registros.indexOf(regPodio) + 1 : registros.length + 1);
        meuRanking = {
          posicao: posTxt || ('#' + posNum),
          posicaoNumero: posNum,
          nome: nome.textContent.trim(),
          identificador: idTxt,
          pontuacao: pts ? pts.textContent.trim() : minhaPontuacao,
          ehTop1: posNum === 1
        };
      }

      if (!regPodio && nome && registros.length < 50) {
        registros.push({
          posicao: posTxt || '#' + (registros.length + 1),
          nome: nome.textContent.trim(),
          identificador: idTxt,
          pontuacao: pts ? pts.textContent.trim() : '',
          detalhes: meta ? meta.textContent.trim() : '',
          ehVoce: ehEu
        });
      }
    });

    var acimaDeMim = null;
    if (meuRanking && meuRanking.posicaoNumero > 1) {
      var alvoPos = meuRanking.posicaoNumero - 1;
      acimaDeMim = registros[alvoPos - 1] || null;
    }

    return {
      ok: true,
      dados: {
        minhaPontuacao: minhaPontuacao,
        avisoTela: msgTexto,
        totalLido: registros.length,
        top1: registros[0] || null,
        top3: registros.slice(0, 3),
        acimaDeMim: acimaDeMim,
        meuRanking: meuRanking,
        jogadores: registros.slice(0, 50)
      }
    };
  }

  async function lerDificuldadesBotsViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Jogar...');
    var clJogar = clicarElementoReal(doc.getElementById('btn-goto-modes'), doc);
    if (!clJogar.ok) return clJogar;
    await esperar(delayPasso);

    if (onProgresso) onProgresso('Abrindo seleção de Robô...');
    var clBot = clicarElementoReal(doc.getElementById('btn-mode-bot'), doc);
    if (!clBot.ok) return clBot;
    await esperar(delayPasso);

    var telaDiff = doc.getElementById('screen-bot-difficulty');
    if (!elementoVisivel(telaDiff, doc)) {
      return { ok: false, erro: 'A tela de dificuldades do robô não abriu.' };
    }

    if (onProgresso) onProgresso('Lendo dificuldades e status dos bots na tela...');
    var botoes = telaDiff.querySelectorAll('.btn-bot-choose');
    var dificuldades = [];
    var desbloqueadosEscada = 0;
    var compradosEscada = 0;
    var alugadosEscada = 0;
    var derrotadosEscada = 0;
    var temHumano = false;

    Array.prototype.forEach.call(botoes, function (b) {
      if (!elementoVisivel(b, doc)) return;
      var diffKey = b.dataset ? (b.dataset.diff || '') : '';
      var metaEl = telaDiff.querySelector('[data-bot-meta="' + diffKey + '"]');
      var degEl = telaDiff.querySelector('.bot-degrau[data-bot-degrau="' + diffKey + '"]');
      var metaTxt = metaEl ? metaEl.textContent.trim() : '';
      var metaNorm = normalizarTexto(metaTxt);

      var comprado = !!(degEl && degEl.classList.contains('comprado'));
      var alugado = !!(degEl && degEl.classList.contains('alugado'));
      var proximo = !!(degEl && degEl.classList.contains('proximo'));
      var extra = !!(degEl && degEl.classList.contains('extra')) || diffKey === 'humano';
      var jogavel = !b.disabled;
      var derrotado = metaNorm.indexOf('derrotado') >= 0;

      if (!degEl && jogavel && !extra) comprado = true;

      if (!extra) {
        if (comprado || alugado || jogavel) desbloqueadosEscada += 1;
        if (comprado) compradosEscada += 1;
        if (alugado) alugadosEscada += 1;
        if (derrotado) derrotadosEscada += 1;
      } else if (jogavel) {
        temHumano = true;
      }

      dificuldades.push({
        chave: diffKey,
        rotulo: b.textContent.trim(),
        habilitado: jogavel,
        comprado: comprado,
        alugado: alugado,
        proximo: proximo,
        extra: extra,
        derrotado: derrotado,
        meta: metaTxt
      });
    });

    return {
      ok: true,
      dados: {
        dificuldades: dificuldades,
        resumoEscada: {
          totalEscada: 4,
          desbloqueadosEscada: desbloqueadosEscada,
          compradosEscada: compradosEscada,
          alugadosEscada: alugadosEscada,
          derrotadosEscada: derrotadosEscada,
          temHumano: temHumano
        }
      }
    };
  }

  async function lerContaViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Conta...');
    var cl = clicarElementoReal(doc.getElementById('btn-goto-conta'), doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    var telaConta = doc.getElementById('screen-conta');
    if (!elementoVisivel(telaConta, doc)) {
      return { ok: false, erro: 'A tela de Conta não abriu.' };
    }

    var blocoPerfil = doc.getElementById('conta-bloco-perfil');
    var blocoAuth = doc.getElementById('conta-bloco-auth');

    if (blocoPerfil && elementoVisivel(blocoPerfil, doc)) {
      return {
        ok: true,
        dados: {
          autenticado: true,
          nome: (doc.getElementById('conta-perfil-nome') || {}).textContent || '',
          identificador: (doc.getElementById('conta-perfil-id') || {}).textContent || '',
          email: (doc.getElementById('conta-perfil-email') || {}).textContent || '',
          statusFirebase: (doc.getElementById('conta-status-firebase') || {}).textContent || '',
          statusNuvem: (doc.getElementById('conta-status-nuvem') || {}).textContent || '',
          statusIdade: (doc.getElementById('conta-status-idade') || {}).textContent || '',
          pontuacao: (doc.getElementById('stat-pontuacao') || {}).textContent || '0',
          moedas: (doc.getElementById('stat-moedas') || {}).textContent || '0',
          vitoriasOnline: (doc.getElementById('stat-online') || {}).textContent || '0',
          missoes: (doc.getElementById('stat-missoes') || {}).textContent || '0'
        }
      };
    }

    return {
      ok: true,
      dados: {
        autenticado: false,
        aviso: blocoAuth && elementoVisivel(blocoAuth, doc)
          ? 'Modo Convidado ativo (nenhuma conta autenticada na tela).'
          : 'Perfil não carregado na interface.'
      }
    };
  }

  async function lerAmigosViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Amigos...');
    var cl = clicarElementoReal(doc.getElementById('btn-goto-amigos'), doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    var tela = doc.getElementById('screen-amigos');
    if (!elementoVisivel(tela, doc)) {
      return { ok: false, erro: 'A tela de Amigos não abriu.' };
    }

    var semConta = doc.getElementById('amigos-sem-conta');
    if (semConta && elementoVisivel(semConta, doc)) {
      return {
        ok: true,
        dados: {
          autenticado: false,
          aviso: semConta.textContent.trim(),
          amigos: []
        }
      };
    }

    function extrairCardsAmigos(container) {
      var arr = [];
      if (!container) return arr;
      var cds = container.querySelectorAll('.amigo-card');
      Array.prototype.forEach.call(cds, function (c) {
        var nm = c.querySelector('.item-nome');
        var sub = c.querySelector('.item-sub');
        if (nm) {
          arr.push({
            nome: nm.textContent.trim(),
            identificador: sub ? sub.textContent.trim() : ''
          });
        }
      });
      return arr;
    }

    var lista = doc.getElementById('amigos-lista');
    var tabAmigos = doc.querySelector('.amigos-aba[data-amigos-aba="amigos"]');
    var tabRec = doc.querySelector('.amigos-aba[data-amigos-aba="recebidos"]');
    var tabEnv = doc.querySelector('.amigos-aba[data-amigos-aba="enviados"]');

    if (tabAmigos) {
      clicarElementoReal(tabAmigos, doc);
      await esperar(Math.min(delayPasso, 40));
    }
    var amigos = extrairCardsAmigos(lista);
    var avisoAmigos = amigos.length ? '' : ((lista && lista.textContent.trim()) || 'Nenhum amigo listado.');

    var recebidos = [];
    if (tabRec) {
      clicarElementoReal(tabRec, doc);
      await esperar(Math.min(delayPasso, 40));
      recebidos = extrairCardsAmigos(lista);
    }

    var enviados = [];
    if (tabEnv) {
      clicarElementoReal(tabEnv, doc);
      await esperar(Math.min(delayPasso, 40));
      enviados = extrairCardsAmigos(lista);
    }

    if (tabAmigos) {
      clicarElementoReal(tabAmigos, doc);
      await esperar(Math.min(delayPasso, 40));
    }

    return {
      ok: true,
      dados: {
        autenticado: true,
        amigos: amigos,
        recebidos: recebidos,
        enviados: enviados,
        aviso: avisoAmigos
      }
    };
  }

  function lerCardsLojaVisiveis(painel, doc) {
    var itens = [];
    if (!painel) return itens;
    var cards = painel.querySelectorAll('.loja-item');
    Array.prototype.forEach.call(cards, function (card) {
      if (!elementoVisivel(card, doc)) return;
      var nomeEl = card.querySelector('.skin-nome, .item-nome, h3, span');
      var tagEl = card.querySelector('.skin-tag');
      var estadoEl = card.querySelector('.loja-estado, .loja-status, .skin-preco');
      var btnAlugar = null;
      var btnComprar = null;
      var extras = card.querySelectorAll('.loja-btn-alugar');
      Array.prototype.forEach.call(extras, function (b) {
        var bNorm = normalizarTexto(b.textContent);
        if (bNorm.indexOf('alugar') >= 0) btnAlugar = b;
        else if (bNorm.indexOf('comprar') >= 0) btnComprar = b;
      });
      itens.push({
        card: card,
        id: (card.dataset && card.dataset.lojaId) || '',
        categoria: (card.dataset && card.dataset.lojaCat) || '',
        nome: nomeEl ? nomeEl.textContent.trim() : card.textContent.trim().slice(0, 60),
        tag: tagEl ? tagEl.textContent.trim() : '',
        status: estadoEl ? estadoEl.textContent.trim() : '',
        equipado: card.classList.contains('sel'),
        bloqueado: card.classList.contains('bloqueado'),
        alugado: card.classList.contains('alugado'),
        confirmar: card.classList.contains('confirmar'),
        operadorInjetado: !!((card.getAttribute && card.getAttribute('data-operador-injetado') === '1') || (card.dataset && card.dataset.operadorInjetado === '1')),
        btnAlugar: btnAlugar,
        btnComprar: btnComprar
      });
    });
    return itens;
  }

  function pontuarCorrespondenciaItem(alvoNorm, item) {
    if (!alvoNorm || !item) return 0;
    var nomeNorm = normalizarTexto(item.nome);
    var idNorm = normalizarTexto(item.id);
    var tagNorm = normalizarTexto(item.tag);
    if (nomeNorm === alvoNorm || idNorm === alvoNorm) return 1000;
    if (nomeNorm.indexOf(alvoNorm) >= 0) return 500 + alvoNorm.length;
    if (alvoNorm.indexOf(nomeNorm) >= 0 && nomeNorm.length >= 4) return 420 + nomeNorm.length;

    var combinado = (nomeNorm + ' ' + idNorm + ' ' + tagNorm).trim();
    var tokensAlvo = alvoNorm.split(' ').filter(function (t) {
      return t.length >= 2 && ['de', 'do', 'da', 'dos', 'das', 'para', 'pro', 'pra', 'o', 'a', 'os', 'as', 'um', 'uma', 'meu', 'minha', 'com', 'personagem', 'skin', 'espada', 'escudo'].indexOf(t) < 0;
    });
    if (!tokensAlvo.length) return 0;

    var acertos = 0;
    var pontos = 0;
    for (var i = 0; i < tokensAlvo.length; i++) {
      var tk = tokensAlvo[i];
      if (nomeNorm.indexOf(tk) >= 0) {
        acertos += 1;
        pontos += 100 + tk.length * 4;
      } else if (idNorm.indexOf(tk) >= 0) {
        acertos += 1;
        pontos += 85 + tk.length * 3;
      } else if (tagNorm.indexOf(tk) >= 0) {
        acertos += 1;
        pontos += 35 + tk.length;
      }
    }
    if (acertos === 0) return 0;
    if (acertos === tokensAlvo.length) pontos += 250;
    if (combinado.indexOf(tokensAlvo.join(' ')) >= 0) pontos += 150;
    return pontos;
  }

  async function abrirLojaViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var tela = doc.getElementById('screen-loja');
    if (tela && elementoVisivel(tela, doc)) {
      return { ok: true, tela: tela };
    }

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Loja...');
    var cl = clicarElementoReal(doc.getElementById('btn-goto-loja'), doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    if (!elementoVisivel(tela, doc)) {
      return { ok: false, erro: 'A tela da Loja não abriu.' };
    }
    return { ok: true, tela: tela };
  }

  async function abrirAbaLojaViaUi(doc, aba, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var lojaAb = await abrirLojaViaUi(doc, opts);
    if (!lojaAb.ok) return lojaAb;

    var btnAba = doc.querySelector('#loja-abas .loja-aba[data-loja-aba="' + aba + '"]');
    if (!btnAba) {
      return { ok: false, erro: 'Aba "' + aba + '" não encontrada na Loja.' };
    }
    if (onProgresso) onProgresso('Abrindo aba ' + btnAba.textContent.trim() + ' na Loja...');
    var clAba = clicarElementoReal(btnAba, doc);
    if (!clAba.ok) return clAba;
    await esperar(delayPasso);

    var painel = doc.getElementById('loja-painel-' + aba);
    if (!painel || !elementoVisivel(painel, doc)) {
      return { ok: false, erro: 'O painel da aba "' + aba + '" não ficou visível na Loja.' };
    }

    var saldoEl = doc.querySelector('#moeda-hud [data-moeda-saldo]');
    var itens = lerCardsLojaVisiveis(painel, doc);
    return {
      ok: true,
      painel: painel,
      dados: {
        aba: aba,
        tituloAba: btnAba.textContent.trim(),
        saldoMoedas: saldoEl ? saldoEl.textContent.trim() : '0',
        itens: itens.map(function (it) {
          return {
            id: it.id,
            categoria: it.categoria,
            nome: it.nome,
            texto: it.nome,
            status: it.status,
            equipado: it.equipado,
            bloqueado: it.bloqueado,
            alugado: it.alugado
          };
        })
      },
      itensBrutos: itens
    };
  }

  async function lerLojaViaUi(doc, opts) {
    var lojaAb = await abrirLojaViaUi(doc, opts);
    if (!lojaAb.ok) return lojaAb;

    var saldoEl = doc.querySelector('#moeda-hud [data-moeda-saldo]');
    var itens = [];
    var cards = doc.querySelectorAll('#loja-paineis .loja-item');
    Array.prototype.forEach.call(cards, function (card) {
      if (!elementoVisivel(card, doc)) return;
      var nome = card.querySelector('.skin-nome, .item-nome, h3, span');
      var estado = card.querySelector('.loja-estado, .loja-status, .skin-preco');
      itens.push({
        id: (card.dataset && card.dataset.lojaId) || '',
        categoria: (card.dataset && card.dataset.lojaCat) || '',
        texto: (nome ? nome.textContent.trim() : card.textContent.trim().slice(0, 60)),
        status: estado ? estado.textContent.trim() : ''
      });
    });

    return {
      ok: true,
      dados: {
        saldoMoedas: saldoEl ? saldoEl.textContent.trim() : '0',
        totalItensVisiveis: itens.length,
        itens: itens.slice(0, 24)
      }
    };
  }

  async function interagirItemLojaViaUi(doc, passo, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var aba = passo.aba || 'personagem';
    var modoAcao = passo.modoAcao || 'equipar';
    var alvoNorm = normalizarTexto(passo.alvoNome || '');

    var aberta = await abrirAbaLojaViaUi(doc, aba, opts);
    if (!aberta.ok) return aberta;

    var itens = aberta.itensBrutos || [];
    var melhor = null;
    var melhorPts = 0;
    if (passo && passo.selecionarOperador) {
      for (var opIdx = 0; opIdx < itens.length; opIdx++) {
        if (itens[opIdx].operadorInjetado) {
          melhor = itens[opIdx];
          melhorPts = 1000;
          break;
        }
      }
      if (!melhor) {
        return {
          ok: false,
          erro: 'Nenhum item de operador visível foi encontrado na aba ' + (aberta.dados.tituloAba || aba) + ' da sua Loja.'
        };
      }
    } else if (modoAcao === 'equipar_aleatorio') {
      var desbloqueados = itens.filter(function (it) { return !it.bloqueado; });
      if (!desbloqueados.length) {
        return {
          ok: false,
          erro: 'Nenhum item liberado foi encontrado na aba ' + (aberta.dados.tituloAba || aba) + '.'
        };
      }
      var idsEvitar = Array.isArray(passo.idsEvitar) ? passo.idsEvitar.map(normalizarTexto) : [];
      var semRepetirConj = desbloqueados.filter(function (it) {
        return idsEvitar.indexOf(normalizarTexto(it.id)) < 0;
      });
      var pool = semRepetirConj.length ? semRepetirConj : desbloqueados;
      var naoEquipados = pool.filter(function (it) { return !it.equipado; });
      var poolFinal = naoEquipados.length ? naoEquipados : pool;
      melhor = poolFinal[Math.floor(Math.random() * poolFinal.length)];
      melhorPts = 1000;
      modoAcao = 'equipar';
    } else {
      for (var i = 0; i < itens.length; i++) {
        var pts = pontuarCorrespondenciaItem(alvoNorm, itens[i]);
        if (pts > melhorPts) {
          melhorPts = pts;
          melhor = itens[i];
        }
      }

      if (!melhor || melhorPts < 80) {
        var nomesVisiveis = itens.map(function (it) { return it.nome; });
        return {
          ok: false,
          erro: 'Não encontrei "' + (passo.alvoNome || '') + '" visível na aba ' + (aberta.dados.tituloAba || aba) +
            (nomesVisiveis.length ? '. Itens visíveis: ' + nomesVisiveis.join(', ') + '.' : '.')
        };
      }
    }

    if (modoAcao === 'equipar') {
      if (melhor.equipado) {
        return {
          ok: true,
          dados: { aba: aba, id: melhor.id, nome: melhor.nome, modoAcao: 'equipar', jaEstava: true, statusFinal: melhor.status }
        };
      }
      if (melhor.bloqueado) {
        return {
          ok: false,
          bloqueadoPelaInterface: true,
          erro: 'O item "' + melhor.nome + '" está bloqueado na Loja (' + (melhor.status || 'não liberado') + '). Se quiser, peça para comprar ou alugar por 24h.'
        };
      }
      if (onProgresso) onProgresso('Equipando "' + melhor.nome + '"...');
      var clEq = clicarElementoReal(melhor.card, doc);
      if (!clEq.ok) return clEq;
      await esperar(delayPasso);
      var itensPosEq = lerCardsLojaVisiveis(aberta.painel, doc);
      var atualEq = itensPosEq.find(function (x) { return x.id === melhor.id && x.categoria === melhor.categoria; }) || melhor;
      return {
        ok: true,
        dados: { aba: aba, id: melhor.id, nome: melhor.nome, modoAcao: 'equipar', jaEstava: false, statusFinal: atualEq.status }
      };
    }

    if (modoAcao === 'alugar') {
      if (!melhor.bloqueado && !melhor.alugado) {
        return {
          ok: true,
          dados: { aba: aba, nome: melhor.nome, modoAcao: 'alugar', jaEstava: true, detalhe: 'Você já possui este item permanentemente.' }
        };
      }
      if (melhor.alugado) {
        return {
          ok: true,
          dados: { aba: aba, nome: melhor.nome, modoAcao: 'alugar', jaEstava: true, detalhe: 'Este item já está alugado (' + melhor.status + ').' }
        };
      }
      if (!melhor.btnAlugar) {
        return {
          ok: false,
          erro: 'O item "' + melhor.nome + '" não possui opção de aluguel 24h disponível (' + (melhor.status || 'bloqueado') + ').'
        };
      }
      if (onProgresso) onProgresso('Alugando "' + melhor.nome + '" por 24h...');
      var clAl = clicarElementoReal(melhor.btnAlugar, doc);
      if (!clAl.ok) return clAl;
      await esperar(delayPasso);

      var itensPosAl = lerCardsLojaVisiveis(aberta.painel, doc);
      var atualAl = itensPosAl.find(function (x) { return x.id === melhor.id && x.categoria === melhor.categoria; }) || melhor;
      if (!atualAl.alugado && atualAl.bloqueado) {
        return {
          ok: false,
          erro: 'Não foi possível concluir o aluguel de "' + melhor.nome + '" (verifique seu saldo de LâminaCoins).'
        };
      }
      return {
        ok: true,
        dados: { aba: aba, nome: melhor.nome, modoAcao: 'alugar', jaEstava: false, statusFinal: atualAl.status }
      };
    }

    if (modoAcao === 'comprar') {
      if (!melhor.bloqueado && !melhor.alugado) {
        return {
          ok: true,
          dados: { aba: aba, nome: melhor.nome, modoAcao: 'comprar', jaEstava: true, detalhe: 'Você já possui "' + melhor.nome + '" permanentemente.' }
        };
      }
      if (melhor.alugado) {
        if (!melhor.btnComprar) {
          return { ok: false, erro: 'Botão de compra definitiva não encontrado para "' + melhor.nome + '".' };
        }
        if (onProgresso) onProgresso('Comprando "' + melhor.nome + '" em definitivo...');
        var clCompAl = clicarElementoReal(melhor.btnComprar, doc);
        if (!clCompAl.ok) return clCompAl;
        await esperar(delayPasso);
        var itensPosCA = lerCardsLojaVisiveis(aberta.painel, doc);
        var atualCA = itensPosCA.find(function (x) { return x.id === melhor.id && x.categoria === melhor.categoria; }) || melhor;
        if (atualCA.alugado || atualCA.bloqueado) {
          return { ok: false, erro: 'Não foi possível comprar "' + melhor.nome + '" (saldo de LâminaCoins insuficiente).' };
        }
        return {
          ok: true,
          dados: { aba: aba, nome: melhor.nome, modoAcao: 'comprar', jaEstava: false, statusFinal: atualCA.status }
        };
      }

      if (onProgresso) onProgresso('Confirmando compra de "' + melhor.nome + '" na Loja...');
      var cl1 = clicarElementoReal(melhor.card, doc);
      if (!cl1.ok) return cl1;
      await esperar(delayPasso);

      var itensMid = lerCardsLojaVisiveis(aberta.painel, doc);
      var cardMid = itensMid.find(function (x) { return x.id === melhor.id && x.categoria === melhor.categoria; }) || melhor;
      if (cardMid.confirmar) {
        var cl2 = clicarElementoReal(cardMid.card, doc);
        if (!cl2.ok) return cl2;
        await esperar(delayPasso);
      }

      var itensFim = lerCardsLojaVisiveis(aberta.painel, doc);
      var cardFim = itensFim.find(function (x) { return x.id === melhor.id && x.categoria === melhor.categoria; }) || cardMid;
      if (cardFim.bloqueado) {
        return {
          ok: false,
          erro: 'Não foi possível concluir a compra de "' + melhor.nome + '" (verifique saldo de LâminaCoins ou restrição do item).'
        };
      }
      return {
        ok: true,
        dados: { aba: aba, nome: melhor.nome, modoAcao: 'comprar', jaEstava: false, statusFinal: cardFim.status }
      };
    }

    return { ok: false, erro: 'Ação da Loja não suportada: ' + modoAcao };
  }

  async function abrirPainelMissoesViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var painel = doc.getElementById('painel-missoes');
    if (painel && elementoVisivel(painel, doc)) {
      return { ok: true, painel: painel };
    }
    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    var btnMissoes = doc.getElementById('btn-missoes');
    if (!btnMissoes || !elementoVisivel(btnMissoes, doc)) {
      return { ok: false, erro: 'O botão de Missões não está visível na tela atual.' };
    }
    if (onProgresso) onProgresso('Abrindo painel Missões da Arena...');
    var cl = clicarElementoReal(btnMissoes, doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    if (!painel || !elementoVisivel(painel, doc)) {
      return { ok: false, erro: 'O painel de Missões da Arena não abriu.' };
    }
    return { ok: true, painel: painel };
  }

  async function fecharPainelMissoesViaUi(doc, delayPasso) {
    var painel = doc.getElementById('painel-missoes');
    if (!painel || !elementoVisivel(painel, doc)) return;
    var btnFechar = doc.getElementById('btn-fechar-missoes');
    if (btnFechar) {
      clicarElementoReal(btnFechar, doc);
      await esperar(delayPasso);
    }
  }

  function lerCardsMissoes(doc) {
    var listaEl = doc.getElementById('missoes-lista');
    var missoes = [];
    if (!listaEl) return missoes;
    var cards = listaEl.querySelectorAll('.missao-card');
    Array.prototype.forEach.call(cards, function (c) {
      var titEl = c.querySelector('.missao-titulo');
      var descEl = c.querySelector('.missao-desc');
      var progEl = c.querySelector('.missao-prog');
      var recEl = c.querySelector('.missao-recompensa');
      var btnEl = c.querySelector('.btn-resgatar-missao');
      var statusTxt = btnEl ? btnEl.textContent.trim() : '';
      var statusNorm = normalizarTexto(statusTxt);
      var progTxt = progEl ? progEl.textContent.trim() : '';
      var pronta = !!(btnEl && btnEl.classList.contains('disponivel') && !btnEl.disabled);
      var resgatada = !!(c.classList && c.classList.contains('resgatada')) || statusNorm.indexOf('resgatada') >= 0;
      var emCooldown = normalizarTexto(progTxt).indexOf('restaura') >= 0 || statusTxt.indexOf('⏳') >= 0;
      missoes.push({
        titulo: titEl ? titEl.textContent.trim() : '',
        descricao: descEl ? descEl.textContent.trim() : '',
        progresso: progTxt,
        recompensa: recEl ? recEl.textContent.trim() : '',
        statusBotao: statusTxt,
        pronta: pronta,
        resgatada: resgatada,
        emCooldown: emCooldown,
        btnEl: btnEl
      });
    });
    return missoes;
  }

  async function lerMissoesViaUi(doc, opts) {
    var ab = await abrirPainelMissoesViaUi(doc, opts);
    if (!ab.ok) return ab;

    var bloqCard = doc.getElementById('missoes-bloqueio-card');
    if (bloqCard && elementoVisivel(bloqCard, doc)) {
      var precoEl = doc.getElementById('missoes-bloqueio-preco');
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return {
        ok: true,
        dados: {
          bloqueado: true,
          precoDesbloqueio: precoEl ? precoEl.textContent.trim() : '65',
          missoes: [],
          resumo: { total: 0, resgatadas: 0, prontas: 0, emCooldown: 0, emAndamento: 0 }
        }
      };
    }

    var streakEl = doc.getElementById('missoes-streak-txt');
    var resetEl = doc.getElementById('missoes-reset-txt');
    var listaEl = doc.getElementById('missoes-lista');
    if (listaEl && (listaEl.scrollHeight || 0) > (listaEl.clientHeight || 0)) {
      await rolarProgressivamente(listaEl, 3, opts.onProgresso, 'Lendo lista de missões...', opts.delayScrollMs);
    }
    var brutas = lerCardsMissoes(doc);
    var resgatadasCount = 0;
    var prontasCount = 0;
    var cooldownCount = 0;
    var andamentoCount = 0;
    var missoes = brutas.map(function (m) {
      if (m.resgatada) resgatadasCount += 1;
      else if (m.pronta) prontasCount += 1;
      else if (m.emCooldown) cooldownCount += 1;
      else andamentoCount += 1;
      return {
        titulo: m.titulo,
        descricao: m.descricao,
        progresso: m.progresso,
        recompensa: m.recompensa,
        statusBotao: m.statusBotao,
        pronta: m.pronta,
        resgatada: m.resgatada,
        emCooldown: m.emCooldown
      };
    });
    await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);

    return {
      ok: true,
      dados: {
        bloqueado: false,
        streak: streakEl ? streakEl.textContent.trim() : '',
        reset: resetEl ? resetEl.textContent.trim() : '',
        missoes: missoes,
        resumo: {
          total: missoes.length,
          resgatadas: resgatadasCount,
          prontas: prontasCount,
          emCooldown: cooldownCount,
          emAndamento: andamentoCount
        }
      }
    };
  }

  async function resgatarMissoesViaUi(doc, passo, opts) {
    var ab = await abrirPainelMissoesViaUi(doc, opts);
    if (!ab.ok) return ab;

    var bloqCard = doc.getElementById('missoes-bloqueio-card');
    if (bloqCard && elementoVisivel(bloqCard, doc)) {
      var precoEl = doc.getElementById('missoes-bloqueio-preco');
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return {
        ok: false,
        erro: 'O painel de Missões da Arena ainda está bloqueado (' + (precoEl ? precoEl.textContent.trim() : '65') + ' LâminaCoins para desbloquear).'
      };
    }

    var alvoNorm = normalizarTexto(passo && passo.alvoNome ? passo.alvoNome : '');
    var iniciais = lerCardsMissoes(doc);
    var alvos = iniciais.filter(function (m) {
      if (!m.pronta || !m.btnEl) return false;
      if (!alvoNorm) return true;
      return normalizarTexto(m.titulo).indexOf(alvoNorm) >= 0 || normalizarTexto(m.descricao).indexOf(alvoNorm) >= 0;
    });

    if (!alvos.length) {
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return {
        ok: true,
        dados: {
          resgatadas: [],
          totalMissoes: iniciais.length,
          aviso: alvoNorm
            ? 'Nenhuma missão pronta com "' + passo.alvoNome + '" foi encontrada para resgate.'
            : 'Nenhuma missão está pronta para resgate no momento.'
        }
      };
    }

    var titulosAlvo = alvos.map(function (m) { return m.titulo; });
    var resgatadas = [];
    for (var i = 0; i < titulosAlvo.length; i++) {
      var tit = titulosAlvo[i];
      var atualLista = lerCardsMissoes(doc);
      var item = atualLista.find(function (x) { return x.pronta && x.titulo === tit; }) ||
        atualLista.find(function (x) { return x.pronta; });
      if (!item || !item.btnEl) continue;

      if (opts.onProgresso) opts.onProgresso('Resgatando "' + item.titulo + '"...');
      var cl = clicarElementoReal(item.btnEl, doc);
      if (!cl.ok) continue;

      await aguardarCondicao(function () {
        var txt = normalizarTexto(item.btnEl.textContent);
        return item.btnEl.disabled || txt.indexOf('resgatando') < 0;
      }, Math.min(opts.timeoutEsperaMs, 1500));
      await esperar(opts.delayPassoMs);
      resgatadas.push({ titulo: item.titulo, recompensa: item.recompensa });
    }

    await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
    return {
      ok: true,
      dados: {
        resgatadas: resgatadas,
        totalMissoes: iniciais.length
      }
    };
  }

  async function desbloquearMissoesViaUi(doc, opts) {
    var ab = await abrirPainelMissoesViaUi(doc, opts);
    if (!ab.ok) return ab;

    var bloqCard = doc.getElementById('missoes-bloqueio-card');
    if (!bloqCard || !elementoVisivel(bloqCard, doc)) {
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return { ok: true, dados: { jaEstava: true } };
    }

    var btnDesb = doc.getElementById('btn-desbloquear-missoes');
    if (!btnDesb) {
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return { ok: false, erro: 'Botão de desbloqueio de Missões não encontrado na tela.' };
    }
    if (opts.onProgresso) opts.onProgresso('Desbloqueando Missões da Arena...');
    var cl = clicarElementoReal(btnDesb, doc);
    if (!cl.ok) {
      await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
      return cl;
    }
    await esperar(opts.delayPassoMs);

    var aindaBloqueado = elementoVisivel(bloqCard, doc);
    await fecharPainelMissoesViaUi(doc, opts.delayPassoMs);
    if (aindaBloqueado) {
      return { ok: false, erro: 'Não foi possível desbloquear as Missões da Arena (saldo de LâminaCoins insuficiente).' };
    }
    return { ok: true, dados: { jaEstava: false } };
  }

  async function acaoBotEscadaViaUi(doc, passo, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var diff = passo.dificuldade || 'médio';
    var modoAcao = passo.modoAcao || 'alugar';

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Jogar > Robô...');
    var clJogar = clicarElementoReal(doc.getElementById('btn-goto-modes'), doc);
    if (!clJogar.ok) return clJogar;
    await esperar(delayPasso);

    var clBot = clicarElementoReal(doc.getElementById('btn-mode-bot'), doc);
    if (!clBot.ok) return clBot;
    await esperar(delayPasso);

    var telaDiff = doc.getElementById('screen-bot-difficulty');
    if (!elementoVisivel(telaDiff, doc)) {
      return { ok: false, erro: 'A tela de dificuldades do robô não abriu.' };
    }

    if (diff === 'proximo') {
      var degProx = telaDiff.querySelector('.bot-degrau.proximo');
      if (degProx && degProx.dataset && degProx.dataset.botDegrau) {
        diff = degProx.dataset.botDegrau;
      } else {
        return {
          ok: true,
          dados: {
            dificuldade: 'escada',
            modoAcao: modoAcao,
            jaEstava: true,
            detalhe: 'Todos os 4 bots da escada já estão liberados ou não há próximo degrau pendente.'
          }
        };
      }
    }

    var degrau = telaDiff.querySelector('.bot-degrau[data-bot-degrau="' + diff + '"]');
    if (!degrau) {
      return { ok: false, erro: 'Degrau "' + diff + '" não encontrado na tela de bots.' };
    }

    if (degrau.classList.contains('comprado') || degrau.classList.contains('extra')) {
      return { ok: true, dados: { dificuldade: diff, modoAcao: modoAcao, jaEstava: true, detalhe: 'O Bot ' + diff.toUpperCase() + ' já está liberado permanentemente.' } };
    }
    if (modoAcao === 'alugar' && degrau.classList.contains('alugado')) {
      var metaElA = degrau.querySelector('.bot-degrau-meta');
      return { ok: true, dados: { dificuldade: diff, modoAcao: 'alugar', jaEstava: true, detalhe: 'O Bot ' + diff.toUpperCase() + ' já está alugado (' + (metaElA ? metaElA.textContent.trim() : '') + ').' } };
    }

    var seletorBtn = modoAcao === 'comprar' ? '.bot-degrau-btn-acao.comprar' : '.bot-degrau-btn-acao.alugar';
    var btnAcao = degrau.querySelector(seletorBtn);
    if (!btnAcao) {
      var metaTxt = degrau.querySelector('.bot-degrau-meta') ? degrau.querySelector('.bot-degrau-meta').textContent.trim() : '';
      return {
        ok: false,
        erro: 'A ação de ' + modoAcao + ' não está disponível para o Bot ' + diff.toUpperCase() + (metaTxt ? ' (' + metaTxt + ')' : '.')
      };
    }

    if (onProgresso) onProgresso((modoAcao === 'comprar' ? 'Comprando' : 'Alugando por 24h') + ' Bot ' + diff.toUpperCase() + '...');
    var clAcao = clicarElementoReal(btnAcao, doc);
    if (!clAcao.ok) return clAcao;
    await esperar(delayPasso);

    var sucesso = modoAcao === 'comprar' ? degrau.classList.contains('comprado') : (degrau.classList.contains('alugado') || degrau.classList.contains('comprado'));
    if (!sucesso && !degrau.classList.contains('comprado') && !(modoAcao === 'alugar' && degrau.classList.contains('alugado'))) {
      return { ok: false, erro: 'Não foi possível concluir para o Bot ' + diff.toUpperCase() + ' (verifique seu saldo de LâminaCoins).' };
    }

    var metaPos = degrau.querySelector('.bot-degrau-meta');
    return {
      ok: true,
      dados: {
        dificuldade: diff,
        modoAcao: modoAcao,
        jaEstava: false,
        statusFinal: metaPos ? metaPos.textContent.trim() : ''
      }
    };
  }

  async function lerSaldoEOnlineViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    var saldoEl = doc.querySelector('#moeda-hud [data-moeda-saldo]');
    var ticketHudEl = doc.querySelector('#moeda-hud [data-ticket-saldo]');
    var moedas = saldoEl ? saldoEl.textContent.trim() : '0';
    var tickets = ticketHudEl ? ticketHudEl.textContent.trim() : '0';

    if (onProgresso) onProgresso('Verificando status do Modo Online...');
    var clModes = clicarElementoReal(doc.getElementById('btn-goto-modes'), doc);
    if (!clModes.ok) return clModes;
    await esperar(delayPasso);

    var btnOnline = doc.getElementById('btn-mode-online');
    var dicaEl = doc.getElementById('online-bloqueio-dica');
    var bloqueado = !!(btnOnline && (btnOnline.disabled || btnOnline.classList.contains('bloqueado')));
    return {
      ok: true,
      dados: {
        moedas: moedas,
        tickets: tickets,
        onlineLiberado: !bloqueado,
        dicaBloqueio: (dicaEl && elementoVisivel(dicaEl, doc)) ? dicaEl.textContent.trim() : ''
      }
    };
  }

  async function comprarTicketOnlineViaUi(doc, passo, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var qtd = Math.max(1, Math.min(5, parseInt(passo && passo.quantidade, 10) || 1));

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Jogar Online...');
    var clModes = clicarElementoReal(doc.getElementById('btn-goto-modes'), doc);
    if (!clModes.ok) return clModes;
    await esperar(delayPasso);

    var btnOnline = doc.getElementById('btn-mode-online');
    if (btnOnline && btnOnline.disabled) {
      var dica = doc.getElementById('online-bloqueio-dica');
      return { ok: false, erro: (dica && dica.textContent.trim()) || 'Modo Online bloqueado até completar o tutorial dos bots.' };
    }
    var clOnline = clicarElementoReal(btnOnline, doc);
    if (!clOnline.ok) return clOnline;
    await esperar(delayPasso);

    var lobby = doc.getElementById('screen-online-lobby');
    if (!lobby || !elementoVisivel(lobby, doc)) {
      var dica2 = doc.getElementById('online-bloqueio-dica');
      return { ok: false, erro: (dica2 && dica2.textContent.trim()) || 'A tela do Modo Online está bloqueada no momento.' };
    }

    var btnComprar = doc.getElementById('btn-comprar-ticket');
    if (!btnComprar) {
      return { ok: false, erro: 'Botão de compra de Ticket não encontrado na tela.' };
    }

    var getNum = function (sel) {
      var el = doc.querySelector(sel);
      var n = el ? parseInt(el.textContent.replace(/[^\d]/g, ''), 10) : 0;
      return Number.isFinite(n) ? n : 0;
    };

    var ticketsAntes = getNum('#screen-online-lobby [data-ticket-saldo]') || getNum('#moeda-hud [data-ticket-saldo]');
    var comprados = 0;

    for (var i = 0; i < qtd; i++) {
      if (btnComprar.classList.contains('sem-saldo') || btnComprar.disabled) break;
      var antesStep = getNum('#screen-online-lobby [data-ticket-saldo]') || getNum('#moeda-hud [data-ticket-saldo]');
      if (onProgresso) onProgresso('Comprando Ticket ' + (i + 1) + '/' + qtd + '...');
      var clT = clicarElementoReal(btnComprar, doc);
      if (!clT.ok) break;
      await esperar(delayPasso);
      var depoisStep = getNum('#screen-online-lobby [data-ticket-saldo]') || getNum('#moeda-hud [data-ticket-saldo]');
      if (depoisStep <= antesStep) break;
      comprados += 1;
    }

    var ticketsFinal = getNum('#screen-online-lobby [data-ticket-saldo]') || getNum('#moeda-hud [data-ticket-saldo]');
    var moedasFinal = getNum('#screen-online-lobby [data-moeda-saldo]') || getNum('#moeda-hud [data-moeda-saldo]');
    var avisoEl = doc.getElementById('online-ticket-aviso');
    var avisoTxt = (avisoEl && elementoVisivel(avisoEl, doc)) ? avisoEl.textContent.trim() : '';

    if (comprados === 0) {
      return {
        ok: false,
        erro: avisoTxt || 'Não foi possível comprar Tickets (saldo de LâminaCoins insuficiente — cada Ticket custa 10 LâminaCoins).'
      };
    }

    return {
      ok: true,
      dados: {
        comprados: comprados,
        solicitados: qtd,
        ticketsAntes: ticketsAntes,
        ticketsFinal: ticketsFinal,
        moedasFinal: moedasFinal,
        aviso: avisoTxt
      }
    };
  }

  function lerOpcoesPainelVisivel(painel, doc) {
    if (!painel) return [];
    var linhas = painel.querySelectorAll('.linha');
    var opcoes = [];
    Array.prototype.forEach.call(linhas, function (linha) {
      if (!elementoVisivel(linha, doc)) return;
      var rot = linha.querySelector('.rot');
      var rotulo = rot ? rot.textContent.trim() : '';
      if (!rotulo) return;

      var btn = linha.querySelector('.ctl button');
      var sel = linha.querySelector('.ctl select');
      var rng = linha.querySelector('.ctl input[type="range"]');

      if (btn) {
        opcoes.push({
          tipo: btn.classList.contains('on-off') ? 'liga' : 'acao',
          rotulo: rotulo,
          valorAtual: btn.textContent.trim(),
          travado: !!(btn.disabled || btn.classList.contains('travado'))
        });
      } else if (sel) {
        var selOpt = sel.options && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
        opcoes.push({
          tipo: 'sel',
          rotulo: rotulo,
          valorAtual: selOpt ? selOpt.textContent.trim() : sel.value,
          travado: !!sel.disabled
        });
      } else if (rng) {
        var valEl = linha.querySelector('.ctl .val');
        opcoes.push({
          tipo: 'range',
          rotulo: rotulo,
          valorAtual: valEl ? valEl.textContent.trim() : rng.value,
          min: rng.min,
          max: rng.max,
          travado: !!rng.disabled
        });
      }
    });
    return opcoes;
  }

  async function abrirConfiguracoesViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var telaCfg = doc.getElementById('screen-config');
    if (telaCfg && elementoVisivel(telaCfg, doc)) {
      return { ok: true };
    }

    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    if (onProgresso) onProgresso('Abrindo menu Configurações...');
    var cl = clicarElementoReal(doc.getElementById('btn-goto-config'), doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    if (!elementoVisivel(telaCfg, doc)) {
      return { ok: false, erro: 'A tela de Configurações não abriu.' };
    }
    return { ok: true };
  }

  async function abrirSubabaConfigViaUi(doc, aba, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var telaCfg = doc.getElementById('screen-config');
    if (!elementoVisivel(telaCfg, doc)) {
      var abriuCfg = await abrirConfiguracoesViaUi(doc, opts);
      if (!abriuCfg.ok) return abriuCfg;
    }

    var btnAba = doc.querySelector('#cfg-abas .tab[data-aba="' + aba + '"]');
    if (!btnAba) {
      return { ok: false, erro: 'Subaba "' + aba + '" não encontrada nas Configurações.' };
    }

    if (onProgresso) onProgresso('Abrindo subaba ' + btnAba.textContent.trim() + '...');
    var cl = clicarElementoReal(btnAba, doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    var painel = doc.getElementById('painel-' + aba);
    if (!painel || !elementoVisivel(painel, doc)) {
      return { ok: false, erro: 'O painel da subaba "' + aba + '" não ficou visível.' };
    }

    return {
      ok: true,
      dados: {
        aba: aba,
        tituloAba: btnAba.textContent.trim(),
        opcoes: lerOpcoesPainelVisivel(painel, doc)
      }
    };
  }

  async function lerOperadorViaUi(doc, opts) {
    var abriu = await abrirSubabaConfigViaUi(doc, 'jogo', opts);
    if (!abriu || !abriu.ok) return abriu || { ok: false, erro: 'Não foi possível abrir Configurações > Jogo.' };

    var opcoes = (abriu.dados && abriu.dados.opcoes) || [];
    var opSelo = null;
    for (var i = 0; i < opcoes.length; i++) {
      if (normalizarTexto(opcoes[i].rotulo).indexOf('selo de operador') >= 0) {
        opSelo = opcoes[i];
        break;
      }
    }

    if (!opSelo) {
      return {
        ok: true,
        dados: {
          ehOperador: false,
          seloAtivo: false,
          rotuloEncontrado: null
        }
      };
    }

    return {
      ok: true,
      dados: {
        ehOperador: true,
        seloAtivo: normalizarTexto(opSelo.valorAtual) === 'ligado',
        valorSelo: opSelo.valorAtual,
        rotuloEncontrado: opSelo.rotulo
      }
    };
  }

  async function lerReplaysViaUi(doc, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var ir = await voltarParaMenuPrincipal(doc, delayPasso, onProgresso);
    if (!ir.ok) return ir;

    var btnReplays = doc.getElementById('btn-replays');
    if (!btnReplays || !elementoVisivel(btnReplays, doc)) {
      return {
        ok: true,
        dados: {
          gravacaoAtivada: false,
          total: 0,
          espaco: '0 KB',
          itens: []
        }
      };
    }

    if (onProgresso) onProgresso('Abrindo gerenciador de Replays Locais...');
    var cl = clicarElementoReal(btnReplays, doc);
    if (!cl.ok) return cl;
    await esperar(delayPasso);

    var painel = doc.getElementById('painel-replays');
    if (!painel || !elementoVisivel(painel, doc)) {
      return { ok: false, erro: 'O painel de Replays Locais não abriu.' };
    }

    await aguardarCondicao(function () {
      var lista = doc.getElementById('replays-lista');
      return !!(lista && (lista.querySelectorAll('.replay-card').length > 0 || lista.textContent.trim().length > 0));
    }, Math.min(opts.timeoutEsperaMs || 2500, 1500));

    var pillEl = doc.getElementById('replays-espaco-pill');
    var espaco = pillEl ? pillEl.textContent.trim() : '0 KB';
    var listaEl = doc.getElementById('replays-lista');
    var cards = listaEl ? listaEl.querySelectorAll('.replay-card') : [];
    var itens = [];

    Array.prototype.forEach.call(cards, function (card) {
      var tit = card.querySelector('.replay-card-titulo');
      var meta = card.querySelector('.replay-card-meta');
      itens.push({
        titulo: tit ? tit.textContent.trim() : card.textContent.trim(),
        meta: meta ? meta.textContent.trim() : ''
      });
    });

    var btnFechar = doc.getElementById('btn-fechar-replays');
    if (btnFechar && elementoVisivel(btnFechar, doc)) {
      clicarElementoReal(btnFechar, doc);
      await esperar(delayPasso);
    }

    return {
      ok: true,
      dados: {
        gravacaoAtivada: true,
        total: itens.length,
        espaco: espaco,
        itens: itens
      }
    };
  }

  function rotuloEhProibido(rotuloNormalizado) {
    return ROTULOS_PROIBIDOS.some(function (p) {
      return rotuloNormalizado === p || rotuloNormalizado.indexOf(p) >= 0;
    });
  }

  function encontrarLinhaPorRotulo(painel, alvo, doc) {
    var linhas = painel.querySelectorAll('.linha');
    var alvoNorm = normalizarTexto(alvo);
    var candidatoParcial = null;

    for (var i = 0; i < linhas.length; i++) {
      var linha = linhas[i];
      if (!elementoVisivel(linha, doc)) continue;
      var rot = linha.querySelector('.rot');
      var txtNorm = normalizarTexto(rot ? rot.textContent : '');
      if (!txtNorm) continue;
      if (txtNorm === alvoNorm) return linha;
      if (!candidatoParcial && (txtNorm.indexOf(alvoNorm) >= 0 || alvoNorm.indexOf(txtNorm) >= 0)) {
        candidatoParcial = linha;
      }
    }
    return candidatoParcial;
  }

  async function alterarOpcaoConfigViaUi(doc, passo, opts) {
    var delayPasso = opts.delayPassoMs;
    var onProgresso = opts.onProgresso;
    var aba = passo.aba;
    var painel = doc.getElementById('painel-' + aba);
    if (!painel || !elementoVisivel(painel, doc)) {
      var abriu = await abrirSubabaConfigViaUi(doc, aba, opts);
      if (!abriu.ok) return abriu;
      painel = doc.getElementById('painel-' + aba);
    }

    var linha = encontrarLinhaPorRotulo(painel, passo.rotulo, doc);
    if (!linha) {
      return { ok: false, erro: 'Opção "' + passo.rotulo + '" não encontrada na subaba atual.' };
    }

    var rotuloReal = linha.querySelector('.rot') ? linha.querySelector('.rot').textContent.trim() : passo.rotulo;
    var rotNorm = normalizarTexto(rotuloReal);
    if (rotuloEhProibido(rotNorm)) {
      return { ok: false, erro: 'A opção "' + rotuloReal + '" é protegida e só pode ser alterada manualmente por você.' };
    }

    var btn = linha.querySelector('.ctl button');
    if (btn) {
      if (btn.disabled || btn.classList.contains('travado')) {
        return {
          ok: false,
          bloqueadoPelaInterface: true,
          erro: 'A opção "' + rotuloReal + '" está bloqueada na interface (' + btn.textContent.trim() + ').'
        };
      }
      if (!btn.classList.contains('on-off')) {
        if (!passo.acaoBotao) {
          return { ok: false, erro: 'A opção "' + rotuloReal + '" exige interação manual específica.' };
        }
        if (onProgresso) onProgresso('Acionando "' + rotuloReal + '"...');
        var clAcao = clicarElementoReal(btn, doc);
        if (!clAcao.ok) return clAcao;
        await esperar(delayPasso);
        return {
          ok: true,
          dados: {
            rotulo: rotuloReal,
            jaEstava: false,
            acaoBotao: true,
            valorFinal: btn.textContent.trim()
          }
        };
      }
      var atualLigado = btn.classList.contains('sim') || normalizarTexto(btn.textContent) === 'ligado';
      var desejado = passo.valorDesejado;
      if (typeof desejado === 'boolean' && atualLigado === desejado) {
        return {
          ok: true,
          dados: {
            rotulo: rotuloReal,
            jaEstava: true,
            valorFinal: btn.textContent.trim()
          }
        };
      }

      if (onProgresso) onProgresso('Alterando "' + rotuloReal + '" na tela...');
      var cl = clicarElementoReal(btn, doc);
      if (!cl.ok) return cl;
      await esperar(delayPasso);

      return {
        ok: true,
        dados: {
          rotulo: rotuloReal,
          jaEstava: false,
          valorAnterior: atualLigado ? 'LIGADO' : 'DESLIGADO',
          valorFinal: btn.textContent.trim()
        }
      };
    }

    var sel = linha.querySelector('.ctl select');
    if (sel) {
      if (sel.disabled) {
        return { ok: false, erro: 'A opção "' + rotuloReal + '" está desabilitada na interface.' };
      }
      var alvoOptNorm = normalizarTexto(passo.valorDesejado);
      var encontrada = null;
      Array.prototype.forEach.call(sel.options || [], function (op) {
        if (encontrada) return;
        if (normalizarTexto(op.value) === alvoOptNorm || normalizarTexto(op.textContent) === alvoOptNorm) {
          encontrada = op;
        }
      });
      if (!encontrada) {
        Array.prototype.forEach.call(sel.options || [], function (op) {
          if (encontrada) return;
          if (normalizarTexto(op.textContent).indexOf(alvoOptNorm) >= 0) {
            encontrada = op;
          }
        });
      }
      if (!encontrada) {
        return { ok: false, erro: 'Valor "' + passo.valorDesejado + '" não encontrado em "' + rotuloReal + '".' };
      }
      var anteriorTxt = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent.trim() : sel.value;
      if (onProgresso) onProgresso('Selecionando "' + encontrada.textContent.trim() + '"...');
      destacarElemento(sel);
      sel.value = encontrada.value;
      dispararEventoInputChange(sel);
      await esperar(delayPasso);
      return {
        ok: true,
        dados: {
          rotulo: rotuloReal,
          jaEstava: sel.value === encontrada.value && anteriorTxt === encontrada.textContent.trim(),
          valorAnterior: anteriorTxt,
          valorFinal: encontrada.textContent.trim()
        }
      };
    }

    var rng = linha.querySelector('.ctl input[type="range"]');
    if (rng) {
      if (rng.disabled) {
        return { ok: false, erro: 'O controle "' + rotuloReal + '" está desabilitado na interface.' };
      }
      var min = parseFloat(rng.min || '0');
      var max = parseFloat(rng.max || '100');
      var atualNum = parseFloat(rng.value || '0');
      var num = Number.isFinite(passo.deltaRelativo)
        ? ((Number.isFinite(atualNum) ? atualNum : 50) + passo.deltaRelativo)
        : parseFloat(passo.valorDesejado);
      if (!Number.isFinite(num)) {
        return { ok: false, erro: 'Valor numérico inválido para "' + rotuloReal + '".' };
      }
      var clamped = Math.max(min, Math.min(max, num));
      if (onProgresso) onProgresso('Ajustando "' + rotuloReal + '"...');
      destacarElemento(rng);
      rng.value = String(clamped);
      dispararEventoInputChange(rng);
      await esperar(delayPasso);
      var valSpan = linha.querySelector('.ctl .val');
      return {
        ok: true,
        dados: {
          rotulo: rotuloReal,
          jaEstava: false,
          valorFinal: valSpan ? valSpan.textContent.trim() : String(clamped)
        }
      };
    }

    return { ok: false, erro: 'A opção "' + rotuloReal + '" não suporta ajuste direto automático.' };
  }

  async function otimizarGraficosViaUi(doc, passo, opts) {
    var modo = (passo && passo.modo) || 'desempenho_maximo';
    var subRes = await abrirSubabaConfigViaUi(doc, 'video', opts);
    if (!subRes.ok) return subRes;

    var painel = doc.getElementById('painel-video');
    var listaAjustes;
    if (modo === 'qualidade_maxima') {
      listaAjustes = [
        { rotulo: 'Predefinição', valorDesejado: 'ultra' },
        { rotulo: 'Resolução da imagem', valorDesejado: 100 },
        { rotulo: 'Sombras', valorDesejado: 'suave' },
        { rotulo: 'Partículas', valorDesejado: '1.5' }
      ];
    } else if (modo === 'automatico') {
      listaAjustes = [
        { rotulo: 'Predefinição', valorDesejado: 'auto' }
      ];
    } else if (modo === 'modo_familia') {
      listaAjustes = [
        { rotulo: 'Sangue e ragdoll', valorDesejado: false },
        { rotulo: 'Gore (membros decepados)', valorDesejado: false }
      ];
    } else if (modo === 'desempenho_equilibrado') {
      listaAjustes = [
        { rotulo: 'Predefinição', valorDesejado: 'baixa' },
        { rotulo: 'Sombras', valorDesejado: 'nenhuma' },
        { rotulo: 'Partículas', valorDesejado: '0' }
      ];
    } else {
      listaAjustes = [
        { rotulo: 'Predefinição', valorDesejado: 'baixa' },
        { rotulo: 'Resolução da imagem', valorDesejado: 40 },
        { rotulo: 'Sombras', valorDesejado: 'nenhuma' },
        { rotulo: 'Partículas', valorDesejado: '0' },
        { rotulo: 'Chuva e tempestade', valorDesejado: false },
        { rotulo: 'Névoa', valorDesejado: false },
        { rotulo: 'Nuvens', valorDesejado: false },
        { rotulo: 'Raios de luz', valorDesejado: false },
        { rotulo: 'Brilho (bloom)', valorDesejado: false },
        { rotulo: 'Granulação de filme', valorDesejado: false },
        { rotulo: 'Vinheta', valorDesejado: false },
        { rotulo: 'Rastro da lâmina', valorDesejado: false },
        { rotulo: 'Tremor de tela', valorDesejado: false },
        { rotulo: 'Suavizar imagem', valorDesejado: false },
        { rotulo: 'Limite de FPS', valorDesejado: '0' }
      ];
    }

    var aplicados = [];
    var ignorados = [];
    var optsRapido = {
      documentRef: opts.documentRef,
      onProgresso: opts.onProgresso,
      delayPassoMs: Math.min(opts.delayPassoMs || 0, 35),
      delayScrollMs: opts.delayScrollMs,
      timeoutEsperaMs: opts.timeoutEsperaMs
    };

    for (var i = 0; i < listaAjustes.length; i++) {
      var item = listaAjustes[i];
      if (!encontrarLinhaPorRotulo(painel, item.rotulo, doc)) continue;
      var r = await alterarOpcaoConfigViaUi(doc, {
        aba: 'video',
        rotulo: item.rotulo,
        valorDesejado: item.valorDesejado
      }, optsRapido);
      if (r && r.ok && r.dados) {
        aplicados.push({ rotulo: r.dados.rotulo, valorFinal: r.dados.valorFinal });
      } else if (r && r.erro) {
        ignorados.push(item.rotulo);
      }
    }

    if (!aplicados.length) {
      return { ok: false, erro: 'Nenhuma opção gráfica pôde ser ajustada nesta tela.' };
    }
    return {
      ok: true,
      dados: {
        modo: modo,
        totalAplicados: aplicados.length,
        aplicados: aplicados,
        ignorados: ignorados
      }
    };
  }

  function sanitizarValorClone(val, profundidade) {
    if (profundidade > 6) return undefined;
    if (val === null || val === undefined) return val;
    var t = typeof val;
    if (t === 'string' || t === 'number' || t === 'boolean') return val;
    if (t === 'function' || t === 'symbol') return undefined;
    if (val && typeof val === 'object' && typeof val.nodeType === 'number') return undefined;
    if (Array.isArray(val)) {
      var arr = [];
      for (var i = 0; i < val.length; i++) {
        var item = sanitizarValorClone(val[i], profundidade + 1);
        if (item !== undefined) arr.push(item);
      }
      return arr;
    }
    var out = {};
    var keys = Object.keys(val);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      if (key === 'tela' || key === 'painel' || key === 'itensBrutos' || key === 'card' || key === 'btnEl' || key === 'btnAlugar' || key === 'btnComprar') {
        continue;
      }
      var vLimpo = sanitizarValorClone(val[key], profundidade + 1);
      if (vLimpo !== undefined) out[key] = vLimpo;
    }
    return out;
  }

  function sanitizarResultadoPasso(res) {
    if (!res || typeof res !== 'object') {
      return { ok: false, erro: 'Resposta inválida da interface.' };
    }
    var limpo = { ok: !!res.ok };
    if (res.erro !== undefined && res.erro !== null) limpo.erro = String(res.erro);
    if (res.bloqueadoPelaInterface !== undefined) limpo.bloqueadoPelaInterface = !!res.bloqueadoPelaInterface;
    if (res.dados !== undefined) limpo.dados = sanitizarValorClone(res.dados, 0);
    return limpo;
  }

  async function executarPasso(passo, opcoes) {
    var opts = {
      documentRef: opcoes && opcoes.documentRef,
      onProgresso: opcoes && opcoes.onProgresso,
      delayPassoMs: opcoes && typeof opcoes.delayPassoMs === 'number' ? opcoes.delayPassoMs : DELAY_PASSO_MS,
      delayScrollMs: opcoes && typeof opcoes.delayScrollMs === 'number' ? opcoes.delayScrollMs : DELAY_SCROLL_MS,
      timeoutEsperaMs: opcoes && typeof opcoes.timeoutEsperaMs === 'number' ? opcoes.timeoutEsperaMs : TIMEOUT_ESPERA_MS
    };
    var doc = getDoc(opts);
    var seguro = verificarAmbienteSeguro(doc);
    if (!seguro.ok) return sanitizarResultadoPasso(seguro);

    if (!passo || typeof passo !== 'object' || !passo.tipo) {
      return { ok: false, erro: 'Passo de interface inválido.' };
    }

    var bruto;
    switch (passo.tipo) {
      case 'voltar_menu_principal':
        bruto = await voltarParaMenuPrincipal(doc, opts.delayPassoMs, opts.onProgresso);
        break;
      case 'abrir_menu_e_ler_ranking':
        bruto = await lerRankingViaUi(doc, opts);
        break;
      case 'abrir_menu_e_ler_dificuldades_bot':
        bruto = await lerDificuldadesBotsViaUi(doc, opts);
        break;
      case 'abrir_menu_e_ler_conta':
        bruto = await lerContaViaUi(doc, opts);
        break;
      case 'abrir_menu_e_ler_amigos':
        bruto = await lerAmigosViaUi(doc, opts);
        break;
      case 'abrir_menu_e_ler_loja':
        bruto = await lerLojaViaUi(doc, opts);
        break;
      case 'abrir_loja':
        bruto = await abrirLojaViaUi(doc, opts);
        bruto = { ok: !!(bruto && bruto.ok), erro: bruto && bruto.erro };
        break;
      case 'abrir_aba_loja':
        bruto = await abrirAbaLojaViaUi(doc, passo.aba, opts);
        bruto = { ok: !!(bruto && bruto.ok), erro: bruto && bruto.erro, dados: bruto && bruto.dados };
        break;
      case 'interagir_item_loja':
        bruto = await interagirItemLojaViaUi(doc, passo, opts);
        break;
      case 'abrir_menu_e_ler_missoes':
        bruto = await lerMissoesViaUi(doc, opts);
        break;
      case 'resgatar_missoes':
        bruto = await resgatarMissoesViaUi(doc, passo, opts);
        break;
      case 'desbloquear_missoes':
        bruto = await desbloquearMissoesViaUi(doc, opts);
        break;
      case 'acao_bot_escada':
        bruto = await acaoBotEscadaViaUi(doc, passo, opts);
        break;
      case 'ler_saldo_e_online':
        bruto = await lerSaldoEOnlineViaUi(doc, opts);
        break;
      case 'comprar_ticket_online':
        bruto = await comprarTicketOnlineViaUi(doc, passo, opts);
        break;
      case 'abrir_configuracoes':
        bruto = await abrirConfiguracoesViaUi(doc, opts);
        break;
      case 'abrir_subaba_config':
        bruto = await abrirSubabaConfigViaUi(doc, passo.aba, opts);
        break;
      case 'alterar_opcao_config':
        bruto = await alterarOpcaoConfigViaUi(doc, passo, opts);
        break;
      case 'otimizar_graficos':
        bruto = await otimizarGraficosViaUi(doc, passo, opts);
        break;
      case 'ler_operador_via_ui':
        bruto = await lerOperadorViaUi(doc, opts);
        break;
      case 'abrir_menu_e_ler_replays':
        bruto = await lerReplaysViaUi(doc, opts);
        break;
      default:
        bruto = { ok: false, erro: 'Ação de interface desconhecida: ' + passo.tipo };
    }
    return sanitizarResultadoPasso(bruto);
  }

  var api = {
    executarPasso: executarPasso,
    elementoVisivel: elementoVisivel,
    normalizarTexto: normalizarTexto
  };

  if (root) {
    root.PvpIaAcoesUi = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
