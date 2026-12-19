/* =====================================================================
   PvP Livre — FighterRigV2 (Rig Articulado 2D Hierárquico a 60 Hz)
   Criado do zero para substituir o desenho antigo e o motor anterior:
   - Juntas obrigatórias interpoladas com lerp a 60 Hz:
     pelvisY, torsoDeg, headDeg, frontThighDeg, frontShinDeg,
     backThighDeg, backShinDeg, armDeg, swordDeg.
   - Poses-chave exatas para IDLE, RUN, JUMP, AIR_SPIN_SLASH (360°),
     GROUND_SLASH (base baixa + combos), BLOCK, FINISHER_APEX,
     FINISHER_SLASH, KNOCKBACK_HORIZONTAL, DOWNED, VICTORY e
     levantamento em 4 poses (GETUP_SIT -> KNEEL -> STAND -> READY).
   - Capa em cadeia Verlet de 5 pontos com comprimento travado em
     70% da altura do tronco (nunca estica na morte nem vira cone).
   - Clone fantasma (afterimage) da posição/pose de ~80ms atrás (5 ticks)
     para ataques aéreos rápidos, dash e combos 4x+.
   - 100% passivo sobre x, y, vx, vy e gravidade da física.
   Expõe window.FighterRigV2.
   ===================================================================== */
(function (global) {
    'use strict';

    const TAU = Math.PI * 2;
    const DEG_TO_RAD = Math.PI / 180;
    const TICKS_AFTERIMAGE = 5; // 5 ticks a 60 Hz ≈ 83 ms atrás

    /**
     * Estados canônicos do rig articulado V2.
     */
    const ESTADOS = Object.freeze({
        IDLE: 'IDLE',
        RUN: 'RUN',
        JUMP: 'JUMP',
        AIR_SPIN_SLASH: 'AIR_SPIN_SLASH',
        GROUND_SLASH: 'GROUND_SLASH',
        BLOCK: 'BLOCK',
        DASH: 'DASH',
        HITSTUN_GROUND: 'HITSTUN_GROUND',
        HITSTUN_AIR: 'HITSTUN_AIR',
        FINISHER_APEX: 'FINISHER_APEX',
        FINISHER_SLASH: 'FINISHER_SLASH',
        KNOCKBACK_HORIZONTAL: 'KNOCKBACK_HORIZONTAL',
        DOWNED: 'DOWNED',
        GETUP_SIT: 'GETUP_SIT',
        GETUP_KNEEL: 'GETUP_KNEEL',
        GETUP_STAND: 'GETUP_STAND',
        GETUP_READY: 'GETUP_READY',
        VICTORY: 'VICTORY'
    });

    const ESTADOS_GETUP = new Set([
        ESTADOS.GETUP_SIT,
        ESTADOS.GETUP_KNEEL,
        ESTADOS.GETUP_STAND,
        ESTADOS.GETUP_READY
    ]);

    function clamp(v, min, max) {
        return v < min ? min : (v > max ? max : v);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function easeOutCubic(t) {
        const k = clamp(t, 0, 1);
        return 1 - Math.pow(1 - k, 3);
    }

    function easeInOutQuad(t) {
        const k = clamp(t, 0, 1);
        return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    }

    function hexParaRgb(hex) {
        if (typeof hex !== 'string' || hex[0] !== '#') return [150, 160, 175];
        let h = hex.slice(1);
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        return [
            parseInt(h.slice(0, 2), 16) || 0,
            parseInt(h.slice(2, 4), 16) || 0,
            parseInt(h.slice(4, 6), 16) || 0
        ];
    }

    function misturarCor(cor, fator, alfa) {
        if (typeof cor !== 'string' || cor[0] !== '#') return cor || '#98a4b2';
        const rgb = hexParaRgb(cor);
        const r = clamp(Math.round(rgb[0] * fator), 0, 255);
        const g = clamp(Math.round(rgb[1] * fator), 0, 255);
        const b = clamp(Math.round(rgb[2] * fator), 0, 255);
        return 'rgba(' + r + ',' + g + ',' + b + ',' + (alfa === undefined ? 1 : alfa) + ')';
    }

    /**
     * Cria uma pose inicial na guarda padrão (IDLE).
     * Todas as rotações estão em graus (espelhadas automaticamente pelo facing no canvas).
     */
    function criarPosePadrao() {
        return {
            pelvisY: 0,
            torsoDeg: 8,
            headDeg: -4,
            frontThighDeg: -22,
            frontShinDeg: 28,
            backThighDeg: 20,
            backShinDeg: 18,
            armDeg: -10,
            swordDeg: 5,
            bodySpinDeg: 0,
            offhandDeg: -22,
            plumeDeg: 0,
            plumeVel: 0,
            espadaDropada: false,
            espadaDropadaX: 38,
            espadaDropadaY: -8,
            espadaDropadaDeg: 0,
            espadaBrilho: 0
        };
    }

    function clonarPose(p) {
        return {
            pelvisY: p.pelvisY,
            torsoDeg: p.torsoDeg,
            headDeg: p.headDeg,
            frontThighDeg: p.frontThighDeg,
            frontShinDeg: p.frontShinDeg,
            backThighDeg: p.backThighDeg,
            backShinDeg: p.backShinDeg,
            armDeg: p.armDeg,
            swordDeg: p.swordDeg,
            bodySpinDeg: p.bodySpinDeg,
            offhandDeg: p.offhandDeg,
            plumeDeg: p.plumeDeg,
            plumeVel: 0,
            espadaDropada: p.espadaDropada,
            espadaDropadaX: p.espadaDropadaX,
            espadaDropadaY: p.espadaDropadaY,
            espadaDropadaDeg: p.espadaDropadaDeg,
            espadaBrilho: p.espadaBrilho
        };
    }

    /**
     * Cria a cadeia de 5 nós da capa com comprimento máximo estritamente travado
     * em 70% da altura visual do tronco (tronco ~ 0.48 * h -> capa max = 0.336 * h).
     */
    function criarCadeiaCapa(alturaEntidade) {
        const h = alturaEntidade || 130;
        const alturaTronco = h * 0.48;
        const compMax = alturaTronco * 0.70;
        const segLen = compMax / 4;
        const pts = [];
        for (let i = 0; i < 5; i++) {
            pts.push({
                x: -i * segLen * 0.25,
                y: -h * 0.78 + i * segLen * 0.94,
                px: -i * segLen * 0.25,
                py: -h * 0.78 + i * segLen * 0.94
            });
        }
        return pts;
    }

    /**
     * Cria um buffer circular pré-alocado de 6 quadros para capturar a posição/pose
     * de ~80 ms atrás (5 ticks) sem alocações por frame.
     */
    function criarHistoricoFantasma() {
        const lista = [];
        for (let i = 0; i < 6; i++) {
            lista.push({
                valido: false,
                x: 0,
                y: 0,
                direcao: 1,
                pose: criarPosePadrao()
            });
        }
        return lista;
    }

    /**
     * Cria o estado completo do rig para um lutador.
     */
    function criarEstado(entidade) {
        return {
            estado: ESTADOS.IDLE,
            estadoAnterior: ESTADOS.IDLE,
            tempoEstado: 0,
            hitstunTicks: 0,
            takeoffTicks: 0,
            landingTicks: 0,
            parryFlashTicks: 0,
            comboSlashIdx: 0,
            comboAtual: 0,
            ataqueTick: 0,
            ataqueDuracao: 17,
            ataqueModo: 'ground', // 'ground' | 'air'
            spinAtivo: false,
            spinTick: 0,
            spinDuracao: 20, // ~333 ms a 60 Hz (faixa 310–350 ms)
            getupAtivo: false,
            getupTick: 0,
            finisherPapel: null, // 'atacante' | 'alvo' | null
            finisherFase: null,  // 'apex' | 'slash' | 'impact' | 'knockback' | 'downed' | 'victory'
            finisherProgresso: 0,
            fantasmaAtivo: false,
            fantasmaVida: 0,
            historicoCursor: 0,
            historico: criarHistoricoFantasma(),
            capaPts: criarCadeiaCapa(entidade ? entidade.height : 130),
            pose: criarPosePadrao()
        };
    }

    function definirEstado(st, novoEstado) {
        if (!st || st.estado === novoEstado) return false;
        st.estadoAnterior = st.estado;
        st.estado = novoEstado;
        st.tempoEstado = 0;
        return true;
    }

    /**
     * Inicia a sequência de levantamento em 4 poses (~1.2 s = 72 ticks) no início da revanche.
     */
    function iniciarGetUp(entidade) {
        if (!entidade) return;
        if (!entidade.rigState) entidade.rigState = criarEstado(entidade);
        const st = entidade.rigState;
        st.getupAtivo = true;
        st.getupTick = 0;
        st.finisherPapel = null;
        st.finisherFase = null;
        st.spinAtivo = false;
        entidade.derrubado = false;
        entidade.derruboAng = 0;
        // Começa deitado para transicionar suavemente até sentado -> ajoelhado -> em pé -> guarda
        st.pose.bodySpinDeg = -90;
        st.pose.pelvisY = 34;
        st.pose.espadaDropada = true;
        definirEstado(st, ESTADOS.GETUP_SIT);
    }

    function resolverEstadoGetUp(tick) {
        if (tick < 18) return ESTADOS.GETUP_SIT;
        if (tick < 36) return ESTADOS.GETUP_KNEEL;
        if (tick < 54) return ESTADOS.GETUP_STAND;
        return ESTADOS.GETUP_READY;
    }

    /**
     * Simula a capa de 5 nós com distância travada entre segmentos (máximo = 70% do tronco).
     * Em VICTORY cai reta atrás das costas; em DOWNED repousa compacta no chão.
     */
    function atualizarCapa(entidade, st, tempo, velVis, velYVis) {
        const pts = st.capaPts;
        if (!Array.isArray(pts) || pts.length < 5) return;
        const h = entidade.height || 130;
        const alturaTronco = h * 0.48;
        const compMax = alturaTronco * 0.70;
        const segLen = compMax / 4;
        const p = st.pose;

        const pelvisPosY = -h * 0.46 + p.pelvisY;
        const torsoRad = p.torsoDeg * DEG_TO_RAD;
        const ombroDist = h * 0.31;
        const anchorX = Math.sin(torsoRad) * ombroDist - Math.cos(torsoRad) * h * 0.08;
        const anchorY = pelvisPosY - Math.cos(torsoRad) * ombroDist - Math.sin(torsoRad) * h * 0.08;

        pts[0].x = anchorX;
        pts[0].y = anchorY;
        pts[0].px = anchorX;
        pts[0].py = anchorY;

        const dir = entidade.direcao < 0 ? -1 : 1;
        const vitoriaReta = st.estado === ESTADOS.VICTORY;
        const caido = st.estado === ESTADOS.DOWNED || st.estado === ESTADOS.KNOCKBACK_HORIZONTAL;
        const ventoX = vitoriaReta ? -0.35 : clamp(-velVis * dir * 0.42, -7.5, 7.5);
        const ventoY = vitoriaReta ? 0 : clamp(-velYVis * 0.22, -3.5, 3.5);
        const grav = caido ? 1.8 : (vitoriaReta ? 2.1 : 1.55);

        for (let i = 1; i < pts.length; i++) {
            const no = pts[i];
            const vx = (no.x - no.px) * 0.58;
            const vy = (no.y - no.py) * 0.58;
            no.px = no.x;
            no.py = no.y;

            const ampOnda = vitoriaReta ? 0.14 : (0.32 + (entidade.mov || 0) * 0.9);
            const onda = Math.sin(tempo * 0.14 - i * 0.9 + (entidade.fase || 0)) * ampOnda;
            const empurraoX = (vitoriaReta ? -0.28 : -0.65) + ventoX * 0.32 + onda;
            const empurraoY = grav + ventoY * 0.28;

            no.x += vx + empurraoX;
            no.y += vy + empurraoY;
            if (no.y > -2) no.y = -2;
        }

        // 5 iterações rígidas travando o comprimento de cada segmento
        for (let iter = 0; iter < 5; iter++) {
            pts[0].x = anchorX;
            pts[0].y = anchorY;
            for (let i = 1; i < pts.length; i++) {
                const a = pts[i - 1];
                const b = pts[i];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy) || 0.0001;
                const diff = (dist - segLen) / dist;
                if (i === 1) {
                    b.x -= dx * diff;
                    b.y -= dy * diff;
                } else {
                    a.x += dx * diff * 0.22;
                    a.y += dy * diff * 0.22;
                    b.x -= dx * diff * 0.78;
                    b.y -= dy * diff * 0.78;
                }
                if (b.y > -2) b.y = -2;
            }
        }
    }

    /**
     * Resolve os valores-alvo exatos de cada junta segundo os keyframes especificados.
     */
    function resolverPoseAlvo(e, st, info) {
        const res = criarPosePadrao();
        const fase = e.fase || 0;
        const tempo = info.tempo || 0;
        const progAtk = clamp(st.ataqueTick / Math.max(1, st.ataqueDuracao), 0, 1);
        const sqLand = st.landingTicks > 0 ? Math.sin((st.landingTicks / 5) * Math.PI) * 5.5 : 0;

        switch (st.estado) {
            case ESTADOS.IDLE: {
                // Guarda base com respiração leve de 2 px
                const resp = Math.sin(tempo * 0.06 + fase);
                res.pelvisY = resp * 2 + sqLand;
                res.torsoDeg = 8 + resp * 1.1;
                res.headDeg = -4 + resp * 0.8;
                res.frontThighDeg = -22;
                res.frontShinDeg = 28;
                res.backThighDeg = 20;
                res.backShinDeg = 18;
                res.armDeg = -10 + resp * 1.5;
                res.swordDeg = 5 + resp * 2;
                res.offhandDeg = -24;
                break;
            }

            case ESTADOS.RUN: {
                // Corrida agressiva inclinada: coxas entre -55° e +45°, joelho dobra até +75° no recuo
                const s = Math.sin(fase);
                const tFrente = (s + 1) * 0.5;
                const tTras = (-s + 1) * 0.5;
                res.pelvisY = 6 + Math.abs(s) * 4 + sqLand;
                res.torsoDeg = 28 + Math.sin(fase * 2) * 1.5;
                res.headDeg = -16;
                res.frontThighDeg = lerp(-55, 45, tFrente);
                res.backThighDeg = lerp(-55, 45, tTras);
                res.frontShinDeg = 18 + Math.max(0, Math.sin(fase + 0.65)) * 57; // até +75° no recuo
                res.backShinDeg = 18 + Math.max(0, -Math.sin(fase + 0.65)) * 57; // até +75° no recuo
                // Espada apontada reta para frente na altura da cintura
                res.armDeg = 4;
                res.swordDeg = 0;
                res.offhandDeg = -34 - s * 18;
                break;
            }

            case ESTADOS.JUMP: {
                const subindo = (info.vyReal || 0) < 0;
                if (subindo) {
                    // Salto recolhido em "tesoura" (subindo)
                    res.pelvisY = -4;
                    res.torsoDeg = 12;
                    res.headDeg = -6;
                    res.frontThighDeg = -70;
                    res.frontShinDeg = 95;
                    res.backThighDeg = 35;
                    res.backShinDeg = 85;
                    res.armDeg = -35;
                    res.swordDeg = -15;
                    res.offhandDeg = -45;
                } else {
                    // Descida suave preparando aterrissagem
                    res.pelvisY = 0;
                    res.torsoDeg = 10;
                    res.headDeg = 3;
                    res.frontThighDeg = -28;
                    res.frontShinDeg = 38;
                    res.backThighDeg = 22;
                    res.backShinDeg = 42;
                    res.armDeg = -18;
                    res.swordDeg = 12;
                    res.offhandDeg = -32;
                }
                break;
            }

            case ESTADOS.AIR_SPIN_SLASH: {
                // Giro 360° no ar em ~333 ms (20 ticks): joelhos totalmente recolhidos contra o peito
                const pGiro = clamp(st.spinTick / Math.max(1, st.spinDuracao), 0, 1);
                res.pelvisY = 0;
                res.torsoDeg = 24;
                res.headDeg = -8;
                res.frontThighDeg = -95;
                res.frontShinDeg = 120;
                res.backThighDeg = -85;
                res.backShinDeg = 115;
                res.armDeg = 10;
                res.swordDeg = 0;
                res.bodySpinDeg = pGiro * 360;
                res.offhandDeg = -52;
                break;
            }

            case ESTADOS.GROUND_SLASH: {
                // Corte no chão com base bem baixa (+12 px) e alternância de combo
                const ascendente = (st.comboSlashIdx % 2) === 1;
                res.pelvisY = 12 + sqLand;
                res.torsoDeg = 32;
                res.headDeg = -14;
                res.frontThighDeg = -65;
                res.frontShinDeg = 85;
                res.backThighDeg = 55;
                res.backShinDeg = 15;
                res.offhandDeg = -48;

                if (progAtk < 0.20) {
                    // Antecipação curta (~55 ms) puxando a espada
                    const f = progAtk / 0.20;
                    res.torsoDeg = lerp(10, ascendente ? 24 : 14, f);
                    res.armDeg = lerp(-10, ascendente ? 48 : -58, f);
                    res.swordDeg = lerp(5, ascendente ? 72 : -82, f);
                } else if (progAtk < 0.54) {
                    // Golpe rápido (~95 ms) com espada estendida na horizontal
                    const f = easeOutCubic((progAtk - 0.20) / 0.34);
                    res.torsoDeg = lerp(ascendente ? 24 : 14, 32, f);
                    res.armDeg = lerp(ascendente ? 48 : -58, ascendente ? -16 : 0, f);
                    res.swordDeg = lerp(ascendente ? 72 : -82, ascendente ? -12 : 0, f);
                } else {
                    // Follow-through / acomodação (~120 ms)
                    const f = (progAtk - 0.54) / 0.46;
                    res.torsoDeg = lerp(32, 16, f);
                    res.armDeg = lerp(ascendente ? -16 : 0, ascendente ? -34 : 12, f);
                    res.swordDeg = lerp(ascendente ? -12 : 0, ascendente ? -38 : 14, f);
                }
                break;
            }

            case ESTADOS.BLOCK: {
                // Guarda de corpo inteiro: tronco firme, escudo vertical cobrindo todo o corpo à frente
                const recuoParry = st.parryFlashTicks > 0 ? -6 : 0;
                res.pelvisY = 6 + sqLand;
                res.torsoDeg = 4 + recuoParry;
                res.headDeg = -2;
                res.frontThighDeg = -28;
                res.frontShinDeg = 34;
                res.backThighDeg = 28;
                res.backShinDeg = 20;
                res.armDeg = 8;
                res.swordDeg = 0;
                res.offhandDeg = -22;
                break;
            }

            case ESTADOS.DASH: {
                // Avanço rasante com espada reta horizontal
                res.pelvisY = 14;
                res.torsoDeg = 42;
                res.headDeg = -20;
                res.frontThighDeg = -72;
                res.frontShinDeg = 82;
                res.backThighDeg = 60;
                res.backShinDeg = 14;
                res.armDeg = 0;
                res.swordDeg = 0;
                res.offhandDeg = -58;
                break;
            }

            case ESTADOS.HITSTUN_GROUND: {
                res.pelvisY = 4;
                res.torsoDeg = -22;
                res.headDeg = -14;
                res.frontThighDeg = -24;
                res.frontShinDeg = 28;
                res.backThighDeg = 26;
                res.backShinDeg = 22;
                res.armDeg = 28;
                res.swordDeg = 45;
                res.offhandDeg = -45;
                break;
            }

            case ESTADOS.HITSTUN_AIR: {
                const k = easeOutCubic(clamp(st.tempoEstado / 14, 0, 1));
                res.pelvisY = 0;
                res.torsoDeg = -28;
                res.headDeg = -16;
                res.frontThighDeg = -75;
                res.frontShinDeg = 100;
                res.backThighDeg = 35;
                res.backShinDeg = 85;
                res.armDeg = -65;
                res.swordDeg = -40;
                res.bodySpinDeg = lerp(-15, -145, k);
                res.offhandDeg = -70;
                break;
            }

            case ESTADOS.FINISHER_APEX: {
                // Fase 1 — Ápice (~233 ms / 14 ticks): arqueado para trás, joelhos dobrados, espada acima/atrás
                const w = easeInOutQuad(st.finisherProgresso || clamp(st.tempoEstado / 14, 0, 1));
                res.pelvisY = -2;
                res.torsoDeg = lerp(-10, -30, w);
                res.headDeg = -12;
                res.frontThighDeg = -65;
                res.frontShinDeg = 95;
                res.backThighDeg = 35;
                res.backShinDeg = 85;
                res.armDeg = lerp(-60, -145, w);
                res.swordDeg = lerp(-90, -165, w);
                res.offhandDeg = -55;
                break;
            }

            case ESTADOS.FINISHER_SLASH: {
                // Fase 2 — Corte Descendente (~133 ms / 8 ticks): rotação brusca para frente
                const f = easeOutCubic(st.finisherProgresso || clamp(st.tempoEstado / 8, 0, 1));
                res.pelvisY = lerp(-2, 8, f);
                res.torsoDeg = lerp(-30, 35, f);
                res.headDeg = lerp(-12, 10, f);
                res.frontThighDeg = -68;
                res.frontShinDeg = 88;
                res.backThighDeg = 50;
                res.backShinDeg = 22;
                res.armDeg = lerp(-145, 55, f);
                res.swordDeg = lerp(-165, 72, f);
                res.offhandDeg = -60;
                break;
            }

            case ESTADOS.KNOCKBACK_HORIZONTAL: {
                // Voo para trás girando até a horizontal (90°)
                const k = easeOutCubic(clamp(st.tempoEstado / 12, 0, 1));
                res.pelvisY = 18;
                res.torsoDeg = -10;
                res.headDeg = 6;
                res.frontThighDeg = -22;
                res.frontShinDeg = 32;
                res.backThighDeg = 18;
                res.backShinDeg = 25;
                res.armDeg = -70;
                res.swordDeg = -30;
                res.bodySpinDeg = lerp(-20, -90, k);
                res.offhandDeg = -85;
                res.espadaDropada = true;
                res.espadaDropadaX = 36;
                res.espadaDropadaY = -28;
                res.espadaDropadaDeg = st.tempoEstado * 14;
                break;
            }

            case ESTADOS.DOWNED: {
                // Totalmente estendido de costas na grama (90°) com espada caída horizontalmente ao lado
                res.pelvisY = 36;
                res.torsoDeg = 0;
                res.headDeg = 4;
                res.frontThighDeg = -6;
                res.frontShinDeg = 10;
                res.backThighDeg = 8;
                res.backShinDeg = 10;
                res.armDeg = 25;
                res.swordDeg = 0;
                res.bodySpinDeg = -90;
                res.offhandDeg = -28;
                res.espadaDropada = true;
                res.espadaDropadaX = 44;
                res.espadaDropadaY = -8;
                res.espadaDropadaDeg = 0;
                res.espadaBrilho = 0.45 + Math.sin(tempo * 0.08) * 0.15;
                break;
            }

            case ESTADOS.GETUP_SIT: {
                // Pose 1 de levantamento: sentado puxando a espada do chão
                const f = easeInOutQuad(clamp(st.tempoEstado / 17, 0, 1));
                res.pelvisY = lerp(34, 24, f);
                res.bodySpinDeg = lerp(-90, 0, f);
                res.torsoDeg = lerp(-15, -22, f);
                res.headDeg = 10;
                res.frontThighDeg = lerp(-10, -58, f);
                res.frontShinDeg = lerp(12, 78, f);
                res.backThighDeg = lerp(10, -34, f);
                res.backShinDeg = lerp(12, 65, f);
                res.armDeg = lerp(40, -18, f);
                res.swordDeg = lerp(10, -35, f);
                res.offhandDeg = -45;
                res.espadaDropada = false;
                break;
            }

            case ESTADOS.GETUP_KNEEL: {
                // Pose 2 de levantamento: meio-ajoelhado
                const f = easeInOutQuad(clamp(st.tempoEstado / 17, 0, 1));
                res.pelvisY = lerp(24, 15, f);
                res.bodySpinDeg = 0;
                res.torsoDeg = lerp(-12, 14, f);
                res.headDeg = -5;
                res.frontThighDeg = -72;
                res.frontShinDeg = 88;
                res.backThighDeg = 46;
                res.backShinDeg = 76;
                res.armDeg = lerp(-18, -8, f);
                res.swordDeg = lerp(-35, 6, f);
                res.offhandDeg = -32;
                break;
            }

            case ESTADOS.GETUP_STAND: {
                // Pose 3 de levantamento: em pé assumindo guarda
                const f = easeOutCubic(clamp(st.tempoEstado / 17, 0, 1));
                res.pelvisY = lerp(15, 2, f);
                res.torsoDeg = lerp(14, 8, f);
                res.headDeg = -4;
                res.frontThighDeg = lerp(-62, -22, f);
                res.frontShinDeg = lerp(75, 28, f);
                res.backThighDeg = lerp(40, 20, f);
                res.backShinDeg = lerp(65, 18, f);
                res.armDeg = -10;
                res.swordDeg = 5;
                res.offhandDeg = -24;
                break;
            }

            case ESTADOS.GETUP_READY: {
                // Pose 4 de levantamento: pronto para lutar
                const f = easeOutCubic(clamp(st.tempoEstado / 17, 0, 1));
                res.pelvisY = 0;
                res.torsoDeg = 8;
                res.headDeg = -4;
                res.frontThighDeg = -22;
                res.frontShinDeg = 28;
                res.backThighDeg = 20;
                res.backShinDeg = 18;
                res.armDeg = -10;
                res.swordDeg = lerp(-20, 5, f);
                res.offhandDeg = -24;
                res.espadaBrilho = Math.sin(f * Math.PI);
                break;
            }

            case ESTADOS.VICTORY: {
                // Vencedor firme de pé, capa descendo reta atrás das costas e espada abaixada
                const resp = Math.sin(tempo * 0.045 + fase);
                res.pelvisY = resp * 1.5 + sqLand;
                res.torsoDeg = -2 + resp * 0.8;
                res.headDeg = 0;
                res.frontThighDeg = -18;
                res.frontShinDeg = 20;
                res.backThighDeg = 18;
                res.backShinDeg = 16;
                res.armDeg = 38;
                res.swordDeg = 62;
                res.offhandDeg = -16;
                break;
            }
        }

        return res;
    }

    /**
     * Atualiza a máquina de estados e interpola com lerp todas as juntas a 60 Hz.
     * Nunca altera x, y, vx, vy ou gravidade da entidade.
     */
    function atualizar(entidade, ctx) {
        if (!entidade) return;
        if (!entidade.rigState) entidade.rigState = criarEstado(entidade);
        const st = entidade.rigState;
        const info = ctx || {};
        const tempo = Number(info.tempo || 0);
        const vel = Math.abs(Number(info.vel || 0));
        const dx = Number(info.dx || 0);
        const dy = Number(info.dy || 0);
        const vyReal = Number(entidade.vy !== undefined ? entidade.vy : dy);

        st.tempoEstado++;
        if (st.hitstunTicks > 0) st.hitstunTicks--;
        if (st.takeoffTicks > 0) st.takeoffTicks--;
        if (st.landingTicks > 0) st.landingTicks--;
        if (st.parryFlashTicks > 0) st.parryFlashTicks--;
        if (info.comboAtual !== undefined) st.comboAtual = Number(info.comboAtual) || 0;

        // 1. Resolução da máquina de estados
        const atacandoAgora = !!(
            (entidade.ataqueEstado && entidade.ataqueEstado.ativo) ||
            entidade.animAtaque > 0 ||
            entidade.atacando
        );

        if (st.getupAtivo) {
            st.getupTick++;
            if (st.getupTick >= 72) {
                st.getupAtivo = false;
                st.getupTick = 0;
                definirEstado(st, ESTADOS.IDLE);
            } else {
                definirEstado(st, resolverEstadoGetUp(st.getupTick));
            }
        } else if (st.finisherPapel === 'atacante') {
            if (st.finisherFase === 'apex') definirEstado(st, ESTADOS.FINISHER_APEX);
            else if (st.finisherFase === 'slash') definirEstado(st, ESTADOS.FINISHER_SLASH);
            else definirEstado(st, ESTADOS.VICTORY);
        } else if (st.finisherPapel === 'alvo') {
            if (st.finisherFase === 'knockback') {
                const paradoChao = entidade.noChao && Math.abs(entidade.vx || 0) < 1.1 && Math.abs(entidade.vy || 0) < 0.8;
                definirEstado(st, paradoChao ? ESTADOS.DOWNED : ESTADOS.KNOCKBACK_HORIZONTAL);
            } else if (st.finisherFase === 'downed') {
                definirEstado(st, ESTADOS.DOWNED);
            } else {
                definirEstado(st, ESTADOS.HITSTUN_GROUND);
            }
        } else if (entidade.derrubado) {
            const parado = entidade.noChao && Math.abs(entidade.vx || 0) < 1.1 && Math.abs(entidade.vy || 0) < 0.8;
            definirEstado(st, parado ? ESTADOS.DOWNED : ESTADOS.KNOCKBACK_HORIZONTAL);
        } else if (info.vencedorParado) {
            definirEstado(st, ESTADOS.VICTORY);
        } else if (st.hitstunTicks > 0) {
            definirEstado(st, entidade.noChao ? ESTADOS.HITSTUN_GROUND : ESTADOS.HITSTUN_AIR);
        } else if ((entidade.dashTicks || 0) > 0) {
            definirEstado(st, ESTADOS.DASH);
        } else if (entidade.slotAtivo === 2) {
            st.spinAtivo = false;
            definirEstado(st, ESTADOS.BLOCK);
        } else if (st.spinAtivo || (atacandoAgora && !entidade.noChao)) {
            if (!st.spinAtivo) {
                st.spinAtivo = true;
                st.spinTick = 0;
            }
            definirEstado(st, ESTADOS.AIR_SPIN_SLASH);
        } else if (atacandoAgora) {
            definirEstado(st, ESTADOS.GROUND_SLASH);
        } else if (!entidade.noChao) {
            definirEstado(st, ESTADOS.JUMP);
        } else if (vel > 1.4) {
            definirEstado(st, ESTADOS.RUN);
        } else {
            definirEstado(st, ESTADOS.IDLE);
        }

        // Controle do giro 360° aéreo em ~333 ms (20 ticks)
        if (st.spinAtivo) {
            st.spinTick++;
            if (st.spinTick > st.spinDuracao || entidade.noChao) {
                st.spinAtivo = false;
                st.spinTick = 0;
            }
        }

        // Progresso de ataque no chão
        if (entidade.ataqueEstado && entidade.ataqueEstado.ativo) {
            st.ataqueTick = entidade.ataqueEstado.tick;
            st.ataqueDuracao = entidade.ataqueEstado.duracao;
        } else if (entidade.animAtaque > 0) {
            const dur = Math.max(1, Number(info.animAtaqueDur || 17));
            st.ataqueDuracao = dur;
            st.ataqueTick = clamp(dur - entidade.animAtaque, 0, dur);
        } else {
            st.ataqueTick = 0;
        }

        // 2. Interpolação lerp das juntas a 60 Hz com ritmo ~0.75x para máxima legibilidade
        const p = st.pose;
        const alvo = resolverPoseAlvo(entidade, st, { tempo, vyReal });
        const rapido = (
            st.estado === ESTADOS.GROUND_SLASH ||
            st.estado === ESTADOS.AIR_SPIN_SLASH ||
            st.estado === ESTADOS.DASH ||
            st.estado === ESTADOS.FINISHER_APEX ||
            st.estado === ESTADOS.FINISHER_SLASH
        );
        const fCorpo = rapido ? 0.31 : (ESTADOS_GETUP.has(st.estado) ? 0.17 : 0.21);
        const fBraco = rapido ? 0.42 : 0.24;

        p.pelvisY = lerp(p.pelvisY, alvo.pelvisY, fCorpo);
        p.torsoDeg = lerp(p.torsoDeg, alvo.torsoDeg, fCorpo);
        p.headDeg = lerp(p.headDeg, alvo.headDeg, fCorpo);
        p.frontThighDeg = lerp(p.frontThighDeg, alvo.frontThighDeg, fCorpo);
        p.frontShinDeg = lerp(p.frontShinDeg, alvo.frontShinDeg, fCorpo);
        p.backThighDeg = lerp(p.backThighDeg, alvo.backThighDeg, fCorpo);
        p.backShinDeg = lerp(p.backShinDeg, alvo.backShinDeg, fCorpo);
        p.armDeg = lerp(p.armDeg, alvo.armDeg, fBraco);
        p.swordDeg = lerp(p.swordDeg, alvo.swordDeg, fBraco);
        p.offhandDeg = lerp(p.offhandDeg, alvo.offhandDeg, fCorpo);

        // Giro completo sem amortecimento atrasado no AIR_SPIN_SLASH e suave na queda
        if (st.estado === ESTADOS.AIR_SPIN_SLASH) {
            p.bodySpinDeg = alvo.bodySpinDeg;
        } else if (st.estado === ESTADOS.KNOCKBACK_HORIZONTAL || st.estado === ESTADOS.DOWNED || st.estado === ESTADOS.GETUP_SIT) {
            p.bodySpinDeg = lerp(p.bodySpinDeg, alvo.bodySpinDeg, 0.26);
        } else {
            p.bodySpinDeg = lerp(p.bodySpinDeg >= 180 ? p.bodySpinDeg - 360 : p.bodySpinDeg, 0, 0.38);
            if (Math.abs(p.bodySpinDeg) < 0.4) p.bodySpinDeg = 0;
        }

        // Pluma com leve atraso físico
        const plumaAlvo = clamp(-dx * (entidade.direcao || 1) * 2.2 + dy * 0.9 - p.torsoDeg * 0.35, -38, 38);
        p.plumeVel = (p.plumeVel + (plumaAlvo - p.plumeDeg) * 0.24) * 0.72;
        p.plumeDeg = clamp(p.plumeDeg + p.plumeVel, -42, 42);

        p.espadaDropada = !!alvo.espadaDropada;
        p.espadaDropadaX = lerp(p.espadaDropadaX, alvo.espadaDropadaX, 0.25);
        p.espadaDropadaY = lerp(p.espadaDropadaY, alvo.espadaDropadaY, 0.25);
        p.espadaDropadaDeg = lerp(p.espadaDropadaDeg, alvo.espadaDropadaDeg, 0.25);
        p.espadaBrilho = lerp(p.espadaBrilho, alvo.espadaBrilho, 0.2);

        // 3. Atualiza capa travada em 5 nós
        atualizarCapa(entidade, st, tempo, entidade.velVis || dx, entidade.velYVis || dy);

        // 4. Registra quadro atual no buffer circular para o clone fantasma de ~80 ms atrás
        const slotHist = st.historico[st.historicoCursor % st.historico.length];
        slotHist.valido = true;
        slotHist.x = entidade.x;
        slotHist.y = entidade.y;
        slotHist.direcao = entidade.direcao < 0 ? -1 : 1;
        slotHist.pose = clonarPose(p);
        st.historicoCursor = (st.historicoCursor + 1) % st.historico.length;

        // Ativa 1 clone fantasma em ataques aéreos, dash ou combos 4x+
        const querFantasma = (
            st.estado === ESTADOS.AIR_SPIN_SLASH ||
            st.estado === ESTADOS.DASH ||
            (st.estado === ESTADOS.GROUND_SLASH && st.comboAtual >= 4)
        );
        st.fantasmaAtivo = querFantasma;
        st.fantasmaVida = querFantasma ? 1 : Math.max(0, st.fantasmaVida - 0.16);
    }

    /* =================================================================
       PRIMITIVAS GEOMÉTRICAS DE RENDERIZAÇÃO DO RIG ARTICULADO
       ================================================================= */

    function desenharCapsula(c, x1, y1, x2, y2, r1, r2) {
        const a = Math.atan2(y2 - y1, x2 - x1);
        c.beginPath();
        c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2);
        c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
        c.closePath();
    }

    function desenharMembro(c, x1, y1, x2, y2, r1, r2, cor, esc) {
        const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
        const gx = Math.cos(a) * r1 * 1.15;
        const gy = Math.sin(a) * r1 * 1.15;
        const g = c.createLinearGradient(x1 - gx, y1 - gy, x1 + gx, y1 + gy);
        g.addColorStop(0, misturarCor(cor, 0.42 * esc));
        g.addColorStop(0.35, misturarCor(cor, 1.22 * esc));
        g.addColorStop(0.6, misturarCor(cor, 0.95 * esc));
        g.addColorStop(1, misturarCor(cor, 0.38 * esc));
        desenharCapsula(c, x1, y1, x2, y2, r1, r2);
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,' + (0.3 * esc).toFixed(2) + ')';
        c.lineWidth = 1.3;
        c.stroke();
    }

    function desenharCapa(c, S, st, h, modoFantasma) {
        if (!S.capa || !st || !Array.isArray(st.capaPts) || st.capaPts.length < 5) return;
        const pts = st.capaPts;
        const esq = [];
        const dir = [];

        for (let i = 0; i < pts.length; i++) {
            const t = i / (pts.length - 1);
            const meiaLarg = lerp(h * 0.075, h * 0.125, t);
            const pA = i < pts.length - 1 ? pts[i] : pts[i - 1];
            const pB = i < pts.length - 1 ? pts[i + 1] : pts[i];
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const d = Math.hypot(dx, dy) || 1;
            const nx = -dy / d;
            const ny = dx / d;
            const perpX = lerp(1, Math.abs(nx) < 0.2 ? 0.35 : nx, 0.55);
            const perpY = ny * 0.25;
            esq.push({ x: pts[i].x - perpX * meiaLarg, y: pts[i].y - perpY * meiaLarg });
            dir.push({ x: pts[i].x + perpX * meiaLarg, y: pts[i].y + perpY * meiaLarg });
        }

        c.beginPath();
        c.moveTo(esq[0].x, esq[0].y);
        for (let i = 1; i < esq.length - 1; i++) {
            c.quadraticCurveTo(esq[i].x, esq[i].y, (esq[i].x + esq[i + 1].x) * 0.5, (esq[i].y + esq[i + 1].y) * 0.5);
        }
        const ultE = esq[esq.length - 1];
        const ultD = dir[dir.length - 1];
        c.lineTo(ultE.x, ultE.y);
        c.quadraticCurveTo((ultE.x + ultD.x) * 0.5, (ultE.y + ultD.y) * 0.5 + h * 0.02, ultD.x, ultD.y);
        for (let i = dir.length - 2; i >= 1; i--) {
            c.quadraticCurveTo(dir[i].x, dir[i].y, (dir[i].x + dir[i - 1].x) * 0.5, (dir[i].y + dir[i - 1].y) * 0.5);
        }
        c.lineTo(dir[0].x, dir[0].y);
        c.closePath();

        if (modoFantasma) {
            c.fillStyle = modoFantasma;
            c.fill();
            return;
        }

        const p0 = pts[0];
        const p4 = pts[pts.length - 1];
        const g = c.createLinearGradient(p0.x, p0.y, p4.x, p4.y);
        g.addColorStop(0, misturarCor(S.panoEsc, 1.35));
        g.addColorStop(0.4, misturarCor(S.pano, 1.15));
        g.addColorStop(0.8, misturarCor(S.pano, 0.7));
        g.addColorStop(1, misturarCor(S.panoEsc, 0.5));
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.38)';
        c.lineWidth = 1.4;
        c.stroke();

        // Dobras verticais discretas do tecido
        c.save();
        c.clip();
        c.strokeStyle = 'rgba(0,0,0,0.2)';
        c.lineWidth = 2.2;
        const p2 = pts[2];
        for (let i = -1; i <= 1; i++) {
            const off = i * h * 0.04;
            c.beginPath();
            c.moveTo(p0.x + off * 0.7, p0.y);
            c.quadraticCurveTo(p2.x + off, p2.y, p4.x + off * 1.15, p4.y);
            c.stroke();
        }
        c.restore();
    }

    function desenharTronco(c, S, e, h, modoFantasma) {
        const baseY = 0;
        const topo = -h * 0.33;

        if (e.skin === 'mago') {
            c.beginPath();
            c.moveTo(-h * 0.13, topo);
            c.lineTo(h * 0.13, topo);
            c.quadraticCurveTo(h * 0.2, baseY + h * 0.1, h * 0.16, baseY);
            c.lineTo(-h * 0.16, baseY);
            c.quadraticCurveTo(-h * 0.2, baseY + h * 0.1, -h * 0.13, topo);
            c.closePath();
            if (modoFantasma) {
                c.fillStyle = modoFantasma;
                c.fill();
                return;
            }
            const g = c.createLinearGradient(-h * 0.16, 0, h * 0.16, 0);
            g.addColorStop(0, misturarCor(S.panoEsc, 1.1));
            g.addColorStop(0.45, misturarCor(S.pano, 1.15));
            g.addColorStop(0.75, misturarCor(S.pano, 0.8));
            g.addColorStop(1, misturarCor(S.panoEsc, 0.75));
            c.fillStyle = g;
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,0.4)';
            c.lineWidth = 1.4;
            c.stroke();
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = S.emissivo || '#c77dff';
            c.globalAlpha = 0.5;
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(-h * 0.14, baseY + h * 0.09);
            c.lineTo(h * 0.15, baseY + h * 0.07);
            c.stroke();
            c.restore();
            return;
        }

        c.beginPath();
        c.moveTo(-h * 0.15, topo + h * 0.02);
        c.quadraticCurveTo(0, topo - h * 0.03, h * 0.15, topo + h * 0.02);
        c.quadraticCurveTo(h * 0.19, topo + h * 0.16, h * 0.13, baseY);
        c.lineTo(-h * 0.13, baseY);
        c.quadraticCurveTo(-h * 0.19, topo + h * 0.16, -h * 0.15, topo + h * 0.02);
        c.closePath();

        if (modoFantasma) {
            c.fillStyle = modoFantasma;
            c.fill();
            return;
        }

        const g = c.createLinearGradient(-h * 0.16, topo, h * 0.16, baseY);
        g.addColorStop(0, misturarCor(S.metalEsc, 1.25));
        g.addColorStop(0.32, misturarCor(S.metal, 1.3));
        g.addColorStop(0.6, misturarCor(S.metal, 0.95));
        g.addColorStop(1, misturarCor(S.metalEsc, 0.7));
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.45)';
        c.lineWidth = 1.5;
        c.stroke();

        // Realce metálico no peitoral e gomos abdominais
        c.strokeStyle = 'rgba(0,0,0,0.35)';
        c.lineWidth = 2;
        for (let i = 1; i <= 3; i++) {
            const y = lerp(topo + h * 0.14, baseY - h * 0.01, i / 3.4);
            c.beginPath();
            c.moveTo(-h * 0.125, y);
            c.quadraticCurveTo(0, y + h * 0.02, h * 0.125, y);
            c.stroke();
        }
        if (e.skin === 'cyber') {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = S.emissivo || '#4dffe0';
            c.lineWidth = 2.6;
            c.globalAlpha = 0.85;
            c.beginPath();
            c.moveTo(-h * 0.1, topo + h * 0.08);
            c.lineTo(0, topo + h * 0.16);
            c.lineTo(h * 0.1, topo + h * 0.08);
            c.stroke();
            c.fillStyle = S.emissivo || '#4dffe0';
            c.beginPath();
            c.arc(0, topo + h * 0.2, h * 0.028, 0, TAU);
            c.fill();
            c.restore();
        } else {
            c.fillStyle = misturarCor(S.ouro, 1.1);
            c.beginPath();
            c.arc(0, topo + h * 0.18, h * 0.032, 0, TAU);
            c.fill();
        }
        c.fillStyle = misturarCor(S.couro, 1);
        c.fillRect(-h * 0.145, baseY - h * 0.03, h * 0.29, h * 0.05);
        c.fillStyle = misturarCor(S.ouro, 1.1);
        c.fillRect(-h * 0.03, baseY - h * 0.035, h * 0.06, h * 0.06);
    }

    function desenharCabeca(c, S, e, h, pose, tempo, modoFantasma) {
        const hy = -h * 0.435;
        const pescocoY = hy + h * 0.105;
        const r = h * 0.108;

        if (!modoFantasma) {
            desenharMembro(c, 0, pescocoY, 0, hy + r * 0.7, h * 0.038, h * 0.034, S.pele, 1);
        }

        c.save();
        c.translate(0, hy + r * 0.6);
        c.rotate((pose.headDeg || 0) * DEG_TO_RAD);
        c.translate(0, -(hy + r * 0.6));

        if (modoFantasma) {
            c.fillStyle = modoFantasma;
            c.beginPath();
            c.ellipse(0, hy, r * 1.04, r * 1.1, 0, 0, TAU);
            c.fill();
            c.restore();
            return;
        }

        const g = c.createRadialGradient(-r * 0.35, hy - r * 0.4, r * 0.1, 0, hy, r * 1.25);
        g.addColorStop(0, misturarCor(S.pele, 1.35));
        g.addColorStop(0.62, misturarCor(S.pele, 1));
        g.addColorStop(1, misturarCor(S.pele, 0.45));
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(0, hy, r * 0.94, r * 1.08, 0, 0, TAU);
        c.fill();

        if (e.skin === 'cyber') {
            const gm = c.createLinearGradient(-r, hy - r, r, hy + r);
            gm.addColorStop(0, misturarCor(S.metalEsc, 1.4));
            gm.addColorStop(0.45, misturarCor(S.metal, 1.05));
            gm.addColorStop(1, misturarCor(S.metalEsc, 0.7));
            c.fillStyle = gm;
            c.beginPath();
            c.moveTo(-r, hy + r * 0.5);
            c.lineTo(-r * 1.05, hy - r * 0.5);
            c.lineTo(-r * 0.45, hy - r * 1.15);
            c.lineTo(r * 0.7, hy - r * 1.1);
            c.lineTo(r * 1.08, hy - r * 0.25);
            c.lineTo(r * 0.95, hy + r * 0.62);
            c.closePath();
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,0.5)';
            c.lineWidth = 1.4;
            c.stroke();

            c.save();
            c.globalCompositeOperation = 'lighter';
            const gv = c.createLinearGradient(-r * 0.6, 0, r * 1.1, 0);
            gv.addColorStop(0, 'rgba(0,0,0,0)');
            gv.addColorStop(0.35, S.emissivo || '#4dffe0');
            gv.addColorStop(1, 'rgba(255,255,255,0.95)');
            c.fillStyle = gv;
            c.beginPath();
            c.moveTo(-r * 0.55, hy - r * 0.34);
            c.lineTo(r, hy - r * 0.5);
            c.lineTo(r * 0.98, hy - r * 0.02);
            c.lineTo(-r * 0.5, hy + r * 0.06);
            c.closePath();
            c.fill();
            c.restore();

            c.strokeStyle = misturarCor(S.metal, 0.9);
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(-r * 0.6, hy - r);
            c.lineTo(-r * 0.95, hy - r * 1.9);
            c.stroke();
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = S.emissivo || '#4dffe0';
            c.beginPath();
            c.arc(-r * 0.95, hy - r * 1.95, 3.6, 0, TAU);
            c.fill();
            c.restore();
        } else if (e.skin === 'mago') {
            c.beginPath();
            c.moveTo(-r * 1.3, hy + r * 1.25);
            c.quadraticCurveTo(-r * 1.4, hy - r * 1.1, r * 0.25, hy - r * 1.5);
            c.quadraticCurveTo(r * 1.35, hy - r * 0.85, r * 1.12, hy + r * 1.2);
            c.quadraticCurveTo(0, hy + r * 0.75, -r * 1.3, hy + r * 1.25);
            c.closePath();
            const gc = c.createLinearGradient(-r, hy - r * 1.4, r, hy + r);
            gc.addColorStop(0, misturarCor(S.pano, 1.35));
            gc.addColorStop(0.5, misturarCor(S.pano, 0.9));
            gc.addColorStop(1, misturarCor(S.panoEsc, 1));
            c.fillStyle = gc;
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,0.45)';
            c.lineWidth = 1.6;
            c.stroke();

            c.fillStyle = 'rgba(4,2,8,0.92)';
            c.beginPath();
            c.ellipse(r * 0.22, hy + r * 0.1, r * 0.62, r * 0.72, -0.12, 0, TAU);
            c.fill();
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = S.emissivo || '#c77dff';
            c.beginPath();
            c.ellipse(r * 0.2, hy, r * 0.16, r * 0.09, -0.2, 0, TAU);
            c.fill();
            c.beginPath();
            c.ellipse(r * 0.62, hy - r * 0.06, r * 0.14, r * 0.08, -0.2, 0, TAU);
            c.fill();
            c.restore();
        } else {
            // Elmo clássico de guerreiro + visor + penacho
            const gm = c.createLinearGradient(0, hy - r * 1.2, 0, hy + r * 1.1);
            gm.addColorStop(0, misturarCor(S.metal, 1.5));
            gm.addColorStop(0.42, misturarCor(S.metal, 1.05));
            gm.addColorStop(1, misturarCor(S.metalEsc, 0.9));
            c.fillStyle = gm;
            c.beginPath();
            c.ellipse(0, hy - r * 0.06, r * 1.06, r * 1.12, 0, Math.PI, TAU);
            c.fill();
            c.fillRect(-r * 1.06, hy - r * 0.1, r * 2.12, r * 0.88);
            c.fillStyle = 'rgba(6,9,12,0.95)';
            c.fillRect(-r * 0.2, hy - r * 0.1, r * 1.22, r * 0.26);
            c.fillRect(-r * 0.16, hy - r * 0.05, r * 0.28, r * 0.72);
            c.fillStyle = misturarCor(S.metalEsc, 1.2);
            c.fillRect(-r * 1.02, hy + r * 0.5, r * 2.04, r * 0.34);

            if (S.penacho) {
                c.save();
                c.translate(0, hy - r * 1.05);
                const sw = Math.sin(tempo * 0.06 + (e.fase || 0)) * 0.1 + (pose.plumeDeg || 0) * DEG_TO_RAD;
                for (let i = 0; i < 14; i++) {
                    const t = i / 13;
                    const a = -0.15 + sw * t * 1.6;
                    c.save();
                    c.rotate(a);
                    c.fillStyle = misturarCor(S.penacho, 1 - t * 0.42);
                    c.beginPath();
                    c.ellipse(-t * r * 1.45, -r * (0.52 - t * 0.16), r * 0.15, r * (0.48 - t * 0.18), a * 0.6, 0, TAU);
                    c.fill();
                    c.restore();
                }
                c.restore();
            }
        }

        c.restore();
    }

    /**
     * Desenha o lutador completo no canvas local (origem (0, 0) nos pés, facing sempre para +X).
     */
    function desenharLutador(c, e, S, opts) {
        if (!c || !e || !S) return;
        const opcoes = opts || {};
        const h = e.height || 130;
        const st = e.rigState || criarEstado(e);
        const pose = opcoes.poseOverride || st.pose;
        const tempo = Number(opcoes.tempo || 0);
        const modoFantasma = opcoes.corFantasma || null;
        const usaEscudo = e.slotAtivo === 2;
        const downed = pose.bodySpinDeg <= -45 || st.estado === ESTADOS.DOWNED || st.estado === ESTADOS.KNOCKBACK_HORIZONTAL;

        const pelvisX = 0;
        const pelvisY = -h * 0.46 + pose.pelvisY;
        const torsoRad = pose.torsoDeg * DEG_TO_RAD;
        const shDist = h * 0.325;
        const shX = pelvisX + Math.sin(torsoRad) * shDist;
        const shY = pelvisY - Math.cos(torsoRad) * shDist;

        const desenharPerna = function (frente) {
            const esc = frente ? 1 : 0.64;
            const qx = pelvisX + (frente ? h * 0.025 : -h * 0.025);
            const qy = pelvisY;
            const L1 = h * 0.245;
            const L2 = h * 0.235;
            const thighRad = (frente ? pose.frontThighDeg : pose.backThighDeg) * DEG_TO_RAD;
            const shinTotRad = ((frente ? pose.frontThighDeg : pose.backThighDeg) + (frente ? pose.frontShinDeg : pose.backShinDeg)) * DEG_TO_RAD;

            // Convenção: thighDeg < 0 leva joelho à frente (+X); shinDeg > 0 dobra canela para trás (-X)
            const jx = qx - Math.sin(thighRad) * L1;
            const jy = qy + Math.cos(thighRad) * L1;
            const fx = jx - Math.sin(shinTotRad) * L2;
            const fy = jy + Math.cos(shinTotRad) * L2;

            if (modoFantasma) {
                desenharCapsula(c, qx, qy, jx, jy, h * 0.056, h * 0.042);
                c.fillStyle = modoFantasma;
                c.fill();
                desenharCapsula(c, jx, jy, fx, fy, h * 0.042, h * 0.03);
                c.fill();
                return;
            }

            desenharMembro(c, qx, qy, jx, jy, h * 0.056, h * 0.042, frente ? S.metal : S.metalEsc, esc);
            desenharMembro(c, jx, jy, fx, fy, h * 0.042, h * 0.03, frente ? S.couro : S.metalEsc, esc);

            c.fillStyle = misturarCor(frente ? S.metal : S.metalEsc, 1.1 * esc);
            c.beginPath();
            c.arc(jx, jy, h * 0.044, 0, TAU);
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,' + (0.35 * esc).toFixed(2) + ')';
            c.lineWidth = 1.2;
            c.stroke();

            // Bota / pé alinhado ao chão
            c.save();
            c.translate(fx, fy);
            c.rotate(downed ? -0.95 : -shinTotRad * 0.28);
            const gb = c.createLinearGradient(0, -h * 0.03, 0, h * 0.02);
            gb.addColorStop(0, misturarCor(S.couro, 1.3 * esc));
            gb.addColorStop(1, misturarCor(S.couro, 0.4 * esc));
            c.fillStyle = gb;
            c.beginPath();
            c.moveTo(-h * 0.045, -h * 0.026);
            c.lineTo(h * 0.075, -h * 0.018);
            c.quadraticCurveTo(h * 0.095, h * 0.012, h * 0.055, h * 0.014);
            c.lineTo(-h * 0.045, h * 0.014);
            c.closePath();
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,' + (0.4 * esc).toFixed(2) + ')';
            c.lineWidth = 1.2;
            c.stroke();
            c.restore();
        };

        c.save();

        // Rotação global do corpo (giro 360° aéreo em AIR_SPIN_SLASH ou queda -90° no chão)
        if (Math.abs(pose.bodySpinDeg || 0) > 0.2) {
            const pivoY = downed ? -h * 0.16 : pelvisY;
            c.translate(0, pivoY);
            c.rotate(pose.bodySpinDeg * DEG_TO_RAD);
            c.translate(0, -pivoY);
        }

        // 1. Capa flexível de 5 nós atrás das costas
        if (!opcoes.poseOverride) {
            desenharCapa(c, S, st, h, modoFantasma);
        }

        // 2. Perna de trás e braço secundário (offhand)
        desenharPerna(false);
        const offRad = (pose.offhandDeg || -22) * DEG_TO_RAD;
        const oxT = shX - Math.cos(torsoRad) * h * 0.03;
        const oyT = shY - Math.sin(torsoRad) * h * 0.03;
        const cotTX = oxT + Math.sin(offRad) * h * 0.175;
        const cotTY = oyT + Math.cos(offRad) * h * 0.175;
        const maoTX = cotTX + Math.sin(offRad + 0.45) * h * 0.165;
        const maoTY = cotTY + Math.cos(offRad + 0.45) * h * 0.165;
        if (!modoFantasma) {
            desenharMembro(c, oxT, oyT, cotTX, cotTY, h * 0.046, h * 0.035, S.metalEsc, 0.62);
            desenharMembro(c, cotTX, cotTY, maoTX, maoTY, h * 0.035, h * 0.027, S.metalEsc, 0.62);
        }

        // 3. Tronco, equipamento guardado nas costas, ombreiras e cabeça
        c.save();
        c.translate(pelvisX, pelvisY);
        c.rotate(torsoRad);
        if (!modoFantasma && !pose.espadaDropada) {
            c.save();
            c.globalAlpha = 0.85;
            if (usaEscudo && typeof opcoes.desenharEspada === 'function') {
                // Espada embainhada sobre o ombro, apontando para cima-trás sem atravessar o chão
                c.translate(-h * 0.06, -h * 0.14);
                c.rotate(-0.52);
                opcoes.desenharEspada(c, e, S, (h / 130) * 0.78, false);
            } else if (!usaEscudo && typeof opcoes.desenharEscudo === 'function') {
                c.translate(-h * 0.1, -h * 0.14);
                c.rotate(2.5);
                c.scale(0.72, 0.72);
                opcoes.desenharEscudo(c, e, S, (h / 130) * 0.85);
            }
            c.restore();
        }
        desenharTronco(c, S, e, h, modoFantasma);
        if (!modoFantasma) {
            const ombreiras = [[-1, 0.62], [1, 1]];
            for (let oi = 0; oi < ombreiras.length; oi++) {
                const side = ombreiras[oi][0];
                const escO = ombreiras[oi][1];
                const pxO = side * h * 0.14;
                const pyO = -h * 0.315;
                const gO = c.createRadialGradient(pxO - h * 0.02, pyO - h * 0.03, h * 0.005, pxO, pyO, h * 0.075);
                gO.addColorStop(0, misturarCor(S.metal, 1.55 * escO));
                gO.addColorStop(0.6, misturarCor(S.metal, escO));
                gO.addColorStop(1, misturarCor(S.metalEsc, 0.55 * escO));
                c.fillStyle = gO;
                c.beginPath();
                c.ellipse(pxO, pyO, h * 0.075, h * 0.058, side * 0.25, 0, TAU);
                c.fill();
                c.strokeStyle = 'rgba(0,0,0,' + (0.35 * escO).toFixed(2) + ')';
                c.lineWidth = 1.4;
                c.stroke();
            }
        }
        desenharCabeca(c, S, e, h, pose, tempo, modoFantasma);
        c.restore();

        // 4. Perna dianteira
        desenharPerna(true);

        // 5. Braço da arma (armDeg: 0° = frente +X, -90° = cima -Y, +90° = baixo +Y)
        const oxF = shX + Math.cos(torsoRad) * h * 0.035;
        const oyF = shY + Math.sin(torsoRad) * h * 0.035;
        const armDeg = pose.armDeg || 0;
        const absArm = Math.abs(armDeg);
        const dobraCotovelo = clamp(36 * (1 - absArm / 115), 6, 36);
        const upperRad = (armDeg + dobraCotovelo) * DEG_TO_RAD;
        const lowerRad = (armDeg - dobraCotovelo * 0.72) * DEG_TO_RAD;
        const L_bra = h * 0.19;
        const L_ant = h * 0.185;
        const cotFX = oxF + Math.cos(upperRad) * L_bra;
        const cotFY = oyF + Math.sin(upperRad) * L_bra;
        const maoX = cotFX + Math.cos(lowerRad) * L_ant;
        const maoY = cotFY + Math.sin(lowerRad) * L_ant;

        if (modoFantasma) {
            desenharCapsula(c, oxF, oyF, cotFX, cotFY, h * 0.048, h * 0.036);
            c.fillStyle = modoFantasma;
            c.fill();
            desenharCapsula(c, cotFX, cotFY, maoX, maoY, h * 0.036, h * 0.028);
            c.fill();
        } else {
            desenharMembro(c, oxF, oyF, cotFX, cotFY, h * 0.048, h * 0.036, S.metal, 1);
            desenharMembro(c, cotFX, cotFY, maoX, maoY, h * 0.036, h * 0.028, S.metal, 1);
            c.fillStyle = misturarCor(S.couro, 1);
            c.beginPath();
            c.arc(maoX, maoY, h * 0.031, 0, TAU);
            c.fill();
        }

        // Rastro limpo acoplado ao movimento da lâmina (5-6 quadros, usado no fallback/preview)
        const swordCanvasRad = ((pose.swordDeg || 0) + 90) * DEG_TO_RAD;
        if (!modoFantasma && !opcoes.poseOverride && opcoes.rastroAtivo !== false && Array.isArray(e.trail) && e.trail.length > 1 && !pose.espadaDropada) {
            const ehP2 = !!e.ehOponente;
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 1; i < e.trail.length; i++) {
                const a0 = (i - 1) / Math.max(1, e.trail.length - 1);
                const a1 = i / Math.max(1, e.trail.length - 1);
                const p0 = e.trail[i - 1];
                const p1 = e.trail[i];
                const b0x = lerp(p0.tx, p0.bx, a0);
                const b0y = lerp(p0.ty, p0.by, a0);
                const b1x = lerp(p1.tx, p1.bx, a1);
                const b1y = lerp(p1.ty, p1.by, a1);
                c.beginPath();
                c.moveTo(b0x, b0y);
                c.lineTo(p0.tx, p0.ty);
                c.lineTo(p1.tx, p1.ty);
                c.lineTo(b1x, b1y);
                c.closePath();
                c.fillStyle = ehP2
                    ? ('rgba(255,23,68,' + (a1 * 0.56).toFixed(3) + ')')
                    : ('rgba(0,212,255,' + (a1 * 0.56).toFixed(3) + ')');
                c.fill();

                const m0x = lerp(b0x, p0.tx, 0.55);
                const m0y = lerp(b0y, p0.ty, 0.55);
                const m1x = lerp(b1x, p1.tx, 0.55);
                const m1y = lerp(b1y, p1.ty, 0.55);
                c.beginPath();
                c.moveTo(m0x, m0y);
                c.lineTo(p0.tx, p0.ty);
                c.lineTo(p1.tx, p1.ty);
                c.lineTo(m1x, m1y);
                c.closePath();
                c.fillStyle = ehP2
                    ? ('rgba(255,138,128,' + (a1 * 0.76).toFixed(3) + ')')
                    : ('rgba(224,247,255,' + (a1 * 0.76).toFixed(3) + ')');
                c.fill();
            }
            c.restore();
        }

        // Espada ou Escudo na mão
        if (!modoFantasma && !pose.espadaDropada) {
            c.save();
            if (usaEscudo && typeof opcoes.desenharEscudo === 'function') {
                // Escudo vertical à frente cobrindo todo o corpo (visor até pernas, nunca levantado acima da cabeça)
                const escudoX = Math.max(maoX + h * 0.03, h * 0.23);
                const escudoY = pelvisY - h * 0.03;
                c.translate(escudoX, escudoY);
                c.rotate(0.03);
                c.scale(1.06, 1.48);
                opcoes.desenharEscudo(c, e, S, h / 130);
            } else if (typeof opcoes.desenharEspada === 'function') {
                c.translate(maoX, maoY);
                c.rotate(swordCanvasRad);
                opcoes.desenharEspada(c, e, S, h / 130, true);
            }
            c.restore();
        } else if (modoFantasma && !pose.espadaDropada) {
            // Silhueta da lâmina no clone fantasma
            c.save();
            c.translate(maoX, maoY);
            c.rotate(swordCanvasRad);
            c.fillStyle = modoFantasma;
            c.fillRect(-5, -108 * (h / 130), 10, 108 * (h / 130));
            c.restore();
        }

        // Atualiza rastro da lâmina no sprite principal
        if (!modoFantasma && !opcoes.poseOverride && Array.isArray(e.trail)) {
            const emAtaque = !!(
                (e.ataqueEstado && e.ataqueEstado.ativo) ||
                e.animAtaque > 0 ||
                e.atacando ||
                st.estado === ESTADOS.FINISHER_SLASH
            );
            if (emAtaque && !usaEscudo && !pose.espadaDropada) {
                const k = h / 130;
                const L = 112 * k;
                e.trail.push({
                    bx: maoX + Math.sin(swordCanvasRad) * L * 0.14,
                    by: maoY - Math.cos(swordCanvasRad) * L * 0.14,
                    tx: maoX + Math.sin(swordCanvasRad) * L,
                    ty: maoY - Math.cos(swordCanvasRad) * L
                });
                if (e.trail.length > 6) e.trail.shift();
            } else if (e.trail.length) {
                e.trail.shift();
            }
        }

        c.restore();

        // 6. Espada solta caída horizontalmente ao lado do derrotado na grama (fora da rotação -90° do corpo)
        if (!modoFantasma && pose.espadaDropada && typeof opcoes.desenharEspada === 'function') {
            const sx = pose.espadaDropadaX || 44;
            const sy = pose.espadaDropadaY || -8;
            const sDropRad = ((pose.espadaDropadaDeg || 0) + 90) * DEG_TO_RAD;
            c.save();
            c.translate(sx, sy);
            c.rotate(sDropRad);
            opcoes.desenharEspada(c, e, S, h / 130, true);
            c.restore();
        }
    }

    /**
     * Calcula a base (bx, by) e a ponta (tx, ty) da lâmina em coordenadas do mundo
     * para alimentar a Faixa Contínua da Espada (Blade Ribbon) em PvpVfxArena.
     */
    function obterPontosLaminaMundo(e) {
        if (!e || !e.rigState) return null;
        const pose = e.rigState.pose;
        if (!pose || pose.espadaDropada || e.slotAtivo === 2) return null;
        const h = e.height || 130;
        const w = e.width || 85;
        const dir = e.direcao < 0 ? -1 : 1;
        const squash = Number(e.squash || 1) || 1;
        const pelvisY = -h * 0.46 + pose.pelvisY;
        const torsoRad = pose.torsoDeg * DEG_TO_RAD;
        const shDist = h * 0.325;
        const shX = Math.sin(torsoRad) * shDist;
        const shY = pelvisY - Math.cos(torsoRad) * shDist;

        const oxF = shX + Math.cos(torsoRad) * h * 0.035;
        const oyF = shY + Math.sin(torsoRad) * h * 0.035;
        const armDeg = pose.armDeg || 0;
        const dobra = clamp(36 * (1 - Math.abs(armDeg) / 115), 6, 36);
        const upperRad = (armDeg + dobra) * DEG_TO_RAD;
        const lowerRad = (armDeg - dobra * 0.72) * DEG_TO_RAD;
        const cotFX = oxF + Math.cos(upperRad) * (h * 0.19);
        const cotFY = oyF + Math.sin(upperRad) * (h * 0.19);
        const maoX = cotFX + Math.cos(lowerRad) * (h * 0.185);
        const maoY = cotFY + Math.sin(lowerRad) * (h * 0.185);

        const swordCanvasRad = ((pose.swordDeg || 0) + 90) * DEG_TO_RAD;
        const L = 112 * (h / 130);
        let bxLocal = maoX + Math.sin(swordCanvasRad) * L * 0.14;
        let byLocal = maoY - Math.cos(swordCanvasRad) * L * 0.14;
        let txLocal = maoX + Math.sin(swordCanvasRad) * L;
        let tyLocal = maoY - Math.cos(swordCanvasRad) * L;

        if (Math.abs(pose.bodySpinDeg || 0) > 0.2) {
            const downed = pose.bodySpinDeg <= -45;
            const pivoY = downed ? -h * 0.16 : pelvisY;
            const spinRad = pose.bodySpinDeg * DEG_TO_RAD;
            const cosS = Math.cos(spinRad);
            const sinS = Math.sin(spinRad);
            const rot = function (px, py) {
                const dy = py - pivoY;
                return { x: px * cosS - dy * sinS, y: pivoY + px * sinS + dy * cosS };
            };
            const rb = rot(bxLocal, byLocal);
            const rt = rot(txLocal, tyLocal);
            bxLocal = rb.x; byLocal = rb.y;
            txLocal = rt.x; tyLocal = rt.y;
        }

        const baseMundoX = e.x + w * 0.5;
        const baseMundoY = e.y + h;
        return {
            bx: baseMundoX + dir * (bxLocal / squash),
            by: baseMundoY + byLocal * squash,
            tx: baseMundoX + dir * (txLocal / squash),
            ty: baseMundoY + tyLocal * squash
        };
    }

    /**
     * Desenha efeitos de mundo ligados diretamente ao rig do lutador:
     * 1. Clone fantasma (afterimage da posição/pose de ~80 ms atrás).
     * 2. Anel/arco luminoso 360° limpo no AIR_SPIN_SLASH.
     * 3. Arco semicircular grosso branco + cor no ápice do Finalizador (-999).
     */
    function desenharOverlayMundo(c, e, S, opts) {
        if (!c || !e || !e.rigState) return;
        const st = e.rigState;
        const opcoes = opts || {};
        const ehP2 = !!e.ehOponente;
        const corExt = ehP2 ? '255, 23, 68' : '0, 212, 255';
        const corSec = ehP2 ? '183, 28, 28' : '0, 102, 255';
        const corFantasma = ehP2 ? 'rgba(255, 23, 68, 0.34)' : 'rgba(0, 212, 255, 0.34)';

        // 1. Clone fantasma (afterimage) na posição de ~80 ms atrás (5 ticks)
        if (st.fantasmaVida > 0.05 && S) {
            const idxAntigo = (st.historicoCursor + (st.historico.length - TICKS_AFTERIMAGE)) % st.historico.length;
            const snap = st.historico[idxAntigo];
            if (snap && snap.valido) {
                c.save();
                c.globalAlpha = clamp(st.fantasmaVida, 0, 1) * 0.42;
                c.translate(snap.x + (e.width || 85) * 0.5, snap.y + (e.height || 130));
                if (snap.direcao === -1) c.scale(-1, 1);
                desenharLutador(c, e, S, {
                    poseOverride: snap.pose,
                    corFantasma: corFantasma,
                    rastroAtivo: false,
                    tempo: opcoes.tempo || 0
                });
                c.restore();
            }
        }

        const cx = e.x + (e.width || 85) * 0.5;
        const cy = e.y + (e.height || 130) * 0.46;
        const dir = e.direcao < 0 ? -1 : 1;

        // 2. Anel/arco luminoso 360° limpo acompanhando a rotação completa do AIR_SPIN_SLASH
        if (st.estado === ESTADOS.AIR_SPIN_SLASH) {
            const pGiro = clamp(st.spinTick / Math.max(1, st.spinDuracao), 0.08, 1);
            const angAtual = pGiro * TAU;
            const raioSpin = 94;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.translate(cx, cy);
            if (dir === -1) c.scale(-1, 1);

            c.globalAlpha = 0.52 * (1 - pGiro * 0.25);
            c.strokeStyle = 'rgba(' + corSec + ', 0.9)';
            c.lineWidth = 17;
            c.lineCap = 'round';
            c.beginPath();
            c.arc(0, 0, raioSpin, angAtual - Math.PI * 1.38, angAtual + 0.15, false);
            c.stroke();

            c.globalAlpha = 0.88 * (1 - pGiro * 0.22);
            c.strokeStyle = 'rgba(' + corExt + ', 0.96)';
            c.lineWidth = 10.5;
            c.beginPath();
            c.arc(0, 0, raioSpin, angAtual - Math.PI * 1.35, angAtual + 0.15, false);
            c.stroke();

            c.globalAlpha = 0.96 * (1 - pGiro * 0.2);
            c.strokeStyle = 'rgba(255, 255, 255, 0.98)';
            c.lineWidth = 4.2;
            c.beginPath();
            c.arc(0, 0, raioSpin, angAtual - Math.PI * 1.12, angAtual + 0.15, false);
            c.stroke();
            c.restore();
        }

        // 3. Arco semicircular grosso branco + ciano/vermelho no Ápice do Finalizador (SEM esfera)
        if (st.estado === ESTADOS.FINISHER_APEX) {
            const pApex = clamp(st.finisherProgresso || (st.tempoEstado / 14), 0.15, 1);
            const raioApex = 132 + pApex * 24;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.translate(cx, cy - 8);
            if (dir === -1) c.scale(-1, 1);

            c.globalAlpha = 0.58 * pApex;
            c.strokeStyle = 'rgba(' + corSec + ', 0.92)';
            c.lineWidth = 24 * (0.65 + pApex * 0.35);
            c.lineCap = 'round';
            c.beginPath();
            c.arc(-10, -12, raioApex, Math.PI * 0.72, Math.PI * 1.62, false);
            c.stroke();

            c.globalAlpha = 0.88 * pApex;
            c.strokeStyle = 'rgba(' + corExt + ', 0.96)';
            c.lineWidth = 15 * (0.65 + pApex * 0.35);
            c.beginPath();
            c.arc(-10, -12, raioApex, Math.PI * 0.72, Math.PI * 1.62, false);
            c.stroke();

            c.globalAlpha = 0.96 * pApex;
            c.strokeStyle = 'rgba(255, 255, 255, 0.98)';
            c.lineWidth = 7.2 * (0.65 + pApex * 0.35);
            c.beginPath();
            c.arc(-10, -12, raioApex - 2, Math.PI * 0.76, Math.PI * 1.58, false);
            c.stroke();
            c.restore();
        }

        // 4. Brilho discreto na lâmina ao concluir o Get-Up (pronto para lutar)
        if (st.estado === ESTADOS.GETUP_READY && st.pose.espadaBrilho > 0.08) {
            const b = clamp(st.pose.espadaBrilho, 0, 1);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = b * 0.75;
            c.strokeStyle = 'rgba(255, 255, 255, 0.95)';
            c.lineWidth = 3;
            const px = cx + dir * 48;
            const py = cy - 6;
            c.beginPath();
            c.moveTo(px - 18, py);
            c.lineTo(px + 18, py);
            c.moveTo(px, py - 18);
            c.lineTo(px, py + 18);
            c.stroke();
            c.restore();
        }
    }

    const api = Object.freeze({
        ESTADOS,
        criarEstado,
        definirEstado,
        atualizar,
        iniciarGetUp,
        obterPontosLaminaMundo,
        desenharLutador,
        desenharOverlayMundo
    });

    global.FighterRigV2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
