/* =====================================================================
   PvP Livre — Motor Visual 60 FPS em Canvas (Rastros, Arcos de Corte,
   Números de Combate, Combo HUD, Explosão Final e Burst de Vitória)
   Expõe window.PvpVfxArena sem alterar regras ou balanceamento de combate.
   ===================================================================== */
(function (global) {
    'use strict';

    const TAU = Math.PI * 2;
    const MAX_RASTROS = 120;
    const MAX_ARCOS = 24;
    const MAX_RAIOS = 72;
    const MAX_FAISCAS = 140;
    const MAX_POPUPS = 40;
    const COMBO_JANELA_TICKS = 175;

    const rastros = [];
    const arcos = [];
    const raios = [];
    const faiscas = [];
    const popups = [];
    const estrelasVitoria = [];

    const comboEstado = {
        contagem: 0,
        rotulo: '',
        nivel: 'nenhum',
        ticksRestantes: 0,
        pulso: 0,
        ultimoCacheDom: ''
    };

    function limitar(v, min, max) {
        return v < min ? min : (v > max ? max : v);
    }

    function aleatorio(min, max) {
        return min + Math.random() * (max - min);
    }

    function corPorLado(lado) {
        if (lado === 'p2') {
            return {
                externa: '255, 82, 24',
                media: '255, 164, 52',
                nucleo: '255, 248, 224',
                hex: '#ff521b'
            };
        }
        return {
            externa: '0, 229, 255',
            media: '104, 245, 255',
            nucleo: '255, 255, 255',
            hex: '#00e5ff'
        };
    }

    function emitirRastroMovimento(x, y, vx, vy, lado, opcoes) {
        const opts = opcoes || {};
        const pal = corPorLado(lado);
        const speed = Math.hypot(vx || 0, vy || 0);
        if (speed < 4 && !opts.forcar) return;

        const ang = Math.atan2(-(vy || 0), -(vx || (lado === 'p2' ? 1 : -1)));
        const qtd = opts.pulo ? 4 : 2;
        for (let i = 0; i < qtd; i++) {
            if (rastros.length >= MAX_RASTROS) rastros.shift();
            const desvioY = aleatorio(-32, 26);
            const desvioX = aleatorio(-14, 14);
            rastros.push({
                x: x + desvioX,
                y: y + desvioY,
                ang: ang + aleatorio(-0.22, 0.22),
                comp: (opts.pulo ? aleatorio(90, 165) : aleatorio(65, 130)) * (opts.escala || 1),
                larg: opts.pulo ? aleatorio(10, 20) : aleatorio(6, 15),
                vx: (vx || 0) * -0.08 + aleatorio(-0.6, 0.6),
                vy: (vy || 0) * -0.08 + aleatorio(-0.6, 0.6),
                vida: 1,
                dec: opts.pulo ? 0.065 : 0.08,
                externa: pal.externa,
                media: pal.media,
                nucleo: pal.nucleo
            });
        }
    }

    function emitirArcoCorte(x, y, dir, angBase, opcoes) {
        const opts = opcoes || {};
        const pal = corPorLado(opts.lado || 'p1');
        const gigante = !!opts.gigante;
        const forte = gigante || !!opts.forte;

        if (arcos.length >= MAX_ARCOS) arcos.shift();
        arcos.push({
            x,
            y,
            dir: dir < 0 ? -1 : 1,
            ang: Number.isFinite(Number(angBase)) ? Number(angBase) : -0.35,
            raio: gigante ? 275 : (forte ? 156 : 112),
            esp: gigante ? 42 : (forte ? 26 : 16),
            vida: 1,
            dec: gigante ? 0.028 : (forte ? 0.055 : 0.085),
            gigante,
            forte,
            externa: pal.externa,
            media: pal.media,
            nucleo: pal.nucleo
        });

        const qtdFaiscas = gigante ? 26 : (forte ? 12 : 5);
        for (let i = 0; i < qtdFaiscas; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const a = (dir < 0 ? Math.PI : 0) + aleatorio(-1.05, 1.05);
            const vel = aleatorio(forte ? 6 : 3, gigante ? 22 : (forte ? 14 : 9));
            faiscas.push({
                x: x + Math.cos(a) * aleatorio(18, forte ? 75 : 42),
                y: y + Math.sin(a) * aleatorio(18, forte ? 75 : 42),
                vx: Math.cos(a) * vel,
                vy: Math.sin(a) * vel,
                g: 0.22,
                comp: aleatorio(14, gigante ? 42 : 24),
                esp: aleatorio(2, gigante ? 4.5 : 3),
                vida: 1,
                dec: aleatorio(0.04, 0.075),
                cor: pal.externa,
                nucleo: pal.nucleo
            });
        }
    }

    function dispararExplosaoFinal(x, y, dir) {
        emitirArcoCorte(x, y, dir, -0.45, { lado: 'p1', forte: true, gigante: true });

        // Explosão radial de raios e faíscas azul-ciano a partir do ponto de impacto
        for (let i = 0; i < 32; i++) {
            if (raios.length >= MAX_RAIOS) raios.shift();
            const ang = (i / 32) * TAU + aleatorio(-0.08, 0.08);
            const altVel = aleatorio(12, 30);
            raios.push({
                x,
                y,
                ang,
                dist: aleatorio(10, 42),
                vel: altVel,
                comp: aleatorio(95, 240),
                larg: aleatorio(4, 11),
                vida: 1,
                dec: aleatorio(0.022, 0.042),
                cor: i % 3 === 0 ? '255, 255, 255' : '0, 229, 255',
                halo: '40, 200, 255'
            });
        }

        for (let i = 0; i < 44; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const ang = aleatorio(0, TAU);
            const vel = aleatorio(6, 26);
            faiscas.push({
                x,
                y,
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2,
                g: 0.28,
                comp: aleatorio(18, 52),
                esp: aleatorio(2.5, 5),
                vida: 1,
                dec: aleatorio(0.02, 0.045),
                cor: '0, 229, 255',
                nucleo: '255, 255, 255'
            });
        }
    }

    function emitirNumeroDano(x, y, valor, opcoes) {
        const opts = opcoes || {};
        if (popups.length >= MAX_POPUPS) popups.shift();
        const ehFinal = !!opts.final;
        const ehForte = ehFinal || !!opts.forte;
        popups.push({
            tipo: ehFinal ? 'final' : 'dano',
            txt: '-' + Math.abs(Math.round(Number(valor) || 0)),
            x: x + aleatorio(-14, 14),
            y: y - (ehFinal ? 26 : 6),
            vy: ehFinal ? -1.4 : (ehForte ? -2.2 : -1.75),
            vx: aleatorio(-0.4, 0.4),
            t: 0,
            dur: ehFinal ? 95 : 60,
            tam: ehFinal ? 98 : (ehForte ? 58 : 42),
            forte: ehForte,
            ehFinal
        });
    }

    function emitirBloqueio(x, y) {
        if (popups.length >= MAX_POPUPS) popups.shift();
        popups.push({
            tipo: 'bloqueio',
            txt: 'BLOQUEOU!',
            x,
            y: y - 10,
            vy: -1.45,
            vx: 0,
            t: 0,
            dur: 56,
            tam: 36,
            forte: true,
            ehFinal: false
        });
    }

    function emitirFaiscasMetalicas(x, y, dir, forte) {
        const qtd = forte ? 24 : 12;
        const dirNorm = dir < 0 ? -1 : 1;
        for (let i = 0; i < qtd; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const ang = (dirNorm === 1 ? 0 : Math.PI) + aleatorio(-1.15, 1.15);
            const vel = aleatorio(forte ? 6 : 3.5, forte ? 18 : 11);
            faiscas.push({
                x: x + aleatorio(-6, 6),
                y: y + aleatorio(-6, 6),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2.2,
                g: 0.45,
                comp: aleatorio(12, forte ? 30 : 20),
                esp: aleatorio(2, 3.6),
                vida: 1,
                dec: aleatorio(0.045, 0.085),
                cor: i % 2 === 0 ? '255, 208, 108' : '215, 232, 248',
                nucleo: '255, 255, 255'
            });
        }
    }

    function calcularRotuloCombo(qtd) {
        if (qtd >= 10) return { rotulo: 'FINALIZADOR!', nivel: 'finalizador' };
        if (qtd >= 5) return { rotulo: 'BRUTAL!', nivel: 'brutal' };
        if (qtd >= 2) return { rotulo: 'COMBO!', nivel: 'normal' };
        return { rotulo: '', nivel: 'nenhum' };
    }

    function sincronizarComboDom(forcar) {
        if (typeof document === 'undefined') return;
        const box = document.getElementById('combo-hud');
        const numEl = document.getElementById('combo-num');
        const lblEl = document.getElementById('combo-label');
        if (!box || !numEl || !lblEl) return;

        const visivel = comboEstado.contagem >= 2 && comboEstado.ticksRestantes > 0;
        const chave = visivel
            ? (comboEstado.contagem + '|' + comboEstado.nivel + '|' + comboEstado.rotulo)
            : 'oculto';

        if (!forcar && chave === comboEstado.ultimoCacheDom) return;
        comboEstado.ultimoCacheDom = chave;

        if (!visivel) {
            box.classList.add('hidden');
            box.classList.remove('combo-normal', 'combo-brutal', 'combo-finalizador', 'combo-pulso');
            return;
        }

        numEl.textContent = comboEstado.contagem + 'x';
        lblEl.textContent = comboEstado.rotulo;
        box.classList.remove('hidden', 'combo-normal', 'combo-brutal', 'combo-finalizador', 'combo-pulso');
        box.classList.add('combo-' + comboEstado.nivel);
        void box.offsetWidth;
        box.classList.add('combo-pulso');
    }

    function registrarHitCombo(lado) {
        if (lado === 'p2') {
            resetarCombo();
            return obterEstadoCombo();
        }
        comboEstado.contagem += 1;
        comboEstado.ticksRestantes = COMBO_JANELA_TICKS;
        comboEstado.pulso = 1;
        const info = calcularRotuloCombo(comboEstado.contagem);
        comboEstado.rotulo = info.rotulo;
        comboEstado.nivel = info.nivel;
        sincronizarComboDom(true);
        return obterEstadoCombo();
    }

    function resetarCombo() {
        if (comboEstado.contagem === 0 && comboEstado.nivel === 'nenhum') return;
        comboEstado.contagem = 0;
        comboEstado.rotulo = '';
        comboEstado.nivel = 'nenhum';
        comboEstado.ticksRestantes = 0;
        comboEstado.pulso = 0;
        sincronizarComboDom(true);
    }

    function obterEstadoCombo() {
        return {
            contagem: comboEstado.contagem,
            rotulo: comboEstado.rotulo,
            nivel: comboEstado.nivel,
            ticksRestantes: comboEstado.ticksRestantes
        };
    }

    function atualizar(fatorTempo) {
        const dt = Number.isFinite(Number(fatorTempo)) ? limitar(Number(fatorTempo), 0.04, 2) : 1;

        for (let i = rastros.length - 1; i >= 0; i--) {
            const r = rastros[i];
            r.x += r.vx * dt;
            r.y += r.vy * dt;
            r.vida -= r.dec * dt;
            if (r.vida <= 0) rastros.splice(i, 1);
        }

        for (let i = arcos.length - 1; i >= 0; i--) {
            const a = arcos[i];
            a.vida -= a.dec * dt;
            if (a.vida <= 0) arcos.splice(i, 1);
        }

        for (let i = raios.length - 1; i >= 0; i--) {
            const r = raios[i];
            r.dist += r.vel * dt;
            r.vel *= 0.94;
            r.vida -= r.dec * dt;
            if (r.vida <= 0) raios.splice(i, 1);
        }

        for (let i = faiscas.length - 1; i >= 0; i--) {
            const f = faiscas[i];
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vy += f.g * dt;
            f.vx *= 0.975;
            f.vida -= f.dec * dt;
            if (f.vida <= 0) faiscas.splice(i, 1);
        }

        for (let i = popups.length - 1; i >= 0; i--) {
            const p = popups[i];
            p.t += dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy *= 0.97;
            if (p.t >= p.dur) popups.splice(i, 1);
        }

        if (comboEstado.ticksRestantes > 0) {
            comboEstado.ticksRestantes -= dt;
            comboEstado.pulso = Math.max(0, comboEstado.pulso - 0.08 * dt);
            if (comboEstado.ticksRestantes <= 0) {
                resetarCombo();
            }
        }
    }

    function desenharMundo(c) {
        if (!c) return;

        // 1. Rastros de movimento (cones de velocidade atrás do lutador)
        if (rastros.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < rastros.length; i++) {
                const r = rastros[i];
                const k = limitar(r.vida, 0, 1);
                c.save();
                c.translate(r.x, r.y);
                c.rotate(r.ang);

                // Halo colorido externo em cone afunilado
                c.globalAlpha = k * 0.62;
                c.fillStyle = 'rgba(' + r.externa + ', 0.9)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.55 * k);
                c.lineTo(r.comp * (1.25 - k * 0.25), 0);
                c.lineTo(0, r.larg * 0.55 * k);
                c.closePath();
                c.fill();

                // Núcleo incandescente fino
                c.globalAlpha = k * 0.92;
                c.fillStyle = 'rgba(' + r.nucleo + ', 0.98)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.22 * k);
                c.lineTo(r.comp * 0.72, 0);
                c.lineTo(0, r.larg * 0.22 * k);
                c.closePath();
                c.fill();
                c.restore();
            }
            c.restore();
        }

        // 2. Arcos de corte semicirculares (normais, aéreos e gigante do golpe final)
        if (arcos.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < arcos.length; i++) {
                const a = arcos[i];
                const k = limitar(a.vida, 0, 1);
                const prog = 1 - k;
                c.save();
                c.translate(a.x, a.y);
                if (a.dir === -1) c.scale(-1, 1);
                c.rotate(a.ang + prog * 0.35);

                const raioExterno = a.raio * (0.88 + prog * 0.26);
                const raioInterno = raioExterno - a.esp * (0.45 + k * 0.75);
                const start = -Math.PI * 0.62;
                const end = Math.PI * 0.58;

                // Halo azul-ciano (ou vermelho-laranja para P2)
                c.globalAlpha = k * (a.gigante ? 0.9 : 0.78);
                c.fillStyle = 'rgba(' + a.externa + ', 0.92)';
                c.beginPath();
                c.arc(0, 0, raioExterno + a.esp * 0.35, start, end, false);
                c.arc(raioExterno * 0.14, 0, Math.max(8, raioInterno * 0.92), end, start, true);
                c.closePath();
                c.fill();

                // Núcleo branco semicircular cortante
                c.globalAlpha = k * 0.98;
                c.fillStyle = 'rgba(' + a.nucleo + ', 1)';
                c.beginPath();
                c.arc(0, 0, raioExterno, start + 0.08, end - 0.08, false);
                c.arc(raioExterno * 0.16, 0, Math.max(10, raioInterno + a.esp * 0.18), end - 0.08, start + 0.08, true);
                c.closePath();
                c.fill();

                c.restore();
            }
            c.restore();
        }

        // 3. Raios radiais do golpe final
        if (raios.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < raios.length; i++) {
                const r = raios[i];
                const k = limitar(r.vida, 0, 1);
                const x1 = r.x + Math.cos(r.ang) * r.dist;
                const y1 = r.y + Math.sin(r.ang) * r.dist;
                const x2 = x1 + Math.cos(r.ang) * r.comp * (0.4 + k * 0.6);
                const y2 = y1 + Math.sin(r.ang) * r.comp * (0.4 + k * 0.6);

                c.globalAlpha = k * 0.72;
                c.strokeStyle = 'rgba(' + r.halo + ', 0.85)';
                c.lineWidth = r.larg * 1.9 * k;
                c.lineCap = 'round';
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();

                c.globalAlpha = k;
                c.strokeStyle = 'rgba(' + r.cor + ', 1)';
                c.lineWidth = Math.max(1.5, r.larg * 0.75 * k);
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();
            }
            c.restore();
        }

        // 4. Faíscas de corte e metálicas
        if (faiscas.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.lineCap = 'round';
            for (let i = 0; i < faiscas.length; i++) {
                const f = faiscas[i];
                const k = limitar(f.vida, 0, 1);
                const ang = Math.atan2(f.vy, f.vx);
                const cx = Math.cos(ang) * f.comp * k;
                const cy = Math.sin(ang) * f.comp * k;

                c.globalAlpha = k * 0.75;
                c.strokeStyle = 'rgba(' + f.cor + ', 0.9)';
                c.lineWidth = f.esp * 1.8 * k;
                c.beginPath();
                c.moveTo(f.x - cx, f.y - cy);
                c.lineTo(f.x + cx * 0.3, f.y + cy * 0.3);
                c.stroke();

                c.globalAlpha = k;
                c.strokeStyle = 'rgba(' + f.nucleo + ', 1)';
                c.lineWidth = Math.max(1, f.esp * 0.7 * k);
                c.beginPath();
                c.moveTo(f.x - cx * 0.65, f.y - cy * 0.65);
                c.lineTo(f.x + cx * 0.25, f.y + cy * 0.25);
                c.stroke();
            }
            c.restore();
        }

        // 5. Números flutuantes de combate (-12, -22, -30, -999) e BLOQUEOU!
        if (popups.length) {
            c.save();
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.lineJoin = 'round';
            for (let i = 0; i < popups.length; i++) {
                const p = popups[i];
                const u = limitar(p.t / Math.max(1, p.dur), 0, 1);
                const alpha = u < 0.72 ? 1 : (1 - (u - 0.72) / 0.28);
                const popScale = u < 0.14
                    ? (0.65 + (u / 0.14) * 0.65)
                    : (u < 0.28 ? (1.3 - ((u - 0.14) / 0.14) * 0.3) : 1);

                c.save();
                c.translate(p.x, p.y);
                c.scale(popScale, popScale);
                c.globalAlpha = limitar(alpha, 0, 1);
                c.font = `900 ${p.tam}px 'Segoe UI', Impact, sans-serif`;

                if (p.tipo === 'bloqueio') {
                    c.lineWidth = 8;
                    c.strokeStyle = 'rgba(0, 0, 0, 0.92)';
                    c.strokeText(p.txt, 0, 0);
                    c.fillStyle = '#ffffff';
                    c.fillText(p.txt, 0, 0);
                } else {
                    const metade = p.tam * 0.55;
                    const grad = c.createLinearGradient(0, -metade, 0, metade);
                    if (p.ehFinal) {
                        grad.addColorStop(0, '#ffffff');
                        grad.addColorStop(0.35, '#ffe66d');
                        grad.addColorStop(0.75, '#ff9f1c');
                        grad.addColorStop(1, '#ff4800');
                    } else {
                        grad.addColorStop(0, '#fff5a0');
                        grad.addColorStop(0.5, '#ffbe2e');
                        grad.addColorStop(1, '#ff5900');
                    }
                    c.lineWidth = p.ehFinal ? 14 : 9;
                    c.strokeStyle = 'rgba(0, 0, 0, 0.95)';
                    c.strokeText(p.txt, 0, 0);
                    c.fillStyle = grad;
                    c.fillText(p.txt, 0, 0);
                }
                c.restore();
            }
            c.restore();
        }
    }

    function desenharVitoriaBurst(c, cx, cy, tempoTick, venceu) {
        if (!c || !venceu) return;
        const p = limitar((tempoTick || 0) / 28, 0, 1);
        const rot = (tempoTick || 0) * 0.0085;

        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(cx, cy - 34);

        // Halo dourado central
        const halo = c.createRadialGradient(0, 0, 12, 0, 0, 440);
        halo.addColorStop(0, `rgba(255, 246, 190, ${(0.55 * p).toFixed(3)})`);
        halo.addColorStop(0.35, `rgba(255, 200, 75, ${(0.28 * p).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255, 165, 30, 0)');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(0, 0, 440, 0, TAU);
        c.fill();

        // Raios de luz irradiando atrás de "VITÓRIA!"
        const numRaios = 14;
        for (let i = 0; i < numRaios; i++) {
            const ang = rot + (i / numRaios) * TAU;
            const larg = 0.065 + (i % 2) * 0.04;
            const comp = (390 + (i % 3) * 90) * p;
            c.globalAlpha = (i % 2 === 0 ? 0.24 : 0.14) * p;
            c.fillStyle = i % 2 === 0 ? '#ffe896' : '#ffffff';
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(Math.cos(ang - larg) * comp, Math.sin(ang - larg) * comp);
            c.lineTo(Math.cos(ang + larg) * comp, Math.sin(ang + larg) * comp);
            c.closePath();
            c.fill();
        }

        // Partículas douradas orbitando/irradiando continuamente atrás do texto
        if (estrelasVitoria.length < 36) {
            for (let s = estrelasVitoria.length; s < 36; s++) {
                estrelasVitoria.push({
                    ang: aleatorio(0, TAU),
                    dist: aleatorio(70, 360),
                    vel: aleatorio(1.2, 3.2),
                    tam: aleatorio(2.2, 5.8),
                    fase: aleatorio(0, TAU)
                });
            }
        }
        for (let i = 0; i < estrelasVitoria.length; i++) {
            const e = estrelasVitoria[i];
            e.dist += e.vel * 0.55;
            if (e.dist > 390) e.dist = 55;
            const px = Math.cos(e.ang) * e.dist;
            const py = Math.sin(e.ang) * e.dist * 0.52;
            const fade = (1 - e.dist / 390) * (0.65 + 0.35 * Math.sin((tempoTick || 0) * 0.1 + e.fase));
            c.globalAlpha = limitar(fade * p, 0, 1);
            c.fillStyle = i % 3 === 0 ? '#ffffff' : '#ffd85c';
            c.beginPath();
            c.arc(px, py, e.tam, 0, TAU);
            c.fill();
        }

        c.restore();
    }

    function limpar() {
        rastros.length = 0;
        arcos.length = 0;
        raios.length = 0;
        faiscas.length = 0;
        popups.length = 0;
        resetarCombo();
    }

    const api = {
        emitirRastroMovimento,
        emitirArcoCorte,
        dispararExplosaoFinal,
        emitirNumeroDano,
        emitirBloqueio,
        emitirFaiscasMetalicas,
        registrarHitCombo,
        resetarCombo,
        obterEstadoCombo,
        atualizar,
        desenharMundo,
        desenharVitoriaBurst,
        limpar
    };

    global.PvpVfxArena = api;
})(typeof window !== 'undefined' ? window : globalThis);
