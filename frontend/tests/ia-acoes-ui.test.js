import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raizFrontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function criarDomSimulado({ sangueTravado = false, ehOperador = false, replaysIniciais = null } = {}) {
  const cliques = [];
  const classeList = (el) => ({
    add(...cls) { cls.forEach((c) => el._classes.add(c)); },
    remove(...cls) { cls.forEach((c) => el._classes.delete(c)); },
    toggle(c, forcar) {
      if (forcar === undefined) {
        if (el._classes.has(c)) { el._classes.delete(c); return false; }
        el._classes.add(c); return true;
      }
      if (forcar) el._classes.add(c);
      else el._classes.delete(c);
      return !!forcar;
    },
    contains(c) { return el._classes.has(c); }
  });

  function mk(id, tag = 'div', classes = [], text = '') {
    const el = {
      id,
      nodeType: 1,
      tagName: tag.toUpperCase(),
      _classes: new Set(classes),
      children: [],
      parentElement: null,
      disabled: false,
      dataset: {},
      scrollTop: 0,
      scrollHeight: 800,
      clientHeight: 200,
      _text: text,
      _listeners: {},
      value: '',
      min: '0',
      max: '100',
      options: [],
      selectedIndex: 0,
      get textContent() {
        if (this.children.length === 0) return this._text;
        return this._text + this.children.map((c) => c.textContent).join(' ');
      },
      set textContent(v) { this._text = String(v); },
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
      dispatchEvent(ev) {
        const tipo = ev && ev.type ? ev.type : ev;
        if (this.tagName === 'SELECT' && tipo === 'change') {
          const idx = this.options.findIndex((o) => o.value === this.value);
          if (idx >= 0) this.selectedIndex = idx;
        }
        (this._listeners[tipo] || []).forEach((fn) => fn({ target: this }));
      },
      click() {
        cliques.push(this.id || this.dataset.aba || this.dataset.lojaAba || this.dataset.lojaId || this.dataset.diff || this._text);
        (this._listeners.click || []).forEach((fn) => fn({ target: this, stopPropagation() {} }));
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const res = [];
        const matchSimple = (node, part) => {
          if (part.startsWith('.')) {
            const cls = part.slice(1).split('.');
            return cls.every((c) => node._classes.has(c));
          }
          const attrM = part.match(/^\[([^=\]]+)="([^"]+)"\]$/);
          if (attrM) {
            const [, attr, val] = attrM;
            if (attr === 'data-bot-degrau') return node.dataset.botDegrau === val;
            if (attr === 'data-bot-meta') return node.dataset.botMeta === val;
            if (attr === 'data-loja-aba') return node.dataset.lojaAba === val;
          }
          return false;
        };
        const matchSel = (node) => {
          if (sel === '.btn-back') return node._classes.has('btn-back');
          if (sel === '.podio-card') return node._classes.has('podio-card');
          if (sel === '.ranking-linha') return node._classes.has('ranking-linha');
          if (sel === '.podio-pos') return node._classes.has('podio-pos');
          if (sel === '.podio-nome') return node._classes.has('podio-nome');
          if (sel === '.podio-id') return node._classes.has('podio-id');
          if (sel === '.podio-pts') return node._classes.has('podio-pts');
          if (sel === '.ranking-pos') return node._classes.has('ranking-pos');
          if (sel === '.item-nome') return node._classes.has('item-nome');
          if (sel === '.item-sub') return node._classes.has('item-sub');
          if (sel === '.ranking-pts') return node._classes.has('ranking-pts');
          if (sel === '.ranking-meta') return node._classes.has('ranking-meta');
          if (sel === '.btn-bot-choose') return node._classes.has('btn-bot-choose');
          if (sel === '.linha') return node._classes.has('linha');
          if (sel === '.rot') return node._classes.has('rot');
          if (sel === '.loja-item') return node._classes.has('loja-item');
          if (sel === '.loja-btn-alugar') return node._classes.has('loja-btn-alugar');
          if (sel === '.missao-card') return node._classes.has('missao-card');
          if (sel === '.missao-titulo') return node._classes.has('missao-titulo');
          if (sel === '.missao-desc') return node._classes.has('missao-desc');
          if (sel === '.missao-prog') return node._classes.has('missao-prog');
          if (sel === '.missao-recompensa') return node._classes.has('missao-recompensa');
          if (sel === '.btn-resgatar-missao') return node._classes.has('btn-resgatar-missao');
          if (sel === '.replay-card') return node._classes.has('replay-card');
          if (sel === '.replay-card-titulo') return node._classes.has('replay-card-titulo');
          if (sel === '.replay-card-meta') return node._classes.has('replay-card-meta');
          if (sel === '.amigo-card') return node._classes.has('amigo-card');
          if (sel === '.bot-degrau-meta') return node._classes.has('bot-degrau-meta');
          if (sel === '.bot-degrau-btn-acao.alugar') return node._classes.has('bot-degrau-btn-acao') && node._classes.has('alugar');
          if (sel === '.bot-degrau-btn-acao.comprar') return node._classes.has('bot-degrau-btn-acao') && node._classes.has('comprar');
          if (sel === '.skin-nome, .item-nome, h3, span') return node._classes.has('skin-nome') || node._classes.has('item-nome') || node.tagName === 'SPAN';
          if (sel === '.skin-tag') return node._classes.has('skin-tag');
          if (sel === '.loja-estado, .loja-status, .skin-preco') return node._classes.has('loja-estado') || node._classes.has('loja-status') || node._classes.has('skin-preco');
          if (sel === '.ctl button.on-off' || sel === '.ctl button') {
            return node.tagName === 'BUTTON' && node.parentElement && node.parentElement._classes.has('ctl');
          }
          if (sel === '.ctl select') return node.tagName === 'SELECT';
          if (sel === '.ctl input[type="range"]') return node.tagName === 'INPUT';
          if (sel === '.ctl .val') return node._classes.has('val');
          if (sel.startsWith('.bot-degrau[data-bot-degrau=')) {
            const val = sel.match(/"([^"]+)"/)[1];
            return node._classes.has('bot-degrau') && node.dataset.botDegrau === val;
          }
          if (sel.startsWith('[data-bot-meta=')) {
            const val = sel.match(/"([^"]+)"/)[1];
            return node.dataset.botMeta === val;
          }
          if (sel === '[data-moeda-saldo]') return node.dataset.moedaSaldo !== undefined;
          if (sel === '[data-ticket-saldo]') return node.dataset.ticketSaldo !== undefined;
          return matchSimple(node, sel);
        };
        const walk = (node) => {
          for (const ch of node.children) {
            if (matchSel(ch)) res.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return res;
      }
    };
    el.classList = classeList(el);
    return el;
  }

  const porId = new Map();
  const registrar = (el) => {
    if (el.id) porId.set(el.id, el);
    for (const ch of el.children) registrar(ch);
    return el;
  };

  const telas = [];
  const mostrarTela = (idTela) => {
    telas.forEach((t) => t.classList.toggle('hidden', t.id !== idTela));
  };

  let saldoMoedasEstado = 100;
  let saldoTicketsEstado = 1;

  const moedaHud = mk('moeda-hud', 'div');
  const moedaSaldoHud = mk('', 'span', [], String(saldoMoedasEstado));
  moedaSaldoHud.dataset.moedaSaldo = '';
  const ticketSaldoHud = mk('', 'span', [], String(saldoTicketsEstado));
  ticketSaldoHud.dataset.ticketSaldo = '';
  moedaHud.appendChild(moedaSaldoHud);
  moedaHud.appendChild(ticketSaldoHud);

  const screenMain = mk('screen-main', 'div', ['screen']);
  const btnGotoRanking = mk('btn-goto-ranking', 'button');
  const btnGotoModes = mk('btn-goto-modes', 'button');
  const btnGotoConfig = mk('btn-goto-config', 'button');
  const btnGotoLoja = mk('btn-goto-loja', 'button');
  const btnGotoConta = mk('btn-goto-conta', 'button');
  const btnGotoAmigos = mk('btn-goto-amigos', 'button');
  const btnMissoes = mk('btn-missoes', 'button');
  const btnReplays = mk('btn-replays', 'button', ['hidden']);
  screenMain.appendChild(btnGotoRanking);
  screenMain.appendChild(btnGotoModes);
  screenMain.appendChild(btnGotoConfig);
  screenMain.appendChild(btnGotoLoja);
  screenMain.appendChild(btnGotoConta);
  screenMain.appendChild(btnGotoAmigos);
  screenMain.appendChild(btnMissoes);
  screenMain.appendChild(btnReplays);

  const screenConta = mk('screen-conta', 'div', ['screen', 'hidden']);
  const contaPerfil = mk('conta-bloco-perfil', 'div');
  contaPerfil.appendChild(mk('conta-perfil-nome', 'strong', [], 'Tony'));
  contaPerfil.appendChild(mk('conta-perfil-id', 'span', [], '@tony'));
  contaPerfil.appendChild(mk('stat-pontuacao', 'span', [], '999'));
  contaPerfil.appendChild(mk('stat-moedas', 'span', [], '100'));
  contaPerfil.appendChild(mk('stat-online', 'span', [], '12'));
  contaPerfil.appendChild(mk('stat-missoes', 'span', [], '5'));
  const btnBackConta = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackConta.addEventListener('click', () => mostrarTela('screen-main'));
  screenConta.appendChild(contaPerfil);
  screenConta.appendChild(btnBackConta);

  const screenAmigos = mk('screen-amigos', 'div', ['screen', 'hidden']);
  const amigosLista = mk('amigos-lista', 'div');
  const renderAmigosMock = (abaAm) => {
    amigosLista.children = [];
    if (abaAm === 'recebidos') {
      const c = mk('', 'div', ['amigo-card']);
      c.appendChild(mk('', 'span', ['item-nome'], 'Pedro'));
      c.appendChild(mk('', 'span', ['item-sub'], '@pedro_pvp'));
      amigosLista.appendChild(c);
    } else if (abaAm === 'amigos') {
      const c = mk('', 'div', ['amigo-card']);
      c.appendChild(mk('', 'span', ['item-nome'], 'Lucas'));
      c.appendChild(mk('', 'span', ['item-sub'], '@lucas'));
      amigosLista.appendChild(c);
    }
  };
  renderAmigosMock('amigos');
  const amigosAbasWrap = mk('', 'div');
  ['amigos', 'recebidos', 'enviados'].forEach((ab) => {
    const bt = mk('', 'button', ['amigos-aba'], ab.toUpperCase());
    bt.dataset.amigosAba = ab;
    bt.addEventListener('click', () => renderAmigosMock(ab));
    amigosAbasWrap.appendChild(bt);
  });
  const btnBackAmigos = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackAmigos.addEventListener('click', () => mostrarTela('screen-main'));
  screenAmigos.appendChild(amigosAbasWrap);
  screenAmigos.appendChild(amigosLista);
  screenAmigos.appendChild(btnBackAmigos);

  const screenRanking = mk('screen-ranking', 'div', ['screen', 'hidden']);
  const rankingMinha = mk('ranking-minha-pontuacao', 'strong', [], '42');
  const rankingPodio = mk('ranking-podio', 'div');
  const rankingMsg = mk('ranking-msg', 'p', ['hidden']);
  const rankingLista = mk('ranking-lista', 'div');
  const btnBackRanking = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackRanking.addEventListener('click', () => mostrarTela('screen-main'));
  for (let i = 1; i <= 50; i++) {
    const row = mk('', 'div', i === 1 ? ['ranking-linha', 'eu'] : ['ranking-linha']);
    row.appendChild(mk('', 'span', ['ranking-pos'], `#${i}`));
    row.appendChild(mk('', 'span', ['item-nome'], `Jogador${i}`));
    row.appendChild(mk('', 'span', ['item-sub'], `@jog_${i}`));
    row.appendChild(mk('', 'div', ['ranking-pts'], `${1000 - i} pts`));
    rankingLista.appendChild(row);
  }
  screenRanking.appendChild(rankingMinha);
  screenRanking.appendChild(rankingPodio);
  screenRanking.appendChild(rankingMsg);
  screenRanking.appendChild(rankingLista);
  screenRanking.appendChild(btnBackRanking);

  const screenModes = mk('screen-modes', 'div', ['screen', 'hidden']);
  const btnModeBot = mk('btn-mode-bot', 'button');
  const btnModeOnline = mk('btn-mode-online', 'button');
  const onlineBloqDica = mk('online-bloqueio-dica', 'p', ['hidden']);
  const btnBackModes = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackModes.addEventListener('click', () => mostrarTela('screen-main'));
  screenModes.appendChild(btnModeBot);
  screenModes.appendChild(btnModeOnline);
  screenModes.appendChild(onlineBloqDica);
  screenModes.appendChild(btnBackModes);

  const screenOnlineLobby = mk('screen-online-lobby', 'div', ['screen', 'hidden']);
  const lobbyTicketSaldo = mk('', 'strong', [], String(saldoTicketsEstado));
  lobbyTicketSaldo.dataset.ticketSaldo = '';
  const lobbyMoedaSaldo = mk('', 'strong', [], String(saldoMoedasEstado));
  lobbyMoedaSaldo.dataset.moedaSaldo = '';
  const btnComprarTicket = mk('btn-comprar-ticket', 'button', [], 'COMPRAR 1 TICKET');
  btnComprarTicket.addEventListener('click', () => {
    if (saldoMoedasEstado < 10) return;
    saldoMoedasEstado -= 10;
    saldoTicketsEstado += 1;
    moedaSaldoHud.textContent = String(saldoMoedasEstado);
    ticketSaldoHud.textContent = String(saldoTicketsEstado);
    lobbyMoedaSaldo.textContent = String(saldoMoedasEstado);
    lobbyTicketSaldo.textContent = String(saldoTicketsEstado);
  });
  const btnBackOnline = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackOnline.addEventListener('click', () => mostrarTela('screen-modes'));
  screenOnlineLobby.appendChild(lobbyTicketSaldo);
  screenOnlineLobby.appendChild(lobbyMoedaSaldo);
  screenOnlineLobby.appendChild(btnComprarTicket);
  screenOnlineLobby.appendChild(btnBackOnline);

  const screenBotDiff = mk('screen-bot-difficulty', 'div', ['screen', 'hidden']);
  ['fácil', 'médio', 'difícil', 'impossível', 'humano'].forEach((d) => {
    const deg = mk('', 'div', ['bot-degrau', d === 'fácil' ? 'comprado' : (d === 'médio' ? 'proximo' : (d === 'humano' ? 'extra' : 'bloqueado-cego'))]);
    deg.dataset.botDegrau = d;
    const b = mk('', 'button', ['btn-bot-choose'], d.toUpperCase());
    b.dataset.diff = d;
    if (d !== 'fácil' && d !== 'humano') b.disabled = true;
    const meta = mk('', 'div', ['bot-degrau-meta']);
    meta.dataset.botMeta = d;
    if (d === 'fácil') {
      meta.textContent = '✔️ Gratuito · Derrotado';
    } else if (d === 'médio') {
      const btnAlugarBot = mk('', 'button', ['bot-degrau-btn-acao', 'alugar'], 'Alugar 24h (30 🪙)');
      btnAlugarBot.addEventListener('click', () => {
        if (saldoMoedasEstado < 30) return;
        saldoMoedasEstado -= 30;
        deg.classList.remove('proximo');
        deg.classList.add('alugado');
        b.disabled = false;
        meta.textContent = '⏳ Restam 24h 00m';
      });
      meta.appendChild(btnAlugarBot);
    }
    deg.appendChild(b);
    deg.appendChild(meta);
    screenBotDiff.appendChild(deg);
  });
  const btnBackBot = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackBot.addEventListener('click', () => mostrarTela('screen-modes'));
  screenBotDiff.appendChild(btnBackBot);

  /* Loja simulada completa */
  const screenLoja = mk('screen-loja', 'div', ['screen', 'hidden']);
  const lojaAbas = mk('loja-abas', 'div');
  const lojaPaineis = mk('loja-paineis', 'div');
  const paineisLoja = {};
  ['personagem', 'espada', 'escudo'].forEach((cat, idx) => {
    const abaBtn = mk('', 'button', ['loja-aba', ...(idx === 0 ? ['on'] : [])], cat.toUpperCase());
    abaBtn.dataset.lojaAba = cat;
    abaBtn.addEventListener('click', () => {
      Object.keys(paineisLoja).forEach((k) => paineisLoja[k].classList.toggle('hidden', k !== cat));
    });
    lojaAbas.appendChild(abaBtn);
    const painel = mk('loja-painel-' + cat, 'div', ['loja-painel', ...(idx === 0 ? [] : ['hidden'])]);
    paineisLoja[cat] = painel;
    lojaPaineis.appendChild(painel);
  });

  function criarCardLoja(cat, id, nome, tag, estadoInicial) {
    const card = mk('', 'button', ['loja-item'], '');
    card.dataset.lojaCat = cat;
    card.dataset.lojaId = id;
    const spNome = mk('', 'span', ['skin-nome'], nome);
    const spTag = mk('', 'span', ['skin-tag'], tag);
    const spEst = mk('', 'span', ['loja-estado'], estadoInicial === 'equipado' ? '✔️ EQUIPADO' : (estadoInicial === 'bloqueado' ? '40' : 'EQUIPAR'));
    if (estadoInicial === 'equipado') card.classList.add('sel');
    if (estadoInicial === 'bloqueado') card.classList.add('bloqueado');
    card.appendChild(spNome);
    card.appendChild(spTag);
    card.appendChild(spEst);

    if (estadoInicial === 'bloqueado') {
      const btnAlugarItem = mk('', 'button', ['loja-btn-alugar'], '⏳ Alugar 24h · 6 🪙');
      btnAlugarItem.addEventListener('click', () => {
        if (saldoMoedasEstado < 6) return;
        saldoMoedasEstado -= 6;
        card.classList.remove('bloqueado', 'confirmar');
        card.classList.add('alugado', 'sel');
        spEst.textContent = '✔️ EQUIPADO (⏳ 24h 00m)';
      });
      card.appendChild(btnAlugarItem);
    }

    card.addEventListener('click', () => {
      if (card.classList.contains('bloqueado')) {
        if (!card.classList.contains('confirmar')) {
          card.classList.add('confirmar');
          spEst.textContent = 'CONFIRMAR COMPRA';
          return;
        }
        if (saldoMoedasEstado < 40) return;
        saldoMoedasEstado -= 40;
        card.classList.remove('bloqueado', 'confirmar');
      }
      paineisLoja[cat].querySelectorAll('.loja-item').forEach((outro) => {
        outro.classList.remove('sel');
        const oe = outro.querySelector('.loja-estado, .loja-status, .skin-preco');
        if (oe && !outro.classList.contains('bloqueado')) oe.textContent = 'EQUIPAR';
      });
      card.classList.add('sel');
      spEst.textContent = '✔️ EQUIPADO';
    });

    paineisLoja[cat].appendChild(card);
    return card;
  }

  criarCardLoja('personagem', 'guerreiro', 'Guerreiro de Armadura', 'Aço polido', 'equipado');
  criarCardLoja('personagem', 'mago', 'Mago Sombrio', 'Vestes pesadas', 'liberado');
  criarCardLoja('personagem', 'cyber', 'Robô Cibernético', 'Liga escura', 'bloqueado');
  const cardSkinPersonalizada = criarCardLoja('personagem', 'custom_azul', 'Minecraft Azul', 'Personagem especial', 'liberado');
  cardSkinPersonalizada.dataset.operadorInjetado = '1';
  criarCardLoja('espada', 'guerreiro', 'Espada do Guerreiro', 'Aço polido', 'equipado');
  criarCardLoja('espada', 'cyber', 'Espada do Robô Cibernético', 'Lâmina energética', 'liberado');
  criarCardLoja('espada', 'solar', 'Lâmina Solar', 'Luz do amanhecer', 'liberado');
  const cardEspadaOp = criarCardLoja('espada', 'custom_esp', 'Espada Especial Op', 'Exclusiva de operador', 'liberado');
  cardEspadaOp.dataset.operadorInjetado = '1';
  criarCardLoja('escudo', 'guerreiro', 'Escudo do Guerreiro', 'Aço resistente', 'equipado');
  criarCardLoja('escudo', 'cristal', 'Escudo de Cristal', 'Transparente como gelo', 'liberado');
  const cardEscudoMago = criarCardLoja('escudo', 'mago', 'Escudo do Mago Sombrio', 'Placas violetas', 'bloqueado');
  const cardEscudoOp = criarCardLoja('escudo', 'custom_esc', 'Escudo Especial Op', 'Exclusiva de operador', 'liberado');
  cardEscudoOp.dataset.operadorInjetado = '1';

  const btnBackLoja = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackLoja.addEventListener('click', () => mostrarTela('screen-main'));
  screenLoja.appendChild(lojaAbas);
  screenLoja.appendChild(lojaPaineis);
  screenLoja.appendChild(btnBackLoja);

  /* Painel Missões simulado */
  const painelMissoes = mk('painel-missoes', 'div', ['painel-missoes', 'hidden']);
  const btnFecharMissoes = mk('btn-fechar-missoes', 'button', [], '✕');
  btnFecharMissoes.addEventListener('click', () => painelMissoes.classList.add('hidden'));
  const missoesBloqueioCard = mk('missoes-bloqueio-card', 'div', ['hidden']);
  const missoesStreakTxt = mk('missoes-streak-txt', 'span', [], '🔥 Sequência atual: 2');
  const missoesResetTxt = mk('missoes-reset-txt', 'span', [], '⏱️ Reset diário em 20h 00m');
  const missoesLista = mk('missoes-lista', 'div');
  const missaoCardPronta = mk('', 'div', ['missao-card', 'pronta']);
  missaoCardPronta.appendChild(mk('', 'div', ['missao-titulo'], 'Caçador de Bots (Fácil)'));
  missaoCardPronta.appendChild(mk('', 'div', ['missao-desc'], 'Vença 1 partida no Bot Fácil.'));
  missaoCardPronta.appendChild(mk('', 'span', ['missao-prog'], '1/1'));
  missaoCardPronta.appendChild(mk('', 'div', ['missao-recompensa'], '+15 LâminaCoins'));
  const btnResgatarMissao = mk('', 'button', ['btn-resgatar-missao', 'disponivel'], 'RESGATAR');
  btnResgatarMissao.addEventListener('click', () => {
    btnResgatarMissao.classList.remove('disponivel');
    btnResgatarMissao.disabled = true;
    btnResgatarMissao.textContent = '✔️ RESGATADA';
  });
  missaoCardPronta.appendChild(btnResgatarMissao);
  missoesLista.appendChild(missaoCardPronta);
  const missaoCardJaResgatada = mk('', 'div', ['missao-card', 'resgatada']);
  missaoCardJaResgatada.appendChild(mk('', 'div', ['missao-titulo'], 'Aquecimento na Arena'));
  missaoCardJaResgatada.appendChild(mk('', 'div', ['missao-desc'], 'Vença 3 partidas.'));
  missaoCardJaResgatada.appendChild(mk('', 'span', ['missao-prog'], '3/3'));
  missaoCardJaResgatada.appendChild(mk('', 'div', ['missao-recompensa'], '+15 LâminaCoins'));
  const btnResgatada = mk('', 'button', ['btn-resgatar-missao'], '✔️ RESGATADA');
  btnResgatada.disabled = true;
  missaoCardJaResgatada.appendChild(btnResgatada);
  missoesLista.appendChild(missaoCardJaResgatada);
  painelMissoes.appendChild(btnFecharMissoes);
  painelMissoes.appendChild(missoesBloqueioCard);
  painelMissoes.appendChild(missoesStreakTxt);
  painelMissoes.appendChild(missoesResetTxt);
  painelMissoes.appendChild(missoesLista);

  const screenConfig = mk('screen-config', 'div', ['screen', 'hidden']);
  const cfgAbas = mk('cfg-abas', 'div');
  const cfgCorpo = mk('cfg-corpo', 'div');
  const painelVideo = mk('painel-video', 'div', ['painel']);
  const painelAudio = mk('painel-audio', 'div', ['painel', 'hidden']);
  const painelJogo = mk('painel-jogo', 'div', ['painel', 'hidden']);

  const linhaSangue = mk('', 'div', ['linha']);
  linhaSangue.appendChild(mk('', 'div', ['rot'], 'Sangue e ragdoll'));
  const ctlSangue = mk('', 'div', ['ctl']);
  const btnSangue = mk('', 'button', sangueTravado ? ['on-off', 'travado'] : ['on-off', 'sim'], sangueTravado ? '🔒 TRAVADO (<16)' : 'LIGADO');
  if (sangueTravado) btnSangue.disabled = true;
  btnSangue.addEventListener('click', () => {
    if (btnSangue.disabled) return;
    const ligado = btnSangue.classList.contains('sim');
    btnSangue.classList.toggle('sim', !ligado);
    btnSangue.classList.toggle('nao', ligado);
    btnSangue.textContent = ligado ? 'DESLIGADO' : 'LIGADO';
  });
  ctlSangue.appendChild(btnSangue);
  linhaSangue.appendChild(ctlSangue);
  painelVideo.appendChild(linhaSangue);

  const linhaClima = mk('', 'div', ['linha']);
  linhaClima.appendChild(mk('', 'div', ['rot'], 'Clima'));
  const ctlClima = mk('', 'div', ['ctl']);
  const selClima = mk('', 'select');
  selClima.options = [
    { value: 'auto', textContent: 'Sorteado' },
    { value: '4', textContent: 'Noite estrelada' }
  ];
  selClima.value = 'auto';
  selClima.selectedIndex = 0;
  ctlClima.appendChild(selClima);
  linhaClima.appendChild(ctlClima);
  painelVideo.appendChild(linhaClima);

  const linhaPredef = mk('', 'div', ['linha']);
  linhaPredef.appendChild(mk('', 'div', ['rot'], 'Predefinição'));
  const ctlPredef = mk('', 'div', ['ctl']);
  const selPredef = mk('', 'select');
  selPredef.options = [
    { value: 'auto', textContent: 'Automática' },
    { value: 'baixa', textContent: 'Baixa' },
    { value: 'ultra', textContent: 'Ultra' }
  ];
  selPredef.value = 'auto';
  selPredef.selectedIndex = 0;
  ctlPredef.appendChild(selPredef);
  linhaPredef.appendChild(ctlPredef);
  painelVideo.appendChild(linhaPredef);

  const linhaResolucao = mk('', 'div', ['linha']);
  linhaResolucao.appendChild(mk('', 'div', ['rot'], 'Resolução da imagem'));
  const ctlRes = mk('', 'div', ['ctl']);
  const rngRes = mk('', 'input');
  rngRes.min = '40';
  rngRes.max = '100';
  rngRes.value = '88';
  const valRes = mk('', 'span', ['val'], '88%');
  rngRes.addEventListener('input', () => { valRes.textContent = rngRes.value + '%'; });
  ctlRes.appendChild(rngRes);
  ctlRes.appendChild(valRes);
  linhaResolucao.appendChild(ctlRes);
  painelVideo.appendChild(linhaResolucao);

  const linhaSombras = mk('', 'div', ['linha']);
  linhaSombras.appendChild(mk('', 'div', ['rot'], 'Sombras'));
  const ctlSombras = mk('', 'div', ['ctl']);
  const selSombras = mk('', 'select');
  selSombras.options = [
    { value: 'nenhuma', textContent: 'Nenhuma' },
    { value: 'simples', textContent: 'Simples' },
    { value: 'suave', textContent: 'Suaves' }
  ];
  selSombras.value = 'suave';
  selSombras.selectedIndex = 2;
  ctlSombras.appendChild(selSombras);
  linhaSombras.appendChild(ctlSombras);
  painelVideo.appendChild(linhaSombras);

  const linhaFps = mk('', 'div', ['linha']);
  linhaFps.appendChild(mk('', 'div', ['rot'], 'Limite de FPS'));
  const ctlFps = mk('', 'div', ['ctl']);
  const selFps = mk('', 'select');
  selFps.options = [
    { value: '60', textContent: '60 fps' },
    { value: '0', textContent: 'Sem limite' }
  ];
  selFps.value = '60';
  selFps.selectedIndex = 0;
  ctlFps.appendChild(selFps);
  linhaFps.appendChild(ctlFps);
  painelVideo.appendChild(linhaFps);

  const linhaGore = mk('', 'div', ['linha']);
  linhaGore.appendChild(mk('', 'div', ['rot'], 'Gore (membros decepados)'));
  const ctlGore = mk('', 'div', ['ctl']);
  const btnGore = mk('', 'button', ['on-off', 'sim'], 'LIGADO');
  btnGore.addEventListener('click', () => {
    const ligado = btnGore.classList.contains('sim');
    btnGore.classList.toggle('sim', !ligado);
    btnGore.classList.toggle('nao', ligado);
    btnGore.textContent = ligado ? 'DESLIGADO' : 'LIGADO';
  });
  ctlGore.appendChild(btnGore);
  linhaGore.appendChild(ctlGore);
  painelVideo.appendChild(linhaGore);

  const linhaMudo = mk('', 'div', ['linha']);
  linhaMudo.appendChild(mk('', 'div', ['rot'], 'Mudo'));
  const ctlMudo = mk('', 'div', ['ctl']);
  const btnMudo = mk('', 'button', ['on-off', 'nao'], 'DESLIGADO');
  btnMudo.addEventListener('click', () => {
    const ligado = btnMudo.classList.contains('sim');
    btnMudo.classList.toggle('sim', !ligado);
    btnMudo.classList.toggle('nao', ligado);
    btnMudo.textContent = ligado ? 'DESLIGADO' : 'LIGADO';
  });
  ctlMudo.appendChild(btnMudo);
  linhaMudo.appendChild(ctlMudo);
  painelAudio.appendChild(linhaMudo);

  const linhaVol = mk('', 'div', ['linha']);
  linhaVol.appendChild(mk('', 'div', ['rot'], 'Volume geral'));
  const ctlVol = mk('', 'div', ['ctl']);
  const rngVol = mk('', 'input');
  rngVol.min = '0';
  rngVol.max = '100';
  rngVol.value = '90';
  const valVol = mk('', 'span', ['val'], '90%');
  rngVol.addEventListener('input', () => { valVol.textContent = rngVol.value + '%'; });
  ctlVol.appendChild(rngVol);
  ctlVol.appendChild(valVol);
  linhaVol.appendChild(ctlVol);
  painelAudio.appendChild(linhaVol);

  const linhaTestarSom = mk('', 'div', ['linha']);
  linhaTestarSom.appendChild(mk('', 'div', ['rot'], 'Testar som'));
  const ctlTestar = mk('', 'div', ['ctl']);
  let somTestado = false;
  const btnTestarSom = mk('', 'button', [], 'TOCAR');
  btnTestarSom.addEventListener('click', () => { somTestado = true; });
  ctlTestar.appendChild(btnTestarSom);
  linhaTestarSom.appendChild(ctlTestar);
  painelAudio.appendChild(linhaTestarSom);

  cfgCorpo.appendChild(painelVideo);
  cfgCorpo.appendChild(painelAudio);
  cfgCorpo.appendChild(painelJogo);

  const linhaGrav = mk('', 'div', ['linha']);
  linhaGrav.appendChild(mk('', 'div', ['rot'], 'Gravação de Partidas Locais'));
  const ctlGrav = mk('', 'div', ['ctl']);
  const btnGrav = mk('', 'button', Array.isArray(replaysIniciais) ? ['on-off', 'sim'] : ['on-off', 'nao'], Array.isArray(replaysIniciais) ? 'LIGADO' : 'DESLIGADO');
  if (Array.isArray(replaysIniciais)) btnReplays.classList.remove('hidden');
  btnGrav.addEventListener('click', () => {
    const ligado = btnGrav.classList.contains('sim');
    btnGrav.classList.toggle('sim', !ligado);
    btnGrav.classList.toggle('nao', ligado);
    btnGrav.textContent = ligado ? 'DESLIGADO' : 'LIGADO';
    btnReplays.classList.toggle('hidden', ligado);
  });
  ctlGrav.appendChild(btnGrav);
  linhaGrav.appendChild(ctlGrav);
  painelJogo.appendChild(linhaGrav);

  if (ehOperador) {
    const linhaOp = mk('', 'div', ['linha']);
    linhaOp.appendChild(mk('', 'div', ['rot'], 'Selo de operador ✔️ no nome'));
    const ctlOp = mk('', 'div', ['ctl']);
    const btnOp = mk('', 'button', ['on-off', 'sim'], 'LIGADO');
    ctlOp.appendChild(btnOp);
    linhaOp.appendChild(ctlOp);
    painelJogo.appendChild(linhaOp);
  }

  const painelReplays = mk('painel-replays', 'div', ['painel-missoes', 'hidden']);
  const btnFecharReplays = mk('btn-fechar-replays', 'button', [], 'X');
  btnFecharReplays.addEventListener('click', () => painelReplays.classList.add('hidden'));
  const replaysEspacoPill = mk('replays-espaco-pill', 'span', [], '💾 48 KB');
  const replaysLista = mk('replays-lista', 'div');
  const listaRep = Array.isArray(replaysIniciais) ? replaysIniciais : [];
  listaRep.forEach((rp) => {
    const c = mk('', 'div', ['replay-card']);
    c.appendChild(mk('', 'div', ['replay-card-titulo'], rp.titulo));
    c.appendChild(mk('', 'div', ['replay-card-meta'], rp.meta));
    replaysLista.appendChild(c);
  });
  painelReplays.appendChild(btnFecharReplays);
  painelReplays.appendChild(replaysEspacoPill);
  painelReplays.appendChild(replaysLista);
  btnReplays.addEventListener('click', () => painelReplays.classList.remove('hidden'));

  const tabVideo = mk('', 'button', ['tab', 'on'], 'Gráficos');
  tabVideo.dataset.aba = 'video';
  tabVideo.addEventListener('click', () => {
    painelVideo.classList.remove('hidden');
    painelAudio.classList.add('hidden');
    painelJogo.classList.add('hidden');
  });
  const tabAudio = mk('', 'button', ['tab'], 'Áudio');
  tabAudio.dataset.aba = 'audio';
  tabAudio.addEventListener('click', () => {
    painelVideo.classList.add('hidden');
    painelAudio.classList.remove('hidden');
    painelJogo.classList.add('hidden');
  });
  const tabJogo = mk('', 'button', ['tab'], 'Jogo');
  tabJogo.dataset.aba = 'jogo';
  tabJogo.addEventListener('click', () => {
    painelVideo.classList.add('hidden');
    painelAudio.classList.add('hidden');
    painelJogo.classList.remove('hidden');
  });
  cfgAbas.appendChild(tabVideo);
  cfgAbas.appendChild(tabAudio);
  cfgAbas.appendChild(tabJogo);

  const btnBackConfig = mk('', 'button', ['btn-back'], 'VOLTAR');
  btnBackConfig.addEventListener('click', () => mostrarTela('screen-main'));
  screenConfig.appendChild(cfgAbas);
  screenConfig.appendChild(cfgCorpo);
  screenConfig.appendChild(btnBackConfig);

  telas.push(screenMain, screenRanking, screenModes, screenOnlineLobby, screenBotDiff, screenConfig, screenLoja, screenConta, screenAmigos);
  telas.forEach(registrar);
  registrar(moedaHud);
  registrar(painelMissoes);
  registrar(painelReplays);

  btnGotoRanking.addEventListener('click', () => mostrarTela('screen-ranking'));
  btnGotoModes.addEventListener('click', () => mostrarTela('screen-modes'));
  btnModeBot.addEventListener('click', () => mostrarTela('screen-bot-difficulty'));
  btnModeOnline.addEventListener('click', () => mostrarTela('screen-online-lobby'));
  btnGotoConfig.addEventListener('click', () => mostrarTela('screen-config'));
  btnGotoLoja.addEventListener('click', () => mostrarTela('screen-loja'));
  btnGotoConta.addEventListener('click', () => mostrarTela('screen-conta'));
  btnGotoAmigos.addEventListener('click', () => mostrarTela('screen-amigos'));
  btnMissoes.addEventListener('click', () => painelMissoes.classList.remove('hidden'));

  const documentRef = {
    getElementById: (id) => porId.get(id) || null,
    querySelector(sel) {
      if (sel === '.screen:not(.hidden) .btn-back') {
        const ativa = telas.find((t) => !t.classList.contains('hidden'));
        return ativa ? ativa.querySelector('.btn-back') : null;
      }
      const mTab = sel.match(/^#cfg-abas \.tab\[data-aba="([^"]+)"\]$/);
      if (mTab) {
        return cfgAbas.children.find((b) => b.dataset.aba === mTab[1]) || null;
      }
      const mLojaTab = sel.match(/^#loja-abas \.loja-aba\[data-loja-aba="([^"]+)"\]$/);
      if (mLojaTab) {
        return lojaAbas.children.find((b) => b.dataset.lojaAba === mLojaTab[1]) || null;
      }
      const mAmTab = sel.match(/^\.amigos-aba\[data-amigos-aba="([^"]+)"\]$/);
      if (mAmTab) {
        return amigosAbasWrap.children.find((b) => b.dataset.amigosAba === mAmTab[1]) || null;
      }
      if (sel === '#moeda-hud [data-moeda-saldo]') return moedaSaldoHud;
      if (sel === '#moeda-hud [data-ticket-saldo]') return ticketSaldoHud;
      if (sel === '#screen-online-lobby [data-moeda-saldo]') return lobbyMoedaSaldo;
      if (sel === '#screen-online-lobby [data-ticket-saldo]') return lobbyTicketSaldo;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '#ranking-podio .podio-card') return rankingPodio.querySelectorAll('.podio-card');
      if (sel === '#ranking-lista .ranking-linha') return rankingLista.querySelectorAll('.ranking-linha');
      if (sel === '#loja-paineis .loja-item') return lojaPaineis.querySelectorAll('.loja-item');
      return [];
    }
  };

  return {
    documentRef,
    cliques,
    btnSangue,
    btnGore,
    btnMudo,
    paineisLoja,
    selClima,
    rngVol,
    screenMain,
    cardSkinPersonalizada,
    cardEspadaOp,
    cardEscudoOp,
    cardEscudoMago,
    selPredef,
    rngRes,
    selSombras,
    selFps,
    btnResgatarMissao,
    btnGrav,
    getSomTestado: () => somTestado,
    getSaldos: () => ({ moedas: saldoMoedasEstado, tickets: saldoTicketsEstado })
  };
}

async function carregarModulos({ sangueTravado = false, ehOperador = false, replaysIniciais = null } = {}) {
  const dom = criarDomSimulado({ sangueTravado, ehOperador, replaysIniciais });
  const ctxHost = {
    console, Date, Math, Number, String, Array, Object, JSON, Promise, setTimeout, clearTimeout
  };
  ctxHost.window = ctxHost;
  ctxHost.globalThis = ctxHost;
  vm.createContext(ctxHost);
  vm.runInContext(await readFile(join(raizFrontend, 'scripts/ia-acoes-ui.js'), 'utf8'), ctxHost);

  const ctxChat = {
    console, Date, Math, Number, String, Array, Object, JSON, Promise, setTimeout, clearTimeout, RegExp
  };
  ctxChat.window = ctxChat;
  ctxChat.globalThis = ctxChat;
  vm.createContext(ctxChat);
  vm.runInContext(await readFile(join(raizFrontend, 'chat/services/acoes-interface.js'), 'utf8'), ctxChat);

  return { PvpIaAcoesUi: ctxHost.PvpIaAcoesUi, PvpIaAcoesChat: ctxChat.PvpIaAcoesChat, dom };
}

function criarBridgeSimulada({ habilitada, permissoes = {}, PvpIaAcoesUi, documentRef }) {
  const logs = [];
  const estadoTravas = [];
  let permsAtual = { ...permissoes };

  const bridge = {
    async enviarComando(tipo, payload, onProgresso) {
      if (tipo === 'pvp_ia_obter_estado') {
        return { ok: true, habilitada, permissoes: { ...permsAtual }, autenticado: true, emPartida: false };
      }
      if (tipo === 'pvp_ia_travar') {
        estadoTravas.push(!!payload.ativo);
        return { ok: true };
      }
      if (tipo === 'pvp_ia_salvar_permissao') {
        if (payload.sempre) permsAtual[payload.escopo] = true;
        logs.push({ escopo: payload.escopo, decisao: payload.sempre ? 'permitido_sempre' : 'permitido_unico', acao: payload.acao });
        return { ok: true, permissoes: { ...permsAtual } };
      }
      if (tipo === 'pvp_ia_registrar_log') {
        logs.push({ escopo: payload.escopo, decisao: payload.decisao, acao: payload.acao });
        return { ok: true };
      }
      if (tipo === 'pvp_ia_executar_passo') {
        const resPasso = await PvpIaAcoesUi.executarPasso(payload.passo, {
          documentRef,
          onProgresso,
          delayPassoMs: 0,
          delayScrollMs: 0,
          timeoutEsperaMs: 500
        });
        // Simula exatamente o algoritmo de structured clone usado por window.postMessage
        return structuredClone(resPasso);
      }
      return { ok: false, erro: 'Comando desconhecido' };
    }
  };

  return { bridge, logs, estadoTravas, getPerms: () => permsAtual };
}

test('chave mestre desligada bloqueia cliques e orienta onde ativar nas Configurações', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const sim = criarBridgeSimulada({ habilitada: false, PvpIaAcoesUi, documentRef: dom.documentRef });

  const plano = PvpIaAcoesChat.analisarPedidoAcaoUi('me fale o top 50 do ranking global e a dificuldade dos bots');
  assert.ok(plano);

  let pediuPermissao = false;
  const res = await PvpIaAcoesChat.executarPlanoAcoes(plano, {
    bridge: sim.bridge,
    solicitarPermissao: async () => { pediuPermissao = true; return { permitido: true }; }
  });

  assert.equal(res.ok, false);
  assert.equal(res.chaveDesligada, true);
  assert.equal(pediuPermissao, false);
  assert.equal(dom.cliques.length, 0);
  assert.match(res.textoResposta, /Permitir que a IA interaja com minha conta/);
  assert.match(res.textoResposta, /Configurações → Jogo/);
});

test('permissões são estritamente granulares entre subabas e menus', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const sim = criarBridgeSimulada({
    habilitada: true,
    permissoes: { config_menu: true, config_audio: true, config_controles: false, config_video: false, rankings: false },
    PvpIaAcoesUi,
    documentRef: dom.documentRef
  });

  const plano = PvpIaAcoesChat.analisarPedidoAcaoUi('desative o sangue e ative o mudo');
  assert.ok(plano);
  const pedidos = [];

  const res = await PvpIaAcoesChat.executarPlanoAcoes(plano, {
    bridge: sim.bridge,
    solicitarPermissao: async (info) => {
      pedidos.push(info);
      // Permite config_video só desta vez (sem salvar), mas não foi perguntado para config_audio/config_menu que já tinham
      return { permitido: true, naoPerguntarNovamente: false };
    }
  });

  assert.equal(res.ok, true);
  // config_audio já estava liberada, config_menu também, então SÓ pediu permissão para config_video!
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0].escopo, 'config_video');
  assert.match(pedidos[0].alteracao, /Sangue e ragdoll/);
  assert.equal(dom.btnSangue.textContent, 'DESLIGADO');
  assert.equal(dom.btnMudo.textContent, 'LIGADO');
  // Garantir que config_video e config_controles continuam false (granularidade estrita)
  assert.equal(sim.getPerms().config_video, false);
  assert.equal(sim.getPerms().config_controles, false);
  assert.deepEqual(sim.estadoTravas[0], true);
  assert.deepEqual(sim.estadoTravas[sim.estadoTravas.length - 1], false);
});

test('executa fluxo composto real de Top 50 do Ranking + dificuldades dos bots respeitando travamento', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const sim = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi, documentRef: dom.documentRef });

  const plano = PvpIaAcoesChat.analisarPedidoAcaoUi('me fale o top 50 do ranking global e a dificuldade dos bots');
  assert.equal(plano.acoes.length, 2);

  const escoposSolicitados = [];
  const progressos = [];

  const res = await PvpIaAcoesChat.executarPlanoAcoes(plano, {
    bridge: sim.bridge,
    onProgresso: (txt) => progressos.push(txt),
    solicitarPermissao: async (info) => {
      escoposSolicitados.push(info.escopo);
      return { permitido: true, naoPerguntarNovamente: info.escopo === 'rankings' };
    }
  });

  assert.equal(res.ok, true);
  assert.deepEqual(escoposSolicitados, ['rankings', 'modos_bot']);
  assert.equal(sim.getPerms().rankings, true);
  assert.equal(sim.getPerms().modos_bot, undefined); // não marcou "Não perguntar novamente" em modos_bot
  assert.ok(dom.cliques.includes('btn-goto-ranking'));
  assert.ok(dom.cliques.includes('btn-goto-modes'));
  assert.ok(dom.cliques.includes('btn-mode-bot'));
  assert.equal(dom.screenMain.classList.contains('hidden'), false, 'Deve retornar ao menu principal ao finalizar');
  assert.match(res.textoResposta, /Jogador50/);
  assert.match(res.textoResposta, /HUMANO/);
  assert.ok(progressos.some((p) => /Top 50/i.test(p)));
  assert.equal(sim.logs.length, 2);
  assert.equal(sim.estadoTravas[0], true);
  assert.equal(sim.estadoTravas[sim.estadoTravas.length - 1], false);
});

test('respeita trava de idade (<16 anos) na interface ao tentar ativar sangue e destrava em caso de negação', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos({ sangueTravado: true });
  const sim = criarBridgeSimulada({
    habilitada: true,
    permissoes: { config_menu: true, config_video: true },
    PvpIaAcoesUi,
    documentRef: dom.documentRef
  });

  const planoSangue = PvpIaAcoesChat.analisarPedidoAcaoUi('ative o sangue e ragdoll');
  const resTravado = await PvpIaAcoesChat.executarPlanoAcoes(planoSangue, { bridge: sim.bridge });
  assert.equal(resTravado.ok, true);
  assert.match(resTravado.textoResposta, /bloqueada na interface/i);
  assert.equal(dom.btnSangue.textContent, '🔒 TRAVADO (<16)');

  // Negação em rankings destrava normalmente e registra log negado
  const planoRank = PvpIaAcoesChat.analisarPedidoAcaoUi('abra o ranking global');
  const resNegado = await PvpIaAcoesChat.executarPlanoAcoes(planoRank, {
    bridge: sim.bridge,
    solicitarPermissao: async () => ({ permitido: false, naoPerguntarNovamente: false })
  });
  assert.match(resNegado.textoResposta, /permissão foi negada/i);
  assert.equal(sim.logs[sim.logs.length - 1].decisao, 'negado');
  assert.equal(sim.estadoTravas[sim.estadoTravas.length - 1], false);
});

test('perguntas conceituais normais NÃO disparam ações na interface', async () => {
  const { PvpIaAcoesChat } = await carregarModulos();
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('como funciona o ranking?'), null);
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('o que é LâminaCoin?'), null);
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('como mudo o volume do jogo?'), null);
});

test('reconhece consulta de capacidade ("vc pode interagir com minha conta?") conforme estado real e passa na moderação', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const ctxMod = { console, Date, Math, Number, String, Array, Object, JSON, RegExp, Set };
  ctxMod.window = ctxMod;
  ctxMod.globalThis = ctxMod;
  vm.createContext(ctxMod);
  vm.runInContext(await readFile(join(raizFrontend, 'chat/engine/filtro-respeito.js'), 'utf8'), ctxMod);

  const plano1 = PvpIaAcoesChat.analisarPedidoAcaoUi('vc pode interagir com minha conta?');
  assert.ok(plano1);
  assert.equal(plano1.tipo, 'consultar_capacidade_ui');

  const plano2 = PvpIaAcoesChat.analisarPedidoAcaoUi('o que voce pode fazer na minha conta?');
  assert.ok(plano2);
  assert.equal(plano2.tipo, 'consultar_capacidade_ui');

  // Caso 1: chave mestre ativada
  const simAtivo = criarBridgeSimulada({
    habilitada: true,
    permissoes: { rankings: true },
    PvpIaAcoesUi,
    documentRef: dom.documentRef
  });
  const resAtivo = await PvpIaAcoesChat.executarPlanoAcoes(plano1, { bridge: simAtivo.bridge });
  assert.equal(resAtivo.ok, true);
  assert.equal(resAtivo.consultaCapacidade, true);
  assert.equal(resAtivo.habilitada, true);
  assert.equal(dom.cliques.length, 0);
  assert.equal(simAtivo.estadoTravas.length, 0);
  assert.match(resAtivo.textoResposta, /ATIVADA/);
  assert.match(resAtivo.textoResposta, /Menu: Rankings/);

  const checkSaidaAtivo = ctxMod.PvpModeracao.moderarSaida(resAtivo.textoResposta, { registrarLog: false });
  assert.equal(checkSaidaAtivo.permitido, true);

  // Caso 2: chave mestre desativada
  const simDesligado = criarBridgeSimulada({
    habilitada: false,
    PvpIaAcoesUi,
    documentRef: dom.documentRef
  });
  const resDesligado = await PvpIaAcoesChat.executarPlanoAcoes(plano1, { bridge: simDesligado.bridge });
  assert.equal(resDesligado.ok, true);
  assert.equal(resDesligado.consultaCapacidade, true);
  assert.equal(resDesligado.chaveDesligada, true);
  assert.equal(resDesligado.habilitada, false);
  assert.match(resDesligado.textoResposta, /desativada/i);
  assert.match(resDesligado.textoResposta, /Configurações → Jogo/);

  const checkSaidaDesligado = ctxMod.PvpModeracao.moderarSaida(resDesligado.textoResposta, { registrarLog: false });
  assert.equal(checkSaidaDesligado.permitido, true);
});

test('reconhece verbos casuais PT-BR como "tira o sangue"', async () => {
  const { PvpIaAcoesChat } = await carregarModulos();
  const plano = PvpIaAcoesChat.analisarPedidoAcaoUi('tira o sangue');
  assert.ok(plano);
  assert.equal(plano.tipo, 'executar_ui');
  assert.equal(plano.acoes.length, 1);
  assert.equal(plano.acoes[0].kind, 'config_alterar');
  assert.equal(plano.acoes[0].rotulo, 'Sangue e ragdoll');
  assert.equal(plano.acoes[0].valorDesejado, false);
});

test('entende linguagem educada complexa para trocar personagem, equipar/comprar na Loja, missões, bots, tickets e configs', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const ctxMod = { console, Date, Math, Number, String, Array, Object, JSON, RegExp, Set };
  ctxMod.window = ctxMod;
  ctxMod.globalThis = ctxMod;
  vm.createContext(ctxMod);
  vm.runInContext(await readFile(join(raizFrontend, 'chat/engine/filtro-respeito.js'), 'utf8'), ctxMod);

  const sim = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi, documentRef: dom.documentRef });
  const permTudo = async () => ({ permitido: true, naoPerguntarNovamente: true });

  // 1. Frase exata reportada pelo usuário (equipar personagem especial visível no DOM)
  const planoPers = PvpIaAcoesChat.analisarPedidoAcaoUi('Então por favor Troque o meu personagem para o personagem de Minecraft Azul');
  assert.ok(planoPers);
  assert.equal(planoPers.tipo, 'executar_ui');
  assert.equal(planoPers.acoes[0].kind, 'loja_item');
  assert.equal(planoPers.acoes[0].aba, 'personagem');
  assert.equal(planoPers.acoes[0].modoAcao, 'equipar');
  const resPers = await PvpIaAcoesChat.executarPlanoAcoes(planoPers, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resPers.ok, true);
  assert.equal(dom.cardSkinPersonalizada.classList.contains('sel'), true);
  assert.match(resPers.textoResposta, /Minecraft Azul/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resPers.textoResposta, { registrarLog: false }).permitido, true);

  // 2. Frase composta educada equipando Lâmina Solar e Escudo de Cristal (granularidade por subaba!)
  const planoEquip = PvpIaAcoesChat.analisarPedidoAcaoUi('Você poderia equipar a Lâmina Solar e o Escudo de Cristal pra mim?');
  assert.ok(planoEquip);
  assert.equal(planoEquip.acoes.length, 2);
  assert.equal(planoEquip.acoes[0].escopo, 'loja_espada');
  assert.equal(planoEquip.acoes[1].escopo, 'loja_escudo');
  const escoposPedidos = [];
  const resEquip = await PvpIaAcoesChat.executarPlanoAcoes(planoEquip, {
    bridge: sim.bridge,
    solicitarPermissao: async (info) => {
      escoposPedidos.push(info.escopo);
      return { permitido: true, naoPerguntarNovamente: true };
    }
  });
  assert.equal(resEquip.ok, true);
  assert.deepEqual(escoposPedidos, ['loja_espada', 'loja_escudo']);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resEquip.textoResposta, { registrarLog: false }).permitido, true);

  // 3. Compra em 2 cliques pela interface na Loja
  const planoCompra = PvpIaAcoesChat.analisarPedidoAcaoUi('Por favor compra o Escudo do Mago Sombrio pra mim');
  assert.ok(planoCompra);
  assert.equal(planoCompra.acoes[0].modoAcao, 'comprar');
  const resCompra = await PvpIaAcoesChat.executarPlanoAcoes(planoCompra, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resCompra.ok, true);
  assert.equal(dom.cardEscudoMago.classList.contains('bloqueado'), false);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resCompra.textoResposta, { registrarLog: false }).permitido, true);

  // 4. Missões (ler e resgatar)
  const planoMissoes = PvpIaAcoesChat.analisarPedidoAcaoUi('Dá uma olhada e resgate minhas missões prontas por favor');
  assert.ok(planoMissoes);
  assert.equal(planoMissoes.acoes[0].kind, 'missoes_resgatar');
  const resMissoes = await PvpIaAcoesChat.executarPlanoAcoes(planoMissoes, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resMissoes.ok, true);
  assert.equal(dom.btnResgatarMissao.disabled, true);
  assert.match(resMissoes.textoResposta, /Caçador de Bots/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resMissoes.textoResposta, { registrarLog: false }).permitido, true);

  // 5. Aluguel 24h de Bot na escada
  const planoBotAlug = PvpIaAcoesChat.analisarPedidoAcaoUi('Por favor aluga o bot médio por 24h pra mim');
  assert.ok(planoBotAlug);
  assert.equal(planoBotAlug.acoes[0].kind, 'bot_escada');
  assert.equal(planoBotAlug.acoes[0].dificuldade, 'médio');
  const resBotAlug = await PvpIaAcoesChat.executarPlanoAcoes(planoBotAlug, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resBotAlug.ok, true);
  assert.match(resBotAlug.textoResposta, /Alugado por 24h/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resBotAlug.textoResposta, { registrarLog: false }).permitido, true);

  // 6. Compra de Tickets Online
  const planoTk = PvpIaAcoesChat.analisarPedidoAcaoUi('Quero comprar 2 tickets online pra mim');
  assert.ok(planoTk);
  assert.equal(planoTk.acoes[0].kind, 'comprar_ticket');
  assert.equal(planoTk.acoes[0].quantidade, 2);
  const resTk = await PvpIaAcoesChat.executarPlanoAcoes(planoTk, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resTk.ok, true);
  assert.equal(dom.getSaldos().tickets, 3);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resTk.textoResposta, { registrarLog: false }).permitido, true);

  // 7. Configurações compostas (Clima + Volume no máximo + Testar som)
  const planoCfg = PvpIaAcoesChat.analisarPedidoAcaoUi('Por favor muda o clima para noite estrelada, coloca o volume geral no máximo e testa o som');
  assert.ok(planoCfg);
  const resCfg = await PvpIaAcoesChat.executarPlanoAcoes(planoCfg, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(resCfg.ok, true);
  assert.equal(dom.selClima.value, '4');
  assert.equal(dom.rngVol.value, '100');
  assert.equal(dom.getSaldos().moedas, 10);
  assert.equal(dom.getSomTestado(), true);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(resCfg.textoResposta, { registrarLog: false }).permitido, true);
});

test('RedeNeuralSuporte treinada classifica corretamente os novos tópicos do jogo sem regredir os antigos', async () => {
  const ctx = { console, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Float32Array };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of ['chat/data/base-conhecimento.js', 'chat/data/dataset-treino.js', 'chat/engine/rede-neural.js']) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctx);
  }

  const prever = (q) => vm.runInContext(`redeNeural.prever(${JSON.stringify(q)})`, ctx);
  assert.equal(prever('como funciona o bot humano?').intent, 'bot_humano');
  assert.equal(prever('onde fica o botao denunciar?').intent, 'sistema_denuncia');
  assert.equal(prever('como liberar o modo pvp online e alugar bots?').intent, 'progressao_alugueis');
  assert.equal(prever('quais sao os 10 modelos de missoes dinamicas?').intent, 'missoes_dinamicas');
  assert.equal(prever('como funciona a permissao granular da ia na interface?').intent, 'ia_acoes_interface');
});

test('cobre todas as 7 falhas reportadas pelo usuário: otimização, auditoria loja, kit operador, contagem/top1 tabela, bots/missões desbloqueados e trava de reação', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const ctxMod = { console, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Float32Array };
  ctxMod.window = ctxMod;
  ctxMod.globalThis = ctxMod;
  vm.createContext(ctxMod);
  for (const rel of [
    'chat/data/base-conhecimento.js',
    'chat/data/dataset-treino.js',
    'chat/engine/filtro-respeito.js',
    'chat/engine/calculadora.js',
    'chat/engine/rede-neural.js',
    'chat/engine/memoria-contexto.js',
    'chat/engine/motor-decisao.js'
  ]) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctxMod);
  }

  const sim = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi, documentRef: dom.documentRef });
  const permTudo = async () => ({ permitido: true, naoPerguntarNovamente: true });

  // 1. "otimize meu jogo no maximo"
  const pOpt = PvpIaAcoesChat.analisarPedidoAcaoUi('otimize meu jogo no maximo');
  assert.ok(pOpt);
  assert.equal(pOpt.acoes[0].kind, 'config_otimizar');
  const rOpt = await PvpIaAcoesChat.executarPlanoAcoes(pOpt, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rOpt.ok, true);
  assert.equal(dom.selPredef.value, 'baixa');
  assert.equal(dom.rngRes.value, '40');
  assert.equal(dom.selSombras.value, 'nenhuma');
  assert.equal(dom.selFps.value, '0');
  assert.match(rOpt.textoResposta, /Otimização Gráfica Aplicada/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rOpt.textoResposta, { registrarLog: false }).permitido, true);

  // 2. "eu tenho todos os itens da loja?"
  const pAud = PvpIaAcoesChat.analisarPedidoAcaoUi('eu tenho todos os itens da loja?');
  assert.ok(pAud);
  assert.equal(pAud.acoes[0].kind, 'loja_auditoria');
  const rAud = await PvpIaAcoesChat.executarPlanoAcoes(pAud, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rAud.ok, true);
  assert.match(rAud.textoResposta, /Auditoria Completa da Loja/);
  assert.match(rAud.textoResposta, /Ainda não/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rAud.textoResposta, { registrarLog: false }).permitido, true);

  // 3. "Coloque meu kit completo de operador Na loja"
  const pKit = PvpIaAcoesChat.analisarPedidoAcaoUi('Coloque meu kit completo de operador Na loja');
  assert.ok(pKit);
  assert.equal(pKit.acoes.length, 3);
  const rKit = await PvpIaAcoesChat.executarPlanoAcoes(pKit, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rKit.ok, true);
  assert.equal(dom.cardSkinPersonalizada.classList.contains('sel'), true);
  assert.equal(dom.cardEspadaOp.classList.contains('sel'), true);
  assert.equal(dom.cardEscudoOp.classList.contains('sel'), true);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rKit.textoResposta, { registrarLog: false }).permitido, true);

  // 4. "Quantas pessoas tem na tabela?"
  const pTabCount = PvpIaAcoesChat.analisarPedidoAcaoUi('Quantas pessoas tem na tabela?');
  assert.ok(pTabCount);
  assert.equal(pTabCount.acoes[0].kind, 'ranking');
  assert.equal(pTabCount.acoes[0].subConsulta, 'contagem');
  const rTabCount = await PvpIaAcoesChat.executarPlanoAcoes(pTabCount, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rTabCount.ok, true);
  assert.match(rTabCount.textoResposta, /Atualmente há \*\*50\*\*/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rTabCount.textoResposta, { registrarLog: false }).permitido, true);

  // 5. "Pode me falar quantos bots eu já desbloqueei ?"
  const pBotsDesb = PvpIaAcoesChat.analisarPedidoAcaoUi('Pode me falar quantos bots eu já desbloqueei ?');
  assert.ok(pBotsDesb);
  assert.equal(pBotsDesb.acoes[0].kind, 'bots');
  assert.equal(pBotsDesb.acoes[0].subConsulta, 'desbloqueados');
  const rBotsDesb = await PvpIaAcoesChat.executarPlanoAcoes(pBotsDesb, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rBotsDesb.ok, true);
  assert.match(rBotsDesb.textoResposta, /1 de 4/);
  assert.match(rBotsDesb.textoResposta, /Já derrotados na escada:\*\* \*\*1 de 4/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rBotsDesb.textoResposta, { registrarLog: false }).permitido, true);

  // 6. "Quantas missões eu já desbloqueei?" (somente leitura, sem clicar desbloquear!)
  const pMisCont = PvpIaAcoesChat.analisarPedidoAcaoUi('Quantas missões eu já desbloqueei?');
  assert.ok(pMisCont);
  assert.equal(pMisCont.acoes[0].kind, 'missoes_ler');
  assert.equal(pMisCont.acoes[0].subConsulta, 'contagem');
  const rMisCont = await PvpIaAcoesChat.executarPlanoAcoes(pMisCont, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rMisCont.ok, true);
  assert.match(rMisCont.textoResposta, /Missões listadas na sua tela:\*\* \*\*2/);
  assert.match(rMisCont.textoResposta, /Concluídas:\*\* \*\*2/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rMisCont.textoResposta, { registrarLog: false }).permitido, true);

  // 7. "Eu sou o top um da tabela?" + verificação de que verificarReacaoCurta NÃO dispara mais falso positivo
  const pTop1 = PvpIaAcoesChat.analisarPedidoAcaoUi('Eu sou o top um da tabela?');
  assert.ok(pTop1);
  assert.equal(pTop1.acoes[0].kind, 'ranking');
  assert.equal(pTop1.acoes[0].subConsulta, 'sou_top1');
  const rTop1 = await PvpIaAcoesChat.executarPlanoAcoes(pTop1, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rTop1.ok, true);
  assert.match(rTop1.textoResposta, /\*\*Sim!\*\*/);
  assert.match(rTop1.textoResposta, /Top 1/);
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rTop1.textoResposta, { registrarLog: false }).permitido, true);

  const resFallbackChat = vm.runInContext('responderMensagem("Eu sou o top um da tabela?")', ctxMod);
  assert.notEqual(resFallbackChat.intentId, 'reacao_positiva');
});

test('executa combinação maluca sem repetir conjunto, cenários amplos, fallback neural UI e novos tópicos treinados', async () => {
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos();
  const ctxMod = { console, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Float32Array };
  ctxMod.window = ctxMod;
  ctxMod.globalThis = ctxMod;
  vm.createContext(ctxMod);
  for (const rel of [
    'chat/data/base-conhecimento.js',
    'chat/data/dataset-treino.js',
    'chat/engine/filtro-respeito.js',
    'chat/engine/rede-neural.js'
  ]) {
    vm.runInContext(await readFile(join(raizFrontend, rel), 'utf8'), ctxMod);
  }

  const sim = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi, documentRef: dom.documentRef });
  const permTudo = async () => ({ permitido: true, naoPerguntarNovamente: true });

  // 1. Frase exata da captura: "agr faça uma cobinação maluca misturando um pouco de cada personagem na loja"
  const pCombo = PvpIaAcoesChat.analisarPedidoAcaoUi('agr faça uma cobinação maluca misturando um pouco de cada personagem na loja');
  assert.ok(pCombo);
  assert.equal(pCombo.acoes.length, 3);
  assert.equal(pCombo.acoes[0].modoAcao, 'equipar_aleatorio');
  const rCombo = await PvpIaAcoesChat.executarPlanoAcoes(pCombo, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rCombo.ok, true);
  const equipIds = ['personagem', 'espada', 'escudo'].map((cat) => {
    const sel = dom.paineisLoja[cat].querySelectorAll('.loja-item').find((c) => c.classList.contains('sel'));
    return sel ? sel.dataset.lojaId : null;
  });
  assert.equal(new Set(equipIds).size, 3, 'Combinação maluca deve escolher 3 conjuntos distintos quando disponíveis');
  assert.equal(ctxMod.PvpModeracao.moderarSaida(rCombo.textoResposta, { registrarLog: false }).permitido, true);

  // 2. Prontidão Online + Pódio + Alugar próximo bot + Modo Família + Silenciar + Pedidos de Amizade + Resumo Geral
  for (const frase of [
    'estou pronto pro online?',
    'me mostra o podio do ranking',
    'aluga o proximo bot por 24h',
    'ativa o modo familia pra mim',
    'deixa o jogo silencioso',
    'tenho pedidos de amizade pendentes?',
    'qual missao ta mais perto de terminar?',
    'o que eu consigo comprar na loja agora?',
    'faz um resumo geral da minha conta'
  ]) {
    const plano = PvpIaAcoesChat.analisarPedidoAcaoUi(frase);
    assert.ok(plano, `Deveria gerar plano para: ${frase}`);
    const res = await PvpIaAcoesChat.executarPlanoAcoes(plano, { bridge: sim.bridge, solicitarPermissao: permTudo });
    assert.equal(res.ok, true, `Falhou execução para: ${frase}`);
    assert.equal(ctxMod.PvpModeracao.moderarSaida(res.textoResposta, { registrarLog: false }).permitido, true);
  }
  assert.equal(dom.btnSangue.textContent, 'DESLIGADO');
  assert.equal(dom.btnGore.textContent, 'DESLIGADO');
  assert.equal(dom.btnMudo.textContent, 'LIGADO');

  // 3. Fallback RedeNeuralAcoesUi funciona em frase criativa e mantém ZERO falso positivo em FAQ
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('como funciona a missao mistura louca?'), null);
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('como ganhar laminacoins rapido?'), null);
  assert.equal(PvpIaAcoesChat.analisarPedidoAcaoUi('o que e laminacoin?'), null);

  // 4. RedeNeuralSuporte treinada classifica os novos tópicos + variações
  const prever = (q) => vm.runInContext(`redeNeural.prever(${JSON.stringify(q)})`, ctxMod);
  assert.equal(prever('como funciona a combinacao livre misturando itens na loja?').intent, 'combinacao_mistura_louca');
  assert.equal(prever('meu jogo esta travando como deixar mais leve e tirar lag?').intent, 'otimizacao_desempenho');
  assert.equal(prever('dicas para ganhar partidas usando espada e escudo?').intent, 'dicas_combate_estrategia');
  assert.equal(prever('como ganhar laminacoins e tickets rapido?').intent, 'farm_moedas_tickets');
});

test('corrige cenários reais das capturas na UI: conta completa, modo oline, menu de missões, operador e repleys', async () => {
  const replaysMock = [
    { titulo: '🏆 Vitória · Tony vs Bot Difícil', meta: '17/12 22:10 · Bot difícil · 00:34 · 24 KB' },
    { titulo: '🏆 Vitória · Tony vs @lucas', meta: '17/12 22:18 · Online · 00:41 · 24 KB' }
  ];
  const { PvpIaAcoesUi, PvpIaAcoesChat, dom } = await carregarModulos({ ehOperador: false, replaysIniciais: replaysMock });
  const sim = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi, documentRef: dom.documentRef });
  const permTudo = async () => ({ permitido: true, naoPerguntarNovamente: true });

  // 1. "pode me falar tudo que tem na minha conta?"
  const pTudo = PvpIaAcoesChat.analisarPedidoAcaoUi('pode me falar tudo que tem na minha conta?');
  assert.ok(pTudo && pTudo.tipo === 'executar_ui');
  const rTudo = await PvpIaAcoesChat.executarPlanoAcoes(pTudo, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rTudo.ok, true);
  assert.match(rTudo.textoResposta, /Tony/);
  assert.match(rTudo.textoResposta, /Auditoria Completa da Loja/);
  assert.match(rTudo.textoResposta, /Replays Locais/);

  // 2. "eu ja liberei op modo oline?"
  const pOnline = PvpIaAcoesChat.analisarPedidoAcaoUi('eu ja liberei op modo oline?');
  assert.ok(pOnline && pOnline.tipo === 'executar_ui');
  const rOnline = await PvpIaAcoesChat.executarPlanoAcoes(pOnline, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rOnline.ok, true);
  assert.match(rOnline.textoResposta, /Diagnóstico para Jogar Online/);

  // 3. "eu ja liberei o menu de missões?" (NÃO deve tentar comprar; deve reportar status)
  const pMis = PvpIaAcoesChat.analisarPedidoAcaoUi('eu ja liberei o menu de missões?');
  assert.ok(pMis && pMis.acoes[0].kind === 'missoes_ler');
  assert.equal(pMis.acoes[0].subConsulta, 'status_desbloqueio');
  const rMis = await PvpIaAcoesChat.executarPlanoAcoes(pMis, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rMis.ok, true);
  assert.match(rMis.textoResposta, /desbloqueado|liberado/i);

  // 4. "eu sou operador?" (false e true)
  const pOp = PvpIaAcoesChat.analisarPedidoAcaoUi('eu sou operador?');
  assert.ok(pOp && pOp.acoes[0].kind === 'operador_status');
  const rOpNao = await PvpIaAcoesChat.executarPlanoAcoes(pOp, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rOpNao.ok, true);
  assert.match(rOpNao.textoResposta, /não/i);

  const modOp = await carregarModulos({ ehOperador: true, replaysIniciais: [] });
  const simOp = criarBridgeSimulada({ habilitada: true, PvpIaAcoesUi: modOp.PvpIaAcoesUi, documentRef: modOp.dom.documentRef });
  const rOpSim = await modOp.PvpIaAcoesChat.executarPlanoAcoes(pOp, { bridge: simOp.bridge, solicitarPermissao: permTudo });
  assert.equal(rOpSim.ok, true);
  assert.match(rOpSim.textoResposta, /Operador/);

  // 5. "quantos repleys eu tenho?" + desligar/ligar gravação local
  const pRep = PvpIaAcoesChat.analisarPedidoAcaoUi('quantos repleys eu tenho?');
  assert.ok(pRep && pRep.acoes[0].kind === 'replays_ler');
  const rRep = await PvpIaAcoesChat.executarPlanoAcoes(pRep, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rRep.ok, true);
  assert.match(rRep.textoResposta, /2/);

  const pDesligarGrav = PvpIaAcoesChat.analisarPedidoAcaoUi('desative a gravacao de partidas locais');
  assert.ok(pDesligarGrav);
  const rDesl = await PvpIaAcoesChat.executarPlanoAcoes(pDesligarGrav, { bridge: sim.bridge, solicitarPermissao: permTudo });
  assert.equal(rDesl.ok, true);
  assert.equal(dom.btnGrav.textContent, 'DESLIGADO');
});
