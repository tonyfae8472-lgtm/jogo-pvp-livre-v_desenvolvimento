/**
 * @file scripts/efeitos.js
 * @description Sistema de partículas (faíscas, poeira, anéis, arcos, vagalumes, textos de dano),
 * manchas persistentes de sangue (cSangue) e física de ragdoll Verlet com gore opcional.
 */

import { C, V_WIDTH, V_HEIGHT, Y_CHAO, LARG_BARREIRA, GRAVIDADE, TAU, clamp, lerp, rnd, rint, novaCamada } from './config.js';
import { escalaPart } from './resgate.js';
import { camadas, glow } from './canvas-layout.js';
import { ambiente } from './clima.js';

/** Estado mutável compartilhado dos efeitos visuais, ragdoll e partículas. */
export const fx = {
    manchas: [],
    rag: null,
    lente: [],
    jorros: [],
    particulas: [],
    flutuantes: [],
    ambientes: []
};

/* ==================================================================
   SANGUE, RAGDOLL E GORE
   ================================================================== */
let cSangue = null, xSangue = null, nSangue = 0;

export function sangrar(x, y, n, dir, f) {
    if (C.video.sangue === false || fx.particulas.length > 2400) return;
    n = Math.round(n * clamp(escalaPart(), .5, 1.5));
    for (let i = 0; i < n; i++) {
        fx.particulas.push({
            x: x + rnd(-8, 8), y: y + rnd(-8, 8),
            vx: dir * rnd(1, 11) * f + rnd(-3, 3), vy: rnd(-13, -1) * f,
            g: .62, vida: 1, dec: .003, tam: rnd(2, 6.5), cor: '150,8,14', tipo: 'sangue', chao: Y_CHAO + rnd(0, 64)
        });
    }
}

export function jorrar(x, y, dir, forte) {
    if (C.video.sangue === false) return;
    fx.jorros.push({ pos: () => ({ x, y }), ang: () => 0, dir, t: 0, dur: forte ? 46 : 26, f: forte ? 1 : .55 });
}

export function passoJorros() {
    for (let i = fx.jorros.length - 1; i >= 0; i--) {
        const j = fx.jorros[i]; j.t++;
        if (j.t > j.dur || C.video.sangue === false) { fx.jorros.splice(i, 1); continue; }
        const ph = j.t % 22;
        if (ph < 9) {
            const P = j.pos(), a = j.ang(), pr = j.f * (1 - j.t / j.dur) * (1 - ph / 14);
            for (let n = 0; n < 3 && fx.particulas.length < 2400; n++) {
                const ang = -Math.PI / 2 + a * .6 + (j.dir || 0) * .55 + rnd(-.12, .12), v = rnd(15, 22) * pr + 2;
                fx.particulas.push({
                    x: P.x, y: P.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, g: .62, vida: 1, dec: .003,
                    tam: rnd(3.5, 6.5) * (.6 + pr * .5), cor: '150,8,14', tipo: 'sangue', chao: Y_CHAO + rnd(0, 64)
                });
            }
        }
    }
}

export function gotejar(e, f) {
    if (C.video.sangue === false || fx.particulas.length > 2400) return;
    const len = Math.min(f.r * 3 + f.t * .12, 70);
    fx.particulas.push({
        x: e.x + e.width / 2 + (f.x - 200), y: e.y + e.height - (286 - (f.y + len)),
        vx: 0, vy: 0, g: .35, vida: 1, dec: .003,
        tam: rnd(3, 5), cor: '150,8,14', tipo: 'sangue', chao: Y_CHAO + rnd(0, 40)
    });
}

const SG_Y0 = Y_CHAO - 20, SG_H = V_HEIGHT - SG_Y0 + 10;
function iniciarSangue() {
    if (!cSangue) { cSangue = novaCamada(V_WIDTH / 2, SG_H / 2); xSangue = cSangue.getContext('2d'); }
}
export function limparSangue() {
    if (xSangue) { xSangue.setTransform(1, 0, 0, 1, 0, 0); xSangue.clearRect(0, 0, cSangue.width, cSangue.height); }
    nSangue = 0;
}

function pintarMancha(c, m) {
    const sc = m.t < 120 ? .55 + .45 * (1 - Math.pow(1 - m.t / 120, 3)) : 1;
    const k = clamp(m.t / 150, 0, 1);
    const col = `rgb(${lerp(172, 92, k) | 0},${lerp(14, 6, k) | 0},${lerp(20, 10, k) | 0})`;
    c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
    for (const l of m.lobos) { c.beginPath(); c.ellipse(m.x + l.dx * sc, m.y + l.dy * sc, l.rx * sc, l.ry * sc, 0, 0, TAU); c.fill(); }
    for (const f of m.fios) {
        c.lineWidth = f.w; c.beginPath(); c.moveTo(m.x, m.y);
        c.lineTo(m.x + Math.cos(f.a) * f.l * sc, m.y + Math.sin(f.a) * f.l * .3 * sc); c.stroke();
    }
    if (k < .7) {
        const l = m.lobos[0]; c.globalAlpha = (1 - k / .7) * .55; c.fillStyle = '#ffb0b0';
        c.beginPath(); c.ellipse(m.x - l.rx * .25, m.y - l.ry * .3, l.rx * .3, l.ry * .25, 0, 0, TAU); c.fill();
        c.globalAlpha = 1;
    }
}

/** Transfere manchas estabilizadas para a camada estática cSangue para economizar CPU. */
function assarMancha(m) {
    iniciarSangue(); m.t = 150;
    xSangue.save(); xSangue.setTransform(.5, 0, 0, .5, 0, -SG_Y0 * .5); pintarMancha(xSangue, m); xSangue.restore();
    nSangue++;
}

function atualizarManchas() {
    for (let i = fx.manchas.length - 1; i >= 0; i--) {
        const m = fx.manchas[i]; m.t++;
        if (m.t > 150) { assarMancha(m); fx.manchas.splice(i, 1); }
    }
}

export function addMancha(x, y, r) {
    if (C.video.sangue === false) return;
    const rx = r * rnd(1.4, 2.6), lobos = [{ dx: 0, dy: 0, rx, ry: rx * rnd(.26, .36) }];
    for (let i = rint(1, 3); i > 0; i--) {
        const s = rx * rnd(.25, .55);
        lobos.push({ dx: rnd(-1.2, 1.2) * rx, dy: rnd(-.3, .3) * rx * .3, rx: s, ry: s * .32 });
    }
    const fios = [];
    for (let i = rint(2, 5); i > 0; i--) {
        fios.push({ a: (Math.random() < .5 ? 0 : Math.PI) + rnd(-.35, .35), l: rx * rnd(1.3, 3), w: Math.max(1, rx * rnd(.05, .12)) });
    }
    if (fx.manchas.length > 150) assarMancha(fx.manchas.shift());
    fx.manchas.push({ x, y, lobos, fios, t: 0 });
}

export function ferir(e, d) {
    if (C.video.sangue === false || !e.feridas) return;
    if (e.feridas.length > 16) e.feridas.shift();
    e.feridas.push({ x: 200 + rnd(-26, 26), y: rnd(172, 262), r: rnd(6, 11) * (d > 4 ? 1.5 : .8), t: 0, dx: rnd(-1, 1) });
}

export function jato(x, y, dir, forte) {
    if (C.video.sangue === false) return;
    fx.particulas.push({ x, y, vx: 0, vy: 0, g: 0, vida: 1, dec: .1, tam: forte ? 46 : 28, dir, cor: '165,10,18', tipo: 'arco', tam2: rnd(.5, 1.1) });
    for (let i = forte ? 5 : 2; i > 0; i--) {
        addP({ x: x + rnd(-12, 12), y: y + rnd(-12, 12), vx: dir * rnd(.5, 4), vy: rnd(-2, .5), g: -.01, tam: rnd(14, 30), cor: '150,10,16', dec: rnd(.02, .035), tipo: 'poeira' });
    }
}

export function desenharLente(c) {
    if (!fx.lente.length || C.video.sangue === false) return;
    c.save(); c.lineCap = 'round';
    for (const b of fx.lente) {
        b.a -= .0022; if (b.a <= 0) continue; b.dl += b.v;
        c.globalAlpha = clamp(b.a, 0, 1) * .85; c.fillStyle = '#7a060c'; c.strokeStyle = '#7a060c';
        c.lineWidth = b.r * .35; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x, b.y + b.dl); c.stroke();
        c.beginPath(); c.ellipse(b.x, b.y, b.r, b.r * 1.1, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,150,150,.35)';
        c.beginPath(); c.ellipse(b.x - b.r * .3, b.y - b.r * .35, b.r * .25, b.r * .15, -.5, 0, TAU); c.fill();
    }
    c.restore();
}

export function desenharManchas(c) {
    if (C.video.sangue === false) return;
    c.save();
    if (nSangue > 0 && cSangue) { c.globalAlpha = .92; c.drawImage(cSangue, 0, SG_Y0, V_WIDTH, SG_H); c.globalAlpha = 1; }
    for (const m of fx.manchas) pintarMancha(c, m);
    const R = fx.rag;
    if (R && R.pool > 0) {
        const k = clamp(R.t / 700, 0, 1);
        c.fillStyle = `rgb(${lerp(150, 95, k) | 0},${lerp(10, 5, k) | 0},${lerp(16, 9, k) | 0})`;
        for (const l of R.lobos) {
            const rr = R.pool * l.k;
            c.beginPath(); c.ellipse(R.poolX + l.dx * R.pool, Y_CHAO + 26 + l.dy * R.pool, rr, rr * .3, 0, 0, TAU); c.fill();
        }
        if (k < .8) {
            c.globalAlpha = (1 - k) * .4; c.fillStyle = '#ffb0b0';
            c.beginPath(); c.ellipse(R.poolX - R.pool * .25, Y_CHAO + 22, R.pool * .35, R.pool * .07, 0, 0, TAU); c.fill();
        }
    }
    c.restore();
}

const angV = (dx, dy) => Math.atan2(dx, -dy);

function fatiar(e, sx, sy, sw, sh, corte) {
    const ESC = camadas.ESC;
    const cv = novaCamada(Math.round(sw * ESC), Math.round(sh * ESC)), c = cv.getContext('2d');
    c.drawImage(e.spr, sx * ESC, sy * ESC, sw * ESC, sh * ESC, 0, 0, cv.width, cv.height);
    if (corte) {
        c.globalCompositeOperation = 'source-atop';
        const faixa = (y0, y1) => {
            const g = c.createLinearGradient(0, y0, 0, y1);
            g.addColorStop(0, 'rgba(160,6,12,.95)'); g.addColorStop(1, 'rgba(160,6,12,0)');
            c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), cv.width, Math.abs(y1 - y0));
        };
        if (corte.includes('t')) faixa(0, cv.height * .3);
        if (corte.includes('b')) faixa(cv.height, cv.height * .7);
    }
    return { cv, w: sw, h: sh };
}

/** Ativa a simulação ragdoll de morte do lutador derrotado. */
export function matar(e, dir, dano) {
    if (C.video.sangue === false) return;
    const gore = C.video.gore !== false, forte = dano > 4, cx = e.x + e.width / 2, y0 = e.y;
    const sevC = gore && forte && Math.random() < .55;
    const sevE = gore && forte && Math.random() < .28;
    const sevD = gore && forte && Math.random() < .28;
    const mk = (x, y, img, solto) => ({ x, y, px: x, py: y, img, solto, ang: 0, spin: solto ? rnd(-.35, .35) : 0, a0: 0 });
    const LL = mk(cx - 24, y0 + 118, fatiar(e, 150, 256, 52, 36, sevE ? 't' : ''), sevE);
    const LR = mk(cx + 24, y0 + 118, fatiar(e, 198, 256, 52, 36, sevD ? 't' : ''), sevD);
    const T  = mk(cx, y0 + 75,  fatiar(e, 120, 206, 160, 50, (sevC ? 't' : '') + ((sevE || sevD) ? 'b' : '')), false);
    const H  = mk(cx, y0 + 12,  fatiar(e, 160, 130, 80, 76, sevC ? 'b' : ''), sevC);
    const L1 = Math.hypot(24, 43), L2 = 63;
    const cons = [
        { a: LL, b: T, len: L1, on: !sevE }, { a: LR, b: T, len: L1, on: !sevD }, { a: H, b: T, len: L2, on: !sevC },
        { a: LL, b: LR, len: 30, min: 1 }, { a: H, b: LL, len: 60, min: 1 }, { a: H, b: LR, len: 60, min: 1 }
    ];
    const f = forte ? 1 : .6;
    [LL, LR, T, H].forEach(p => {
        const vx = dir * rnd(8, 17) * f, vy = -rnd(6, 15) * f;
        p.px = p.x - vx; p.py = p.y - vy;
    });
    H.px -= dir * rnd(0, 5); H.py += rnd(2, 8);
    LL.a0 = angV(LL.x - T.x, LL.y - T.y);
    LR.a0 = angV(LR.x - T.x, LR.y - T.y);
    const R = {
        ps: [LL, LR, T, H], LL, LR, T, H, cons, sevC, sevE, sevD, t: 0, pool: 0, poolX: cx,
        poolMax: gore ? 170 : 80,
        lobos: Array.from({ length: 6 }, () => ({ dx: rnd(-.5, .5), k: rnd(.45, 1), dy: rnd(-.1, .15) }))
    };
    fx.rag = R;
    e.morto = true;
    sangrar(cx, y0 + 65, gore ? 80 : 30, dir, 1.5);
    const pescoco = () => ({ x: R.T.x + Math.sin(R.T.ang) * 30, y: R.T.y - Math.cos(R.T.ang) * 30 });
    fx.jorros.push({ pos: sevC ? pescoco : () => ({ x: R.T.x, y: R.T.y - 8 }), ang: () => R.T.ang, dir, t: 0, dur: sevC ? 200 : 120, f: sevC ? 1.3 : .8 });
    if (sevE) fx.jorros.push({ pos: () => ({ x: R.T.x - Math.sin(R.T.ang) * 22 - 8, y: R.T.y + Math.cos(R.T.ang) * 22 }), ang: () => R.T.ang, dir: -1, t: 0, dur: 110, f: .7 });
    if (sevD) fx.jorros.push({ pos: () => ({ x: R.T.x - Math.sin(R.T.ang) * 22 + 8, y: R.T.y + Math.cos(R.T.ang) * 22 }), ang: () => R.T.ang, dir: 1, t: 0, dur: 110, f: .7 });
    if (gore) for (let i = 0; i < 10; i++) sangrar(cx + rnd(-30, 30), y0 + rnd(20, 110), 3, dir, rnd(.8, 1.8));
}

export function passoRagdoll() {
    const R = fx.rag; if (!R) return;
    R.t++;
    const floor = Y_CHAO + 16;
    for (const p of R.ps) {
        const vx = (p.x - p.px) * .992, vy = (p.y - p.py) * .992;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + GRAVIDADE * .9;
        if (p.solto) p.ang += p.spin * clamp(Math.abs(vx) + Math.abs(vy), 0, 1);
    }
    for (let it = 0; it < 5; it++) {
        for (const k of R.cons) {
            if (k.on === false) continue;
            const dx = k.b.x - k.a.x, dy = k.b.y - k.a.y, d = Math.hypot(dx, dy) || 1e-4;
            if (k.min && d >= k.len) continue;
            const s = (d - k.len) / d * .5;
            k.a.x += dx * s; k.a.y += dy * s; k.b.x -= dx * s; k.b.y -= dy * s;
        }
        for (const p of R.ps) {
            p.x = clamp(p.x, LARG_BARREIRA, V_WIDTH - LARG_BARREIRA);
            if (p.y > floor) p.y = floor;
        }
    }
    for (const p of R.ps) {
        if (p.y >= floor - .5) {
            const vy = p.y - p.py;
            p.py = vy > 3 ? p.y + vy * .25 : p.y;
            p.px = p.x - (p.x - p.px) * .8;
            if (p.solto) p.spin *= .97;
        }
    }
    const { LL, LR, T, H } = R;
    if (!R.sevC) H.ang = angV(H.x - T.x, H.y - T.y);
    if (!R.sevE) LL.ang = angV(LL.x - T.x, LL.y - T.y) - LL.a0;
    if (!R.sevD) LR.ang = angV(LR.x - T.x, LR.y - T.y) - LR.a0;
    const m = (!R.sevE && !R.sevD) ? { x: (LL.x + LR.x) / 2, y: (LL.y + LR.y) / 2 } : (!R.sevE ? LL : (!R.sevD ? LR : null));
    if (m) T.ang = angV(T.x - m.x, T.y - m.y) * (m === LL || m === LR ? .6 : 1);
    else T.ang += T.spin * .2;
    if (R.t === 30) R.poolX = T.x;
    if (R.t > 25) R.pool = Math.min(R.poolMax, R.pool + .6);
}

export function desenharRagdoll(c) {
    const R = fx.rag; if (!R || C.video.sangue === false) return;
    c.save();
    for (const p of R.ps) {
        c.save(); c.translate(p.x, p.y); c.rotate(p.ang);
        c.drawImage(p.img.cv, -p.img.w / 2, -p.img.h / 2, p.img.w, p.img.h);
        c.restore();
    }
    c.restore();
}

/* ==================================================================
   PARTÍCULAS E TEXTOS FLUTUANTES
   ================================================================== */
const MAX_PART = 900;

export function addP(p) {
    if (fx.particulas.length < MAX_PART * clamp(escalaPart(), .3, 1.5)) {
        fx.particulas.push(Object.assign({ vx: 0, vy: 0, g: .42, vida: 1, dec: .02, tam: 4, cor: '255,255,255', tipo: 'faisca' }, p));
    }
}

export function faiscas(x, y, n, cor, forca) {
    const lim = Math.round(n * escalaPart()); if (lim <= 0) return;
    for (let i = 0; i < lim; i++) {
        const a = rnd(0, TAU), v = rnd(3, 13) * forca;
        addP({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, g: .55, tam: rnd(1.6, 4.4), cor, dec: rnd(.028, .06), tipo: 'faisca' });
    }
}

export function poeira(x, y, n, forca) {
    const lim = Math.round(n * escalaPart()); if (lim <= 0) return;
    for (let i = 0; i < lim; i++) {
        const a = rnd(-Math.PI, 0), v = rnd(1, 5) * (forca || 1);
        addP({ x: x + rnd(-14, 14), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, g: .06, tam: rnd(7, 22), cor: '190,168,132', dec: rnd(.014, .03), tipo: 'poeira' });
    }
}

export function respingo(x, y) {
    if (escalaPart() <= 0) return;
    for (let i = 0; i < 3; i++) {
        const a = rnd(-2.6, -.5), v = rnd(2, 5);
        addP({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .5, tam: rnd(1, 2.4), cor: '200,228,245', dec: .06, tipo: 'faisca' });
    }
}

export function anel(x, y, cor) { if (escalaPart() > 0) addP({ x, y, vx: 0, vy: 0, g: 0, tam: 8, cor, dec: .07, tipo: 'anel' }); }
export function textoDano(x, y, v, forte) { if (C.video.numerosDano) fx.flutuantes.push({ x, y, v, t: 0, forte }); }
export function textoBloqueio(x, y) { if (C.video.numerosDano) fx.flutuantes.push({ x, y, v: 0, t: 0, forte: false, txt: 'BLOQUEOU!', cor: '#7fdcff' }); }

export function gerarAmbientes() {
    const CL = ambiente.CL;
    fx.ambientes = [];
    if (!CL || escalaPart() <= 0) return;
    const n = Math.round((CL.vagalumes ? CL.vagalumes : (CL.chuva > 0 ? 0 : 34)) * clamp(escalaPart(), .3, 1.3));
    for (let i = 0; i < n; i++) {
        fx.ambientes.push({ x: rnd(0, V_WIDTH), y: rnd(Y_CHAO - 330, V_HEIGHT - 10), a: rnd(0, TAU), v: rnd(.2, .8), tam: rnd(1.5, 3.6), fase: rnd(0, TAU), vaga: !!CL.vagalumes });
    }
}

export function moverAmbientes() {
    fx.ambientes.forEach(p => {
        p.a += rnd(-.05, .05); p.x += Math.cos(p.a) * p.v + ambiente.CL.vento * .25; p.y += Math.sin(p.a) * p.v * .5;
        if (p.x > V_WIDTH + 20) p.x = -20;
        if (p.x < -20) p.x = V_WIDTH + 20;
        if (p.y > V_HEIGHT) p.y = Y_CHAO - 330;
        if (p.y < Y_CHAO - 340) p.y = V_HEIGHT - 10;
    });
}

export function desenharAmbientes(c) {
    if (!fx.ambientes.length) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    const gv = glow('190,255,120'), gw = glow('255,240,200');
    fx.ambientes.forEach(p => {
        const pulso = p.vaga ? (.35 + .65 * Math.max(0, Math.sin(ambiente.tempo * .045 + p.fase))) : (.35 + .25 * Math.sin(ambiente.tempo * .02 + p.fase));
        const r = p.tam * (p.vaga ? 9 : 5);
        c.globalAlpha = .7 * pulso;
        c.drawImage(p.vaga ? gv : gw, p.x - r, p.y - r, r * 2, r * 2);
    });
    c.restore();
}

export function atualizarParticulas() {
    atualizarManchas();
    for (let i = fx.particulas.length - 1; i >= 0; i--) {
        const p = fx.particulas[i];
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .985; p.vida -= p.dec;
        if (p.tipo === 'sangue') p.vx *= .975;
        if (p.tipo === 'sangue' && p.vy > 0 && p.y >= p.chao) {
            addMancha(p.x, p.chao, p.tam);
            if (p.tam > 3.5) {
                for (let j = 0; j < 3; j++) {
                    fx.particulas.push({ x: p.x, y: p.chao - 2, vx: rnd(-3, 3), vy: rnd(-5, -1.5), g: .6, vida: 1, dec: .01, tam: rnd(1, 2.2), cor: '150,8,14', tipo: 'sangue', chao: p.chao });
                }
            }
            fx.particulas.splice(i, 1); continue;
        }
        if (p.vida <= 0 || p.y > V_HEIGHT + 60) fx.particulas.splice(i, 1);
    }
    for (let i = fx.flutuantes.length - 1; i >= 0; i--) {
        fx.flutuantes[i].t++;
        if (fx.flutuantes[i].t > 62) fx.flutuantes.splice(i, 1);
    }
}

export function desenharParticulas(c) {
    c.save();
    for (const p of fx.particulas) {
        if (p.tipo === 'faisca') {
            c.globalCompositeOperation = 'lighter';
            const r = p.tam * p.vida;
            c.globalAlpha = clamp(p.vida, 0, 1);
            c.drawImage(glow(p.cor), p.x - r * 4, p.y - r * 4, r * 8, r * 8);
            c.strokeStyle = `rgba(${p.cor},${clamp(p.vida, 0, 1).toFixed(2)})`;
            c.lineWidth = r * .9; c.lineCap = 'round';
            c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6); c.stroke();
        } else if (p.tipo === 'arco') {
            c.globalCompositeOperation = 'source-over';
            const k = 1 - p.vida, L = p.tam * (3 + k * 9) * p.tam2 * 2;
            c.globalAlpha = clamp(p.vida * 1.2, 0, 1); c.strokeStyle = `rgb(${p.cor})`; c.lineCap = 'round';
            c.lineWidth = Math.max(1, p.tam * .28 * p.vida);
            c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(p.x + p.dir * L * .55, p.y - L * .55, p.x + p.dir * L, p.y - L * .1 + k * L * .35); c.stroke();
            c.lineWidth = Math.max(1, c.lineWidth * .5);
            c.beginPath(); c.moveTo(p.x, p.y + 4); c.quadraticCurveTo(p.x + p.dir * L * .4, p.y - L * .25, p.x + p.dir * L * .8, p.y + L * .1 + k * L * .3); c.stroke();
        } else if (p.tipo === 'sangue') {
            c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
            c.strokeStyle = 'rgb(140,8,14)'; c.lineCap = 'round';
            c.lineWidth = p.tam * 1.05; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5); c.stroke();
            c.strokeStyle = 'rgba(95,4,8,.55)'; c.lineWidth = p.tam * .45; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5); c.stroke();
            c.fillStyle = 'rgba(255,130,130,.45)'; c.beginPath(); c.arc(p.x - p.tam * .2, p.y - p.tam * .2, p.tam * .25, 0, TAU); c.fill();
        } else if (p.tipo === 'poeira') {
            c.globalCompositeOperation = 'source-over';
            c.globalAlpha = p.vida * .45; c.fillStyle = `rgb(${p.cor})`;
            c.beginPath(); c.arc(p.x, p.y, p.tam * (2 - p.vida), 0, TAU); c.fill();
        } else {
            c.globalCompositeOperation = 'lighter';
            const r = (1 - p.vida) * 130;
            c.globalAlpha = 1; c.strokeStyle = `rgba(${p.cor},${(p.vida * .75).toFixed(2)})`;
            c.lineWidth = 7 * p.vida; c.beginPath(); c.ellipse(p.x, p.y, r, r * .62, 0, 0, TAU); c.stroke();
        }
    }
    c.restore();

    if (!fx.flutuantes.length) return;
    c.save(); c.textAlign = 'center'; c.lineJoin = 'round';
    for (const f of fx.flutuantes) {
        const p = f.t / 62, y = f.y - p * 90, a = 1 - p * p;
        const esc = f.forte ? (1 + Math.max(0, .5 - p) * .9) : 1;
        c.globalAlpha = a;
        c.font = `800 ${(f.forte ? 54 : 38) * esc}px 'Segoe UI',sans-serif`;
        const txt = f.txt || ('-' + f.v);
        c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(txt, f.x, y);
        c.fillStyle = f.cor || (f.forte ? '#ffd45c' : '#dfe7ee'); c.fillText(txt, f.x, y);
    }
    c.restore();
}
