/**
 * @file scripts/audio.js
 * @description Motor de áudio procedural baseado na Web Audio API.
 * Gera todos os efeitos sonoros (espada, dano, bloqueio, pulo, trovão, vitória/derrota)
 * e som ambiente contínuo de chuva sem arquivos de áudio externos.
 */

import { C } from './config.js';

let audioCtx = null, gMaster = null, gSfx = null, gAmb = null;
let ambienteNo = null, ambienteGain = null;

/** Inicializa (ou retoma) o contexto de áudio após interação do usuário. */
export function initAudio() {
    if (!audioCtx) {
        try {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            gMaster = audioCtx.createGain(); gMaster.connect(audioCtx.destination);
            gSfx    = audioCtx.createGain(); gSfx.connect(gMaster);
            gAmb    = audioCtx.createGain(); gAmb.connect(gMaster);
            aplicarVolumes();
        } catch (e) {}
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

/** Atualiza ganhos principais de acordo com C.audio. */
export function aplicarVolumes() {
    if (!audioCtx) return;
    gMaster.gain.value = C.audio.mudo ? 0 : C.audio.master;
    gSfx.gain.value    = C.audio.sfx;
    gAmb.gain.value    = C.audio.ambiente;
}

/** Sintetiza um tom de oscilador com rampa de frequência e envelope linear. */
export function tom(tipo, f0, f1, dur, vol, curva) {
    if (!audioCtx || C.audio.mudo) return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(gSfx); o.type = tipo;
    o.frequency.setValueAtTime(f0, audioCtx.currentTime);
    if (curva === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), audioCtx.currentTime + dur);
    else o.frequency.linearRampToValueAtTime(f1, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.start();
    o.stop(audioCtx.currentTime + dur);
}

/** Gera ruído branco filtrado com decaimento exponencial para impactos e ventos. */
export function ruido(dur, vol, corte, queda) {
    if (!audioCtx || C.audio.mudo) return;
    const n = Math.floor(audioCtx.sampleRate * dur);
    const bf = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = bf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, queda || 2);
    const s = audioCtx.createBufferSource(); s.buffer = bf;
    const f = audioCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte || 2400;
    const g = audioCtx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(gSfx);
    s.start();
}

/* ---------- Efeitos sonoros do jogo ---------- */
export function somAtaque()   { tom('triangle', 580, 80, .12, .16, 'exp'); ruido(.09, .05, 5200, 3); }
export function somDano()     { tom('sawtooth', 160, 30, .15, .22, 'lin'); ruido(.13, .16, 1400, 2); }
export function somBloqueio() { tom('square', 900, 300, .08, .07, 'exp'); ruido(.12, .14, 6000, 1.6); }
export function somPulo()     { tom('sine', 150, 450, .14, .11, 'exp'); }
export function somTrovao()   { ruido(1.5, .32, 320, 1.1); tom('sine', 52, 26, 1.4, .16, 'exp'); }
export function somClique()   { tom('triangle', 420, 620, .06, .05, 'exp'); }
export function somVitoria()  { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tom('triangle', f, f, .22, .11, 'lin'), i * 110)); }
export function somDerrota()  { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tom('sine', f, f * .98, .3, .11, 'lin'), i * 150)); }

/** Inicia som ambiente contínuo de chuva conforme intensidade climática. */
export function ambienteIniciar(intensidade) {
    initAudio();
    if (!audioCtx || ambienteNo) return;
    try {
        const n = audioCtx.sampleRate * 2, bf = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = bf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        ambienteNo = audioCtx.createBufferSource(); ambienteNo.buffer = bf; ambienteNo.loop = true;
        const f = audioCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100;
        ambienteGain = audioCtx.createGain(); ambienteGain.gain.value = 0;
        ambienteNo.connect(f); f.connect(ambienteGain); ambienteGain.connect(gAmb);
        ambienteNo.start();
        ambienteGain.gain.linearRampToValueAtTime(.035 * intensidade, audioCtx.currentTime + 1.6);
    } catch (e) {}
}

/** Atenua e encerra o som ambiente ativo. */
export function ambienteParar() {
    if (!ambienteNo) return;
    try {
        ambienteGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + .4);
        const n = ambienteNo;
        setTimeout(() => { try { n.stop(); } catch (e) {} }, 500);
    } catch (e) {}
    ambienteNo = null;
    ambienteGain = null;
}

/** Aciona vibração tátil em dispositivos móveis quando habilitada. */
export function vibrar(ms) {
    if (C.toque.vibrar && navigator.vibrate) {
        try { navigator.vibrate(ms); } catch (e) {}
    }
}
