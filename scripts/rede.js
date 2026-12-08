/**
 * @file scripts/rede.js
 * @description Comunicação multiplayer 1v1 via WebSocket (PieSocket): criação/entrada de salas
 * por código de 4 caracteres, handshake (ready/confirm_host) e sincronização (sync).
 */

import { $, API_KEY, C, CLUSTER_ID, Y_CHAO } from './config.js';
import { aplicarSeloRival, atualizarNomes, seloEnvio } from './resgate.js';
import { ambienteParar, initAudio, somAtaque, somDano, vibrar } from './audio.js';
import { anel, faiscas, ferir, sangrar, textoDano } from './efeitos.js';
import { atualizarHUD, jogador, jogo, oponente, showScreen, toast } from './estado.js';
import { ultimoGolpe } from './combate.js';
import { startGame } from './loop.js';

export function gerarCodigoSala() {
    const car = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let r = "";
    for (let i = 0; i < 4; i++) r += car.charAt(Math.floor(Math.random() * car.length));
    return r;
}

export function pararPartida() {
    jogo.emPartida = false;
    jogo.pausado = false;
    if (jogo.handshakeInterval) {
        clearInterval(jogo.handshakeInterval);
        jogo.handshakeInterval = null;
    }
    ambienteParar();
}

export function fecharSocket() {
    if (jogo.socket) {
        jogo.socket.onopen = null;
        jogo.socket.onmessage = null;
        jogo.socket.onclose = null;
        jogo.socket.onerror = null;
        try { jogo.socket.close(); } catch (e) {}
        jogo.socket = null;
    }
}

export function encerrarConexao() { pararPartida(); fecharSocket(); }
export function cancelarOnline() { encerrarConexao(); showScreen('screen-online-lobby'); }

export function conectarServidorOnline(hostMode) {
    jogo.isHost = hostMode;
    encerrarConexao();
    jogo.gameMode = "online";
    initAudio();

    if (jogo.isHost) {
        jogo.salaID = gerarCodigoSala();
        $('host-room-code').textContent = jogo.salaID;
        showScreen('screen-host-wait');
    } else {
        jogo.salaID = $('room-code-input').value.trim().toUpperCase();
        if (jogo.salaID.length !== 4) { toast("O código precisa ter 4 caracteres."); return; }
        toast("Conectando...");
    }

    try {
        jogo.socket = new WebSocket(`wss://${CLUSTER_ID}.piesocket.com/v3/room_${jogo.salaID}?api_key=${API_KEY}&notify_self=0`);
        setupSocketEvents();
    } catch (err) {
        encerrarConexao();
        showScreen('screen-error');
    }
}

export function setupSocketEvents() {
    const s = jogo.socket;
    if (!s) return;

    s.onopen = () => {
        if (!jogo.isHost) {
            jogo.handshakeInterval = setInterval(() => {
                if (jogo.socket && jogo.socket.readyState === WebSocket.OPEN) {
                    jogo.socket.send(JSON.stringify({ tipo: "ready", rivalName: C.nome, rivalSkin: C.skin, selo: seloEnvio() }));
                }
            }, 500);
        }
    };

    s.onmessage = ev => {
        try {
            const p = JSON.parse(ev.data);
            if (p.tipo === "ready" && jogo.isHost) {
                if (jogo.handshakeInterval) clearInterval(jogo.handshakeInterval);
                let nome = p.rivalName || "Inimigo";
                nome = aplicarSeloRival(nome, p.selo);
                $('name-p2').textContent = nome;
                atualizarNomes();
                oponente.skin = p.rivalSkin || "cyber";
                jogo.socket.send(JSON.stringify({ tipo: "confirm_host", rivalName: C.nome, rivalSkin: C.skin, selo: seloEnvio() }));
                startGame();
            }
            if (p.tipo === "confirm_host" && !jogo.isHost) {
                if (jogo.handshakeInterval) clearInterval(jogo.handshakeInterval);
                let nome = p.rivalName || "Host";
                nome = aplicarSeloRival(nome, p.selo);
                $('name-p2').textContent = nome;
                atualizarNomes();
                oponente.skin = p.rivalSkin || "cyber";
                startGame();
            }
            if (p.tipo === "sync") {
                if (p.atacando && !oponente.atacando) {
                    somAtaque(); oponente.trail = []; oponente.cooldownAtaque = 9; oponente.atacando = true;
                }
                if (p.seuHp < jogador.hp) {
                    const d = jogador.hp - p.seuHp;
                    somDano(); jogador.flash = 1; vibrar(d > 4 ? 45 : 18);
                    if (C.video.tremor) jogo.shake = Math.max(jogo.shake, 12);
                    const hx = jogador.x + jogador.width / 2, hy = jogador.y + jogador.height * .42;
                    faiscas(hx, hy, 20, '255,236,190', .9); anel(hx, hy, '255,240,210');
                    textoDano(hx, hy - 30, d, d > 4);
                    sangrar(hx, hy, d > 4 ? 26 : 10, oponente.direcao, d > 4 ? 1 : .6);
                    ferir(jogador, d);
                    ultimoGolpe.dir = oponente.direcao;
                    ultimoGolpe.dano = d;
                }
                oponente.alvoX = p.x; oponente.alvoY = p.y;
                if (!C.rede.interpolar) { oponente.x = p.x; oponente.y = p.y; }
                oponente.noChao = p.y >= Y_CHAO - oponente.height - 3;
                if (p.atacando) oponente.atacando = true;
                else if (oponente.cooldownAtaque <= 0) oponente.atacando = false;
                oponente.direcao = p.direcao;
                oponente.slotAtivo = p.slotAtivo;
                jogador.hp = p.seuHp;
                atualizarHUD();
            }
        } catch (e) {}
    };

    s.onerror = () => { encerrarConexao(); showScreen('screen-error'); };
    s.onclose = () => {
        if (jogo.fim) return;
        encerrarConexao();
        showScreen('screen-error');
    };
}
