/**
 * @file scripts/loop.js
 * @description Ciclo de partida (início/fim), pós-processamento visual, física em passo fixo
 * (60 Hz), composição de quadro (render/renderPreviews) e loop principal com autoQualidade.
 * Depende de: scripts/config.js, scripts/resgate.js, scripts/audio.js, scripts/canvas-layout.js,
 *             scripts/clima.js, scripts/efeitos.js, scripts/personagens.js, scripts/estado.js,
 *             scripts/combate.js, scripts/rede.js
 */

/* ==================================================================
   INÍCIO / FIM DE PARTIDA
   ================================================================== */
function startGame() {
    initAudio();
    if (handshakeInterval) { clearInterval(handshakeInterval); handshakeInterval = null; }
    sortearClima();
    particulas = []; flutuantes = []; fim = null; shake = 0; introT = 0; pausado = false; acumRede = 0;

    jogador.hp = 100; oponente.hp = 100;
    jogador.x = isHost ? 300 : 1535;
    oponente.x = isHost ? 1535 : 300;
    jogador.y = Y_CHAO - jogador.height;
    oponente.y = Y_CHAO - oponente.height;
    jogador.alvoX = jogador.x; oponente.alvoX = oponente.x;
    jogador.alvoY = jogador.y; oponente.alvoY = oponente.y;
    jogador.vy = 0; oponente.vy = 0;
    jogador.noChao = true; oponente.noChao = true;
    jogador.direcao = isHost ? 1 : -1;
    oponente.direcao = isHost ? -1 : 1;
    jogador.prevX = jogador.x; oponente.prevX = oponente.x;
    jogador.trail = []; oponente.trail = [];
    jogador.flash = 0; oponente.flash = 0;
    jogador.slotAtivo = 1; jogador.atacando = false; jogador.cooldownAtaque = 0;
    oponente.atacando = false; oponente.cooldownAtaque = 0;
    jogador.skin = C.skin || "guerreiro";
    jogador.morto = false; oponente.morto = false;
    rag = null; manchas = []; limparSangue(); lente = []; jorros = [];
    jogador.feridas = []; oponente.feridas = [];
    ultimoGolpe = { dir: 1, dano: 8 };

    if (CL.chuva > 0 && C.video.chuva) ambienteIniciar(CL.chuva);
    emPartida = true;
    showScreen('game');
    atualizarHUD();
}

function encerrarPartida(venceu) {
    fim = { venceu, t: 0 };
    pararPartida();
    fecharSocket();
    if (C.video.tremor) shake = Math.max(shake, 18);
    const alvo = venceu ? oponente : jogador;
    faiscas(alvo.x + alvo.width / 2, alvo.y + alvo.height * .5, 40, '255,220,170', 1.4);
    matar(alvo, ultimoGolpe.dir, ultimoGolpe.dano);
    venceu ? somVitoria() : somDerrota();
    vibrar(venceu ? [30, 60, 30] : 120);

    if (C.nome && typeof PvpAPI !== 'undefined' && PvpAPI.registrarPartida) {
        PvpAPI.registrarPartida(C.nome, { venceu });
    }
}

function desenharFim(c) {
    if (!fim) return;
    const p = clamp(fim.t / 26, 0, 1);
    c.save();
    c.fillStyle = `rgba(4,6,10,${(.66 * p).toFixed(3)})`;
    c.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    c.textAlign = 'center'; c.lineJoin = 'round';
    const esc = 1 + (1 - p) * (1 - p) * 1.1;
    c.translate(V_WIDTH / 2, V_HEIGHT * .42); c.scale(esc, esc); c.globalAlpha = p;
    c.font = "800 132px 'Segoe UI',sans-serif";
    c.lineWidth = 16; c.strokeStyle = 'rgba(0,0,0,.8)';
    const txt = fim.venceu ? "VITÓRIA" : "DERROTA";
    c.strokeText(txt, 0, 0);
    const g = c.createLinearGradient(0, -90, 0, 40);
    if (fim.venceu) {
        g.addColorStop(0, '#fff3c4'); g.addColorStop(.55, '#ffcf5c'); g.addColorStop(1, '#c07a10');
    } else {
        g.addColorStop(0, '#ffd7d0'); g.addColorStop(.55, '#ff6b5e'); g.addColorStop(1, '#7d1a10');
    }
    c.fillStyle = g; c.fillText(txt, 0, 0);
    c.font = "600 30px 'Segoe UI',sans-serif"; c.fillStyle = 'rgba(220,230,240,.8)';
    c.fillText(usarToque() ? "toque para voltar ao menu" : "clique para voltar ao menu", 0, 66);
    c.restore();
}

function voltarDoFim() {
    fim = null; particulas = []; flutuantes = [];
    showScreen('screen-main');
}

/* ==================================================================
   PÓS-PROCESSAMENTO
   ================================================================== */
function posProcessar(c) {
    c.save();
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = .32;
    c.fillStyle = `rgb(${(CL.ambiente[0] * 255) | 0},${(CL.ambiente[1] * 255) | 0},${(CL.ambiente[2] * 255) | 0})`;
    c.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = CL.tinta; c.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    c.restore();

    if (flash > 0) {
        c.fillStyle = `rgba(226,238,255,${(flash * .55).toFixed(3)})`;
        c.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    }

    if (C.video.vinheta) {
        if (!gradVinheta) {
            gradVinheta = c.createRadialGradient(V_WIDTH / 2, V_HEIGHT * .48, V_HEIGHT * .34, V_WIDTH / 2, V_HEIGHT * .5, V_WIDTH * .72);
            gradVinheta.addColorStop(0, 'rgba(0,0,0,0)');
            gradVinheta.addColorStop(.72, 'rgba(0,0,0,.28)');
            gradVinheta.addColorStop(1, 'rgba(0,0,0,.62)');
        }
        c.fillStyle = gradVinheta;
        c.fillRect(0, 0, V_WIDTH, V_HEIGHT);
    }

    if (C.video.grao) {
        c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .05;
        const ox = -rnd(0, 255), oy = -rnd(0, 255);
        for (let x = ox; x < V_WIDTH; x += 256) {
            for (let y = oy; y < V_HEIGHT; y += 256) c.drawImage(cGrao, x, y);
        }
        c.restore();
    }

    if (C.video.bloom) {
        const bw = cBloom.width, bh = cBloom.height;
        xBloom.setTransform(1, 0, 0, 1, 0, 0); xBloom.clearRect(0, 0, bw, bh);
        xBloom.filter = 'blur(5px) brightness(.62) contrast(2.6) saturate(1.2)';
        xBloom.drawImage(buf, 0, 0, bw, bh);
        xBloom.filter = 'none';
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .62;
        c.drawImage(cBloom, 0, 0, V_WIDTH, V_HEIGHT); c.restore();
    }
}

/* ==================================================================
   FÍSICA E PASSO FIXO (60 Hz)
   ================================================================== */
function fisica() {
    if (jogador.cooldownAtaque > 0) {
        jogador.cooldownAtaque--;
        if (jogador.cooldownAtaque === 0) jogador.atacando = false;
    }

    if (inputs.left)       { jogador.vx = -VEL_ANDAR; jogador.direcao = -1; }
    else if (inputs.right) { jogador.vx =  VEL_ANDAR; jogador.direcao =  1; }
    else                   { jogador.vx = 0; }

    if (inputs.jump && jogador.noChao) {
        jogador.vy = FORCA_PULO; jogador.noChao = false; somPulo();
        poeira(jogador.x + jogador.width / 2, Y_CHAO + 4, 5, 1);
    }

    jogador.vy += GRAVIDADE;
    jogador.x  += jogador.vx;
    jogador.y  += jogador.vy;

    if (gameMode === "bot") {
        processarBotIA();
        oponente.vy += GRAVIDADE;
        oponente.x  += oponente.vx;
        oponente.y  += oponente.vy;
    } else if (socket && socket.readyState === WebSocket.OPEN) {
        acumRede++;
        if (acumRede >= Math.max(1, Math.round(60 / C.rede.taxa))) {
            acumRede = 0;
            socket.send(JSON.stringify({
                tipo: "sync", x: jogador.x, y: jogador.y, atacando: jogador.atacando,
                direcao: jogador.direcao, slotAtivo: jogador.slotAtivo, seuHp: oponente.hp
            }));
        }
        if (C.rede.interpolar) {
            oponente.x = lerp(oponente.x, oponente.alvoX, .3);
            oponente.y = lerp(oponente.y, oponente.alvoY, .3);
        }
    }

    if (jogador.y + jogador.height >= Y_CHAO) {
        jogador.y = Y_CHAO - jogador.height; jogador.vy = 0; jogador.noChao = true;
    }
    if (gameMode === "bot" && oponente.y + oponente.height >= Y_CHAO) {
        oponente.y = Y_CHAO - oponente.height; oponente.vy = 0; oponente.noChao = true;
    }

    if (jogador.x < LARG_BARREIRA) jogador.x = LARG_BARREIRA;
    if (jogador.x + jogador.width > V_WIDTH - LARG_BARREIRA) jogador.x = V_WIDTH - LARG_BARREIRA - jogador.width;
    if (oponente.x < LARG_BARREIRA) oponente.x = LARG_BARREIRA;
    if (oponente.x + oponente.width > V_WIDTH - LARG_BARREIRA) oponente.x = V_WIDTH - LARG_BARREIRA - oponente.width;
}

function passoJogo() {
    tempo++;
    ventoFase += .012;
    if (shake > 0) { shake *= .86; if (shake < .4) shake = 0; }
    if (flash > 0) { flash -= .11; if (flash < 0) flash = 0; }
    if (raioVida > 0) raioVida--;

    if (emPartida && tempo % 16 === 0) {
        [jogador, oponente].forEach(e => {
            if (e.hp > 0 && e.hp <= 30) sangrar(e.x + e.width / 2, e.y + e.height * .55, 1, 0, .25);
        });
    }
    if (emPartida && tempo % 9 === 0) {
        [jogador, oponente].forEach(e => {
            if (e.hp > 0 && e.feridas) {
                for (const f of e.feridas) if (f.t < 500 && Math.random() < .1) gotejar(e, f);
            }
        });
    }
    if (CL.raios && C.video.chuva && Math.random() < .0035) dispararRaio();

    moverNuvens(); moverChuva(); moverPocas(); moverAmbientes();
    atualizarParticulas(); passoRagdoll(); passoJorros();

    if (emPartida && !pausado) {
        fisica();
        if (gameMode !== "bot" && oponente.cooldownAtaque > 0) {
            oponente.cooldownAtaque--;
            if (oponente.cooldownAtaque === 0) oponente.atacando = false;
        }
        atualizarAnim(jogador);
        atualizarAnim(oponente);
        if (introT < 90) introT++;
        if (jogador.hp <= 0 || oponente.hp <= 0) encerrarPartida(oponente.hp <= 0);
    } else if (fim) {
        atualizarAnim(jogador);
        atualizarAnim(oponente);
    }

    if (fim) {
        fim.t++;
        if (fim.t > 300) voltarDoFim();
    }
}

/* ==================================================================
   DESENHO DO QUADRO E LOOP PRINCIPAL
   ================================================================== */
function desenharIntro(c) {
    if (introT >= 90 || !emPartida) return;
    const p = introT / 90, a = introT < 20 ? introT / 20 : (1 - (p - .22) / .78);
    if (a <= 0) return;
    c.save(); c.globalAlpha = clamp(a, 0, 1); c.textAlign = 'center';
    c.font = "700 46px 'Segoe UI',sans-serif";
    c.lineWidth = 9; c.strokeStyle = 'rgba(0,0,0,.7)';
    c.strokeText(CL.nome, V_WIDTH / 2, V_HEIGHT * .2);
    c.fillStyle = 'rgba(246,227,176,.95)'; c.fillText(CL.nome, V_WIDTH / 2, V_HEIGHT * .2);
    c.restore();
}

function render() {
    const c = bctx;
    c.setTransform(ESC, 0, 0, ESC, 0, 0);
    c.clearRect(0, 0, V_WIDTH, V_HEIGHT);

    c.drawImage(cSky, 0, 0, V_WIDTH, V_HEIGHT);
    desenharRaiosDeLuz(c);
    desenharNuvens(c);
    c.drawImage(cMont, 0, 0, V_WIDTH, V_HEIGHT);
    desenharNevoa(c);

    const sh = Math.sin(ventoFase) * .02 * CL.vento + Math.sin(ventoFase * 2.7) * .008 * CL.vento;

    c.save(); c.transform(1, 0, sh * .55, 1, -sh * .55 * Y_CHAO, 0); c.drawImage(cArv, 0, 0, V_WIDTH, V_HEIGHT); c.restore();
    c.drawImage(cChao, 0, 0, V_WIDTH, V_HEIGHT);
    if (CL.chuva > 0 && C.video.chuva) desenharPocas(c);
    c.save(); c.transform(1, 0, sh, 1, -sh * Y_CHAO, 0); c.drawImage(cGram, 0, 0, V_WIDTH, V_HEIGHT); c.restore();

    desenharAmbientes(c);

    if (emPartida || fim) {
        desenharManchas(c);
        renderPersonagem(jogador); renderPersonagem(oponente);
        const ordem = jogador.y <= oponente.y ? [jogador, oponente] : [oponente, jogador];
        ordem.forEach(e => blitPersonagem(c, e));
        desenharRagdoll(c);
    }

    desenharParticulas(c);
    if (CL.chuva > 0) desenharChuva(c);
    desenharRaio(c);

    c.save(); c.transform(1, 0, sh * 1.8, 1, -sh * 1.8 * V_HEIGHT, 0);
    c.globalAlpha = .92; c.drawImage(cFore, 0, 0, V_WIDTH, V_HEIGHT); c.restore();

    desenharIntro(c);
    desenharFim(c);
    posProcessar(c);

    const tr = shake > 0 ? shake : 0;
    const fit = Math.min(canvas.width / V_WIDTH, canvas.height / V_HEIGHT) * (tr > 0 ? 1.018 : 1);
    const w = V_WIDTH * fit, h = V_HEIGHT * fit;
    const ox = rnd(-tr, tr) * fit, oy = rnd(-tr, tr) * fit;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(buf, (canvas.width - w) / 2 + ox, (canvas.height - h) / 2 + oy, w, h);
}

function renderPreviews() {
    if (telaAtual !== 'screen-skins') return;
    previews.forEach(e => {
        if (!e.cx) return;
        e.fase += .03; e.mov = 0;
        e.espera--;
        if (e.espera <= 0) { e.espera = rnd(110, 260); e.atacando = true; e.cooldownAtaque = 9; e.trail = []; }
        if (e.cooldownAtaque > 0) { e.cooldownAtaque--; if (e.cooldownAtaque === 0) e.atacando = false; }
        e.x = 0; e.y = 0; e.prevX = 0; e.velVis = 0; e.squash = 1;
        renderPersonagem(e);
        e.cx.setTransform(1, 0, 0, 1, 0, 0);
        e.cx.clearRect(0, 0, 380, 320);
        e.cx.drawImage(e.spr, 10, -30, 380, 340);
    });
}

let ultimoT = 0, ultimoDesenho = 0, acumulador = 0, custoMs = 8, ajusteT = 0;
let quadros = 0, marcaFps = 0, fpsAtual = 60, nivelAuto = 'alta';

function autoQualidade() {
    if (C.video.preset !== 'auto') return;
    const alvo = C.video.fps > 0 ? 1000 / C.video.fps : 1000 / 60;
    ajusteT++;
    if (ajusteT < 180) return;
    const ordem = ['baixa', 'media', 'alta', 'ultra'];
    const i = ordem.indexOf(nivelAuto);
    if (custoMs > alvo * .92 && i > 0) { nivelAuto = ordem[i - 1]; ajusteT = 0; aplicarPreset(nivelAuto); }
    else if (custoMs < alvo * .42 && i < ordem.length - 1) { nivelAuto = ordem[i + 1]; ajusteT = 0; aplicarPreset(nivelAuto); }
}

function loopPrincipal(t) {
    rafId = requestAnimationFrame(loopPrincipal);
    if (!ultimoT) ultimoT = t;
    let dt = t - ultimoT; ultimoT = t;
    if (dt > 250) dt = 250;

    acumulador += dt;
    let passos = 0;
    while (acumulador >= PASSO && passos < 6) {
        passoJogo();
        acumulador -= PASSO;
        passos++;
    }
    if (acumulador > PASSO * 6) acumulador = 0;

    const limite = C.video.fps > 0 ? 1000 / C.video.fps - 1.2 : 0;
    if (limite && t - ultimoDesenho < limite) return;
    ultimoDesenho = t;

    const t0 = performance.now();
    render();
    renderPreviews();
    custoMs = lerp(custoMs, performance.now() - t0, .08);
    autoQualidade();

    quadros++;
    if (t - marcaFps >= 500) {
        fpsAtual = Math.round(quadros * 1000 / (t - marcaFps));
        quadros = 0; marcaFps = t;
        if (C.video.mostrarFps) $('fps').textContent = fpsAtual + ' fps · ' + Math.round(custoMs) + ' ms';
    }
}
