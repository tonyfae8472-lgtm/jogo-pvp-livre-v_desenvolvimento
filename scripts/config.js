/**
 * @file scripts/config.js
 * @description Constantes globais da arena/física, funções utilitárias de matemática e cor,
 * predefinições de qualidade gráfica e gerenciamento da configuração persistida em localStorage.
 */

/* ---------- Configurações de rede PieSocket ---------- */
export const CLUSTER_ID = "free.blr2";
export const API_KEY    = "bGCBKT2fT6ipqhivmHzq9XxLQMV7YxwhdEFsg3KL";

/* ---------- Constantes de coordenadas virtuais e física (60 Hz) ---------- */
export const V_WIDTH = 1920;
export const V_HEIGHT = 1080;
export const GRAVIDADE = 1.16;
export const VEL_ANDAR = 17.0;
export const FORCA_PULO = -21;
export const LARG_BARREIRA = V_WIDTH * 0.07;
export const Y_CHAO = V_HEIGHT - (V_HEIGHT * 0.16);
export const PASSO = 1000 / 60; /* a física roda sempre a 60 passos por segundo */

/* ---------- Utilitários gerais e controle de skin restrita ---------- */
export const SKIN_SO_ADM = 'minecraft_azul';
export const skinLiberada = s => s !== SKIN_SO_ADM || C.operador === true;

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp  = (a, b, t) => a + (b - a) * t;
export const rnd   = (a, b) => a + Math.random() * (b - a);
export const rint  = (a, b) => Math.floor(rnd(a, b + 1));
export const $     = id => document.getElementById(id);

/** Converte cor hexadecimal (#RGB ou #RRGGBB) para [r, g, b]. */
export function hexRGB(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Multiplica a luminância de uma cor hex e devolve string rgba(). */
export function mix(cor, f, a) {
    if (typeof cor !== 'string' || cor[0] !== '#') return cor;
    const [r, g, b] = hexRGB(cor);
    return `rgba(${clamp(r * f, 0, 255) | 0},${clamp(g * f, 0, 255) | 0},${clamp(b * f, 0, 255) | 0},${a === undefined ? 1 : a})`;
}

/** Varia o brilho de uma cor hex retornando outro hex. */
export function variar(cor, f) {
    const [r, g, b] = hexRGB(cor);
    const h = v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(r) + h(g) + h(b);
}

/** Cria um canvas offscreen auxiliar com dimensões mínimas válidas. */
export function novaCamada(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    return c;
}

/* ==================================================================
   CONFIGURAÇÕES DO JOGADOR E PRESETS DE VÍDEO
   ================================================================== */
export const CHAVE_SALVA = 'pvp_livre_v3';

export const PRESETS = {
    baixa: {
        resolucao: .55, bloom: false, grao: false, sombras: 'simples', particulas: .45,
        chuva: false, nevoa: false, raiosLuz: false, nuvens: true, vinheta: true, rastro: false, suavizar: false
    },
    media: {
        resolucao: .72, bloom: false, grao: true, sombras: 'simples', particulas: .8,
        chuva: true, nevoa: true, raiosLuz: false, nuvens: true, vinheta: true, rastro: true, suavizar: true
    },
    alta: {
        resolucao: .88, bloom: true, grao: true, sombras: 'suave', particulas: 1,
        chuva: true, nevoa: true, raiosLuz: true, nuvens: true, vinheta: true, rastro: true, suavizar: true
    },
    ultra: {
        resolucao: 1, bloom: true, grao: true, sombras: 'suave', particulas: 1.45,
        chuva: true, nevoa: true, raiosLuz: true, nuvens: true, vinheta: true, rastro: true, suavizar: true
    }
};

export const CFG_PADRAO = {
    nome: "",
    skin: "guerreiro",
    dificuldade: "fácil",
    operador: false,
    seloAtivo: true,
    seloToken: "",
    usados: "",
    modoControle: "auto",
    teclas: { left: "KeyA", right: "KeyD", jump: "Space", swap: "KeyQ", atacar: "KeyJ" },
    mouseAtaque: true,
    toque: {
        tamanho: 140,
        opacidade: .5,
        vibrar: true,
        botaoAtaque: false,
        toqueAtaca: true,
        pos: {
            left:   { left: "4%",  bottom: "6%" },
            right:  { left: "21%", bottom: "6%" },
            jump:   { right: "4%", bottom: "6%" },
            swap:   { right: "21%", bottom: "6%" },
            atacar: { right: "12%", bottom: "36%" }
        }
    },
    video: {
        preset: "auto", resolucao: .88, fps: 60, mostrarFps: false, clima: "auto",
        bloom: true, grao: true, vinheta: true, sombras: "suave", particulas: 1,
        chuva: true, nevoa: true, raiosLuz: true, nuvens: true,
        rastro: true, tremor: true, numerosDano: true, suavizar: true, sangue: true, gore: true
    },
    audio: { master: .9, sfx: 1, ambiente: 1, mudo: false },
    rede: { taxa: 30, interpolar: true }
};

/** Estado ativo das configurações carregadas para a sessão. */
export const C = JSON.parse(JSON.stringify(CFG_PADRAO));
if (!skinLiberada(C.skin)) C.skin = 'guerreiro';

/** Mescla recursivamente valores salvos sobre CFG_PADRAO preservando o esquema. */
export function fundir(alvo, fonte) {
    if (!fonte || typeof fonte !== 'object') return;
    for (const k in fonte) {
        if (!(k in alvo)) continue;
        const v = fonte[k];
        if (v && typeof v === 'object' && !Array.isArray(v) && alvo[k] && typeof alvo[k] === 'object') {
            fundir(alvo[k], v);
        } else if (v !== null && v !== undefined && typeof v !== 'object') {
            alvo[k] = v;
        }
    }
}

/* Carregamento inicial do save (com migração de versões legadas) */
try {
    const s = localStorage.getItem(CHAVE_SALVA);
    if (s) {
        fundir(C, JSON.parse(s));
    } else {
        const antigo = localStorage.getItem('pvp_swords_online_v1') || localStorage.getItem('pvp_swords_mobile_v1');
        if (antigo) {
            const a = JSON.parse(antigo);
            if (a.name) C.nome = a.name;
            if (a.skin && skinLiberada(a.skin)) C.skin = a.skin;
            if (a.controls) fundir(C.teclas, a.controls);
            if (a.buttonSize) C.toque.tamanho = parseInt(a.buttonSize) || 140;
            if (a.buttonOpacity) C.toque.opacidade = parseFloat(a.buttonOpacity) || .5;
            if (a.buttonPositions) fundir(C.toque.pos, a.buttonPositions);
        }
    }
} catch (err) {}

C.nome = (C.nome || '').replace(/\u2714\uFE0F?/g, '').trim();
if (!skinLiberada(C.skin)) C.skin = 'guerreiro';

/** Grava o objeto C no localStorage. */
export function salvar() {
    try { localStorage.setItem(CHAVE_SALVA, JSON.stringify(C)); } catch (err) {}
}
