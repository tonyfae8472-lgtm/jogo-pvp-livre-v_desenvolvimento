/**
 * @file scripts/combate.js
 * @description Regras de combate (alternância espada/escudo, alcance, bloqueio, dano e efeitos)
 * integradas ao equipamento do inventário (PvpAPI), além da IA do robô em 4 dificuldades.
 */

import { C, VEL_ANDAR, FORCA_PULO, Y_CHAO } from './config.js';
import { PvpAPI } from '../api/cliente.js';
import { somAtaque, somBloqueio, somClique, somDano, somPulo, vibrar } from './audio.js';
import { anel, faiscas, ferir, poeira, sangrar, textoBloqueio, textoDano } from './efeitos.js';
import { atualizarHUD, jogador, jogo, oponente } from './estado.js';

export const ultimoGolpe = { dir: 1, dano: 8 };

export function swapSlot() {
    jogador.slotAtivo = jogador.slotAtivo === 1 ? 2 : 1;
    atualizarHUD();
    somClique();
}

function entityDirectionX(ent, range) {
    return ent.direcao === 1 ? ent.x + ent.width : ent.x - range;
}

function entityYCollision(ent, target) {
    return ent.y < target.y + target.height;
}

/**
 * Resolve os atributos de ataque/defesa do lutador.
 * Para o jogador local, lê o item equipado em PvpAPI (padrão: espada = 8, escudo = 2).
 */
function atributosCombate(entidade) {
    if (entidade === jogador && PvpAPI && PvpAPI.obterEquipado) {
        const eq = PvpAPI.obterEquipado();
        return {
            alcance: (eq.arma && eq.arma.alcance) || 155,
            danoEspada: (eq.arma && eq.arma.dano) || 8,
            danoEscudo: (eq.escudo && eq.escudo.danoAtaque) || 2
        };
    }
    return { alcance: 155, danoEspada: 8, danoEscudo: 2 };
}

export function executarAtaque(entidade) {
    if (entidade.cooldownAtaque > 0) return;

    entidade.atacando = true;
    entidade.cooldownAtaque = 9;
    entidade.trail = [];
    somAtaque();

    const attrs = atributosCombate(entidade);
    const alcance = attrs.alcance;
    const hitX = entityDirectionX(entidade, alcance);
    const alvo = (entidade === jogador) ? oponente : jogador;

    if (hitX + alcance > alvo.x && hitX < alvo.x + alvo.width &&
        entidade.y + entidade.height > alvo.y && entityYCollision(entidade, alvo)) {

        if (alvo.slotAtivo === 2) {
            /* ESCUDO EQUIPADO: anula 100% do dano */
            const bx = entidade.direcao === 1
                ? Math.min(alvo.x + alvo.width * .4, entidade.x + entidade.width + 70)
                : Math.max(alvo.x + alvo.width * .6, entidade.x - 70);
            const by = alvo.y + alvo.height * .42;
            somBloqueio();
            faiscas(bx, by, 16, '150,225,255', .8);
            anel(bx, by, '150,225,255');
            textoBloqueio(bx, by - 30);
            if (C.video.tremor) jogo.shake = Math.max(jogo.shake, 4);
            if (entidade === jogador || alvo === jogador) vibrar(14);
            atualizarHUD();
            return;
        }

        const dano = entidade.slotAtivo === 1 ? attrs.danoEspada : attrs.danoEscudo;
        alvo.hp -= dano;
        if (alvo.hp < 0) alvo.hp = 0;
        ultimoGolpe.dir = entidade.direcao;
        ultimoGolpe.dano = dano;
        somDano();

        const hx = entidade.direcao === 1
            ? Math.min(alvo.x + alvo.width * .4, entidade.x + entidade.width + 70)
            : Math.max(alvo.x + alvo.width * .6, entidade.x - 70);
        const hy = alvo.y + alvo.height * .42;
        alvo.flash = 1;
        if (C.video.tremor) jogo.shake = Math.max(jogo.shake, dano > 4 ? 15 : 7);
        faiscas(hx, hy, dano > 4 ? 26 : 12, dano > 4 ? '255,236,190' : '190,225,255', dano > 4 ? 1 : .6);
        anel(hx, hy, '255,240,210');
        textoDano(hx, hy - 30, dano, dano > 4);
        sangrar(hx, hy, dano > 4 ? 26 : 10, entidade.direcao, dano > 4 ? 1 : .6);
        ferir(alvo, dano);
        poeira(alvo.x + alvo.width / 2, Y_CHAO + 4, 3, .7);
        if (entidade === jogador) vibrar(dano > 4 ? 45 : 18);
        if (dano <= 4) somBloqueio();
    }
    atualizarHUD();
}

/** Comportamento da IA do robô conforme a dificuldade escolhida. */
export function processarBotIA() {
    if (oponente.cooldownAtaque > 0) oponente.cooldownAtaque--;
    if (oponente.cooldownAtaque === 0) oponente.atacando = false;

    const dist = jogador.x - oponente.x;
    oponente.direcao = dist > 0 ? 1 : -1;

    let chanceAtaque = .04, chancePulo = .02, velMult = .75;
    if (jogo.botDifficulty === "médio")      { chanceAtaque = .09; chancePulo = .03; velMult = .85; }
    if (jogo.botDifficulty === "difícil")    { chanceAtaque = .18; chancePulo = .05; velMult = .95; }
    if (jogo.botDifficulty === "impossível") { chanceAtaque = .35; chancePulo = .09; velMult = 1.10; }

    if (oponente.slotAtivo !== 1) oponente.slotAtivo = 1;

    if (Math.abs(dist) > 90) oponente.vx = (dist > 0 ? VEL_ANDAR * velMult : -VEL_ANDAR * velMult);
    else { oponente.vx = 0; if (Math.random() < chanceAtaque) executarAtaque(oponente); }

    if (jogador.y < oponente.y - 50 && Math.random() < chancePulo && oponente.noChao) {
        oponente.vy = FORCA_PULO;
        oponente.noChao = false;
        somPulo();
    }
}
