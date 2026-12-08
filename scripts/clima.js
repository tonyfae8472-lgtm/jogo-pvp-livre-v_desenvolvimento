/**
 * @file scripts/clima.js
 * @description Perfis climáticos, geração procedural das camadas estáticas do cenário
 * (céu, montanhas, árvores, muralhas, chão, grama, primeiro plano) e simulação dinâmica
 * de nuvens, chuva, poças, névoa, raios de luz e relâmpagos.
 */

import { C, V_WIDTH, V_HEIGHT, Y_CHAO, LARG_BARREIRA, TAU, clamp, rnd, rint, mix, variar, novaCamada } from './config.js';
import { escalaPart } from './resgate.js';
import { somTrovao } from './audio.js';
import { camadas, base } from './canvas-layout.js';
import { respingo, gerarAmbientes } from './efeitos.js';

export const CLIMAS = [
    {
        nome: "Manhã clara", peso: 24,
        ceu: [[0, "#12437f"], [.34, "#2f7cc0"], [.68, "#8fc9e8"], [1, "#e7f3fa"]],
        luz: { x: 1470, y: 190, r: 104, cor: "255,246,214", int: 1, lua: false },
        ambiente: [1.0, .98, .92], sombra: .34, nevoa: .16, nevoaCor: "214,234,247",
        chuva: 0, vento: .9, raios: false, estrelas: 0, vagalumes: 0, tinta: "rgba(255,225,170,.06)"
    },
    {
        nome: "Pôr do sol", peso: 18,
        ceu: [[0, "#1d1140"], [.3, "#6b2f63"], [.58, "#d2603f"], [.82, "#f2a45c"], [1, "#ffd9a0"]],
        luz: { x: 300, y: 690, r: 132, cor: "255,186,96", int: 1.25, lua: false },
        ambiente: [1.06, .86, .7], sombra: .42, nevoa: .3, nevoaCor: "255,190,140",
        chuva: 0, vento: .6, raios: false, estrelas: 40, vagalumes: 12, tinta: "rgba(255,140,50,.12)"
    },
    {
        nome: "Céu nublado", peso: 13,
        ceu: [[0, "#2d3a48"], [.45, "#54646f"], [.8, "#8d9aa2"], [1, "#c3ccd1"]],
        luz: { x: 1120, y: 250, r: 90, cor: "226,236,244", int: .45, lua: false },
        ambiente: [.86, .9, .95], sombra: .18, nevoa: .34, nevoaCor: "190,203,212",
        chuva: 0, vento: 1.5, raios: false, estrelas: 0, vagalumes: 0, tinta: "rgba(120,150,180,.08)"
    },
    {
        nome: "Tempestade", peso: 14,
        ceu: [[0, "#0a0f16"], [.42, "#1d2a35"], [.78, "#3b4a55"], [1, "#5d6d75"]],
        luz: { x: 960, y: 150, r: 70, cor: "180,205,225", int: .28, lua: false },
        ambiente: [.72, .8, .92], sombra: .12, nevoa: .42, nevoaCor: "140,158,172",
        chuva: 1, vento: 2.6, raios: true, estrelas: 0, vagalumes: 0, tinta: "rgba(70,110,150,.16)"
    },
    {
        nome: "Noite estrelada", peso: 14,
        ceu: [[0, "#02040c"], [.38, "#07122b"], [.72, "#12294d"], [1, "#2b4a72"]],
        luz: { x: 1520, y: 200, r: 62, cor: "214,232,255", int: .5, lua: true },
        ambiente: [.55, .68, 1.0], sombra: .28, nevoa: .2, nevoaCor: "70,96,138",
        chuva: 0, vento: .7, raios: false, estrelas: 340, vagalumes: 46, tinta: "rgba(30,60,120,.2)"
    },
    {
        nome: "Névoa da manhã", peso: 10,
        ceu: [[0, "#4a5f72"], [.4, "#89a2ad"], [.75, "#c5d3d6"], [1, "#eef3f2"]],
        luz: { x: 620, y: 330, r: 112, cor: "255,244,222", int: .6, lua: false },
        ambiente: [1.0, .99, .96], sombra: .14, nevoa: .72, nevoaCor: "226,236,238",
        chuva: 0, vento: .5, raios: false, estrelas: 0, vagalumes: 0, tinta: "rgba(220,235,240,.12)"
    },
    {
        nome: "Chuva fina", peso: 10,
        ceu: [[0, "#1a2630"], [.45, "#3a4d59"], [.8, "#6c8089"], [1, "#a4b6ba"]],
        luz: { x: 1300, y: 220, r: 78, cor: "205,222,232", int: .32, lua: false },
        ambiente: [.8, .87, .95], sombra: .16, nevoa: .45, nevoaCor: "168,186,194",
        chuva: .55, vento: 1.4, raios: false, estrelas: 0, vagalumes: 0, tinta: "rgba(90,130,160,.12)"
    }
];

/** Estado mutável de atmosfera, iluminação e relâmpagos. */
export const ambiente = {
    CL: null,
    luzDir: -1,
    tempo: 0,
    ventoFase: 0,
    flash: 0,
    raioPath: null,
    raioVida: 0
};

export function escolherClima(forcado) {
    if (typeof forcado === 'number' && CLIMAS[forcado]) return CLIMAS[forcado];
    let total = 0;
    CLIMAS.forEach(c => total += c.peso);
    let r = Math.random() * total;
    for (const c of CLIMAS) {
        r -= c.peso;
        if (r <= 0) return c;
    }
    return CLIMAS[0];
}

export function sortearClima() {
    ambiente.CL = escolherClima(C.video.clima === 'auto' ? undefined : parseInt(C.video.clima));
    ambiente.luzDir = ambiente.CL.luz.x > V_WIDTH / 2 ? -1 : 1;
    camadas.gradVinheta = null;
    gerarGotas(); gerarNuvens(); gerarPocas(); gerarCamadas(); gerarAmbientes();
}

/* ==================================================================
   CAMADAS ESTÁTICAS DO CENÁRIO
   ================================================================== */
export function gerarCamadas() {
    gerarCeu();
    gerarMontanhas();
    gerarArvores();
    gerarChao();
    gerarGrama();
    gerarPrimeiroPlano();
}

function gerarCeu() {
    const CL = ambiente.CL;
    const c = camadas.xSky; base(c);
    const g = c.createLinearGradient(0, 0, 0, Y_CHAO + 70);
    CL.ceu.forEach(s => g.addColorStop(s[0], s[1]));
    c.fillStyle = g;
    c.fillRect(0, 0, V_WIDTH, Y_CHAO + 80);

    if (CL.estrelas) {
        for (let i = 0; i < CL.estrelas; i++) {
            const x = rnd(0, V_WIDTH), y = rnd(0, Y_CHAO * .88), r = rnd(.5, 2.1);
            const a = rnd(.2, 1) * (1 - y / (Y_CHAO * 1.05));
            c.fillStyle = `rgba(255,253,244,${a.toFixed(3)})`;
            c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
            if (r > 1.7) {
                const gg = c.createRadialGradient(x, y, 0, x, y, r * 7);
                gg.addColorStop(0, `rgba(255,255,240,${a * .5})`);
                gg.addColorStop(1, 'rgba(255,255,240,0)');
                c.fillStyle = gg; c.beginPath(); c.arc(x, y, r * 7, 0, TAU); c.fill();
            }
        }
        c.save(); c.globalAlpha = .16; c.translate(900, 240); c.rotate(-.24);
        for (let i = 0; i < 220; i++) {
            const x = rnd(-900, 900), y = rnd(-70, 70) * (1 - Math.abs(x) / 1100);
            c.fillStyle = 'rgba(200,215,255,' + rnd(.15, .6).toFixed(2) + ')';
            c.beginPath(); c.arc(x, y, rnd(.6, 2.4), 0, TAU); c.fill();
        }
        c.restore();
    }

    const L = CL.luz;
    const halo = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 7.5);
    halo.addColorStop(0, `rgba(${L.cor},${.95 * L.int})`);
    halo.addColorStop(.08, `rgba(${L.cor},${.55 * L.int})`);
    halo.addColorStop(.3, `rgba(${L.cor},${.16 * L.int})`);
    halo.addColorStop(1, `rgba(${L.cor},0)`);
    c.fillStyle = halo; c.beginPath(); c.arc(L.x, L.y, L.r * 7.5, 0, TAU); c.fill();

    const disco = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
    disco.addColorStop(0, 'rgba(255,255,255,1)');
    disco.addColorStop(.55, `rgba(${L.cor},.95)`);
    disco.addColorStop(1, `rgba(${L.cor},0)`);
    c.fillStyle = disco; c.beginPath(); c.arc(L.x, L.y, L.r, 0, TAU); c.fill();

    if (L.lua) {
        c.save(); c.globalCompositeOperation = 'destination-out';
        c.beginPath(); c.arc(L.x + L.r * .46, L.y - L.r * .3, L.r * .62, 0, TAU); c.fill();
        c.restore();
        c.fillStyle = 'rgba(150,172,200,.3)';
        [[-12, 10, 9], [16, 22, 6], [4, -16, 5]].forEach(m => {
            c.beginPath(); c.arc(L.x + m[0] * .9, L.y + m[1] * .9, m[2], 0, TAU); c.fill();
        });
    }

    const hz = c.createLinearGradient(0, Y_CHAO - 330, 0, Y_CHAO + 20);
    hz.addColorStop(0, `rgba(${CL.nevoaCor},0)`);
    hz.addColorStop(1, `rgba(${CL.nevoaCor},${.55 * CL.nevoa + .1})`);
    c.fillStyle = hz;
    c.fillRect(0, Y_CHAO - 330, V_WIDTH, 350);
}

function serra(c, yBase, alt, cor, alpha, semente, neve) {
    c.save(); c.globalAlpha = alpha;
    c.beginPath(); c.moveTo(0, V_HEIGHT); c.lineTo(0, yBase);
    const pts = [];
    for (let x = 0; x <= V_WIDTH; x += 14) {
        const y = yBase
            - alt * (.52 + .48 * Math.sin(x * .0015 + semente))
            * (.62 + .38 * Math.sin(x * .0043 + semente * 2.1))
            - alt * .2 * Math.sin(x * .0121 + semente * 4.7)
            - alt * .07 * Math.sin(x * .038 + semente * 9.3);
        pts.push([x, y]);
        c.lineTo(x, y);
    }
    c.lineTo(V_WIDTH, V_HEIGHT); c.closePath();
    c.fillStyle = cor; c.fill();
    if (neve) {
        c.save(); c.clip();
        c.fillStyle = 'rgba(255,255,255,.55)';
        pts.forEach(p => { if (p[1] < yBase - alt * .66) c.fillRect(p[0] - 8, p[1], 18, alt * .16); });
        c.restore();
    }
    c.restore();
}

function gerarMontanhas() {
    const CL = ambiente.CL;
    const c = camadas.xMont; base(c);
    const b = Y_CHAO + 6;
    serra(c, b, 470, mix('#8fa7bd', 1, 1), .34 * (1 - CL.nevoa * .4) + .2, 1.7, true);
    serra(c, b, 330, mix('#5a7188', 1, 1), .5, 4.2, true);
    serra(c, b, 215, mix('#3c5062', 1, 1), .72, 8.9, false);

    c.save(); c.globalAlpha = .85;
    for (let x = -20; x < V_WIDTH + 20; x += rint(9, 22)) {
        const h = rnd(26, 64), w = h * rnd(.32, .48), y = Y_CHAO - rnd(-2, 8);
        c.fillStyle = `rgba(${28 + rnd(0, 16) | 0},${44 + rnd(0, 22) | 0},${34 + rnd(0, 16) | 0},${rnd(.6, .95).toFixed(2)})`;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + w / 2, y - h); c.lineTo(x + w, y); c.closePath(); c.fill();
    }
    c.restore();

    const n = c.createLinearGradient(0, Y_CHAO - 430, 0, Y_CHAO);
    n.addColorStop(0, `rgba(${CL.nevoaCor},0)`);
    n.addColorStop(1, `rgba(${CL.nevoaCor},${.35 + CL.nevoa * .5})`);
    c.fillStyle = n;
    c.fillRect(0, Y_CHAO - 430, V_WIDTH, 432);
}

function galho(c, x, y, ang, comp, esp, prof, cor) {
    if (prof <= 0 || comp < 3) return;
    const x2 = x + Math.cos(ang) * comp, y2 = y + Math.sin(ang) * comp;
    c.strokeStyle = cor; c.lineWidth = esp; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
    galho(c, x2, y2, ang - rnd(.25, .66), comp * rnd(.62, .78), esp * .66, prof - 1, cor);
    galho(c, x2, y2, ang + rnd(.25, .66), comp * rnd(.62, .78), esp * .66, prof - 1, cor);
}

function copa(c, x, y, r, tom) {
    for (let i = 0; i < 26; i++) {
        const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * r;
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * .72, pr = r * rnd(.2, .36);
        const g = c.createRadialGradient(px - pr * .35, py - pr * .45, pr * .1, px, py, pr);
        g.addColorStop(0, mix(tom, 1.32, .95));
        g.addColorStop(.55, mix(tom, .92, .95));
        g.addColorStop(1, mix(tom, .5, .8));
        c.fillStyle = g; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
    }
}

function gerarArvores() {
    const CL = ambiente.CL;
    const c = camadas.xArv; base(c);
    const tomFolha = CL.nome === 'Noite estrelada' ? '#16301f' : (CL.nome === 'Pôr do sol' ? '#2f3a1c' : '#2c5a2e');
    const troncos = [[238, 1, -380], [1688, .92, -352], [96, .7, -250], [1834, .66, -236]];
    troncos.forEach(t => {
        const x = t[0], s = t[1], topo = Y_CHAO + t[2];
        const g = c.createLinearGradient(x - 22 * s, 0, x + 22 * s, 0);
        g.addColorStop(0, '#2b1d10'); g.addColorStop(.45, '#5b402a');
        g.addColorStop(.7, '#3d2a1a'); g.addColorStop(1, '#1e140b');
        c.fillStyle = g; c.beginPath();
        c.moveTo(x - 26 * s, Y_CHAO + 6);
        c.quadraticCurveTo(x - 13 * s, (Y_CHAO + topo) / 2, x - 9 * s, topo);
        c.lineTo(x + 9 * s, topo);
        c.quadraticCurveTo(x + 13 * s, (Y_CHAO + topo) / 2, x + 26 * s, Y_CHAO + 6);
        c.closePath(); c.fill();

        c.save(); c.globalAlpha = .32; c.strokeStyle = '#1a1109'; c.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
            const ox = rnd(-18, 18) * s;
            c.beginPath(); c.moveTo(x + ox, Y_CHAO); c.lineTo(x + ox * .4, topo + rnd(10, 80)); c.stroke();
        }
        c.restore();
        galho(c, x, topo + 22, -Math.PI / 2 - .2, 64 * s, 8 * s, 4, '#3d2a1a');
        galho(c, x, topo + 40, -Math.PI / 2 + .35, 52 * s, 7 * s, 4, '#3d2a1a');
        copa(c, x, topo - 26 * s, 132 * s, tomFolha);
    });
}

function pedra(c, x, y, r, tom) {
    c.save(); c.translate(x, y);
    c.beginPath();
    for (let i = 0; i <= 9; i++) {
        const a = i / 9 * TAU, rr = r * rnd(.75, 1.12);
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr * .72;
        i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath();
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, mix(tom, 1.45)); g.addColorStop(.5, mix(tom, 1)); g.addColorStop(1, mix(tom, .5));
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.4; c.stroke();
    c.restore();
}

function muralha(c, x0, larg) {
    const topo = Y_CHAO - 470;
    for (let y = topo; y < V_HEIGHT; y += 44) {
        const desl = ((y - topo) / 44) % 2 ? -32 : 0;
        for (let x = x0 + desl; x < x0 + larg + 40; x += 66) {
            const w = 64, h = 42;
            const g = c.createLinearGradient(x, y, x + w, y + h);
            const t = rnd(.82, 1.14);
            g.addColorStop(0, mix('#7a7468', 1.16 * t));
            g.addColorStop(.45, mix('#5f5a50', t));
            g.addColorStop(1, mix('#3b382f', .9 * t));
            c.save(); c.beginPath(); c.rect(x0 - 4, topo, larg + 8, V_HEIGHT - topo); c.clip();
            c.fillStyle = g; c.fillRect(x, y, w, h);
            c.strokeStyle = 'rgba(0,0,0,.42)'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
            c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x + 2, y + 2, w - 4, 4);
            if (Math.random() < .35) {
                c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.2;
                c.beginPath(); c.moveTo(x + rnd(6, 50), y + 4); c.lineTo(x + rnd(6, 58), y + h - 4); c.stroke();
            }
            if (Math.random() < .22) {
                c.fillStyle = 'rgba(74,110,52,.4)'; c.beginPath();
                c.ellipse(x + rnd(8, 56), y + rnd(4, 14), rnd(7, 18), rnd(3, 7), 0, 0, TAU); c.fill();
            }
            c.restore();
        }
    }
    for (let x = x0; x < x0 + larg; x += 54) {
        const g = c.createLinearGradient(x, topo - 42, x, topo);
        g.addColorStop(0, '#6e675c'); g.addColorStop(1, '#4a463d');
        c.fillStyle = g; c.fillRect(x, topo - 40, 38, 42);
        c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x + 2, topo - 38, 34, 5);
        c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.strokeRect(x, topo - 40, 38, 42);
    }
    const s = c.createLinearGradient(0, Y_CHAO - 10, 0, Y_CHAO + 60);
    s.addColorStop(0, 'rgba(0,0,0,.45)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = s; c.fillRect(x0 - 40, Y_CHAO - 10, larg + 80, 70);
}

function gerarChao() {
    const CL = ambiente.CL;
    const c = camadas.xChao; base(c);
    const yGrama = Y_CHAO, yTerra = V_HEIGHT - (V_HEIGHT * .12);
    const molhado = CL.chuva > 0;

    const gg = c.createLinearGradient(0, yGrama, 0, yTerra + 10);
    if (molhado) {
        gg.addColorStop(0, '#2c5f34'); gg.addColorStop(.5, '#1d4726'); gg.addColorStop(1, '#12301a');
    } else {
        gg.addColorStop(0, '#5aa04a'); gg.addColorStop(.45, '#3c8038'); gg.addColorStop(1, '#26591f');
    }
    c.fillStyle = gg;
    c.fillRect(0, yGrama - 4, V_WIDTH, yTerra - yGrama + 14);

    c.beginPath(); c.moveTo(0, yTerra);
    for (let x = 0; x <= V_WIDTH; x += 16) c.lineTo(x, yTerra + Math.sin(x * .021) * 5 + Math.sin(x * .07) * 3 + rnd(-2, 2));
    c.lineTo(V_WIDTH, V_HEIGHT); c.lineTo(0, V_HEIGHT); c.closePath();
    const gt = c.createLinearGradient(0, yTerra, 0, V_HEIGHT);
    gt.addColorStop(0, molhado ? '#4b3418' : '#7e5228');
    gt.addColorStop(.42, molhado ? '#33230f' : '#5a3818');
    gt.addColorStop(1, '#2a1a0a');
    c.fillStyle = gt; c.fill();

    c.save(); c.clip();
    for (let i = 0; i < 7; i++) {
        const y = yTerra + rnd(10, V_HEIGHT - yTerra);
        c.strokeStyle = `rgba(${rnd(120, 160) | 0},${rnd(85, 115) | 0},${rnd(50, 70) | 0},.22)`;
        c.lineWidth = rnd(2, 7); c.beginPath(); c.moveTo(0, y);
        for (let x = 0; x <= V_WIDTH; x += 40) c.lineTo(x, y + Math.sin(x * .01 + i) * 7);
        c.stroke();
    }
    for (let i = 0; i < 120; i++) pedra(c, rnd(0, V_WIDTH), rnd(yTerra + 6, V_HEIGHT), rnd(3, 11), '#6b6259');
    for (let i = 0; i < 14; i++)  pedra(c, rnd(0, V_WIDTH), rnd(yTerra + 16, V_HEIGHT - 10), rnd(14, 30), '#6f6960');
    c.restore();

    for (let i = 0; i < 12; i++) pedra(c, rnd(60, V_WIDTH - 60), rnd(yGrama + 8, yTerra - 6), rnd(6, 16), '#6f6960');

    muralha(c, 0, LARG_BARREIRA);
    muralha(c, V_WIDTH - LARG_BARREIRA, LARG_BARREIRA);

    const so = c.createLinearGradient(0, yGrama - 6, 0, yGrama + 26);
    so.addColorStop(0, 'rgba(0,0,0,.3)'); so.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = so; c.fillRect(0, yGrama - 6, V_WIDTH, 34);
}

function tufo(c, x, y, alt, cor, largura) {
    const lean = rnd(-.34, .34);
    for (let i = 0; i < 3; i++) {
        const h = alt * rnd(.65, 1), l = lean + rnd(-.2, .2);
        c.beginPath(); c.moveTo(x - largura, y);
        c.quadraticCurveTo(x + h * l * .4, y - h * .6, x + h * l, y - h);
        c.quadraticCurveTo(x + h * l * .55, y - h * .55, x + largura, y);
        c.closePath();
        const g = c.createLinearGradient(x, y, x + h * l, y - h);
        g.addColorStop(0, mix(cor, .55)); g.addColorStop(1, mix(cor, 1.3));
        c.fillStyle = g; c.fill();
    }
}

function gerarGrama() {
    const CL = ambiente.CL;
    const c = camadas.xGram; base(c);
    const b = CL.chuva > 0 ? '#2f7038' : '#57a045';
    const qtd = Math.round(620 * clamp(camadas.ESC * 1.4, .5, 1));
    for (let i = 0; i < qtd; i++) {
        const x = rnd(-10, V_WIDTH + 10), y = Y_CHAO + rnd(-2, V_HEIGHT * .055);
        tufo(c, x, y, rnd(13, 34), variar(b, rnd(.75, 1.25)), rnd(1.4, 3));
    }
    if (CL.chuva === 0) {
        const cores = ['#ffd34d', '#ff7d9c', '#f2f2f2', '#b98cff'];
        for (let i = 0; i < 46; i++) {
            const x = rnd(0, V_WIDTH), y = Y_CHAO + rnd(2, V_HEIGHT * .04);
            c.strokeStyle = 'rgba(60,110,50,.9)'; c.lineWidth = 1.6;
            c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-3, 3), y - rnd(10, 20)); c.stroke();
            c.fillStyle = cores[rint(0, cores.length - 1)];
            c.beginPath(); c.arc(x, y - rnd(12, 22), rnd(2.2, 3.6), 0, TAU); c.fill();
        }
    }
}

function gerarPrimeiroPlano() {
    const c = camadas.xFore; base(c);
    const tmp = novaCamada(camadas.RW, camadas.RH);
    const t = tmp.getContext('2d');
    t.setTransform(camadas.ESC, 0, 0, camadas.ESC, 0, 0);
    for (let i = 0; i < 150; i++) tufo(t, rnd(-40, V_WIDTH + 40), V_HEIGHT + 14, rnd(60, 190), '#12280f', rnd(4, 9));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.filter = 'blur(5px)'; c.drawImage(tmp, 0, 0); c.filter = 'none';
    c.setTransform(camadas.ESC, 0, 0, camadas.ESC, 0, 0);
}

/* ==================================================================
   NUVENS, CHUVA, POÇAS, NÉVOA E RAIOS
   ================================================================== */
let nuvens = [], spritesNuvem = [];

function spriteNuvem(tomTopo, tomBase) {
    const w = 520, h = 260, cv = novaCamada(w, h), c = cv.getContext('2d');
    const n = rint(10, 16);
    for (let i = 0; i < n; i++) {
        const px = rnd(w * .14, w * .86), py = rnd(h * .36, h * .68), pr = rnd(h * .16, h * .3);
        const g = c.createRadialGradient(px, py - pr * .5, pr * .08, px, py, pr);
        g.addColorStop(0, tomTopo); g.addColorStop(.55, tomTopo); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-atop';
    const s = c.createLinearGradient(0, h * .3, 0, h * .78);
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(1, tomBase);
    c.fillStyle = s; c.fillRect(0, 0, w, h);
    const out = novaCamada(w, h), o = out.getContext('2d');
    o.filter = 'blur(9px)'; o.drawImage(cv, 0, 0);
    return out;
}

export function gerarNuvens() {
    const CL = ambiente.CL;
    const escuro = CL.chuva > 0 || CL.nome === 'Céu nublado';
    const topo = escuro ? 'rgba(150,160,170,.9)' : 'rgba(255,255,255,.95)';
    const baseC = escuro ? 'rgba(50,60,70,.75)' : 'rgba(120,145,170,.55)';
    spritesNuvem = [spriteNuvem(topo, baseC), spriteNuvem(topo, baseC), spriteNuvem(topo, baseC)];
    nuvens = [];
    const qtd = escuro ? 9 : 5;
    for (let i = 0; i < qtd; i++) {
        nuvens.push({
            x: rnd(-400, V_WIDTH), y: rnd(20, Y_CHAO * .52), v: rnd(.12, .55) * (1 + CL.vento * .35),
            s: rnd(.7, 1.9), a: rnd(.45, .95), sp: rint(0, 2)
        });
    }
    nuvens.sort((a, b) => a.s - b.s);
}

export function moverNuvens() {
    nuvens.forEach(n => { n.x += n.v; if (n.x > V_WIDTH + 300) n.x = -620 * n.s; });
}

export function desenharNuvens(c) {
    if (!C.video.nuvens || !spritesNuvem.length) return;
    nuvens.forEach(n => {
        c.globalAlpha = n.a * (1 - ambiente.CL.nevoa * .25);
        c.drawImage(spritesNuvem[n.sp], n.x, n.y, 520 * n.s, 260 * n.s);
    });
    c.globalAlpha = 1;
}

let gotas = [];
export function gerarGotas() {
    const CL = ambiente.CL;
    gotas = [];
    if (!CL || CL.chuva <= 0 || !C.video.chuva) return;
    const n = Math.round(460 * CL.chuva * clamp(escalaPart(), .2, 1.3));
    for (let i = 0; i < n; i++) {
        const cam = Math.random();
        gotas.push({
            x: rnd(-200, V_WIDTH + 200), y: rnd(0, V_HEIGHT),
            v: rnd(20, 34) * (.5 + cam), comp: rnd(16, 44) * (.4 + cam), a: rnd(.12, .42) * (.4 + cam), cam
        });
    }
}

export function moverChuva() {
    if (!gotas.length) return;
    const desvio = ambiente.CL.vento * 4.2;
    for (const g of gotas) {
        g.y += g.v; g.x -= desvio * .22;
        if (g.y > V_HEIGHT) {
            if (g.cam > .55 && Math.random() < .3) respingo(g.x, rnd(Y_CHAO, V_HEIGHT));
            g.y = rnd(-60, -10); g.x = rnd(-200, V_WIDTH + 200);
        }
    }
}

export function desenharChuva(c) {
    if (!gotas.length || !C.video.chuva) return;
    const desvio = ambiente.CL.vento * 4.2;
    c.lineCap = 'round';
    for (const g of gotas) {
        c.strokeStyle = `rgba(190,222,240,${g.a})`;
        c.lineWidth = .8 + g.cam * 1.6;
        c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x - desvio * (g.comp / 30), g.y + g.comp); c.stroke();
    }
}

let pocas = [];
export function gerarPocas() {
    const CL = ambiente.CL;
    pocas = [];
    if (!CL || CL.chuva <= 0) return;
    for (let i = 0; i < 7; i++) {
        pocas.push({ x: rnd(180, V_WIDTH - 180), y: rnd(Y_CHAO + 34, V_HEIGHT - 24), rx: rnd(50, 140), ry: rnd(9, 20), ondas: [] });
    }
}

export function moverPocas() {
    if (!C.video.chuva) return;
    pocas.forEach(p => {
        if (Math.random() < .14) p.ondas.push({ r: 2, a: .5 });
        p.ondas = p.ondas.filter(o => { o.r += .9; o.a -= .012; return o.a > 0 && o.r < p.rx * .9; });
    });
}

export function desenharPocas(c) {
    pocas.forEach(p => {
        const g = c.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry);
        g.addColorStop(0, 'rgba(150,185,205,.5)');
        g.addColorStop(.45, 'rgba(40,60,75,.65)');
        g.addColorStop(1, 'rgba(18,26,32,.7)');
        c.fillStyle = g; c.beginPath(); c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(200,225,240,.25)'; c.lineWidth = 1.4; c.stroke();
        p.ondas.forEach(o => {
            c.strokeStyle = `rgba(210,235,250,${o.a})`; c.lineWidth = 1;
            c.beginPath(); c.ellipse(p.x, p.y, o.r, o.r * p.ry / p.rx, 0, 0, TAU); c.stroke();
        });
    });
}

export function desenharNevoa(c) {
    const CL = ambiente.CL;
    if (!C.video.nevoa || CL.nevoa < .12) return;
    const k = CL.nevoa;
    for (let i = 0; i < 3; i++) {
        const y = Y_CHAO - 40 - i * 46, desl = (ambiente.tempo * (.22 + i * .14)) % (V_WIDTH + 600) - 300;
        const g = c.createLinearGradient(0, y - 70, 0, y + 56);
        g.addColorStop(0, `rgba(${CL.nevoaCor},0)`);
        g.addColorStop(.5, `rgba(${CL.nevoaCor},${(.1 + k * .2).toFixed(3)})`);
        g.addColorStop(1, `rgba(${CL.nevoaCor},0)`);
        c.fillStyle = g;
        c.beginPath(); c.moveTo(-300, y + 56);
        for (let x = -300; x <= V_WIDTH + 300; x += 60) {
            c.lineTo(x, y + Math.sin((x + desl) * .0032 + i * 2) * 20 + Math.sin((x + desl) * .011 + i) * 7);
        }
        c.lineTo(V_WIDTH + 300, y + 56); c.closePath(); c.fill();
    }
}

export function desenharRaiosDeLuz(c) {
    const CL = ambiente.CL;
    if (!C.video.raiosLuz || CL.luz.int < .4) return;
    const L = CL.luz;
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(L.x, L.y);
    for (let i = 0; i < 7; i++) {
        const a = -1.4 + i * .34 + Math.sin(ambiente.tempo * .0035 + i) * .05;
        const larg = .055 + Math.sin(ambiente.tempo * .006 + i * 1.7) * .02;
        const g = c.createLinearGradient(0, 0, Math.cos(a) * 1500, Math.sin(a) * 1500);
        g.addColorStop(0, `rgba(${L.cor},${(.1 * L.int).toFixed(3)})`);
        g.addColorStop(1, `rgba(${L.cor},0)`);
        c.fillStyle = g; c.beginPath(); c.moveTo(0, 0);
        c.lineTo(Math.cos(a - larg) * 1600, Math.sin(a - larg) * 1600);
        c.lineTo(Math.cos(a + larg) * 1600, Math.sin(a + larg) * 1600);
        c.closePath(); c.fill();
    }
    c.restore();
}

export function dispararRaio() {
    ambiente.flash = 1;
    ambiente.raioVida = 8;
    ambiente.raioPath = [];
    let x = rnd(200, V_WIDTH - 200), y = 0;
    while (y < Y_CHAO - 120) {
        ambiente.raioPath.push([x, y]);
        x += rnd(-46, 46);
        y += rnd(26, 64);
    }
    somTrovao();
}

export function desenharRaio(c) {
    if (ambiente.raioVida <= 0 || !ambiente.raioPath) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(215,235,255,.95)'; c.lineWidth = 5; c.lineJoin = 'round';
    c.shadowColor = 'rgba(180,215,255,.9)'; c.shadowBlur = 42;
    c.beginPath(); ambiente.raioPath.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,1)'; c.stroke();
    c.restore();
}
