/**
 * @file scripts/estado.js
 * @description Estado global da partida, instâncias de jogador/oponente/previews,
 * detecção automática de entrada (toque/teclado), navegação de telas e atualização do HUD.
 */

import { $, C, Y_CHAO, rnd } from './config.js';
import { initEntidade } from './personagens.js';
import { aplicarLayout } from './canvas-layout.js';
import { atualizarAjuda } from './ui-config.js';

/** Estado mutável da partida, rede e interface. */
export const jogo = {
    emPartida: false,
    pausado: false,
    rafId: null,
    gameMode: "bot",
    botDifficulty: "fácil",
    socket: null,
    isHost: false,
    salaID: "",
    handshakeInterval: null,
    acumRede: 0,
    shake: 0,
    fim: null,
    introT: 0,
    modoEdicao: false,
    telaAtual: 'screen-main',
    entradaAtual: (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 'toque' : 'teclado'
};

export const jogador = initEntidade({
    x: 300, y: Y_CHAO - 130, vx: 0, vy: 0, width: 85, height: 130, hp: 100, noChao: true,
    slotAtivo: 1, atacando: false, cooldownAtaque: 0, direcao: 1, skin: C.skin || "guerreiro"
});

export const oponente = initEntidade({
    x: 1535, y: Y_CHAO - 130, vx: 0, vy: 0, width: 85, height: 130, hp: 100, noChao: true,
    slotAtivo: 1, atacando: false, cooldownAtaque: 0, direcao: -1, skin: "cyber"
});

export const inputs = { left: false, right: false, jump: false };

export const previews = ['guerreiro', 'cyber', 'mago', 'minecraft_azul'].map(s => {
    const e = initEntidade({
        x: 0, y: 0, width: 85, height: 130, hp: 100, noChao: true, slotAtivo: 1,
        atacando: false, cooldownAtaque: 0, direcao: 1, skin: s, mov: 0
    });
    e.cv = $('prev-' + s);
    e.cx = e.cv ? e.cv.getContext('2d') : null;
    e.espera = rnd(60, 200);
    return e;
});

export function usarToque() {
    return C.modoControle === 'toque' || (C.modoControle === 'auto' && jogo.entradaAtual === 'toque');
}

export function trocarEntrada(nova) {
    if (C.modoControle !== 'auto' || jogo.entradaAtual === nova) return;
    jogo.entradaAtual = nova;
    aplicarLayout();
    if (jogo.telaAtual === 'game') $('mobile-controls').classList.toggle('hidden', !usarToque());
    atualizarAjuda();
}

/* ==================================================================
   TELAS E HUD
   ================================================================== */
export function showScreen(id) {
    jogo.telaAtual = id;
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    const hud = $('hud'), ctr = $('mobile-controls'), pb = $('btn-pausa');
    if (id !== 'game') {
        const el = $(id);
        if (el) { el.classList.remove('hidden'); el.scrollTop = 0; }
        hud.classList.add('hidden');
        pb.classList.add('hidden');
        if (!jogo.modoEdicao) ctr.classList.add('hidden');
        inputs.left = inputs.right = inputs.jump = false;
        document.querySelectorAll('.mobile-btn').forEach(b => b.classList.remove('press'));
    } else {
        hud.classList.remove('hidden');
        pb.classList.remove('hidden');
        ctr.classList.toggle('hidden', !usarToque());
    }
    $('fps').classList.toggle('hidden', !C.video.mostrarFps);
}

let toastT = null;
export function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 1900);
}

export function corVida(p) {
    return p > 60 ? 'linear-gradient(180deg,#5fe08a,#1f9a4e 55%,#136534)'
        : p > 30 ? 'linear-gradient(180deg,#ffd76a,#e0a020 55%,#8a5e0c)'
                 : 'linear-gradient(180deg,#ff8a7a,#d63a2a 55%,#7d1a10)';
}

export function atualizarHUD() {
    const b1 = $('hp-p1'), b2 = $('hp-p2');
    if (b1 && b2) {
        b1.style.width = jogador.hp + "%";  b1.style.background = corVida(jogador.hp);
        b2.style.width = oponente.hp + "%"; b2.style.background = corVida(oponente.hp);
    }
    [
        ['p1-s1', jogador.slotAtivo === 1],  ['p1-s2', jogador.slotAtivo === 2],
        ['p2-s1', oponente.slotAtivo === 1], ['p2-s2', oponente.slotAtivo === 2]
    ].forEach(([id, on]) => {
        const el = $(id);
        if (el) el.className = on ? "slot active" : "slot";
    });
}
