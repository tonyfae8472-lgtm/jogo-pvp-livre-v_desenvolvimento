/**
 * @file scripts/resgate.js
 * @description Sistema de resgate de códigos por hash SHA-256, verificação de selo de operador (✔️)
 * e helpers de aplicação de presets de vídeo.
 */

import { C, PRESETS, SKIN_SO_ADM } from './config.js';
import { atualizarEscala, aplicarSuavizacao } from './canvas-layout.js';
import { gerarGotas } from './clima.js';
import { gerarAmbientes } from './efeitos.js';
import { jogador } from './estado.js';

/**
 * Calcula o hash SHA-256 em JavaScript puro para validar códigos sem expô-los em texto claro.
 * @param {string} str
 * @returns {string}
 */
export function sha256(str) {
    const enc = new TextEncoder().encode(str), l = enc.length;
    const primos = [];
    for (let n = 2; primos.length < 64; n++) {
        if (primos.every(p => n % p)) primos.push(n);
    }
    const fr = x => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0;
    const K = primos.map(p => fr(Math.cbrt(p)));
    let H = primos.slice(0, 8).map(p => fr(Math.sqrt(p)));
    const buf = new Uint8Array((Math.floor((l + 8) / 64) + 1) * 64);
    buf.set(enc);
    buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(buf.length - 8, Math.floor(l * 8 / 4294967296));
    dv.setUint32(buf.length - 4, (l * 8) >>> 0);
    const rr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let o = 0; o < buf.length; o += 64) {
        const w = new Array(64);
        for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
        for (let i = 16; i < 64; i++) {
            const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
            const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
            const ch = (e & f) ^ (~e & g);
            const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
            const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
            const mj = (a & b) ^ (a & c) ^ (b & c);
            const t2 = (S0 + mj) >>> 0;
            h = g; g = f; f = e; e = (d + t1) >>> 0;
            d = c; c = b; b = a; a = (t1 + t2) >>> 0;
        }
        const v = [a, b, c, d, e, f, g, h];
        H = H.map((x, i) => (x + v[i]) >>> 0);
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

export const SELO = '\u2714\uFE0F';
export const SELO_TOKEN = 'aefa0e32529a51160d016bc0b3877f6dfbd1902895ca6620f06ae0a695a7d389';

/** Lista de códigos válidos identificados apenas pelo hash de 'pvp|CODIGO'. */
export const CODIGOS_RESGATE = [
    {
        id: 'operador',
        hash: '539042d31bdb243a2b592f128ae5dfbf7d88dfe6b5d2ed47a639fa3a767278c4',
        msg: 'Código de operador ativado! Skin Minecraft liberada e selo ✔️ no seu nome.',
        aplicar(cod) {
            C.operador = true;
            C.seloAtivo = true;
            C.seloToken = sha256('selo|' + cod);
        },
        msgOff: 'Código de operador removido. Skin Minecraft e selo desativados.',
        ativo() { return C.operador === true; },
        remover() {
            C.operador = false;
            C.seloToken = '';
            if (C.skin === SKIN_SO_ADM) {
                C.skin = 'guerreiro';
                jogador.skin = 'guerreiro';
            }
        }
    }
];

export function normalizarCodigo(s) { return String(s || '').toUpperCase().replace(/\s+/g, ''); }
export function nomeComSelo() { return (C.nome || '') + ((C.operador && C.seloAtivo) ? ' ' + SELO : ''); }
export function seloEnvio() { return (C.operador && C.seloAtivo && C.seloToken) ? C.seloToken : ''; }

/** Valida se o selo recebido do oponente online corresponde ao token oficial. */
export function aplicarSeloRival(nome, sel) {
    nome = String(nome || '').replace(/\u2714\uFE0F?/g, '').trim().slice(0, 16);
    return (sel && sel === SELO_TOKEN) ? nome + ' ' + SELO : nome;
}

/** Atualiza o texto do nome do jogador local no HUD. */
export function atualizarNomes() {
    const el = document.getElementById('name-p1');
    if (el) el.textContent = C.nome ? nomeComSelo() : 'Você';
}

/** Aplica uma predefinição gráfica e regenera camadas dependentes. */
export function aplicarPreset(nome) {
    const p = PRESETS[nome];
    if (!p) return;
    for (const k in p) C.video[k] = p[k];
    atualizarEscala();
    aplicarSuavizacao();
    gerarGotas();
    gerarAmbientes();
}

export function marcarPersonalizado() {
    if (C.video.preset !== 'custom') C.video.preset = 'custom';
}

export function escalaPart() {
    return C.video.particulas;
}
