/* =====================================================================
   PvP Livre — Câmera Dinâmica (60 Hz), Camera Shake Direcional
   e Enquadramento Cinematográfico de Golpe Final
   Expõe window.PvpCamera sem alocações por quadro.
   ===================================================================== */
(function (global) {
    'use strict';

    const V_WIDTH = 1920;
    const V_HEIGHT = 1080;

    const PADRAO = {
        zoomMin: 1.0,
        zoomMaxCombate: 1.32,
        zoomGolpeFinal: 1.56,
        distZoomMax: 260,
        distZoomMin: 1240,
        lerpPos: 0.11,
        lerpZoom: 0.085,
        lerpGolpeFinalPos: 0.18,
        lerpGolpeFinalZoom: 0.14,
        shakeDecaimentoPadrao: 0.85,
        shakePesoDirecionalPadrao: 0.65,
        shakeMaxIntensidade: 48
    };

    const cfg = {
        zoomMin: PADRAO.zoomMin,
        zoomMaxCombate: PADRAO.zoomMaxCombate,
        zoomGolpeFinal: PADRAO.zoomGolpeFinal,
        distZoomMax: PADRAO.distZoomMax,
        distZoomMin: PADRAO.distZoomMin,
        lerpPos: PADRAO.lerpPos,
        lerpZoom: PADRAO.lerpZoom,
        lerpGolpeFinalPos: PADRAO.lerpGolpeFinalPos,
        lerpGolpeFinalZoom: PADRAO.lerpGolpeFinalZoom,
        shakeDecaimentoPadrao: PADRAO.shakeDecaimentoPadrao,
        shakePesoDirecionalPadrao: PADRAO.shakePesoDirecionalPadrao,
        shakeMaxIntensidade: PADRAO.shakeMaxIntensidade
    };

    const estado = {
        x: V_WIDTH * 0.5,
        y: V_HEIGHT * 0.5,
        zoom: 1.0,
        alvoX: V_WIDTH * 0.5,
        alvoY: V_HEIGHT * 0.5,
        alvoZoom: 1.0,
        shakeMag: 0,
        shakeDecay: PADRAO.shakeDecaimentoPadrao,
        shakeDirX: 1,
        shakeDirY: 0,
        shakePesoDir: PADRAO.shakePesoDirecionalPadrao,
        shakeFase: 0,
        shakeX: 0,
        shakeY: 0,
        golpeFinalAtivo: false,
        golpeFinalTicks: 0,
        golpeFinalDuracaoTicks: 155,
        golpeFinalX: V_WIDTH * 0.5,
        golpeFinalY: V_HEIGHT * 0.5
    };

    const matrizSaida = {
        x: V_WIDTH * 0.5,
        y: V_HEIGHT * 0.5,
        zoom: 1.0,
        tx: 0,
        ty: 0,
        shakeX: 0,
        shakeY: 0,
        shakeMag: 0,
        golpeFinalAtivo: false
    };

    function limitar(valor, min, max) {
        return valor < min ? min : (valor > max ? max : valor);
    }

    function interpolar(a, b, fator) {
        return a + (b - a) * fator;
    }

    function prefereMovimentoReduzido() {
        return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function configurar(opcoes) {
        if (!opcoes || typeof opcoes !== 'object') return;
        if (opcoes.zoomMin !== undefined) cfg.zoomMin = limitar(Number(opcoes.zoomMin) || 1, 1.0, 1.3);
        if (opcoes.zoomMaxCombate !== undefined) cfg.zoomMaxCombate = limitar(Number(opcoes.zoomMaxCombate) || 1.32, cfg.zoomMin, 1.8);
        if (opcoes.zoomGolpeFinal !== undefined) cfg.zoomGolpeFinal = limitar(Number(opcoes.zoomGolpeFinal) || 1.56, cfg.zoomMaxCombate, 2.1);
        if (opcoes.distZoomMax !== undefined) cfg.distZoomMax = limitar(Number(opcoes.distZoomMax) || 260, 80, 900);
        if (opcoes.distZoomMin !== undefined) cfg.distZoomMin = limitar(Number(opcoes.distZoomMin) || 1240, cfg.distZoomMax + 120, 2200);
        if (opcoes.lerpPos !== undefined) cfg.lerpPos = limitar(Number(opcoes.lerpPos) || 0.11, 0.02, 0.6);
        if (opcoes.lerpZoom !== undefined) cfg.lerpZoom = limitar(Number(opcoes.lerpZoom) || 0.085, 0.02, 0.5);
        if (opcoes.shakeDecaimentoPadrao !== undefined) cfg.shakeDecaimentoPadrao = limitar(Number(opcoes.shakeDecaimentoPadrao) || 0.85, 0.5, 0.96);
        if (opcoes.shakePesoDirecionalPadrao !== undefined) cfg.shakePesoDirecionalPadrao = limitar(Number(opcoes.shakePesoDirecionalPadrao) || 0.65, 0, 1);
    }

    function aplicarLimitesESaida() {
        // Garante zoom mínimo de segurança durante tremor para nunca expor borda fora da arena 1920x1080
        const folgaShake = Math.max(Math.abs(estado.shakeX), Math.abs(estado.shakeY));
        const zoomPisoShake = folgaShake > 0.05 ? (1 + (folgaShake * 2 + 2) / V_WIDTH) : cfg.zoomMin;
        const zoomEfetivo = limitar(Math.max(estado.zoom, zoomPisoShake), 1.0, 2.2);

        const metadeVisW = (V_WIDTH / zoomEfetivo) * 0.5;
        const metadeVisH = (V_HEIGHT / zoomEfetivo) * 0.5;

        const cx = limitar(estado.x, metadeVisW, V_WIDTH - metadeVisW);
        const cy = limitar(estado.y, metadeVisH, V_HEIGHT - metadeVisH);

        const txMin = V_WIDTH - V_WIDTH * zoomEfetivo;
        const tyMin = V_HEIGHT - V_HEIGHT * zoomEfetivo;
        const tx = limitar(V_WIDTH * 0.5 - cx * zoomEfetivo + estado.shakeX, txMin, 0);
        const ty = limitar(V_HEIGHT * 0.5 - cy * zoomEfetivo + estado.shakeY, tyMin, 0);

        matrizSaida.x = cx;
        matrizSaida.y = cy;
        matrizSaida.zoom = zoomEfetivo;
        matrizSaida.tx = tx;
        matrizSaida.ty = ty;
        matrizSaida.shakeX = estado.shakeX;
        matrizSaida.shakeY = estado.shakeY;
        matrizSaida.shakeMag = estado.shakeMag;
        matrizSaida.golpeFinalAtivo = estado.golpeFinalAtivo;
    }

    function resetar() {
        estado.x = V_WIDTH * 0.5;
        estado.y = V_HEIGHT * 0.5;
        estado.zoom = cfg.zoomMin;
        estado.alvoX = estado.x;
        estado.alvoY = estado.y;
        estado.alvoZoom = cfg.zoomMin;
        estado.shakeMag = 0;
        estado.shakeDecay = cfg.shakeDecaimentoPadrao;
        estado.shakeDirX = 1;
        estado.shakeDirY = 0;
        estado.shakePesoDir = cfg.shakePesoDirecionalPadrao;
        estado.shakeFase = 0;
        estado.shakeX = 0;
        estado.shakeY = 0;
        estado.golpeFinalAtivo = false;
        estado.golpeFinalTicks = 0;
        estado.golpeFinalX = V_WIDTH * 0.5;
        estado.golpeFinalY = V_HEIGHT * 0.5;
        aplicarLimitesESaida();
        return matrizSaida;
    }

    function tremer(opcoes) {
        const opts = opcoes || {};
        if (opts.ativo === false || prefereMovimentoReduzido()) return;

        const intensidade = limitar(Number(opts.intensidade) || 0, 0, cfg.shakeMaxIntensidade);
        if (intensidade <= 0.1) return;

        const dx = Number(opts.dirX);
        const dy = Number(opts.dirY);
        const rawX = Number.isFinite(dx) ? dx : 1;
        const rawY = Number.isFinite(dy) ? dy : 0;
        const norm = Math.hypot(rawX, rawY) || 1;

        if (intensidade >= estado.shakeMag * 0.85) {
            estado.shakeMag = limitar(Math.max(estado.shakeMag, intensidade), 0, cfg.shakeMaxIntensidade);
            estado.shakeDirX = rawX / norm;
            estado.shakeDirY = rawY / norm;
        } else {
            estado.shakeMag = limitar(estado.shakeMag + intensidade * 0.45, 0, cfg.shakeMaxIntensidade);
        }

        if (opts.decaimento !== undefined) {
            estado.shakeDecay = limitar(Number(opts.decaimento) || cfg.shakeDecaimentoPadrao, 0.5, 0.96);
        } else {
            estado.shakeDecay = cfg.shakeDecaimentoPadrao;
        }

        if (opts.pesoDirecional !== undefined) {
            estado.shakePesoDir = limitar(Number(opts.pesoDirecional), 0, 1);
        } else {
            estado.shakePesoDir = cfg.shakePesoDirecionalPadrao;
        }
    }

    function iniciarGolpeFinal(opcoes) {
        const opts = opcoes || {};
        const ix = Number.isFinite(Number(opts.impactoX)) ? Number(opts.impactoX) : V_WIDTH * 0.5;
        const iy = Number.isFinite(Number(opts.impactoY)) ? Number(opts.impactoY) : V_HEIGHT * 0.55;
        const vx = Number.isFinite(Number(opts.vencedorX)) ? Number(opts.vencedorX) : ix;
        const vy = Number.isFinite(Number(opts.vencedorY)) ? Number(opts.vencedorY) : iy;

        estado.golpeFinalAtivo = true;
        estado.golpeFinalTicks = 0;
        estado.golpeFinalDuracaoTicks = limitar(Math.round(Number(opts.duracaoFocoTicks) || 155), 45, 360);
        estado.golpeFinalX = interpolar(ix, vx, 0.35);
        estado.golpeFinalY = interpolar(iy, vy, 0.35) - 24;
        estado.alvoX = estado.golpeFinalX;
        estado.alvoY = estado.golpeFinalY;
        estado.alvoZoom = cfg.zoomGolpeFinal;

        if (opts.tremorAtivo !== false) {
            tremer({
                intensidade: opts.intensidadeTremor !== undefined ? opts.intensidadeTremor : 34,
                decaimento: 0.89,
                dirX: Number.isFinite(Number(opts.dirX)) ? Number(opts.dirX) : 1,
                dirY: -0.22,
                pesoDirecional: 0.72,
                ativo: true
            });
        }
    }

    function atualizar(jogador, oponente, opcoes) {
        const opts = opcoes || {};
        const ativo = opts.ativo !== false && !!jogador && !!oponente;
        const pausado = !!opts.pausado;

        if (!ativo) {
            estado.golpeFinalAtivo = false;
            estado.alvoX = V_WIDTH * 0.5;
            estado.alvoY = V_HEIGHT * 0.5;
            estado.alvoZoom = cfg.zoomMin;
            estado.x = interpolar(estado.x, estado.alvoX, 0.14);
            estado.y = interpolar(estado.y, estado.alvoY, 0.14);
            estado.zoom = interpolar(estado.zoom, estado.alvoZoom, 0.14);
        } else if (estado.golpeFinalAtivo) {
            if (!pausado) estado.golpeFinalTicks++;
            if (estado.golpeFinalTicks <= estado.golpeFinalDuracaoTicks) {
                estado.alvoX = estado.golpeFinalX;
                estado.alvoY = estado.golpeFinalY;
                estado.alvoZoom = cfg.zoomGolpeFinal;
            } else {
                // Após clímax cinematográfico, abre levemente para acomodar o menu pós-partida
                const p1x = jogador.x + (jogador.width || 65) * 0.5;
                const p1y = jogador.y + (jogador.height || 135) * 0.45;
                const p2x = oponente.x + (oponente.width || 65) * 0.5;
                const p2y = oponente.y + (oponente.height || 135) * 0.45;
                estado.alvoX = interpolar(estado.golpeFinalX, (p1x + p2x) * 0.5, 0.55);
                estado.alvoY = interpolar(estado.golpeFinalY, (p1y + p2y) * 0.5 - 30, 0.55);
                estado.alvoZoom = Math.max(cfg.zoomMin, Math.min(1.14, cfg.zoomMaxCombate));
            }
            estado.x = interpolar(estado.x, estado.alvoX, cfg.lerpGolpeFinalPos);
            estado.y = interpolar(estado.y, estado.alvoY, cfg.lerpGolpeFinalPos);
            estado.zoom = interpolar(estado.zoom, estado.alvoZoom, cfg.lerpGolpeFinalZoom);
        } else {
            const p1x = jogador.x + (jogador.width || 65) * 0.5;
            const p1y = jogador.y + (jogador.height || 135) * 0.44;
            const p2x = oponente.x + (oponente.width || 65) * 0.5;
            const p2y = oponente.y + (oponente.height || 135) * 0.44;

            // Ponto médio entre os dois lutadores com leve viés vertical para manter piso + topo visíveis
            estado.alvoX = (p1x + p2x) * 0.5;
            estado.alvoY = (p1y + p2y) * 0.5 - 36;

            const distancia = Math.hypot(p2x - p1x, p2y - p1y);
            const tDist = limitar((distancia - cfg.distZoomMax) / Math.max(1, cfg.distZoomMin - cfg.distZoomMax), 0, 1);
            estado.alvoZoom = interpolar(cfg.zoomMaxCombate, cfg.zoomMin, tDist);

            const fatorPos = pausado ? 0.04 : cfg.lerpPos;
            const fatorZoom = pausado ? 0.04 : cfg.lerpZoom;
            estado.x = interpolar(estado.x, estado.alvoX, fatorPos);
            estado.y = interpolar(estado.y, estado.alvoY, fatorPos);
            estado.zoom = interpolar(estado.zoom, estado.alvoZoom, fatorZoom);
        }

        // Camera Shake direcional + oscilação perpendicular sem alocações
        if (estado.shakeMag > 0.25 && !pausado) {
            estado.shakeFase += 1.65;
            const impulso = Math.cos(estado.shakeFase) * estado.shakePesoDir;
            const jitterX = Math.sin(estado.shakeFase * 2.13) * (1 - estado.shakePesoDir * 0.55);
            const jitterY = Math.cos(estado.shakeFase * 2.71) * (1 - estado.shakePesoDir * 0.45);
            estado.shakeX = (estado.shakeDirX * impulso + jitterX) * estado.shakeMag;
            estado.shakeY = (estado.shakeDirY * impulso + jitterY) * estado.shakeMag * 0.72;
            estado.shakeMag *= estado.shakeDecay;
            if (estado.shakeMag < 0.3) {
                estado.shakeMag = 0;
                estado.shakeX = 0;
                estado.shakeY = 0;
            }
        } else {
            estado.shakeX = 0;
            estado.shakeY = 0;
            if (!pausado && estado.shakeMag <= 0.25) estado.shakeMag = 0;
        }

        aplicarLimitesESaida();
        return matrizSaida;
    }

    function obterTransformacao() {
        return matrizSaida;
    }

    resetar();

    const api = {
        V_WIDTH,
        V_HEIGHT,
        configurar,
        resetar,
        tremer,
        iniciarGolpeFinal,
        atualizar,
        obterTransformacao
    };

    global.PvpCamera = api;
})(typeof window !== 'undefined' ? window : globalThis);
