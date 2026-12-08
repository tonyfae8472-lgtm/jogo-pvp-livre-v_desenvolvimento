/**
 * @file scripts/personagens.js
 * @description Definição das skins, renderização procedural dos guerreiros (cinemática inversa 2D,
 * espada, escudo, capa e iluminação direcional), skin pixel-art "minecraft_azul" e animação de movimento.
 */

import { C, VEL_ANDAR, Y_CHAO, TAU, clamp, lerp, rnd, mix } from './config.js';
import { camadas } from './canvas-layout.js';
import { ambiente } from './clima.js';
import { poeira, respingo } from './efeitos.js';

export const SKINS = {
    guerreiro: {
        pele: '#c48a61', metal: '#98a4b2', metalEsc: '#4d545e', ouro: '#d8a63c',
        pano: '#8e2222', panoEsc: '#4a0f0f', couro: '#6b4526',
        emissivo: null, capa: true, capuz: false, penacho: '#c22a2a'
    },
    cyber: {
        pele: '#39434d', metal: '#5c7186', metalEsc: '#1b232b', ouro: '#00d6b4',
        pano: '#182530', panoEsc: '#0a1016', couro: '#2b3742',
        emissivo: '#4dffe0', capa: false, capuz: false, penacho: null
    },
    mago: {
        pele: '#1a1226', metal: '#6c4aa0', metalEsc: '#2a1740', ouro: '#c9a2f5',
        pano: '#4b2a78', panoEsc: '#1e0f33', couro: '#31194a',
        emissivo: '#c77dff', capa: true, capuz: true, penacho: null
    },
    minecraft_azul: {
        pele: '#f8bc6f', metal: '#1b8fff', metalEsc: '#050a38', ouro: '#05ffff',
        pano: '#1124cf', panoEsc: '#050a38', couro: '#0b2a7a',
        emissivo: '#4de0ff', capa: false, capuz: false, penacho: null
    }
};

export const SPR_W = 400;
export const SPR_H = 340;
export const SPR_PES = 286;

/** Inicializa propriedades visuais e de interpolação em uma entidade de combate. */
export function initEntidade(e) {
    e.fase = Math.random() * TAU; e.mov = 0; e.prevX = e.x; e.velVis = 0; e.flash = 0;
    e.trail = []; e.squash = 1; e.arAnt = 0; e.passoLado = 0;
    e.alvoX = e.x; e.alvoY = e.y; e.feridas = [];
    return e;
}

function capsula(c, x1, y1, x2, y2, r1, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath();
    c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2);
    c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
}

function membro(c, x1, y1, x2, y2, r1, r2, cor, esc) {
    const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    const gx = Math.cos(a) * r1 * 1.15, gy = Math.sin(a) * r1 * 1.15;
    const g = c.createLinearGradient(x1 - gx, y1 - gy, x1 + gx, y1 + gy);
    g.addColorStop(0, mix(cor, .42 * esc)); g.addColorStop(.34, mix(cor, 1.22 * esc));
    g.addColorStop(.58, mix(cor, .95 * esc)); g.addColorStop(1, mix(cor, .38 * esc));
    capsula(c, x1, y1, x2, y2, r1, r2); c.fillStyle = g; c.fill();
    c.strokeStyle = `rgba(0,0,0,${.3 * esc})`; c.lineWidth = 1.3; c.stroke();
}

/** Resolve Cinemática Inversa (IK) de dois segmentos (joelho ou cotovelo). */
function ik(ax, ay, bx, by, L1, L2, flip) {
    let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    const max = (L1 + L2) * .995;
    if (d > max) d = max;
    if (d < .001) d = .001;
    const ang = Math.atan2(dy, dx);
    const co = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const t = ang - Math.acos(co) * flip;
    return { x: ax + Math.cos(t) * L1, y: ay + Math.sin(t) * L1 };
}

function desenharEspada(c, S, k) {
    const L = 112 * k, w = 9 * k;
    const g = c.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, '#5d6773'); g.addColorStop(.32, '#dfe9f2');
    g.addColorStop(.5, '#ffffff'); g.addColorStop(.66, '#aab8c6'); g.addColorStop(1, '#414a55');
    c.beginPath();
    c.moveTo(-w, 0); c.lineTo(-w * .85, -L * .86); c.lineTo(0, -L); c.lineTo(w * .85, -L * .86); c.lineTo(w, 0); c.closePath();
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(40,50,62,.55)'; c.fillRect(-w * .22, -L * .84, w * .44, L * .8);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-w * .05, -L * .84, w * .1, L * .8);
    if (S.emissivo) {
        c.save(); c.globalCompositeOperation = 'lighter';
        c.fillStyle = S.emissivo; c.globalAlpha = .55; c.fillRect(-w * .16, -L * .82, w * .32, L * .78); c.restore();
    }
    const gp = ((ambiente.tempo * .02) % 1);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .8;
    const gl = c.createRadialGradient(0, -L * gp, 0, 0, -L * gp, 16 * k);
    gl.addColorStop(0, 'rgba(255,255,255,.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(-16 * k, -L * gp - 16 * k, 32 * k, 32 * k); c.restore();

    const go = c.createLinearGradient(0, -4 * k, 0, 8 * k);
    go.addColorStop(0, mix(S.ouro, 1.6)); go.addColorStop(.5, S.ouro); go.addColorStop(1, mix(S.ouro, .5));
    c.fillStyle = go;
    c.beginPath(); c.moveTo(-24 * k, -2 * k); c.quadraticCurveTo(0, -11 * k, 24 * k, -2 * k);
    c.lineTo(20 * k, 8 * k); c.quadraticCurveTo(0, 2 * k, -20 * k, 8 * k); c.closePath(); c.fill();
    c.fillStyle = mix(S.couro, 1); c.fillRect(-4.5 * k, 6 * k, 9 * k, 26 * k);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
        c.beginPath(); c.moveTo(-4.5 * k, (9 + i * 5) * k); c.lineTo(4.5 * k, (11 + i * 5) * k); c.stroke();
    }
    const gp2 = c.createRadialGradient(-2 * k, 32 * k, 0, 0, 34 * k, 8 * k);
    gp2.addColorStop(0, mix(S.ouro, 1.7)); gp2.addColorStop(1, mix(S.ouro, .55));
    c.fillStyle = gp2; c.beginPath(); c.arc(0, 34 * k, 7.5 * k, 0, TAU); c.fill();
}

function desenharEscudo(c, S, k) {
    const w = 54 * k, h = 70 * k;
    c.beginPath();
    c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, h * .16);
    c.quadraticCurveTo(w / 2, h * .44, 0, h / 2); c.quadraticCurveTo(-w / 2, h * .44, -w / 2, h * .16); c.closePath();
    const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, mix(S.metal, 1.45)); g.addColorStop(.42, mix(S.metal, 1));
    g.addColorStop(.75, mix(S.metalEsc, 1.15)); g.addColorStop(1, mix(S.metalEsc, .6));
    c.fillStyle = g; c.fill();
    c.lineWidth = 5 * k; c.strokeStyle = mix(S.ouro, .85); c.stroke();
    c.lineWidth = 1.6 * k; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
    c.fillStyle = mix(S.pano, 1, .85);
    c.beginPath(); c.moveTo(0, -h * .26); c.lineTo(w * .16, 0); c.lineTo(0, h * .26); c.lineTo(-w * .16, 0); c.closePath(); c.fill();
    const gb = c.createRadialGradient(-3 * k, -3 * k, 0, 0, 0, 11 * k);
    gb.addColorStop(0, '#ffffff'); gb.addColorStop(.4, mix(S.ouro, 1.2)); gb.addColorStop(1, mix(S.ouro, .4));
    c.fillStyle = gb; c.beginPath(); c.arc(0, 0, 11 * k, 0, TAU); c.fill();
    c.fillStyle = mix(S.ouro, 1.3);
    [[-w * .36, -h * .36], [w * .36, -h * .36], [-w * .36, h * .1], [w * .36, h * .1]].forEach(p => {
        c.beginPath(); c.arc(p[0], p[1], 3 * k, 0, TAU); c.fill();
    });
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .3;
    const gr = c.createLinearGradient(-w / 2, -h / 2, 0, h / 2);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(-w / 2, -h / 2, w, h); c.restore();
}

function cabeca(c, S, e, h) {
    const hx = 0, hy = -h * .895, r = h * .108;
    membro(c, 0, -h * .79, hx, hy + r * .7, h * .038, h * .034, S.pele, 1);
    const g = c.createRadialGradient(hx - r * .35, hy - r * .4, r * .1, hx, hy, r * 1.25);
    g.addColorStop(0, mix(S.pele, 1.35)); g.addColorStop(.62, mix(S.pele, 1)); g.addColorStop(1, mix(S.pele, .45));
    c.fillStyle = g; c.beginPath(); c.ellipse(hx, hy, r * .94, r * 1.08, 0, 0, TAU); c.fill();

    if (e.skin === 'guerreiro') {
        const gm = c.createLinearGradient(hx, hy - r * 1.2, hx, hy + r * 1.1);
        gm.addColorStop(0, mix(S.metal, 1.5)); gm.addColorStop(.42, mix(S.metal, 1.05)); gm.addColorStop(1, mix(S.metalEsc, .9));
        c.fillStyle = gm;
        c.beginPath(); c.ellipse(hx, hy - r * .06, r * 1.06, r * 1.12, 0, Math.PI, TAU); c.fill();
        c.fillRect(hx - r * 1.06, hy - r * .1, r * 2.12, r * .88);
        c.fillStyle = 'rgba(6,9,12,.95)';
        c.fillRect(hx - r * .2, hy - r * .1, r * 1.22, r * .26);
        c.fillRect(hx - r * .16, hy - r * .05, r * .28, r * .72);
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,215,140,.5)';
        c.fillRect(hx + r * .42, hy - r * .06, r * .4, r * .18); c.restore();
        c.fillStyle = mix(S.metalEsc, 1.2); c.fillRect(hx - r * 1.02, hy + r * .5, r * 2.04, r * .34);
        if (S.penacho) {
            c.save(); c.translate(hx, hy - r * 1.05);
            const sw = Math.sin(ambiente.tempo * .06 + e.fase) * .12 + e.velVis * .012;
            for (let i = 0; i < 16; i++) {
                const t = i / 15, a = -.15 + sw * t * 2.4;
                c.save(); c.rotate(a);
                c.fillStyle = mix(S.penacho, 1 - t * .45);
                c.beginPath(); c.ellipse(-t * r * 1.5, -r * (.55 - t * .18), r * .16, r * (.5 - t * .2), a * .6, 0, TAU); c.fill();
                c.restore();
            }
            c.restore();
        }
    } else if (e.skin === 'cyber') {
        const gm = c.createLinearGradient(hx - r, hy - r, hx + r, hy + r);
        gm.addColorStop(0, mix(S.metalEsc, 1.4)); gm.addColorStop(.45, mix(S.metal, 1.05)); gm.addColorStop(1, mix(S.metalEsc, .7));
        c.fillStyle = gm;
        c.beginPath();
        c.moveTo(hx - r * 1.0, hy + r * .5); c.lineTo(hx - r * 1.05, hy - r * .5); c.lineTo(hx - r * .45, hy - r * 1.15);
        c.lineTo(hx + r * .7, hy - r * 1.1); c.lineTo(hx + r * 1.08, hy - r * .25); c.lineTo(hx + r * .95, hy + r * .62);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.4; c.stroke();
        c.save(); c.globalCompositeOperation = 'lighter';
        const gv = c.createLinearGradient(hx - r * .6, 0, hx + r * 1.1, 0);
        gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(.35, S.emissivo); gv.addColorStop(1, 'rgba(255,255,255,.95)');
        c.fillStyle = gv;
        c.beginPath(); c.moveTo(hx - r * .55, hy - r * .34); c.lineTo(hx + r * 1.0, hy - r * .5);
        c.lineTo(hx + r * .98, hy - r * .02); c.lineTo(hx - r * .5, hy + r * .06); c.closePath(); c.fill();
        c.shadowColor = S.emissivo; c.shadowBlur = 22; c.fill(); c.restore();
        c.strokeStyle = mix(S.metal, .9); c.lineWidth = 3;
        c.beginPath(); c.moveTo(hx - r * .6, hy - r * 1.0); c.lineTo(hx - r * .95, hy - r * 1.9); c.stroke();
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = S.emissivo;
        c.beginPath(); c.arc(hx - r * .95, hy - r * 1.95, 3.6, 0, TAU); c.fill(); c.restore();
    } else {
        c.beginPath();
        c.moveTo(hx - r * 1.3, hy + r * 1.25);
        c.quadraticCurveTo(hx - r * 1.4, hy - r * 1.1, hx + r * .25, hy - r * 1.5);
        c.quadraticCurveTo(hx + r * 1.35, hy - r * .85, hx + r * 1.12, hy + r * 1.2);
        c.quadraticCurveTo(hx, hy + r * .75, hx - r * 1.3, hy + r * 1.25); c.closePath();
        const gc = c.createLinearGradient(hx - r, hy - r * 1.4, hx + r, hy + r);
        gc.addColorStop(0, mix(S.pano, 1.35)); gc.addColorStop(.5, mix(S.pano, .9)); gc.addColorStop(1, mix(S.panoEsc, 1));
        c.fillStyle = gc; c.fill();
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = 'rgba(4,2,8,.92)';
        c.beginPath(); c.ellipse(hx + r * .22, hy + r * .1, r * .62, r * .72, -.12, 0, TAU); c.fill();
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = S.emissivo; c.shadowColor = S.emissivo; c.shadowBlur = 16;
        c.beginPath(); c.ellipse(hx + r * .2, hy, r * .16, r * .09, -.2, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(hx + r * .62, hy - r * .06, r * .14, r * .08, -.2, 0, TAU); c.fill();
        c.restore();
    }
}

function tronco(c, S, e, h) {
    const topo = -h * .79, baseY = -h * .46;
    if (e.skin === 'mago') {
        c.beginPath();
        c.moveTo(-h * .13, topo); c.lineTo(h * .13, topo);
        c.quadraticCurveTo(h * .2, baseY + h * .1, h * .16, baseY);
        c.lineTo(-h * .16, baseY); c.quadraticCurveTo(-h * .2, baseY + h * .1, -h * .13, topo); c.closePath();
        const g = c.createLinearGradient(-h * .16, 0, h * .16, 0);
        g.addColorStop(0, mix(S.panoEsc, 1.1)); g.addColorStop(.42, mix(S.pano, 1.15));
        g.addColorStop(.72, mix(S.pano, .8)); g.addColorStop(1, mix(S.panoEsc, .75));
        c.fillStyle = g; c.fill();
        c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.4; c.stroke();
        c.strokeStyle = 'rgba(0,0,0,.24)'; c.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
            c.beginPath(); c.moveTo(i * h * .07, topo + h * .04);
            c.quadraticCurveTo(i * h * .1, (topo + baseY) / 2, i * h * .06, baseY); c.stroke();
        }
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = S.emissivo; c.globalAlpha = .5; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-h * .14, baseY + h * .09); c.lineTo(h * .15, baseY + h * .07); c.stroke(); c.restore();
        return;
    }
    c.beginPath();
    c.moveTo(-h * .15, topo + h * .02); c.quadraticCurveTo(0, topo - h * .03, h * .15, topo + h * .02);
    c.quadraticCurveTo(h * .19, topo + h * .16, h * .13, baseY);
    c.lineTo(-h * .13, baseY); c.quadraticCurveTo(-h * .19, topo + h * .16, -h * .15, topo + h * .02); c.closePath();
    const g = c.createLinearGradient(-h * .16, topo, h * .16, baseY);
    g.addColorStop(0, mix(S.metalEsc, 1.25)); g.addColorStop(.3, mix(S.metal, 1.3));
    g.addColorStop(.58, mix(S.metal, .95)); g.addColorStop(1, mix(S.metalEsc, .7));
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.5; c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .42;
    const gq = c.createLinearGradient(-h * .02, topo, h * .03, baseY);
    gq.addColorStop(0, 'rgba(255,255,255,.9)'); gq.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gq; c.fillRect(-h * .03, topo, h * .06, baseY - topo); c.restore();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
        const y = lerp(topo + h * .14, baseY - h * .01, i / 3.4);
        c.beginPath(); c.moveTo(-h * .125, y); c.quadraticCurveTo(0, y + h * .02, h * .125, y); c.stroke();
    }
    if (e.skin === 'cyber') {
        c.save(); c.globalCompositeOperation = 'lighter'; c.shadowColor = S.emissivo; c.shadowBlur = 14;
        c.strokeStyle = S.emissivo; c.lineWidth = 2.6; c.globalAlpha = .85;
        c.beginPath(); c.moveTo(-h * .1, topo + h * .08); c.lineTo(0, topo + h * .16); c.lineTo(h * .1, topo + h * .08); c.stroke();
        c.fillStyle = S.emissivo; c.beginPath(); c.arc(0, topo + h * .2, h * .028, 0, TAU); c.fill(); c.restore();
    } else {
        c.fillStyle = mix(S.ouro, 1.1);
        c.beginPath(); c.arc(0, topo + h * .18, h * .032, 0, TAU); c.fill();
        c.strokeStyle = mix(S.ouro, .8); c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(-h * .14, baseY + h * .01); c.lineTo(h * .14, baseY + h * .01); c.stroke();
    }
    c.fillStyle = mix(S.couro, 1); c.fillRect(-h * .145, baseY - h * .03, h * .29, h * .05);
    c.fillStyle = mix(S.ouro, 1.1); c.fillRect(-h * .03, baseY - h * .035, h * .06, h * .06);
}

function capa(c, S, e, h) {
    if (!S.capa) return;
    const topo = -h * .78, comp = h * .66;
    const arrasto = clamp(-e.velVis * .55, -26, 26) + Math.sin(ambiente.tempo * .07 + e.fase) * 4;
    c.beginPath(); c.moveTo(-h * .1, topo);
    for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const x = -h * .1 - t * (h * .12) + arrasto * t * 1.5 + Math.sin(ambiente.tempo * .09 + t * 3.6 + e.fase) * h * .028 * t;
        const y = topo + t * comp + Math.sin(ambiente.tempo * .07 + t * 2.4) * h * .012 * t;
        c.lineTo(x, y);
    }
    for (let i = 6; i >= 0; i--) {
        const t = i / 6;
        const x = h * .1 - t * (h * .02) + arrasto * t * 1.5 + Math.sin(ambiente.tempo * .09 + t * 3.6 + e.fase + 1) * h * .028 * t + t * h * .14;
        const y = topo + t * comp + Math.sin(ambiente.tempo * .07 + t * 2.4 + 1) * h * .012 * t;
        c.lineTo(x, y);
    }
    c.closePath();
    const g = c.createLinearGradient(-h * .2, topo, h * .24, topo + comp);
    g.addColorStop(0, mix(S.panoEsc, 1.3)); g.addColorStop(.4, mix(S.pano, 1.1));
    g.addColorStop(.75, mix(S.pano, .68)); g.addColorStop(1, mix(S.panoEsc, .5));
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.stroke();
    c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
        c.beginPath(); c.moveTo(-h * .06 + i * h * .05, topo);
        c.quadraticCurveTo(-h * .02 + i * h * .06 + arrasto, topo + comp * .55, arrasto * 1.4 + i * h * .07, topo + comp); c.stroke();
    }
    c.restore();
}

function anguloBraco(e) {
    if (!e.atacando) return -0.35 + Math.sin(ambiente.tempo * .04 + e.fase) * .05 + e.mov * .22;
    const p = clamp(1 - (e.cooldownAtaque / 9), 0, 1);
    if (p < .3)  return lerp(-0.35, -2.05, p / .3);
    if (p < .62) return lerp(-2.05,  0.95, (p - .3) / .32);
    return lerp(0.95, -0.35, (p - .62) / .38);
}

/* ==================================================================
   SKIN "MINECRAFT AZUL" — pixel art em textura 64x64
   ================================================================== */
const MC_PAL = {
    a: '#050a38', b: '#1124cf', c: '#05ffff', d: '#f8bc6f', e: '#ffffff', f: '#fcbe6d', g: '#0e1da8', h: '#152cff', i: '#00ddff', j: '#00b1ff',
    o: '#0b4f55', l: '#7ff7e6', L: '#e6fffb', m: '#2fd6c4', k: '#5a3a1c', K: '#8f5d2c', q: '#3a2410'
};
const MC_TEX = {
    headF: ['aaaaaaaa', 'aaabbaaa', 'aaccccaa', 'bbdbbbbb', 'becdbceb', 'becddceb', 'ffffffff', 'fffffddd'],
    hatF:  ['.bghhhh.', 'ghbbgb..', 'hbgg....', '........', '........', '........', '........', '........'],
    headS: ['aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbb', 'bbbbbbbd', 'bbbbbbff'],
    body:  ['aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaj', 'ajjb', 'jbbb', 'bbbc', 'bccc', 'cccc'],
    armN:  ['aaaa', 'ajaa', 'jbjj', 'bbbb', 'bcbb', 'cccc', 'ffff', 'ffff', 'aaaa', 'cccc', 'cccc', 'cccc'],
    armF:  ['aaaa', 'ajja', 'jbbj', 'bbbb', 'bccb', 'cccc', 'dddd', 'ffff', 'aaaa', 'aaaa', 'dddd', 'dddd'],
    legN:  ['aaaa', 'aaaa', 'caac', 'jccj', 'ajja', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'jjjj', 'bbbb', 'aaaa'],
    legF:  ['aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'aaaa', 'jjjj', 'bbbb', 'aaaa']
};
let MC_CV = null;

function mcTex() {
    if (MC_CV) return MC_CV;
    const mk = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); return cv; };
    const grade = (g, rows, ox, oy, c0, c1) => {
        for (let y = 0; y < rows.length; y++) {
            const r = rows[y];
            for (let x = (c0 || 0); x < (c1 === undefined ? r.length : c1); x++) {
                const ch = r[x]; if (ch === '.' || !MC_PAL[ch]) continue;
                g.fillStyle = MC_PAL[ch]; g.fillRect(ox + x - (c0 || 0), oy + y, 1, 1);
            }
        }
    };
    const simples = (rows, escuro) => mk(rows[0].length, rows.length, g => {
        grade(g, rows, 0, 0);
        if (escuro) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,24,.4)'; g.fillRect(0, 0, 64, 64); }
    });
    const head = mk(8, 8, g => {
        grade(g, MC_TEX.headS, 0, 0, 6, 8);
        grade(g, MC_TEX.headF, 2, 0, 1, 7);
        grade(g, MC_TEX.hatF, 2, 0, 1, 7);
    });
    const sw = ['...L...', '..lLm..'];
    for (let i = 0; i < 24; i++) sw.push('.olLmo.');
    sw.push('qKKKKKq', '..kKk..', '...k...', '...K...', '...k...', '..qKq..');
    MC_CV = {
        head, body: simples(MC_TEX.body), armN: simples(MC_TEX.armN), armF: simples(MC_TEX.armF, true),
        legN: simples(MC_TEX.legN), legF: simples(MC_TEX.legF, true), sword: simples(sw)
    };
    return MC_CV;
}

function mcEspada(c, p, S, brilho) {
    const T = mcTex();
    c.save(); c.imageSmoothingEnabled = false;
    c.drawImage(T.sword, -3.5 * p, -29.5 * p, 7 * p, 32 * p);
    if (brilho && S.emissivo) {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = .26 + Math.sin(ambiente.tempo * .1) * .08;
        c.fillStyle = S.emissivo; c.fillRect(-1.2 * p, -27 * p, 2.4 * p, 23.5 * p);
    }
    c.restore();
}

function desenharMinecraft(c, e, S, h) {
    const T = mcTex(), p = h / 32;
    const resp = Math.sin(ambiente.tempo * .055 + e.fase) * h * .006;
    const noAr = !e.noChao, usaEscudo = e.slotAtivo === 2;
    const sx = h * .012 * e.mov, sy = -22 * p + resp;

    c.save();
    c.imageSmoothingEnabled = false;
    c.rotate(e.mov * .1);

    const hipY = -12 * p + resp * .4;
    for (let i = 0; i < 2; i++) {
        const frente = i === 1, ph = e.fase + (frente ? 0 : Math.PI);
        const a = noAr ? (frente ? -.5 : .4) : -Math.sin(ph) * .6 * e.mov + (frente ? -.05 : .05) * (1 - e.mov);
        c.save(); c.translate(0, hipY); c.rotate(a);
        c.drawImage(frente ? T.legN : T.legF, -2 * p, 0, 4 * p, 12 * p); c.restore();
    }

    c.save(); c.translate(sx, sy); c.rotate(-.25 + Math.sin(e.fase) * .6 * e.mov);
    c.drawImage(T.armF, -2 * p, -2 * p, 4 * p, 12 * p); c.restore();

    c.save(); c.translate(-h * .1, -h * .6); c.rotate(usaEscudo ? -2.35 : 2.5); c.globalAlpha = .85;
    if (usaEscudo) mcEspada(c, p * .9, S, false); else { c.scale(.72, .72); desenharEscudo(c, S, h / 130 * .85); }
    c.restore();

    c.drawImage(T.body, -2 * p, -24 * p + resp, 4 * p, 12 * p);
    c.drawImage(T.head, -3.5 * p, -32 * p + resp, 8 * p, 8 * p);

    const ang = anguloBraco(e), th = ang - .97;
    c.save(); c.translate(sx, sy); c.rotate(th);
    c.drawImage(T.armN, -2 * p, -2 * p, 4 * p, 12 * p); c.restore();
    const maoX = sx + Math.cos(th + Math.PI / 2) * 9.5 * p, maoY = sy + Math.sin(th + Math.PI / 2) * 9.5 * p;

    if (C.video.rastro && e.trail.length > 1) {
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 1; i < e.trail.length; i++) {
            const a = i / e.trail.length, p0 = e.trail[i - 1], p1 = e.trail[i];
            c.beginPath(); c.moveTo(p0.bx, p0.by); c.lineTo(p0.tx, p0.ty); c.lineTo(p1.tx, p1.ty); c.lineTo(p1.bx, p1.by); c.closePath();
            c.fillStyle = `rgba(150,240,255,${(a * .3).toFixed(3)})`; c.fill();
        }
        c.restore();
    }

    c.save(); c.translate(maoX, maoY); c.rotate(ang + 1.55);
    if (usaEscudo) { c.rotate(-ang - 1.2); desenharEscudo(c, S, h / 130); }
    else mcEspada(c, p, S, true);
    c.restore();

    if (e.atacando && !usaEscudo) {
        const k = h / 130, ar = ang + 1.55;
        e.trail.push({ bx: maoX, by: maoY, tx: maoX + Math.cos(ar - Math.PI / 2) * 118 * k, ty: maoY + Math.sin(ar - Math.PI / 2) * 118 * k });
        if (e.trail.length > 7) e.trail.shift();
    } else if (e.trail.length) {
        e.trail.shift();
    }

    if (e.atacando && !usaEscudo) {
        const pr = clamp(1 - (e.cooldownAtaque / 9), 0, 1);
        if (pr > .3 && pr < .75) {
            const k = (pr - .3) / .45;
            c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - k) * .55;
            c.strokeStyle = 'rgba(150,240,255,1)'; c.lineWidth = h * .06 * (1 - k * .6); c.lineCap = 'round';
            c.beginPath(); c.arc(h * .05, -h * .5, h * 1.05, -1.5 + k * 2.2, -1.1 + k * 2.2); c.stroke();
            c.restore();
        }
    }
    c.restore();
}

function desenharCorpo(c, e) {
    const S = SKINS[e.skin] || SKINS.guerreiro, h = e.height;
    if (e.skin === 'minecraft_azul') { desenharMinecraft(c, e, S, h); return; }
    const resp = Math.sin(ambiente.tempo * .055 + e.fase) * h * .006;
    const noAr = !e.noChao;
    const quadril = { x: 0, y: -h * .46 + resp * .4 };
    const ombro = { x: h * .012 * e.mov, y: -h * .785 + resp };

    c.save();
    c.rotate(e.mov * .1);
    capa(c, S, e, h);

    for (let i = 0; i < 2; i++) {
        const frente = i === 1, esc = frente ? 1 : .62, ph = e.fase + (frente ? 0 : Math.PI);
        let fx, fy;
        if (noAr) { fx = frente ? h * .13 : -h * .15; fy = frente ? -h * .1 : -h * .02; }
        else {
            fx = Math.sin(ph) * h * .21 * e.mov + (frente ? h * .055 : -h * .055) * (1 - e.mov * .55);
            fy = -Math.max(0, Math.sin(ph)) * h * .11 * e.mov;
        }
        const qx = quadril.x + (frente ? h * .03 : -h * .03);
        const joelho = ik(qx, quadril.y, fx, fy, h * .245, h * .235, 1);
        membro(c, qx, quadril.y, joelho.x, joelho.y, h * .058, h * .044, frente ? S.metal : S.metalEsc, esc);
        membro(c, joelho.x, joelho.y, fx, fy, h * .044, h * .032, frente ? S.couro : S.metalEsc, esc);
        c.fillStyle = mix(frente ? S.metal : S.metalEsc, 1.1 * esc);
        c.beginPath(); c.arc(joelho.x, joelho.y, h * .046, 0, TAU); c.fill();
        c.strokeStyle = `rgba(0,0,0,${.35 * esc})`; c.lineWidth = 1.2; c.stroke();
        c.save(); c.translate(fx, fy);
        c.rotate(((noAr ? .5 : Math.sin(ph) * .25)) * .35);
        const gb = c.createLinearGradient(0, -h * .03, 0, h * .02);
        gb.addColorStop(0, mix(S.couro, 1.3 * esc)); gb.addColorStop(1, mix(S.couro, .4 * esc));
        c.fillStyle = gb;
        c.beginPath(); c.moveTo(-h * .045, -h * .028); c.lineTo(h * .075, -h * .02);
        c.quadraticCurveTo(h * .095, h * .012, h * .055, h * .014); c.lineTo(-h * .045, h * .014); c.closePath(); c.fill();
        c.strokeStyle = `rgba(0,0,0,${.4 * esc})`; c.lineWidth = 1.2; c.stroke();
        c.restore();
    }

    const usaEscudo = e.slotAtivo === 2;
    const angTras = -0.3 - Math.sin(e.fase) * .5 * e.mov;
    const maoTrasX = ombro.x - h * .03 + Math.cos(angTras) * h * .3;
    const maoTrasY = ombro.y + Math.abs(Math.sin(angTras)) * h * .05 + h * .3;
    const cotT = ik(ombro.x - h * .03, ombro.y, maoTrasX, maoTrasY, h * .2, h * .19, -1);
    membro(c, ombro.x - h * .03, ombro.y, cotT.x, cotT.y, h * .048, h * .036, S.metalEsc, .6);
    membro(c, cotT.x, cotT.y, maoTrasX, maoTrasY, h * .036, h * .028, S.metalEsc, .6);

    c.save(); c.translate(-h * .1, -h * .6); c.rotate(usaEscudo ? -2.35 : 2.5); c.globalAlpha = .85;
    if (usaEscudo) desenharEspada(c, S, h / 130 * .9); else { c.scale(.72, .72); desenharEscudo(c, S, h / 130 * .85); }
    c.restore();

    tronco(c, S, e, h);
    [[-1, .6], [1, 1]].forEach(o => {
        const ox = ombro.x + o[0] * h * .14, oy = ombro.y + h * .01;
        const g = c.createRadialGradient(ox - h * .02, oy - h * .03, h * .005, ox, oy, h * .075);
        g.addColorStop(0, mix(S.metal, 1.55 * o[1])); g.addColorStop(.6, mix(S.metal, 1 * o[1])); g.addColorStop(1, mix(S.metalEsc, .55 * o[1]));
        c.fillStyle = g; c.beginPath(); c.ellipse(ox, oy, h * .075, h * .058, o[0] * .25, 0, TAU); c.fill();
        c.strokeStyle = `rgba(0,0,0,${.35 * o[1]})`; c.lineWidth = 1.4; c.stroke();
        if (e.skin === 'cyber') {
            c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = S.emissivo;
            c.globalAlpha = .7 * o[1]; c.lineWidth = 2; c.beginPath();
            c.ellipse(ox, oy, h * .05, h * .036, o[0] * .25, 0, TAU); c.stroke(); c.restore();
        }
    });
    cabeca(c, S, e, h);

    const ang = anguloBraco(e);
    const ox = ombro.x + h * .035, oy = ombro.y + h * .012;
    const maoX = ox + Math.cos(ang + .6) * h * .33, maoY = oy + Math.sin(ang + .6) * h * .33 + h * .1;
    const cot = ik(ox, oy, maoX, maoY, h * .2, h * .19, -1);
    membro(c, ox, oy, cot.x, cot.y, h * .05, h * .038, S.metal, 1);
    membro(c, cot.x, cot.y, maoX, maoY, h * .038, h * .03, S.metal, 1);
    c.fillStyle = mix(S.couro, 1); c.beginPath(); c.arc(maoX, maoY, h * .032, 0, TAU); c.fill();

    if (C.video.rastro && e.trail.length > 1) {
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 1; i < e.trail.length; i++) {
            const a = i / e.trail.length, p0 = e.trail[i - 1], p1 = e.trail[i];
            c.beginPath(); c.moveTo(p0.bx, p0.by); c.lineTo(p0.tx, p0.ty); c.lineTo(p1.tx, p1.ty); c.lineTo(p1.bx, p1.by); c.closePath();
            c.fillStyle = `rgba(210,232,255,${(a * .3).toFixed(3)})`; c.fill();
        }
        c.restore();
    }

    c.save(); c.translate(maoX, maoY); c.rotate(ang + 1.55);
    if (usaEscudo) { c.rotate(-ang - 1.2); desenharEscudo(c, S, h / 130); }
    else desenharEspada(c, S, h / 130);
    c.restore();

    if (e.atacando && !usaEscudo) {
        const k = h / 130, ar = ang + 1.55;
        e.trail.push({ bx: maoX, by: maoY, tx: maoX + Math.cos(ar - Math.PI / 2) * 112 * k, ty: maoY + Math.sin(ar - Math.PI / 2) * 112 * k });
        if (e.trail.length > 7) e.trail.shift();
    } else if (e.trail.length) {
        e.trail.shift();
    }

    if (e.atacando && !usaEscudo) {
        const p = clamp(1 - (e.cooldownAtaque / 9), 0, 1);
        if (p > .3 && p < .75) {
            const k = (p - .3) / .45;
            c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - k) * .55;
            c.strokeStyle = 'rgba(225,242,255,1)'; c.lineWidth = h * .06 * (1 - k * .6); c.lineCap = 'round';
            c.beginPath(); c.arc(h * .05, -h * .5, h * 1.05, -1.5 + k * 2.2, -1.1 + k * 2.2); c.stroke();
            c.restore();
        }
    }
    c.restore();
}

export function renderPersonagem(e) {
    const c = e.sctx, CL = ambiente.CL;
    c.setTransform(camadas.ESC, 0, 0, camadas.ESC, 0, 0); c.clearRect(0, 0, SPR_W, SPR_H);
    c.save();
    c.translate(SPR_W / 2, SPR_PES);
    if (e.direcao === -1) c.scale(-1, 1);
    c.scale(1 / e.squash, e.squash);
    desenharCorpo(c, e);
    c.restore();

    c.setTransform(camadas.ESC, 0, 0, camadas.ESC, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    const gl = c.createLinearGradient(ambiente.luzDir < 0 ? SPR_W : 0, 0, ambiente.luzDir < 0 ? 0 : SPR_W, 0);
    gl.addColorStop(0, `rgba(255,246,222,${(.16 * CL.luz.int).toFixed(3)})`);
    gl.addColorStop(.45, 'rgba(0,0,0,0)');
    gl.addColorStop(1, 'rgba(10,16,30,.3)');
    c.fillStyle = gl; c.fillRect(0, 0, SPR_W, SPR_H);

    const amb = CL.ambiente;
    c.fillStyle = `rgba(${(amb[0] * 110) | 0},${(amb[1] * 110) | 0},${(amb[2] * 110) | 0},.14)`;
    c.fillRect(0, 0, SPR_W, SPR_H);

    const gb = c.createLinearGradient(0, SPR_PES - e.height, 0, SPR_PES);
    gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = gb; c.fillRect(0, 0, SPR_W, SPR_H);

    if (e.flash > 0) {
        c.fillStyle = `rgba(255,${180 - e.flash * 120 | 0},${150 - e.flash * 130 | 0},${(e.flash * .75).toFixed(3)})`;
        c.fillRect(0, 0, SPR_W, SPR_H);
    }
    if (e.feridas && e.feridas.length && C.video.sangue !== false) {
        for (const f of e.feridas) {
            f.t++; const r = f.r, len = Math.min(r * 3 + f.t * .12, 70);
            const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
            g.addColorStop(0, 'rgba(120,4,8,.95)'); g.addColorStop(.7, 'rgba(150,8,14,.8)'); g.addColorStop(1, 'rgba(150,8,14,0)');
            c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, r, 0, TAU); c.fill();
            c.strokeStyle = 'rgba(135,6,12,.75)'; c.lineWidth = Math.max(2, r * .28); c.lineCap = 'round';
            c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + f.dx * len * .12, f.y + len); c.stroke();
        }
    }
    c.globalCompositeOperation = 'source-over';
}

export function blitPersonagem(c, e) {
    if (e.morto) return;
    const CL = ambiente.CL;
    const px = e.x + e.width / 2 - SPR_W / 2, py = e.y + e.height - SPR_PES;
    const ar = clamp((Y_CHAO - e.height - e.y) / 220, 0, 1);
    const som = C.video.sombras;

    if (som === 'suave') {
        const xSil = camadas.xSil;
        xSil.setTransform(1, 0, 0, 1, 0, 0); xSil.clearRect(0, 0, camadas.SPR_RW, camadas.SPR_RH);
        xSil.drawImage(e.spr, 0, 0);
        xSil.globalCompositeOperation = 'source-in';
        xSil.fillStyle = '#000'; xSil.fillRect(0, 0, camadas.SPR_RW, camadas.SPR_RH);
        xSil.globalCompositeOperation = 'source-over';
        c.save();
        c.filter = 'blur(5px)';
        c.globalAlpha = (CL.sombra + .12) * (1 - ar * .55);
        c.translate(e.x + e.width / 2, Y_CHAO + 6);
        const s = 1 - ar * .28;
        c.transform(s, 0, ambiente.luzDir * .85 * s, -0.3 * s, 0, 0);
        c.drawImage(camadas.cSilhueta, -SPR_W / 2, -SPR_PES, SPR_W, SPR_H);
        c.restore();
    }

    if (som !== 'nenhuma') {
        c.save(); c.globalAlpha = (1 - ar) * .45;
        const gc = c.createRadialGradient(e.x + e.width / 2, Y_CHAO + 4, 2, e.x + e.width / 2, Y_CHAO + 4, e.width * .6);
        gc.addColorStop(0, 'rgba(0,0,0,.6)'); gc.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gc; c.beginPath(); c.ellipse(e.x + e.width / 2, Y_CHAO + 4, e.width * .6, 12, 0, 0, TAU); c.fill();
        c.restore();
    }

    c.drawImage(e.spr, px, py, SPR_W, SPR_H);

    const S = SKINS[e.skin];
    if (S && S.emissivo && C.video.bloom) {
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .2; c.filter = 'blur(7px)';
        c.drawImage(e.spr, px, py, SPR_W, SPR_H); c.restore();
    }
}

export function atualizarAnim(e) {
    const dx = e.x - e.prevX; e.prevX = e.x; e.velVis = lerp(e.velVis, dx, .4);
    const vel = Math.abs(dx);
    e.mov = lerp(e.mov, clamp(vel / VEL_ANDAR, 0, 1), .22);
    if (!e.noChao) e.fase += .1; else e.fase += .028 + vel * .052;
    if (e.flash > 0) e.flash -= .09;

    const ar = clamp((Y_CHAO - e.height - e.y) / 220, 0, 1);
    if (e.arAnt > .2 && ar < .02) { e.squash = 1.18; poeira(e.x + e.width / 2, Y_CHAO + 4, 7, 1.3); }
    e.arAnt = ar;
    e.squash = lerp(e.squash, 1, .16);

    if (e.noChao && vel > 6) {
        e.passoLado += vel;
        if (e.passoLado > 150) {
            e.passoLado = 0;
            poeira(e.x + e.width / 2 - Math.sign(dx) * 16, Y_CHAO + 4, 2, .6);
            if (ambiente.CL.chuva > 0 && C.video.chuva) respingo(e.x + e.width / 2, Y_CHAO + rnd(6, 20));
        }
    }
}
