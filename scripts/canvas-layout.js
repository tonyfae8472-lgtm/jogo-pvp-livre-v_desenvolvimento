/**
 * @file scripts/canvas-layout.js
 * @description Gerenciamento do palco (#game-container), canvas principal, camadas offscreen
 * pré-renderizadas, cache de brilhos e layout responsivo (incluindo rotação 90° em retrato).
 */

import { $, C, V_WIDTH, V_HEIGHT, clamp, novaCamada } from './config.js';
import { ambiente, gerarCamadas } from './clima.js';
import { SPR_W, SPR_H } from './personagens.js';
import { jogador, oponente, previews, usarToque } from './estado.js';

export const container = $('game-container');
export const canvas    = $('gameCanvas');
export const ctx       = canvas.getContext('2d');

/* Textura pré-calculada de granulação de filme */
const cGrao = novaCamada(256, 256);
const xGrao = cGrao.getContext('2d');
(function gerarGrao() {
    const img = xGrao.createImageData(256, 256), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        const v = 200 + Math.random() * 55;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
    }
    xGrao.putImageData(img, 0, 0);
})();

/** Estado mutável das camadas offscreen e escala de renderização. */
export const camadas = {
    ESC: 1, RW: V_WIDTH, RH: V_HEIGHT,
    buf: null, bctx: null,
    cSky: null, xSky: null,
    cMont: null, xMont: null,
    cArv: null, xArv: null,
    cChao: null, xChao: null,
    cGram: null, xGram: null,
    cFore: null, xFore: null,
    cBloom: null, xBloom: null,
    cSilhueta: null, xSil: null,
    SPR_RW: 400, SPR_RH: 340,
    gradVinheta: null,
    cGrao, xGrao
};

/* Cache de gradientes radiais de brilho para partículas */
const cacheGlow = new Map();
export function glow(cor) {
    let g = cacheGlow.get(cor);
    if (g) return g;
    const s = 64, cv = novaCamada(s, s), c = cv.getContext('2d');
    const gr = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, `rgba(${cor},1)`);
    gr.addColorStop(.32, `rgba(${cor},.45)`);
    gr.addColorStop(1, `rgba(${cor},0)`);
    c.fillStyle = gr;
    c.fillRect(0, 0, s, s);
    cacheGlow.set(cor, cv);
    return cv;
}

/** Prepara a matriz de transformação na escala ESC e limpa uma camada virtual. */
export function base(c) {
    c.setTransform(camadas.ESC, 0, 0, camadas.ESC, 0, 0);
    c.clearRect(0, 0, V_WIDTH, V_HEIGHT);
}

/** Cria todos os buffers de cenário, bloom e sprites na resolução atual. */
export function criarCamadas() {
    camadas.RW = Math.max(320, Math.round(V_WIDTH * camadas.ESC));
    camadas.RH = Math.max(180, Math.round(V_HEIGHT * camadas.ESC));
    const nova = () => novaCamada(camadas.RW, camadas.RH);
    camadas.buf   = nova(); camadas.bctx  = camadas.buf.getContext('2d');
    camadas.cSky  = nova(); camadas.xSky  = camadas.cSky.getContext('2d');
    camadas.cMont = nova(); camadas.xMont = camadas.cMont.getContext('2d');
    camadas.cArv  = nova(); camadas.xArv  = camadas.cArv.getContext('2d');
    camadas.cChao = nova(); camadas.xChao = camadas.cChao.getContext('2d');
    camadas.cGram = nova(); camadas.xGram = camadas.cGram.getContext('2d');
    camadas.cFore = nova(); camadas.xFore = camadas.cFore.getContext('2d');

    const bw = Math.max(240, Math.round(480 * Math.min(1, camadas.ESC * 1.25)));
    camadas.cBloom = novaCamada(bw, Math.round(bw * 9 / 16));
    camadas.xBloom = camadas.cBloom.getContext('2d');
    camadas.gradVinheta = null;

    criarSprites();
    if (ambiente.CL) gerarCamadas();
}

/** Aloca canvases individuais dos lutadores, pré-visualizações e silhueta de sombra. */
export function criarSprites() {
    camadas.SPR_RW = Math.max(120, Math.round(SPR_W * camadas.ESC));
    camadas.SPR_RH = Math.max(100, Math.round(SPR_H * camadas.ESC));
    const lista = [];
    if (jogador) lista.push(jogador);
    if (oponente) lista.push(oponente);
    if (previews) previews.forEach(p => lista.push(p));
    lista.forEach(e => {
        e.spr = novaCamada(camadas.SPR_RW, camadas.SPR_RH);
        e.sctx = e.spr.getContext('2d');
    });
    camadas.cSilhueta = novaCamada(camadas.SPR_RW, camadas.SPR_RH);
    camadas.xSil = camadas.cSilhueta.getContext('2d');
}

export function aplicarSuavizacao() {
    ctx.imageSmoothingEnabled = C.video.suavizar;
    ctx.imageSmoothingQuality = 'high';
}

/** Aplica orientação paisagem forçada em celulares em pé e recalcula as métricas da UI. */
export function aplicarLayout() {
    const vw = Math.round(window.innerWidth), vh = Math.round(window.innerHeight);
    const girar = usarToque() && vh > vw;
    container.style.width  = (girar ? vh : vw) + 'px';
    container.style.height = (girar ? vw : vh) + 'px';
    container.style.transform = 'translate(-50%,-50%)' + (girar ? ' rotate(90deg)' : '');
    container.dataset.girado = girar ? '1' : '0';
    redimensionar();
}

/** Ajusta tamanho físico do canvas e atualiza variáveis CSS (--jx, --jy, --jw, --jh, --ui). */
export function redimensionar() {
    const cw = container.clientWidth || window.innerWidth;
    const ch = container.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const teto = C.video.resolucao >= .85 ? 2 : (C.video.resolucao >= .65 ? 1.5 : 1.2);
    const f = Math.max(.75, Math.min(dpr, teto));

    canvas.width  = Math.max(320, Math.round(cw * f));
    canvas.height = Math.max(180, Math.round(ch * f));
    aplicarSuavizacao();

    const fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT);
    const iw = V_WIDTH * fit / f, ih = V_HEIGHT * fit / f;
    container.style.setProperty('--jx', Math.round((cw - iw) / 2) + 'px');
    container.style.setProperty('--jy', Math.round((ch - ih) / 2) + 'px');
    container.style.setProperty('--jw', Math.round(iw) + 'px');
    container.style.setProperty('--jh', Math.round(ih) + 'px');
    container.style.setProperty('--ui', clamp(ch / 40, 10.5, 20).toFixed(2) + 'px');
    atualizarEscala();
}

export function atualizarEscala(forcar) {
    const fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT);
    let e = clamp(fit * C.video.resolucao, .26, 1);
    e = Math.round(e * 40) / 40;
    if (forcar || Math.abs(e - camadas.ESC) > 1e-6 || !camadas.buf) {
        camadas.ESC = e;
        criarCamadas();
    }
}

let tempoResize = null;
window.addEventListener('resize', () => { clearTimeout(tempoResize); tempoResize = setTimeout(aplicarLayout, 120); });
window.addEventListener('orientationchange', () => { clearTimeout(tempoResize); tempoResize = setTimeout(aplicarLayout, 220); });
