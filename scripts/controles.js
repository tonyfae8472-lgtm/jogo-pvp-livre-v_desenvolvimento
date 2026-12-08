/**
 * @file scripts/controles.js
 * @description Controles virtuais por toque (incluindo editor drag-and-drop de layout),
 * entrada de teclado/mouse (remapeamento e atalhos) e sistema de pausa.
 * Depende de: scripts/config.js, scripts/audio.js, scripts/estado.js, scripts/combate.js, scripts/rede.js, scripts/loop.js
 */

/* ==================================================================
   CONTROLES DE TOQUE E EDITOR DE LAYOUT
   ================================================================== */
const bLeft = $('btn-left'), bRight = $('btn-right'), bJump = $('btn-jump'),
      bSwap = $('btn-swap'), bAtk   = $('btn-atacar');
const botoesToque = [bLeft, bRight, bJump, bSwap, bAtk];
const CHAVE_BOTAO = {
    'btn-left': 'left', 'btn-right': 'right', 'btn-jump': 'jump',
    'btn-swap': 'swap', 'btn-atacar': 'atacar'
};

function aplicarEstiloBotoes() {
    const tam = C.toque.tamanho + 'px';
    botoesToque.forEach(b => {
        b.style.width = tam;
        b.style.height = tam;
        b.style.opacity = modoEdicao ? 1 : C.toque.opacidade;
        b.style.fontSize = (C.toque.tamanho * .28) + 'px';
        const p = C.toque.pos[CHAVE_BOTAO[b.id]] || {};
        b.style.left   = p.left   || 'auto';
        b.style.right  = p.right  || 'auto';
        b.style.top    = p.top    || 'auto';
        b.style.bottom = p.bottom || 'auto';
    });
    bAtk.classList.toggle('hidden', !C.toque.botaoAtaque);
}

function restaurarPosicoes() {
    C.toque.pos = JSON.parse(JSON.stringify(CFG_PADRAO.toque.pos));
    aplicarEstiloBotoes();
    salvar();
    toast('Posições restauradas.');
}

function ligarBotao(el, aoPressionar, aoSoltar) {
    el.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (e.pointerType === 'touch') trocarEntrada('toque');
        if (modoEdicao) { arrastando = el; el.setPointerCapture(e.pointerId); return; }
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        el.classList.add('press');
        initAudio();
        if (aoPressionar) aoPressionar();
    });
    const soltar = () => {
        if (modoEdicao) { arrastando = null; return; }
        el.classList.remove('press');
        if (aoSoltar) aoSoltar();
    };
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
    el.addEventListener('lostpointercapture', soltar);
}

ligarBotao(bLeft,  () => inputs.left = true,  () => inputs.left = false);
ligarBotao(bRight, () => inputs.right = true, () => inputs.right = false);
ligarBotao(bJump,  () => inputs.jump = true,  () => inputs.jump = false);
ligarBotao(bSwap,  () => { if (emPartida && !pausado) swapSlot(); });
ligarBotao(bAtk,   () => { if (emPartida && !pausado) executarAtaque(jogador); });

/* Arraste dos botões no modo de edição compensando eventual rotação de 90° */
let arrastando = null;
botoesToque.forEach(el => {
    el.addEventListener('pointermove', e => {
        if (!modoEdicao || arrastando !== el) return;
        e.preventDefault();
        const rect = container.getBoundingClientRect();
        const girado = container.dataset.girado === '1';
        let x, y;
        if (girado) { x = e.clientY - rect.top;  y = rect.right - e.clientX; }
        else        { x = e.clientX - rect.left; y = e.clientY - rect.top; }
        const larg = girado ? rect.height : rect.width, alt = girado ? rect.width : rect.height;
        x -= el.offsetWidth / 2; y -= el.offsetHeight / 2;
        const pctX = clamp(x / larg * 100, 0, Math.max(0, (larg - el.offsetWidth) / larg * 100));
        const pctY = clamp(y / alt  * 100, 0, Math.max(0, (alt  - el.offsetHeight) / alt  * 100));
        el.style.left = pctX + '%'; el.style.top = pctY + '%'; el.style.right = 'auto'; el.style.bottom = 'auto';
        C.toque.pos[CHAVE_BOTAO[el.id]] = { left: pctX + '%', top: pctY + '%' };
    });
});

function entrarEdicao() {
    modoEdicao = true; arrastando = null;
    inputs.left = inputs.right = inputs.jump = false;
    $('screen-config').classList.add('hidden');
    $('mobile-controls').classList.remove('hidden');
    $('btn-edit-done').classList.remove('hidden');
    bAtk.classList.toggle('hidden', !C.toque.botaoAtaque);
    botoesToque.forEach(b => { b.classList.add('editando'); b.style.opacity = 1; });
    toast('Arraste cada botão para onde quiser.');
}

$('btn-edit-done').addEventListener('click', () => {
    modoEdicao = false; arrastando = null;
    $('btn-edit-done').classList.add('hidden');
    $('mobile-controls').classList.add('hidden');
    botoesToque.forEach(b => b.classList.remove('editando'));
    salvar(); aplicarEstiloBotoes();
    showScreen('screen-config');
    toast('Layout salvo.');
});

/* ==================================================================
   TECLADO E MOUSE
   ================================================================== */
let ligandoTecla = null;
const NOMES_TECLA = {
    Space: 'ESPAÇO', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
    ShiftLeft: 'SHIFT ESQ', ShiftRight: 'SHIFT DIR', ControlLeft: 'CTRL ESQ', ControlRight: 'CTRL DIR',
    Enter: 'ENTER', Tab: 'TAB', AltLeft: 'ALT ESQ', AltRight: 'ALT DIR'
};

function nomeTecla(code) {
    if (!code) return '—';
    if (NOMES_TECLA[code]) return NOMES_TECLA[code];
    return code.replace('Key', '').replace('Digit', '').replace('Numpad', 'NUM ').toUpperCase();
}

window.addEventListener('keydown', e => {
    if (ligandoTecla) {
        e.preventDefault();
        C.teclas[ligandoTecla] = e.code; ligandoTecla = null;
        salvar(); sincronizarUI(); atualizarAjuda();
        return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
        if (e.code === 'Enter' && telaAtual === 'screen-name') $('btn-save-name').click();
        if (e.code === 'Enter' && telaAtual === 'screen-client-input') $('btn-connect-now').click();
        return;
    }
    trocarEntrada('teclado');
    if (e.code === 'Escape') {
        if (telaAtual === 'game') alternarPausa();
        else if (telaAtual === 'screen-pause') retomar();
        else if (telaAtual !== 'screen-main' && telaAtual !== 'screen-name') { encerrarConexao(); showScreen('screen-main'); }
        return;
    }
    if (fim) { voltarDoFim(); return; }
    if (!emPartida || pausado) return;
    if (e.code === C.teclas.left)   inputs.left = true;
    if (e.code === C.teclas.right)  inputs.right = true;
    if (e.code === C.teclas.jump)   { inputs.jump = true; e.preventDefault(); }
    if (e.code === C.teclas.swap)   swapSlot();
    if (e.code === C.teclas.atacar) { executarAtaque(jogador); e.preventDefault(); }
});

window.addEventListener('keyup', e => {
    if (e.code === C.teclas.left)  inputs.left = false;
    if (e.code === C.teclas.right) inputs.right = false;
    if (e.code === C.teclas.jump)  inputs.jump = false;
});

/* Toque/clique livre na arena dispara ataque */
window.addEventListener('pointerdown', e => {
    if (modoEdicao) return;
    if (e.pointerType === 'touch') trocarEntrada('toque');
    const alvo = e.target;
    if (alvo && alvo.closest && (alvo.closest('.mobile-btn') || alvo.closest('button') ||
        alvo.tagName === 'INPUT' || alvo.tagName === 'SELECT')) return;
    if (telaAtual !== 'game') return;
    initAudio();
    if (fim) { voltarDoFim(); return; }
    if (!emPartida || pausado) return;
    if (e.pointerType === 'touch') { if (C.toque.toqueAtaca) executarAtaque(jogador); }
    else if (C.mouseAtaque) executarAtaque(jogador);
}, { passive: true });

/* ==================================================================
   PAUSA
   ================================================================== */
let voltandoParaPausa = false;

function alternarPausa() {
    if (!emPartida) return;
    if (gameMode === 'bot') pausado = true;
    else toast('Na partida online o tempo continua correndo.');
    showScreen('screen-pause');
}

function retomar() {
    if (!emPartida) { showScreen('screen-main'); return; }
    pausado = false;
    showScreen('game');
}

$('btn-pausa').addEventListener('click', alternarPausa);
$('btn-continuar').addEventListener('click', retomar);
$('btn-pause-config').addEventListener('click', () => { voltandoParaPausa = true; showScreen('screen-config'); });
$('btn-sair-partida').addEventListener('click', () => { encerrarConexao(); fim = null; showScreen('screen-main'); });
