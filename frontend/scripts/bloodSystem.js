/* =====================================================================
   PvP Livre — Sistema de Sangue Ultra-Realista 2D (60 Hz / 165 Hz)
   - Object Pooling pré-alocado (750 gotas, 56 névoas e 12 jorros arteriais)
     sem GC por quadro, projetado para alto volume ("Banho de Sangue").
   - Paleta arterial realista multicamada (#a8080c, #c91218, #5c0305,
     #3b0102 e micro-brilho úmido #e33939).
   - Gotas esticadas pela velocidade (Math.atan2(vy, vx)) + jatos
     parabólicos + jorros arteriais pulsantes + chafarizes de combo + névoa.
   - Acúmulo permanente e intenso na grama via Offscreen Blood Decal Canvas.
   - Respeita estritamente a trava 16+ (permitido === true).
   Expõe window.PvpBloodSystem.
   ===================================================================== */
(function (global) {
    'use strict';

    const TAU = Math.PI * 2;
    const V_WIDTH = 1920;
    const V_HEIGHT = 1080;
    const Y_CHAO_PADRAO = V_HEIGHT - (V_HEIGHT * 0.16); // ~907.2
    const DECAL_Y0 = Math.floor(Y_CHAO_PADRAO - 18);
    const DECAL_H = V_HEIGHT - DECAL_Y0 + 10;

    const MAX_GOTAS = 750;
    const MIN_GOTAS_0PCT = 48;
    const MAX_NEVOAS = 56;
    const MAX_JORROS = 12;

    // Paleta orgânica multicamada (nunca vermelho neon)
    const TONS_ARTERIAL = ['#a8080c', '#c91218'];
    const TONS_ESCURO = ['#5c0305', '#3b0102'];
    const COR_BRILHO_UMIDO = '#e33939';

    // Pools fixos pré-alocados
    const poolGotas = new Array(MAX_GOTAS);
    for (let i = 0; i < MAX_GOTAS; i++) {
        poolGotas[i] = {
            ativa: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            g: 0.65,
            drag: 0.982,
            tam: 3,
            vida: 0,
            dec: 0.008,
            chao: Y_CHAO_PADRAO + 10,
            tomIdx: 0,
            pesada: false
        };
    }

    const poolNevoas = new Array(MAX_NEVOAS);
    for (let i = 0; i < MAX_NEVOAS; i++) {
        poolNevoas[i] = {
            ativa: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            raio: 18,
            crescimento: 1.8,
            vida: 0,
            dec: 0.075,
            alfaMax: 0.34
        };
    }

    const poolJorros = new Array(MAX_JORROS);
    for (let i = 0; i < MAX_JORROS; i++) {
        poolJorros[i] = {
            ativa: false,
            x: 0,
            y: 0,
            dir: 1,
            ticksRestantes: 0,
            forca: 1,
            yChao: Y_CHAO_PADRAO
        };
    }

    let gotaCursor = 0;
    let nevoaCursor = 0;
    let jorroCursor = 0;
    let intensidadePct = 5;
    let limiteGotasAtual = Math.round(MIN_GOTAS_0PCT + (MAX_GOTAS - MIN_GOTAS_0PCT) * (intensidadePct / 100));
    let bloodDecalCanvas = null;
    let bloodDecalCtx = null;
    let mistSpriteCanvas = null;
    let mistSpritePronto = false;
    let possuiManchas = false;

    function clamp(v, min, max) {
        return v < min ? min : (v > max ? max : v);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function aleatorio(min, max) {
        return min + Math.random() * (max - min);
    }

    function obterFatorVolume() {
        const t = intensidadePct / 100;
        return 0.10 + 0.90 * t; // 0% -> 10% do volume (mínimo anti-lag ainda visível); 100% -> 100%
    }

    /**
     * Ajusta a intensidade do sangue (0% = mínimo anti-lag ainda visível; 100% = Banho de Sangue).
     * Desativa excedentes do pool imediatamente para liberar CPU/GPU em dispositivos fracos.
     */
    function definirIntensidade(pct) {
        const val = Number(pct);
        intensidadePct = Number.isFinite(val) ? clamp(Math.round(val), 0, 100) : 5;
        limiteGotasAtual = clamp(
            Math.round(lerp(MIN_GOTAS_0PCT, MAX_GOTAS, intensidadePct / 100)),
            MIN_GOTAS_0PCT,
            MAX_GOTAS
        );
        for (let i = limiteGotasAtual; i < MAX_GOTAS; i++) {
            poolGotas[i].ativa = false;
        }
        gotaCursor = gotaCursor % limiteGotasAtual;
        if (intensidadePct < 25) {
            for (let i = 0; i < MAX_JORROS; i++) {
                poolJorros[i].ativa = false;
            }
        }
        return intensidadePct;
    }

    function obterIntensidade() {
        return intensidadePct;
    }

    function assegurarDecalBuffer() {
        if (bloodDecalCanvas && bloodDecalCtx) return true;
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
        bloodDecalCanvas = document.createElement('canvas');
        // Metade da resolução lógica para alta performance mantendo nitidez orgânica na grama
        bloodDecalCanvas.width = Math.round(V_WIDTH * 0.5);
        bloodDecalCanvas.height = Math.round(DECAL_H * 0.5);
        bloodDecalCtx = bloodDecalCanvas.getContext('2d');
        return !!bloodDecalCtx;
    }

    /**
     * Pré-renderiza o sprite de névoa de sangue (Blood Mist) em canvas offscreen 128x128
     * uma única vez, evitando createRadialGradient por frame dentro do loop de renderização.
     */
    function assegurarMistSprite() {
        if (mistSpritePronto && mistSpriteCanvas) return true;
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
        const cv = document.createElement('canvas');
        cv.width = 128;
        cv.height = 128;
        const mc = cv.getContext('2d');
        if (!mc) return false;
        if (typeof mc.createRadialGradient === 'function') {
            const grad = mc.createRadialGradient(64, 64, 64 * 0.12, 64, 64, 64);
            grad.addColorStop(0, 'rgba(138, 10, 14, 0.85)');
            grad.addColorStop(0.55, 'rgba(92, 3, 5, 0.45)');
            grad.addColorStop(1, 'rgba(59, 1, 2, 0)');
            mc.fillStyle = grad;
        } else {
            mc.fillStyle = 'rgba(92, 3, 5, 0.55)';
        }
        mc.beginPath();
        mc.arc(64, 64, 64, 0, TAU);
        mc.fill();
        mistSpriteCanvas = cv;
        mistSpritePronto = true;
        return true;
    }

    /**
     * Pinta uma mancha achatada em perspectiva + 3 a 6 micro-respingos na grama (offscreen).
     * Sobreposições escurecem naturalmente do tom #7a0608 para #4a0203 formando poças densas.
     */
    function estamparManchaNoSolo(x, y, tam, dirVx) {
        if (!assegurarDecalBuffer()) return;
        const c = bloodDecalCtx;
        const sx = x * 0.5;
        const sy = (y - DECAL_Y0) * 0.5;
        if (sy < 0 || sy > bloodDecalCanvas.height) return;

        const t = intensidadePct / 100;
        const escalaMin = lerp(1.0, 1.85, t);
        const escalaMax = lerp(1.6, 3.3, t);
        const rxMin = lerp(2.2, 4.0, t);
        const rxMax = lerp(10.0, 26.0, t);
        const rx = clamp(tam * aleatorio(escalaMin, escalaMax), rxMin, rxMax);
        const ry = rx * aleatorio(0.24, 0.38);
        const dirSinal = Math.abs(dirVx) > 1.2 ? Math.sign(dirVx) : (Math.random() < 0.5 ? -1 : 1);

        c.save();
        // Base escura coagulada por baixo (volume)
        c.globalAlpha = lerp(0.40, 0.58, t);
        c.fillStyle = '#4a0203';
        c.beginPath();
        c.ellipse(sx, sy, rx * 1.18, ry * 1.14, 0, 0, TAU);
        c.fill();

        // Mancha principal fresca em perspectiva
        c.globalAlpha = lerp(0.55, 0.74, t);
        c.fillStyle = '#7a0608';
        c.beginPath();
        c.ellipse(sx + dirSinal * rx * 0.14, sy, rx, ry, dirSinal * 0.08, 0, TAU);
        c.fill();

        // Micro-respingos ao redor seguindo o movimento (1 em 0% até 3-6 em 100%)
        const minResp = t <= 0.05 ? 1 : Math.max(1, Math.round(lerp(1, 3, t)));
        const extraResp = t <= 0.05 ? 0 : Math.floor(Math.random() * (Math.round(lerp(1, 3, t)) + 1));
        const qtdRespingos = minResp + extraResp;
        c.globalAlpha = lerp(0.48, 0.64, t);
        for (let i = 0; i < qtdRespingos; i++) {
            const ox = sx + dirSinal * aleatorio(rx * 0.35, rx * 2.3) + aleatorio(-rx * 0.6, rx * 0.6);
            const oy = sy + aleatorio(-ry * 1.5, ry * 1.5);
            const rr = clamp(rx * aleatorio(0.20, 0.46), 1.4, 6.0);
            c.fillStyle = i % 2 === 0 ? '#7a0608' : '#4a0203';
            c.beginPath();
            c.ellipse(ox, oy, rr, rr * 0.34, 0, 0, TAU);
            c.fill();
        }
        c.restore();
        possuiManchas = true;
    }

    function alocarGota(x, y, vx, vy, g, drag, tam, dec, chao, tomIdx, pesada) {
        const p = poolGotas[gotaCursor];
        gotaCursor = (gotaCursor + 1) % limiteGotasAtual;
        p.ativa = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.g = g;
        p.drag = drag;
        p.tam = tam;
        p.vida = 1;
        p.dec = dec;
        p.chao = chao;
        p.tomIdx = tomIdx;
        p.pesada = !!pesada;
    }

    function alocarNevoa(x, y, vx, vy, raio, crescimento, dec, alfaMax) {
        const n = poolNevoas[nevoaCursor];
        nevoaCursor = (nevoaCursor + 1) % MAX_NEVOAS;
        n.ativa = true;
        n.x = x;
        n.y = y;
        n.vx = vx;
        n.vy = vy;
        n.raio = raio;
        n.crescimento = crescimento;
        n.vida = 1;
        n.dec = dec;
        n.alfaMax = alfaMax;
    }

    function alocarJorro(x, y, dir, ticks, forca, yChao) {
        const j = poolJorros[jorroCursor];
        jorroCursor = (jorroCursor + 1) % MAX_JORROS;
        j.ativa = true;
        j.x = x;
        j.y = y;
        j.dir = dir < 0 ? -1 : 1;
        j.ticksRestantes = Math.max(2, Math.round(ticks || 16));
        j.forca = clamp(Number(forca || 1), 0.5, 2.0);
        j.yChao = Number(yChao || Y_CHAO_PADRAO);
    }

    /**
     * Emite 1 gota arterial isolada (sem névoa) para gotejamento de feridas/HP baixo
     * ou trilha no ar durante o arremesso final. Respeita estritamente a trava 16+.
     */
    function emitirGota(x, y, vx, vy, tam, yChao, permitido) {
        if (!permitido) return;
        const solo = Number(yChao || Y_CHAO_PADRAO);
        const tamanho = clamp(Number(tam || 2.8), 1.4, 6.2);
        alocarGota(
            x,
            y,
            Number(vx) || 0,
            Number(vy) || 0,
            0.56,
            0.98,
            tamanho,
            0.006,
            solo + aleatorio(-2, 42),
            Math.random() < 0.5 ? 0 : 1,
            tamanho >= 3.6
        );
    }

    /**
     * Emite impacto de golpe escalado pela intensidade configurada (0% mínimo anti-lag -> 100% Banho de Sangue):
     * jatos arteriais pesados + cone direcional amplo + chafariz ascendente + névoa + jorro pulsante.
     */
    function emitirImpacto(x, y, dir, opcoes, permitido) {
        if (!permitido) return;
        const opts = opcoes || {};
        const d = dir < 0 ? -1 : 1;
        const forca = clamp(Number(opts.forca || 1), 0.45, 2.0);
        const t = intensidadePct / 100;
        const fatorVol = obterFatorVolume();
        const qtdBase100 = clamp(Math.round(Number(opts.quantidade || 24) * 2.6), 22, 115);
        const qtdFinal = Math.max(4, Math.round(qtdBase100 * fatorVol));
        const yChao = Number(opts.yChao || Y_CHAO_PADRAO);

        // 1. Jato arterial coeso pesado (~40%): arcos parabólicos grossos
        const qtdJato = Math.max(2, Math.round(qtdFinal * 0.40));
        for (let i = 0; i < qtdJato; i++) {
            const angBase = d === 1 ? -0.34 : Math.PI + 0.34;
            const ang = angBase + aleatorio(-0.26, 0.26);
            const vel = aleatorio(7.5, 17.5) * forca;
            alocarGota(
                x + aleatorio(-8, 8),
                y + aleatorio(-12, 10),
                Math.cos(ang) * vel,
                Math.sin(ang) * vel - aleatorio(1.8, 5.2),
                0.66,
                0.985,
                aleatorio(3.8, 7.6),
                0.0042,
                yChao + aleatorio(-2, 54),
                i % 2,
                true
            );
        }

        // 2. Cone direcional amplo (~40%): gotas médias espalhadas no ângulo do corte
        const qtdCone = Math.max(2, Math.round(qtdFinal * 0.40));
        for (let i = 0; i < qtdCone; i++) {
            const abertura = aleatorio(-0.56, 0.56);
            const ang = (d === 1 ? 0 : Math.PI) + abertura - d * 0.14;
            const vel = aleatorio(4.2, 15.5) * forca;
            alocarGota(
                x + aleatorio(-14, 14),
                y + aleatorio(-16, 16),
                Math.cos(ang) * vel,
                Math.sin(ang) * vel - aleatorio(0.8, 4.2),
                0.56,
                0.978,
                aleatorio(2.2, 5.2),
                0.0065,
                yChao + aleatorio(-2, 56),
                i % 2,
                i % 3 === 0
            );
        }

        // 3. Chafariz arterial ascendente (~20%, omitido nos ajustes mais leves para evitar excesso)
        const qtdChafariz = t >= 0.15 ? Math.max(1, qtdFinal - qtdJato - qtdCone) : 0;
        for (let i = 0; i < qtdChafariz; i++) {
            const ang = -Math.PI * 0.5 + d * aleatorio(0.05, 0.72) + aleatorio(-0.22, 0.22);
            const vel = aleatorio(8.5, 17.5) * clamp(forca, 0.8, 1.5);
            alocarGota(
                x + aleatorio(-10, 10),
                y + aleatorio(-14, 6),
                Math.cos(ang) * vel,
                Math.sin(ang) * vel,
                0.60,
                0.976,
                aleatorio(2.6, 5.6),
                0.0045,
                yChao + aleatorio(-2, 54),
                i % 2,
                i % 2 === 0
            );
        }

        // 4. Névoa de sangue (Blood Mist) escalada pela intensidade
        const qtdNevoas = t < 0.2 ? (forca >= 1.1 ? 1 : 0) : Math.max(1, Math.round((forca >= 0.9 ? 4 : 2) * t));
        for (let i = 0; i < qtdNevoas; i++) {
            alocarNevoa(
                x + d * aleatorio(4, 24),
                y + aleatorio(-14, 14),
                d * aleatorio(1.4, 3.8),
                aleatorio(-1.8, 0.6),
                aleatorio(22, 38) * clamp(forca, 0.75, 1.45),
                aleatorio(2.2, 3.4),
                aleatorio(0.058, 0.080),
                0.44
            );
        }

        // 5. Jorro arterial pulsante pós-impacto (desativado abaixo de 25% para zerar lag)
        if (t >= 0.25 && forca >= 0.85) {
            alocarJorro(x + d * 6, y - 4, d, Math.round(6 + 10 * t), forca, yChao);
        }
    }

    /**
     * Respingos altos verticais e em leque acionados em combos (2x, 3x, 5x, 8x+) ou golpes fortes.
     */
    function emitirRespingoCombo(x, y, dir, combo, permitido) {
        if (!permitido) return;
        const d = dir < 0 ? -1 : 1;
        const c = Math.max(1, Number(combo) || 1);
        const t = intensidadePct / 100;
        const fatorVol = obterFatorVolume();
        const qtd = Math.max(4, Math.round(clamp(24 + c * 6, 28, 65) * fatorVol));
        for (let i = 0; i < qtd; i++) {
            const ang = -Math.PI * 0.5 + d * aleatorio(0.06, 0.68) + aleatorio(-0.34, 0.34);
            const vel = aleatorio(10.5, 22.0);
            alocarGota(
                x + aleatorio(-14, 14),
                y + aleatorio(-14, 8),
                Math.cos(ang) * vel,
                Math.sin(ang) * vel,
                0.60,
                0.975, // arrasto do ar visível no topo do arco
                aleatorio(2.8, 6.2),
                0.0036,
                Y_CHAO_PADRAO + aleatorio(-2, 56),
                i % 2,
                i % 2 === 0
            );
        }
        if (t >= 0.25) {
            const qtdNev = t >= 0.65 ? 2 : 1;
            for (let i = 0; i < qtdNev; i++) {
                alocarNevoa(
                    x + d * aleatorio(4, 18),
                    y - aleatorio(4, 18),
                    d * aleatorio(1.0, 2.8),
                    aleatorio(-1.8, -0.4),
                    aleatorio(24, 34),
                    2.4,
                    0.062,
                    0.38
                );
            }
        }
        if (t >= 0.35) {
            alocarJorro(x, y - 6, d, Math.round(4 + 10 * t), 1.15, Y_CHAO_PADRAO);
        }
    }

    /**
     * Erupção massiva exclusiva do Golpe Finalizador (-999):
     * até 220 gotas/jatos + 8 névoas densas + 2 jorros arteriais em 100%, escalado até 0% (mínimo visível).
     */
    function emitirErupcaoFinal(x, y, dir, permitido) {
        if (!permitido) return;
        const d = dir < 0 ? -1 : 1;
        const t = intensidadePct / 100;
        const fatorVol = obterFatorVolume();
        const qtd = Math.max(22, Math.round(220 * fatorVol));
        const limiteCone = Math.round(qtd * 0.61);

        // Gotas/jatos acompanhando o corpo arremessado e manchando a grama
        for (let i = 0; i < qtd; i++) {
            const emCone = i < limiteCone;
            const ang = emCone
                ? ((d === 1 ? -0.25 : Math.PI + 0.25) + aleatorio(-0.70, 0.62))
                : aleatorio(0, TAU);
            const vel = emCone ? aleatorio(8.5, 27.5) : aleatorio(4.5, 19.0);
            alocarGota(
                x + aleatorio(-22, 22),
                y + aleatorio(-26, 20),
                Math.cos(ang) * vel,
                Math.sin(ang) * vel - aleatorio(2.5, 9.0),
                0.58,
                0.978,
                aleatorio(2.6, 7.4),
                0.0032,
                Y_CHAO_PADRAO + aleatorio(-2, 58),
                i % 2,
                i % 2 === 0
            );
        }

        // Névoas densas de impacto no corte final (mínimo 1 mesmo em 0%)
        const qtdNev = Math.max(1, Math.round(8 * t));
        for (let i = 0; i < qtdNev; i++) {
            alocarNevoa(
                x + d * aleatorio(6, 40),
                y + aleatorio(-24, 22),
                d * aleatorio(1.8, 5.2),
                aleatorio(-2.6, 0.8),
                aleatorio(32, 54),
                aleatorio(2.8, 4.4),
                aleatorio(0.048, 0.068),
                0.48
            );
        }

        // Jorros arteriais pulsantes no impacto letal (0 abaixo de 15% para evitar lag)
        if (t >= 0.15) {
            alocarJorro(x, y - 8, d, Math.round(8 + 16 * t), 1.5, Y_CHAO_PADRAO);
        }
        if (t >= 0.40) {
            alocarJorro(x + d * 14, y + 6, -d, Math.round(6 + 12 * t), 1.1, Y_CHAO_PADRAO);
        }
    }

    /**
     * Nuvem de sangue/poça ampla ao derrotado atingir a grama de costas.
     */
    function emitirPuffQueda(x, y, permitido) {
        if (!permitido) return;
        const t = intensidadePct / 100;
        const fatorVol = obterFatorVolume();
        const offsets = [-46, -24, 0, 22, 42, -12, 16];
        const qtdPocas = Math.max(1, Math.round(offsets.length * fatorVol));
        for (let i = 0; i < qtdPocas; i++) {
            estamparManchaNoSolo(
                x + offsets[i % offsets.length],
                y + aleatorio(-4, 10),
                aleatorio(8.5, 12.5),
                i % 2 === 0 ? 1 : -1
            );
        }
        const qtdNev = Math.round(4 * t);
        for (let i = 0; i < qtdNev; i++) {
            alocarNevoa(
                x + aleatorio(-28, 28),
                y - 8,
                aleatorio(-1.8, 1.8),
                aleatorio(-2.0, -0.4),
                aleatorio(24, 36),
                2.2,
                0.056,
                0.38
            );
        }
        const qtdGotas = Math.max(5, Math.round(48 * fatorVol));
        for (let i = 0; i < qtdGotas; i++) {
            const ang = -Math.PI * 0.5 + aleatorio(-1.25, 1.25);
            const vel = aleatorio(3.5, 12.5);
            alocarGota(
                x + aleatorio(-38, 38),
                y - 4,
                Math.cos(ang) * vel,
                Math.sin(ang) * vel,
                0.56,
                0.975,
                aleatorio(2.4, 5.2),
                0.0085,
                Y_CHAO_PADRAO + aleatorio(-2, 48),
                i % 2,
                i % 2 === 0
            );
        }
    }

    /**
     * Atualiza a física 60 Hz de jorros, gotas e névoas e estampa manchas permanentes na grama ao tocar o chão.
     */
    function atualizar(yChao, permitido) {
        if (!permitido) {
            for (let i = 0; i < MAX_GOTAS; i++) poolGotas[i].ativa = false;
            for (let i = 0; i < MAX_NEVOAS; i++) poolNevoas[i].ativa = false;
            for (let i = 0; i < MAX_JORROS; i++) poolJorros[i].ativa = false;
            return;
        }
        const soloPadrao = Number(yChao || Y_CHAO_PADRAO);

        for (let i = 0; i < MAX_JORROS; i++) {
            const j = poolJorros[i];
            if (!j.ativa) continue;
            if (j.ticksRestantes % 2 === 0) {
                const fator = clamp(j.ticksRestantes / 18, 0.35, 1) * j.forca;
                for (let g = 0; g < 3; g++) {
                    const ang = (j.dir === 1 ? -0.52 : Math.PI + 0.52) + aleatorio(-0.34, 0.34);
                    const vel = aleatorio(6.5, 14.5) * fator;
                    alocarGota(
                        j.x + aleatorio(-6, 6),
                        j.y + aleatorio(-6, 6),
                        Math.cos(ang) * vel,
                        Math.sin(ang) * vel - aleatorio(1.0, 3.0),
                        0.62,
                        0.982,
                        aleatorio(2.6, 5.4),
                        0.0055,
                        j.yChao + aleatorio(-2, 52),
                        g % 2,
                        true
                    );
                }
            }
            j.ticksRestantes--;
            if (j.ticksRestantes <= 0) j.ativa = false;
        }

        for (let i = 0; i < limiteGotasAtual; i++) {
            const p = poolGotas[i];
            if (!p.ativa) continue;

            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.g;
            p.vx *= p.drag;
            p.vida -= p.dec;

            const limiteSolo = Math.max(soloPadrao - 2, p.chao);
            if (p.vy > 0 && p.y >= limiteSolo) {
                estamparManchaNoSolo(p.x, limiteSolo, p.tam, p.vx);
                p.ativa = false;
                continue;
            }
            if (p.vida <= 0 || p.y > V_HEIGHT + 40) {
                p.ativa = false;
            }
        }

        for (let i = 0; i < MAX_NEVOAS; i++) {
            const n = poolNevoas[i];
            if (!n.ativa) continue;
            n.x += n.vx;
            n.y += n.vy;
            n.vx *= 0.94;
            n.vy *= 0.94;
            n.raio += n.crescimento;
            n.vida -= n.dec;
            if (n.vida <= 0) n.ativa = false;
        }
    }

    /**
     * Desenha o offscreen blood decal canvas sobreposto exatamente à grama/solo.
     */
    function desenharManchas(c, permitido) {
        if (!c || !permitido || !possuiManchas || !bloodDecalCanvas) return;
        c.save();
        c.globalAlpha = 0.94;
        c.drawImage(bloodDecalCanvas, 0, DECAL_Y0, V_WIDTH, DECAL_H);
        c.restore();
    }

    /**
     * Desenha névoa de corte e gotas esticadas organicamente pelo vetor velocidade.
     */
    function desenharParticulas(c, permitido) {
        if (!c || !permitido) return;

        // 1. Névoa de sangue translúcida (Blood Mist) com sprite offscreen pré-renderizado
        const temSpriteNevoa = assegurarMistSprite();
        c.save();
        for (let i = 0; i < MAX_NEVOAS; i++) {
            const n = poolNevoas[i];
            if (!n.ativa) continue;
            const k = clamp(n.vida, 0, 1);
            c.globalAlpha = k * n.alfaMax;
            if (temSpriteNevoa && mistSpriteCanvas) {
                const d = n.raio * 2;
                c.drawImage(mistSpriteCanvas, n.x - n.raio, n.y - n.raio, d, d);
            } else {
                c.fillStyle = 'rgba(92, 3, 5, 0.55)';
                c.beginPath();
                c.arc(n.x, n.y, n.raio, 0, TAU);
                c.fill();
            }
        }
        c.restore();

        // 2. Gotas orgânicas multicamada esticadas pela velocidade (Motion-Stretched Droplets)
        c.save();
        for (let i = 0; i < limiteGotasAtual; i++) {
            const p = poolGotas[i];
            if (!p.ativa) continue;

            const speed = Math.hypot(p.vx, p.vy);
            const ang = Math.atan2(p.vy, p.vx);
            const stretch = clamp(speed * 0.45, 1, 7);
            const r = p.tam * (0.65 + 0.35 * clamp(p.vida, 0, 1));
            const comp = r * stretch;

            c.save();
            c.translate(p.x, p.y);
            c.rotate(ang);
            c.globalAlpha = clamp(p.vida * 1.15, 0.25, 0.96);

            // Camada externa / sombra coagulada
            c.fillStyle = TONS_ESCURO[p.tomIdx];
            c.beginPath();
            c.moveTo(-comp * 1.25, 0);
            c.quadraticCurveTo(0, -r * 1.05, r * 0.95, 0);
            c.quadraticCurveTo(0, r * 1.05, -comp * 1.25, 0);
            c.closePath();
            c.fill();

            // Núcleo arterial fresco
            c.fillStyle = TONS_ARTERIAL[p.tomIdx];
            c.beginPath();
            c.moveTo(-comp * 0.85, 0);
            c.quadraticCurveTo(r * 0.1, -r * 0.68, r * 0.78, 0);
            c.quadraticCurveTo(r * 0.1, r * 0.68, -comp * 0.85, 0);
            c.closePath();
            c.fill();

            // Micro-brilho úmido/especular discreto nas gotas maiores
            if (p.tam >= 3.2) {
                c.globalAlpha *= 0.36;
                c.fillStyle = COR_BRILHO_UMIDO;
                c.beginPath();
                c.ellipse(r * 0.22, -r * 0.18, r * 0.34, r * 0.16, 0, 0, TAU);
                c.fill();
            }
            c.restore();
        }
        c.restore();
    }

    function limpar() {
        for (let i = 0; i < MAX_GOTAS; i++) poolGotas[i].ativa = false;
        for (let i = 0; i < MAX_NEVOAS; i++) poolNevoas[i].ativa = false;
        for (let i = 0; i < MAX_JORROS; i++) poolJorros[i].ativa = false;
        gotaCursor = 0;
        nevoaCursor = 0;
        jorroCursor = 0;
        possuiManchas = false;
        if (bloodDecalCtx && bloodDecalCanvas) {
            bloodDecalCtx.setTransform(1, 0, 0, 1, 0, 0);
            bloodDecalCtx.clearRect(0, 0, bloodDecalCanvas.width, bloodDecalCanvas.height);
        }
    }

    function obterMetricas() {
        let gotasAtivas = 0;
        let nevoasAtivas = 0;
        let jorrosAtivos = 0;
        for (let i = 0; i < limiteGotasAtual; i++) if (poolGotas[i].ativa) gotasAtivas++;
        for (let i = 0; i < MAX_NEVOAS; i++) if (poolNevoas[i].ativa) nevoasAtivas++;
        for (let i = 0; i < MAX_JORROS; i++) if (poolJorros[i].ativa) jorrosAtivos++;
        return {
            maxGotas: MAX_GOTAS,
            minGotas0Pct: MIN_GOTAS_0PCT,
            limiteGotasAtual,
            intensidadePct,
            maxNevoas: MAX_NEVOAS,
            maxJorros: MAX_JORROS,
            gotasAtivas,
            nevoasAtivas,
            jorrosAtivos,
            possuiManchas
        };
    }

    const api = Object.freeze({
        MAX_GOTAS,
        MIN_GOTAS_0PCT,
        MAX_NEVOAS,
        MAX_JORROS,
        definirIntensidade,
        obterIntensidade,
        emitirGota,
        emitirImpacto,
        emitirRespingoCombo,
        emitirErupcaoFinal,
        emitirPuffQueda,
        atualizar,
        desenharManchas,
        desenharParticulas,
        limpar,
        obterMetricas
    });

    global.PvpBloodSystem = api;
})(typeof window !== 'undefined' ? window : globalThis);
