/**
 * @file scripts/ui-config.js
 * @description Construção dinâmica do painel de configurações (Gráficos, Controles, Áudio, Jogo),
 * texto dinâmico de ajuda, resgate de códigos, navegação entre menus e sincronização de cadastro
 * e aparência com a API / banco de dados (PvpAPI).
 * Depende de: scripts/config.js, scripts/resgate.js, scripts/audio.js, scripts/canvas-layout.js,
 *             scripts/clima.js, scripts/efeitos.js, scripts/estado.js, scripts/rede.js,
 *             scripts/loop.js, scripts/controles.js
 */

const ABAS = [['video', 'Gráficos'], ['controles', 'Controles'], ['audio', 'Áudio'], ['jogo', 'Jogo']];
const sincronizadores = [];

const OPC = [
    /* ---------- Gráficos ---------- */
    { a: 'video', t: 'sec', r: 'Desempenho' },
    {
        a: 'video', t: 'sel', r: 'Predefinição', g: () => C.video.preset,
        o: [['auto', 'Automática'], ['ultra', 'Ultra'], ['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa'], ['custom', 'Personalizada']],
        s: v => {
            C.video.preset = v;
            if (v === 'auto') { nivelAuto = 'alta'; aplicarPreset('alta'); ajusteT = 0; }
            else if (PRESETS[v]) aplicarPreset(v);
            sincronizarUI();
        }
    },
    { a: 'video', t: 'txt', r: 'Na predefinição automática o jogo mede o desempenho e ajusta os efeitos sozinho.' },
    {
        a: 'video', t: 'range', r: 'Resolução da imagem', min: 40, max: 100, p: 5, f: v => v + '%',
        g: () => Math.round(C.video.resolucao * 100),
        s: v => { C.video.resolucao = v / 100; marcarPersonalizado(); redimensionar(); }
    },
    {
        a: 'video', t: 'sel', r: 'Limite de FPS', g: () => String(C.video.fps),
        o: [['30', '30 fps'], ['45', '45 fps'], ['60', '60 fps'], ['90', '90 fps'], ['120', '120 fps'], ['0', 'Sem limite']],
        s: v => { C.video.fps = parseInt(v); }
    },
    {
        a: 'video', t: 'liga', r: 'Mostrar contador de FPS', g: () => C.video.mostrarFps,
        s: v => { C.video.mostrarFps = v; $('fps').classList.toggle('hidden', !v); }
    },

    { a: 'video', t: 'sec', r: 'Cenário' },
    {
        a: 'video', t: 'sel', r: 'Clima', g: () => String(C.video.clima),
        o: [['auto', 'Sorteado'], ['0', 'Manhã clara'], ['1', 'Pôr do sol'], ['2', 'Céu nublado'], ['3', 'Tempestade'],
            ['4', 'Noite estrelada'], ['5', 'Névoa da manhã'], ['6', 'Chuva fina']],
        s: v => { C.video.clima = v; sortearClima(); }
    },
    {
        a: 'video', t: 'liga', r: 'Chuva e tempestade', g: () => C.video.chuva,
        s: v => { C.video.chuva = v; marcarPersonalizado(); gerarGotas(); if (!v) ambienteParar(); }
    },
    { a: 'video', t: 'liga', r: 'Névoa',         g: () => C.video.nevoa,    s: v => { C.video.nevoa = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Nuvens',        g: () => C.video.nuvens,   s: v => { C.video.nuvens = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Raios de luz',  g: () => C.video.raiosLuz, s: v => { C.video.raiosLuz = v; marcarPersonalizado(); } },

    { a: 'video', t: 'sec', r: 'Efeitos' },
    {
        a: 'video', t: 'sel', r: 'Sombras', g: () => C.video.sombras,
        o: [['nenhuma', 'Nenhuma'], ['simples', 'Simples'], ['suave', 'Suaves']],
        s: v => { C.video.sombras = v; marcarPersonalizado(); }
    },
    {
        a: 'video', t: 'sel', r: 'Partículas', g: () => String(C.video.particulas),
        o: [['0', 'Desligadas'], ['0.5', 'Poucas'], ['1', 'Normais'], ['1.5', 'Muitas']],
        s: v => { C.video.particulas = parseFloat(v); marcarPersonalizado(); gerarGotas(); gerarAmbientes(); }
    },
    { a: 'video', t: 'liga', r: 'Brilho (bloom)',        g: () => C.video.bloom,       s: v => { C.video.bloom = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Granulação de filme',   g: () => C.video.grao,        s: v => { C.video.grao = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Vinheta',               g: () => C.video.vinheta,     s: v => { C.video.vinheta = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Rastro da lâmina',      g: () => C.video.rastro,      s: v => { C.video.rastro = v; marcarPersonalizado(); } },
    { a: 'video', t: 'liga', r: 'Tremor de tela',        g: () => C.video.tremor,      s: v => { C.video.tremor = v; if (!v) shake = 0; } },
    { a: 'video', t: 'liga', r: 'Números de dano',       g: () => C.video.numerosDano, s: v => { C.video.numerosDano = v; } },
    { a: 'video', t: 'liga', r: 'Sangue e ragdoll',      g: () => C.video.sangue !== false, s: v => { C.video.sangue = v; } },
    { a: 'video', t: 'liga', r: 'Gore (membros decepados)', g: () => C.video.gore !== false, s: v => { C.video.gore = v; } },
    {
        a: 'video', t: 'liga', r: 'Suavizar imagem', g: () => C.video.suavizar,
        s: v => { C.video.suavizar = v; marcarPersonalizado(); aplicarSuavizacao(); }
    },

    /* ---------- Controles ---------- */
    { a: 'controles', t: 'sec', r: 'Entrada' },
    {
        a: 'controles', t: 'sel', r: 'Tipo de controle', g: () => C.modoControle,
        o: [['auto', 'Detectar sozinho'], ['toque', 'Toque na tela'], ['teclado', 'Teclado e mouse']],
        s: v => {
            C.modoControle = v; aplicarLayout(); atualizarAjuda();
            if (telaAtual === 'game') $('mobile-controls').classList.toggle('hidden', !usarToque());
        }
    },

    { a: 'controles', t: 'sec', r: 'Teclado' },
    { a: 'controles', t: 'tecla', r: 'Andar para a esquerda', k: 'left' },
    { a: 'controles', t: 'tecla', r: 'Andar para a direita',  k: 'right' },
    { a: 'controles', t: 'tecla', r: 'Pular',                  k: 'jump' },
    { a: 'controles', t: 'tecla', r: 'Trocar espada / escudo', k: 'swap' },
    { a: 'controles', t: 'tecla', r: 'Atacar',                 k: 'atacar' },
    { a: 'controles', t: 'liga',  r: 'Atacar com clique do mouse', g: () => C.mouseAtaque, s: v => { C.mouseAtaque = v; } },

    { a: 'controles', m: 1, t: 'sec', r: 'Botões na tela' },
    {
        a: 'controles', m: 1, t: 'range', r: 'Tamanho dos botões', min: 90, max: 220, p: 10, f: v => v + 'px',
        g: () => C.toque.tamanho, s: v => { C.toque.tamanho = v; aplicarEstiloBotoes(); }
    },
    {
        a: 'controles', m: 1, t: 'range', r: 'Opacidade dos botões', min: 10, max: 100, p: 5, f: v => v + '%',
        g: () => Math.round(C.toque.opacidade * 100), s: v => { C.toque.opacidade = v / 100; aplicarEstiloBotoes(); }
    },
    {
        a: 'controles', m: 1, t: 'liga', r: 'Botão de ataque na tela', g: () => C.toque.botaoAtaque,
        s: v => { C.toque.botaoAtaque = v; aplicarEstiloBotoes(); }
    },
    { a: 'controles', m: 1, t: 'liga', r: 'Tocar na arena para atacar', g: () => C.toque.toqueAtaca, s: v => { C.toque.toqueAtaca = v; } },
    { a: 'controles', m: 1, t: 'liga', r: 'Vibrar ao acertar', g: () => C.toque.vibrar, s: v => { C.toque.vibrar = v; if (v) vibrar(25); } },
    { a: 'controles', m: 1, t: 'acao', r: 'Arrastar e soltar os botões', b: 'ARRASTAR', s: entrarEdicao },
    { a: 'controles', m: 1, t: 'acao', r: 'Voltar ao layout padrão', b: 'RESTAURAR', s: restaurarPosicoes },

    /* ---------- Áudio ---------- */
    { a: 'audio', t: 'sec', r: 'Volume' },
    { a: 'audio', t: 'liga',  r: 'Mudo',         g: () => C.audio.mudo, s: v => { C.audio.mudo = v; aplicarVolumes(); } },
    { a: 'audio', t: 'range', r: 'Volume geral', min: 0, max: 100, p: 5, f: v => v + '%', g: () => Math.round(C.audio.master * 100),   s: v => { C.audio.master = v / 100; aplicarVolumes(); } },
    { a: 'audio', t: 'range', r: 'Efeitos',      min: 0, max: 100, p: 5, f: v => v + '%', g: () => Math.round(C.audio.sfx * 100),      s: v => { C.audio.sfx = v / 100; aplicarVolumes(); } },
    { a: 'audio', t: 'range', r: 'Som ambiente', min: 0, max: 100, p: 5, f: v => v + '%', g: () => Math.round(C.audio.ambiente * 100), s: v => { C.audio.ambiente = v / 100; aplicarVolumes(); } },
    { a: 'audio', t: 'acao',  r: 'Testar som',   b: 'TOCAR', s: () => { initAudio(); somAtaque(); setTimeout(somDano, 180); } },

    /* ---------- Jogo ---------- */
    { a: 'jogo', t: 'sec', r: 'Perfil' },
    {
        a: 'jogo', t: 'acao', r: 'Mudar o nick', b: 'ALTERAR', s: () => {
            $('username-input').value = (C.nome || '').replace(/✔️/g, '').trim();
            showScreen('screen-name');
        }
    },
    { a: 'jogo', t: 'acao', r: 'Trocar de aparência', b: 'ESCOLHER', s: () => showScreen('screen-skins') },
    { a: 'jogo', op: 1, t: 'liga', r: 'Selo de operador ✔️ no nome', g: () => C.seloAtivo, s: v => { C.seloAtivo = v; atualizarNomes(); } },
    {
        a: 'jogo', t: 'sel', r: 'Dificuldade do robô', g: () => C.dificuldade,
        o: [['fácil', 'Fácil'], ['médio', 'Médio'], ['difícil', 'Difícil'], ['impossível', 'Impossível']],
        s: v => { C.dificuldade = v; }
    },

    { a: 'jogo', t: 'sec', r: 'Partida online' },
    {
        a: 'jogo', t: 'sel', r: 'Envios por segundo', g: () => String(C.rede.taxa),
        o: [['15', '15 (conexão fraca)'], ['20', '20'], ['30', '30 (recomendado)'], ['60', '60 (conexão ótima)']],
        s: v => { C.rede.taxa = parseInt(v); }
    },
    { a: 'jogo', t: 'liga', r: 'Suavizar movimento do rival', g: () => C.rede.interpolar, s: v => { C.rede.interpolar = v; } },
    { a: 'jogo', t: 'txt',  r: 'Menos envios por segundo gastam menos internet, mas o rival pode ficar menos preciso.' },

    { a: 'jogo', t: 'sec', r: 'Dados' },
    {
        a: 'jogo', t: 'acao', r: 'Apagar tudo e recomeçar', b: 'RESTAURAR', s: () => {
            try { localStorage.removeItem(CHAVE_SALVA); } catch (e) {}
            toast('Tudo restaurado. Recarregando...');
            setTimeout(() => location.reload(), 900);
        }
    }
];

function linhaCfg(painel, rotulo) {
    const d = document.createElement('div'); d.className = 'linha';
    const r = document.createElement('div'); r.className = 'rot'; r.textContent = rotulo;
    const c = document.createElement('div'); c.className = 'ctl';
    d.appendChild(r); d.appendChild(c); painel.appendChild(d);
    return c;
}

function trocarAba(id) {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.aba === id));
    document.querySelectorAll('.painel').forEach(p => p.classList.toggle('hidden', p.id !== 'painel-' + id));
    $('cfg-corpo').scrollTop = 0;
}

function sincronizarUI() { sincronizadores.forEach(f => f()); }

/* Opções dos botões virtuais só aparecem em telas sensíveis ao toque */
const ehCelular = (window.matchMedia && matchMedia('(any-pointer: coarse)').matches)
               || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const elsSoCelular = [], elsSoOperador = [];

function atualizarOperador() {
    const card = document.querySelector('.btn-skin[data-skin="' + SKIN_SO_ADM + '"]');
    if (card) card.classList.toggle('hidden', !C.operador);
    elsSoOperador.forEach(el => el.classList.toggle('hidden', !C.operador));
}

function construirConfig() {
    const abas = $('cfg-abas'), corpo = $('cfg-corpo');
    ABAS.forEach(([id, nome], i) => {
        const b = document.createElement('button');
        b.className = 'tab' + (i ? '' : ' on'); b.textContent = nome; b.dataset.aba = id;
        b.addEventListener('click', () => trocarAba(id));
        abas.appendChild(b);

        const p = document.createElement('div');
        p.className = 'painel' + (i ? ' hidden' : ''); p.id = 'painel-' + id;
        corpo.appendChild(p);
    });

    OPC.forEach(o => {
        const p = $('painel-' + o.a);
        if (!p) return;
        if (o.t === 'sec') { const h = document.createElement('div'); h.className = 'sec'; h.textContent = o.r; p.appendChild(h); if (o.m) elsSoCelular.push(h); return; }
        if (o.t === 'txt') { const h = document.createElement('div'); h.className = 'dica'; h.textContent = o.r; p.appendChild(h); return; }

        const c = linhaCfg(p, o.r);
        if (o.t === 'sel') {
            const s = document.createElement('select');
            o.o.forEach(([v, n]) => { const op = document.createElement('option'); op.value = v; op.textContent = n; s.appendChild(op); });
            s.addEventListener('change', () => { o.s(s.value); salvar(); sincronizarUI(); });
            c.appendChild(s);
            sincronizadores.push(() => { s.value = String(o.g()); });
        } else if (o.t === 'liga') {
            const b = document.createElement('button'); b.className = 'on-off';
            b.addEventListener('click', () => { o.s(!o.g()); salvar(); sincronizarUI(); });
            c.appendChild(b);
            sincronizadores.push(() => { const v = o.g(); b.textContent = v ? 'LIGADO' : 'DESLIGADO'; b.className = 'on-off ' + (v ? 'sim' : 'nao'); });
        } else if (o.t === 'range') {
            const i = document.createElement('input'); i.type = 'range';
            i.min = o.min; i.max = o.max; i.step = o.p || 1;
            const sp = document.createElement('span'); sp.className = 'val';
            i.addEventListener('input', () => { const v = parseFloat(i.value); o.s(v); sp.textContent = o.f ? o.f(v) : String(v); });
            i.addEventListener('change', () => { salvar(); sincronizarUI(); });
            c.appendChild(i); c.appendChild(sp);
            sincronizadores.push(() => { i.value = o.g(); sp.textContent = o.f ? o.f(o.g()) : String(o.g()); });
        } else if (o.t === 'tecla') {
            const b = document.createElement('button');
            b.addEventListener('click', () => { ligandoTecla = o.k; sincronizarUI(); });
            c.appendChild(b);
            sincronizadores.push(() => { b.textContent = ligandoTecla === o.k ? '[ ... ]' : nomeTecla(C.teclas[o.k]); });
        } else if (o.t === 'acao') {
            const b = document.createElement('button'); b.textContent = o.b;
            b.addEventListener('click', o.s);
            c.appendChild(b);
        }
        if (o.m) elsSoCelular.push(c.parentNode);
        if (o.op) elsSoOperador.push(c.parentNode);
    });

    elsSoCelular.forEach(el => el.classList.toggle('hidden', !ehCelular));
    atualizarOperador();
    sincronizarUI();
}

function atualizarAjuda() {
    const el = $('ajuda-texto');
    if (!el) return;
    const toque = usarToque();
    const linhas = toque ? [
        ['Andar', 'Botões ◀ e ▶ na parte de baixo da tela'],
        ['Pular', 'Botão ▲'],
        ['Atacar', 'Toque em qualquer parte da arena' + (C.toque.botaoAtaque ? ' ou no botão ⚔️' : '')],
        ['Trocar arma', 'Botão 🔄 alterna entre espada e escudo'],
        ['Ajustar', 'Em Configurações → Controles você muda tamanho, posição e opacidade dos botões']
    ] : [
        ['Andar', nomeTecla(C.teclas.left) + ' e ' + nomeTecla(C.teclas.right)],
        ['Pular', nomeTecla(C.teclas.jump)],
        ['Atacar', (C.mouseAtaque ? 'Clique do mouse ou ' : '') + nomeTecla(C.teclas.atacar)],
        ['Trocar arma', nomeTecla(C.teclas.swap)],
        ['Pausar', 'ESC']
    ];
    el.innerHTML = linhas.map(l => '<p><strong>' + l[0] + ':</strong> ' + l[1] + '</p>').join('');
}

/* ==================================================================
   NAVEGAÇÃO ENTRE TELAS E RESGATE DE CÓDIGO
   ================================================================== */
function voltarDoConfig() {
    if (voltandoParaPausa && emPartida) { voltandoParaPausa = false; showScreen('screen-pause'); }
    else { voltandoParaPausa = false; showScreen('screen-main'); }
}

$('btn-save-name').addEventListener('click', () => {
    const nick = $('username-input').value.trim().replace(/\u2714\uFE0F?/g, '').trim();
    C.nome = nick;
    if (nick) {
        salvar();
        atualizarNomes();
        if (typeof PvpAPI !== 'undefined' && PvpAPI.registrarUsuario) {
            PvpAPI.registrarUsuario({ nome: C.nome, skin: C.skin });
        }
        showScreen('screen-main');
    } else {
        toast("Escolha um nick para continuar.");
    }
});

let tentativasCod = 0, bloqueioCod = 0;
function msgCodigo(m) { $('codigo-msg').textContent = m; }

function resgatarCodigo() {
    const agora = Date.now();
    if (agora < bloqueioCod) {
        msgCodigo('Aguarde ' + Math.ceil((bloqueioCod - agora) / 1000) + 's para tentar de novo.');
        return;
    }
    let cod = normalizarCodigo($('codigo-input').value);
    const remover = /<OFF$/.test(cod);
    if (remover) cod = cod.replace(/<OFF$/, '');
    if (!cod) { msgCodigo('Digite um código.'); return; }

    const h = sha256('pvp|' + cod);
    const item = CODIGOS_RESGATE.find(x => x.hash === h);
    if (!item) {
        tentativasCod++;
        if (tentativasCod >= 5) {
            tentativasCod = 0;
            bloqueioCod = agora + 15000;
            msgCodigo('Muitas tentativas. Aguarde 15 segundos.');
        } else {
            msgCodigo('Código inválido.');
        }
        return;
    }

    tentativasCod = 0;
    let usados = (C.usados || '').split(',').filter(Boolean);
    if (remover) {
        if (!item.remover) { msgCodigo('Esse código não pode ser removido.'); return; }
        const ativo = item.ativo ? item.ativo() : usados.includes(item.id);
        if (!ativo) { msgCodigo('Esse código não está ativo.'); return; }
        item.remover(cod);
        usados = usados.filter(x => x !== item.id);
        C.usados = usados.join(',');
        salvar(); atualizarOperador(); atualizarNomes(); marcarSkin(); sincronizarUI();
        msgCodigo(item.msgOff || 'Código removido.');
        $('codigo-input').value = '';
        return;
    }

    if (item.id !== 'operador' && usados.includes(item.id)) {
        msgCodigo('Você já resgatou esse código.');
        return;
    }
    item.aplicar(cod);
    if (!usados.includes(item.id)) usados.push(item.id);
    C.usados = usados.join(',');
    salvar(); atualizarOperador(); atualizarNomes(); sincronizarUI();
    msgCodigo(item.msg);
    $('codigo-input').value = '';
}

$('btn-goto-codigo').addEventListener('click', () => { $('codigo-input').value = ''; msgCodigo(''); showScreen('screen-codigo'); });
$('btn-resgatar').addEventListener('click', resgatarCodigo);
$('codigo-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); resgatarCodigo(); } });
$('btn-codigo-voltar').addEventListener('click', () => showScreen('screen-main'));

$('btn-goto-modes').addEventListener('click', () => { initAudio(); showScreen('screen-modes'); });
$('btn-goto-skins').addEventListener('click', () => { marcarSkin(); showScreen('screen-skins'); });
$('btn-goto-config').addEventListener('click', () => { voltandoParaPausa = false; sincronizarUI(); showScreen('screen-config'); });
$('btn-goto-ajuda').addEventListener('click', () => { atualizarAjuda(); showScreen('screen-ajuda'); });
$('btn-mode-bot').addEventListener('click', () => showScreen('screen-bot-difficulty'));
$('btn-mode-online').addEventListener('click', () => showScreen('screen-online-lobby'));

$('btn-server-create').addEventListener('click', () => conectarServidorOnline(true));
$('btn-server-join').addEventListener('click', () => showScreen('screen-client-input'));
$('btn-connect-now').addEventListener('click', () => conectarServidorOnline(false));
$('btn-copiar-codigo').addEventListener('click', () => {
    const cod = $('host-room-code').textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(cod).then(() => toast('Código copiado: ' + cod), () => toast('Código: ' + cod));
    else toast('Código: ' + cod);
});
$('btn-error-bot').addEventListener('click', () => showScreen('screen-bot-difficulty'));
$('btn-error-online').addEventListener('click', () => showScreen('screen-online-lobby'));

document.querySelectorAll('.btn-back').forEach(b => b.addEventListener('click', () => {
    if (telaAtual === 'screen-config') voltarDoConfig();
    else showScreen('screen-main');
}));
document.querySelectorAll('.btn-cancel-online').forEach(b => b.addEventListener('click', cancelarOnline));

function marcarSkin() {
    document.querySelectorAll('.btn-skin').forEach(b => b.classList.toggle('sel', b.dataset.skin === C.skin));
}

document.querySelectorAll('.btn-skin').forEach(btn => {
    btn.addEventListener('click', () => {
        if (!skinLiberada(btn.dataset.skin)) {
            toast("🔒 Resgate o código de operador para usar essa aparência.");
            return;
        }
        C.skin = btn.dataset.skin;
        jogador.skin = C.skin;
        salvar();
        marcarSkin();
        if (C.nome && typeof PvpAPI !== 'undefined' && PvpAPI.registrarUsuario) {
            PvpAPI.registrarUsuario({ nome: C.nome, skin: C.skin });
        }
        toast("Aparência selecionada.");
        showScreen('screen-main');
    });
});

document.querySelectorAll('.btn-bot-choose').forEach(btn => {
    btn.addEventListener('click', () => {
        botDifficulty = btn.dataset.diff;
        C.dificuldade = botDifficulty;
        salvar();
        gameMode = "bot";
        isHost = true;
        encerrarConexao();
        jogador.skin = C.skin || "guerreiro";
        oponente.skin = botDifficulty === "fácil" ? "cyber" : (botDifficulty === "médio" ? "mago" : "guerreiro");
        atualizarNomes();
        $('name-p2').textContent = 'ROBÔ (' + botDifficulty.toUpperCase() + ')';
        startGame();
    });
});
