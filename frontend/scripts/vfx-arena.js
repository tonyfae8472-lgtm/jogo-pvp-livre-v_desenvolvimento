/* =====================================================================
   PvP Livre — Motor Visual 60 FPS em Canvas (VFX Limpos e Fiéis)
   - Rastro diagonal fino/afunilado no pulo (~180ms, sem pilar no chão)
   - Cone horizontal de vento/energia no Dash
   - Clarão estelar compacto em choques no ar (sem meias-luas gigantes)
   - Arco gigante e explosão radial 360° exclusivos do Golpe Finalizador
   - Combo HUD dinâmico (COMBO!, BRUTAL!, IMBATÍVEL!, FINALIZADOR!)
   Expõe window.PvpVfxArena sem alterar física ou balanceamento.
   ===================================================================== */
(function (global) {
    'use strict';

    const TAU = Math.PI * 2;
    const MAX_RASTROS = 110;
    const MAX_ARCOS = 16;
    const MAX_RAIOS = 72;
    const MAX_FAISCAS = 140;
    const MAX_POPUPS = 40;
    const COMBO_JANELA_TICKS = 175;

    const rastros = [];
    const arcos = [];
    const raios = [];
    const faiscas = [];
    const popups = [];
    const fitasSalto = [];
    const choquesEstelares = [];
    const detritos = [];
    const ondasChoque = [];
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
                externa: '255, 48, 36',
                media: '255, 128, 72',
                nucleo: '255, 255, 255',
                hex: '#ff3024'
            };
        }
        return {
            externa: '0, 229, 255',
            media: '104, 245, 255',
            nucleo: '255, 255, 255',
            hex: '#00e5ff'
        };
    }

    /**
     * Linhas de vento/energia discretas atrás de deslocamentos rápidos.
     */
    function emitirRastroMovimento(x, y, vx, vy, lado, opcoes) {
        const opts = opcoes || {};
        const pal = corPorLado(lado);
        const speed = Math.hypot(vx || 0, vy || 0);
        if (speed < 5 && !opts.forcar) return;

        const ang = Math.atan2(-(vy || 0), -(vx || (lado === 'p2' ? 1 : -1)));
        const qtd = opts.pulo ? 2 : 2;
        for (let i = 0; i < qtd; i++) {
            if (rastros.length >= MAX_RASTROS) rastros.shift();
            rastros.push({
                x: x + aleatorio(-10, 10),
                y: y + aleatorio(-22, 18),
                ang: ang + aleatorio(-0.14, 0.14),
                comp: aleatorio(48, 86) * (opts.escala || 1),
                larg: aleatorio(3, 6.5),
                vx: (vx || 0) * -0.06,
                vy: (vy || 0) * -0.06,
                vida: 1,
                dec: 0.11, // ~150ms fade rápido
                externa: pal.externa,
                media: pal.media,
                nucleo: pal.nucleo
            });
        }
    }

    /**
     * Arco em meia-lua: usado no gameplay EXCLUSIVAMENTE no Golpe Finalizador letal.
     */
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
            raio: gigante ? 265 : (forte ? 140 : 102),
            esp: gigante ? 38 : (forte ? 22 : 14),
            vida: 1,
            dec: gigante ? 0.032 : (forte ? 0.065 : 0.095),
            gigante,
            forte,
            externa: pal.externa,
            media: pal.media,
            nucleo: pal.nucleo
        });

        const qtdFaiscas = gigante ? 24 : (forte ? 10 : 5);
        for (let i = 0; i < qtdFaiscas; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const a = (dir < 0 ? Math.PI : 0) + aleatorio(-1.05, 1.05);
            const vel = aleatorio(forte ? 6 : 3, gigante ? 22 : (forte ? 13 : 8));
            faiscas.push({
                x: x + Math.cos(a) * aleatorio(14, forte ? 60 : 34),
                y: y + Math.sin(a) * aleatorio(14, forte ? 60 : 34),
                vx: Math.cos(a) * vel,
                vy: Math.sin(a) * vel,
                g: 0.22,
                comp: aleatorio(12, gigante ? 38 : 20),
                esp: aleatorio(1.8, gigante ? 4.2 : 2.8),
                vida: 1,
                dec: aleatorio(0.045, 0.08),
                cor: pal.externa,
                nucleo: pal.nucleo
            });
        }
    }

    /**
     * Arco gigante em foice de cima para baixo — exclusivo da Fase 2 do Golpe Finalizador (-999).
     */
    function emitirArcoFoice(x, y, dir, lado) {
        emitirArcoCorte(x, y - 16, dir, -0.18, {
            lado: lado || 'p1',
            forte: true,
            gigante: true
        });
    }

    /**
     * Impacto final sem esfera azul: apenas arco em foice, raios lineares afiados e faíscas direcionais.
     */
    function dispararExplosaoFinal(x, y, dir, lado) {
        const pal = corPorLado(lado || 'p1');
        emitirArcoFoice(x, y, dir, lado || 'p1');

        for (let i = 0; i < 24; i++) {
            if (raios.length >= MAX_RAIOS) raios.shift();
            const ang = (i / 24) * TAU + aleatorio(-0.08, 0.08);
            const altVel = aleatorio(12, 26);
            raios.push({
                x,
                y,
                ang,
                dist: aleatorio(16, 42),
                vel: altVel,
                comp: aleatorio(85, 210),
                larg: aleatorio(2.4, 6.2),
                vida: 1,
                dec: aleatorio(0.036, 0.058),
                cor: i % 3 === 0 ? pal.nucleo : pal.externa,
                halo: pal.media
            });
        }

        for (let i = 0; i < 30; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const ang = aleatorio(0, TAU);
            const vel = aleatorio(7, 24);
            faiscas.push({
                x,
                y,
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2.5,
                g: 0.3,
                comp: aleatorio(14, 40),
                esp: aleatorio(2, 4.0),
                vida: 1,
                dec: aleatorio(0.03, 0.055),
                cor: pal.externa,
                nucleo: pal.nucleo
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
            dur: ehFinal ? 95 : 58,
            tam: ehFinal ? 98 : (ehForte ? 56 : 40),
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
            tam: 34,
            forte: true,
            ehFinal: false
        });
    }

    function emitirFaiscasMetalicas(x, y, dir, forte) {
        const qtd = forte ? 22 : 12;
        const dirNorm = dir < 0 ? -1 : 1;
        for (let i = 0; i < qtd; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const ang = (dirNorm === 1 ? 0 : Math.PI) + aleatorio(-1.15, 1.15);
            const vel = aleatorio(forte ? 6 : 3.5, forte ? 17 : 11);
            faiscas.push({
                x: x + aleatorio(-6, 6),
                y: y + aleatorio(-6, 6),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2.2,
                g: 0.45,
                comp: aleatorio(10, forte ? 26 : 18),
                esp: aleatorio(1.8, 3.2),
                vida: 1,
                dec: aleatorio(0.05, 0.09),
                cor: i % 2 === 0 ? '255, 208, 108' : '215, 232, 248',
                nucleo: '255, 255, 255'
            });
        }
    }

    /**
     * Cone horizontal de linhas finas e rápidas atrás do corpo durante o Dash Rasteiro.
     */
    function emitirConeVelocidade(x, y, dir, lado) {
        const pal = corPorLado(lado);
        const dirNorm = dir < 0 ? -1 : 1;
        const angBase = dirNorm === 1 ? Math.PI : 0;
        for (let i = 0; i < 6; i++) {
            if (rastros.length >= MAX_RASTROS) rastros.shift();
            const esp = (i / 5 - 0.5) * 0.34;
            rastros.push({
                x: x - dirNorm * aleatorio(10, 26),
                y: y + aleatorio(-26, 20),
                ang: angBase + esp,
                comp: aleatorio(95, 185),
                larg: aleatorio(2.4, 5.5),
                vx: -dirNorm * aleatorio(2.5, 5.5),
                vy: esp * 1.2,
                vida: 1,
                dec: 0.12,
                externa: pal.externa,
                media: pal.media,
                nucleo: pal.nucleo
            });
        }
    }

    /**
     * Fita diagonal fina e afunilada que acompanha a trajetória real do salto e some em ~180ms.
     * Substitui o antigo pilar vertical preso no chão.
     */
    function emitirRastroSaltoContinuo(x0, y0, x1, y1, lado) {
        const pal = corPorLado(lado);
        if (fitasSalto.length >= 24) fitasSalto.shift();
        fitasSalto.push({
            x0,
            y0,
            x1,
            y1,
            larg: 11,
            vida: 1,
            dec: 0.092, // ~180ms em 60Hz (~11 frames)
            externa: pal.externa,
            media: pal.media,
            nucleo: pal.nucleo
        });
    }

    /**
     * Pequeno clarão estelar amarelo/branco exatamente no ponto de choque aéreo (sem meia-lua gigante).
     */
    function emitirChoqueEstelar(x, y, lado) {
        const pal = corPorLado(lado);
        if (choquesEstelares.length >= 16) choquesEstelares.shift();
        choquesEstelares.push({
            x,
            y,
            raio: 42,
            pontas: 8,
            rot: aleatorio(0, TAU),
            vida: 1,
            dec: 0.11, // ~150ms rápido e limpo
            corExt: pal.externa
        });
    }

    /**
     * Pequenas pedras/detritos voadores no impacto e arremesso do Golpe Finalizador.
     */
    function emitirDetritos(x, y, dir, qtd) {
        const total = Math.min(24, Math.max(4, Math.round(qtd || 12)));
        const dirNorm = dir < 0 ? -1 : 1;
        for (let i = 0; i < total; i++) {
            if (detritos.length >= 56) detritos.shift();
            const ang = (dirNorm === 1 ? -0.45 : Math.PI + 0.45) + aleatorio(-0.95, 0.95);
            const vel = aleatorio(6, 19);
            detritos.push({
                x: x + aleatorio(-20, 20),
                y: y + aleatorio(-16, 16),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - aleatorio(3, 8.5),
                g: 0.48,
                tam: aleatorio(3.5, 9.5),
                ang: aleatorio(0, TAU),
                spin: aleatorio(-0.22, 0.22),
                vida: 1,
                dec: aleatorio(0.014, 0.026)
            });
        }
    }

    /**
     * Onda de choque clara (usada em bloqueios ou quando o modo sem sangue está ativo).
     */
    function emitirOndaChoque(x, y, cor, escala) {
        if (ondasChoque.length >= 18) ondasChoque.shift();
        ondasChoque.push({
            x,
            y,
            raioMax: 115 * (escala || 1),
            cor: cor || '165, 240, 255',
            vida: 1,
            dec: 0.085
        });
    }

    function calcularRotuloCombo(qtd) {
        if (qtd >= 10) return { rotulo: 'FINALIZADOR!', nivel: 'finalizador' };
        if (qtd >= 8) return { rotulo: 'IMBATÍVEL!', nivel: 'brutal' };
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

        for (let i = fitasSalto.length - 1; i >= 0; i--) {
            const f = fitasSalto[i];
            f.vida -= f.dec * dt;
            if (f.vida <= 0) fitasSalto.splice(i, 1);
        }

        for (let i = choquesEstelares.length - 1; i >= 0; i--) {
            const ch = choquesEstelares[i];
            ch.vida -= ch.dec * dt;
            ch.rot += 0.06 * dt;
            if (ch.vida <= 0) choquesEstelares.splice(i, 1);
        }

        for (let i = detritos.length - 1; i >= 0; i--) {
            const d = detritos[i];
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.vy += d.g * dt;
            d.vx *= 0.985;
            d.ang += d.spin * dt;
            d.vida -= d.dec * dt;
            if (d.vida <= 0 || d.y > 1120) detritos.splice(i, 1);
        }

        for (let i = ondasChoque.length - 1; i >= 0; i--) {
            const o = ondasChoque[i];
            o.vida -= o.dec * dt;
            if (o.vida <= 0) ondasChoque.splice(i, 1);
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

        // 1. Fita diagonal fina e afunilada de salto (acompanha os pés no ar e some rápido)
        if (fitasSalto.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < fitasSalto.length; i++) {
                const f = fitasSalto[i];
                const k = limitar(f.vida, 0, 1);
                const dx = f.x1 - f.x0;
                const dy = f.y1 - f.y0;
                const dist = Math.hypot(dx, dy) || 1;
                const nx = -dy / dist;
                const ny = dx / dist;
                const wBase = f.larg * 0.5 * k;
                const wCauda = 1.2 * k;

                c.globalAlpha = k * 0.62;
                c.fillStyle = 'rgba(' + f.externa + ', 0.92)';
                c.beginPath();
                c.moveTo(f.x0 - nx * wCauda, f.y0 - ny * wCauda);
                c.lineTo(f.x1 - nx * wBase, f.y1 - ny * wBase);
                c.lineTo(f.x1 + nx * wBase, f.y1 + ny * wBase);
                c.lineTo(f.x0 + nx * wCauda, f.y0 + ny * wCauda);
                c.closePath();
                c.fill();

                c.globalAlpha = k * 0.9;
                c.fillStyle = 'rgba(' + f.nucleo + ', 0.98)';
                c.beginPath();
                c.moveTo(f.x0 - nx * wCauda * 0.4, f.y0 - ny * wCauda * 0.4);
                c.lineTo(f.x1 - nx * wBase * 0.38, f.y1 - ny * wBase * 0.38);
                c.lineTo(f.x1 + nx * wBase * 0.38, f.y1 + ny * wBase * 0.38);
                c.lineTo(f.x0 + nx * wCauda * 0.4, f.y0 + ny * wCauda * 0.4);
                c.closePath();
                c.fill();
            }
            c.restore();
        }

        // 2. Ondas de choque claras (bloqueio e modo sem sangue)
        if (ondasChoque.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < ondasChoque.length; i++) {
                const o = ondasChoque[i];
                const k = limitar(o.vida, 0, 1);
                const r = o.raioMax * (1 - k * 0.72);
                c.globalAlpha = k * 0.75;
                c.strokeStyle = 'rgba(' + o.cor + ', 0.95)';
                c.lineWidth = Math.max(2, 8 * k);
                c.beginPath();
                c.arc(o.x, o.y, r, 0, TAU);
                c.stroke();
            }
            c.restore();
        }

        // 3. Linhas finas de velocidade do Dash
        if (rastros.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < rastros.length; i++) {
                const r = rastros[i];
                const k = limitar(r.vida, 0, 1);
                c.save();
                c.translate(r.x, r.y);
                c.rotate(r.ang);

                c.globalAlpha = k * 0.62;
                c.fillStyle = 'rgba(' + r.externa + ', 0.9)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.52 * k);
                c.lineTo(r.comp * (1.2 - k * 0.2), 0);
                c.lineTo(0, r.larg * 0.52 * k);
                c.closePath();
                c.fill();

                c.globalAlpha = k * 0.92;
                c.fillStyle = 'rgba(' + r.nucleo + ', 0.98)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.22 * k);
                c.lineTo(r.comp * 0.7, 0);
                c.lineTo(0, r.larg * 0.22 * k);
                c.closePath();
                c.fill();
                c.restore();
            }
            c.restore();
        }

        // 4. Arco gigante exclusivo do Golpe Finalizador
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

                const raioExterno = a.raio * (0.88 + prog * 0.24);
                const raioInterno = raioExterno - a.esp * (0.45 + k * 0.75);
                const start = -Math.PI * 0.62;
                const end = Math.PI * 0.58;

                c.globalAlpha = k * (a.gigante ? 0.9 : 0.75);
                c.fillStyle = 'rgba(' + a.externa + ', 0.92)';
                c.beginPath();
                c.arc(0, 0, raioExterno + a.esp * 0.35, start, end, false);
                c.arc(raioExterno * 0.14, 0, Math.max(8, raioInterno * 0.92), end, start, true);
                c.closePath();
                c.fill();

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

        // 5. Raios radiais 360° do Golpe Finalizador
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
                c.lineWidth = r.larg * 1.8 * k;
                c.lineCap = 'round';
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();

                c.globalAlpha = k;
                c.strokeStyle = 'rgba(' + r.cor + ', 1)';
                c.lineWidth = Math.max(1.5, r.larg * 0.72 * k);
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();
            }
            c.restore();
        }

        // 6. Faíscas de corte e metálicas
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
                c.lineWidth = f.esp * 1.7 * k;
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

        // 7. Clarão estelar compacto em choques no ar / encontros de lâmina
        if (choquesEstelares.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < choquesEstelares.length; i++) {
                const ch = choquesEstelares[i];
                const k = limitar(ch.vida, 0, 1);
                const R = ch.raio * (1.15 - k * 0.25);
                c.save();
                c.translate(ch.x, ch.y);
                c.rotate(ch.rot);
                c.globalAlpha = k * 0.95;
                c.fillStyle = '#ffe552';
                c.beginPath();
                for (let p = 0; p < ch.pontas * 2; p++) {
                    const ang = (p / (ch.pontas * 2)) * TAU;
                    const rad = p % 2 === 0 ? R : R * 0.22;
                    const px = Math.cos(ang) * rad;
                    const py = Math.sin(ang) * rad;
                    if (p === 0) c.moveTo(px, py); else c.lineTo(px, py);
                }
                c.closePath();
                c.fill();

                c.fillStyle = '#ffffff';
                c.beginPath();
                c.arc(0, 0, R * 0.24, 0, TAU);
                c.fill();
                c.restore();
            }
            c.restore();
        }

        // 8. Pedras e detritos no Golpe Finalizador
        if (detritos.length) {
            c.save();
            for (let i = 0; i < detritos.length; i++) {
                const d = detritos[i];
                const k = limitar(d.vida, 0, 1);
                c.save();
                c.translate(d.x, d.y);
                c.rotate(d.ang);
                c.globalAlpha = k * 0.9;
                c.fillStyle = i % 2 === 0 ? '#5c554c' : '#857b6f';
                c.strokeStyle = 'rgba(0,0,0,0.45)';
                c.lineWidth = 1.2;
                const s = d.tam;
                c.beginPath();
                c.moveTo(-s * 0.6, -s * 0.4);
                c.lineTo(s * 0.5, -s * 0.55);
                c.lineTo(s * 0.65, s * 0.35);
                c.lineTo(-s * 0.4, s * 0.55);
                c.closePath();
                c.fill();
                c.stroke();
                c.restore();
            }
            c.restore();
        }

        // 9. Números flutuantes (-12, -22, -30, -82, -999) e BLOQUEOU!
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
        const t = tempoTick || 0;
        const p = limitar(t / 22, 0, 1);

        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(cx, cy - 36);

        if (estrelasVitoria.length < 44) {
            for (let s = estrelasVitoria.length; s < 44; s++) {
                estrelasVitoria.push({
                    cxOff: ((s % 3) - 1) * 290 + aleatorio(-65, 65),
                    cyOff: aleatorio(-55, 35),
                    ang: aleatorio(0, TAU),
                    dist: aleatorio(22, 220),
                    vel: aleatorio(1.8, 4.2),
                    tam: aleatorio(2.2, 5.2),
                    comp: aleatorio(14, 34),
                    fase: aleatorio(0, TAU)
                });
            }
        }

        // Fogos / faíscas douradas no topo durante o banner VITÓRIA!
        for (let i = 0; i < estrelasVitoria.length; i++) {
            const e = estrelasVitoria[i];
            e.dist += e.vel * 0.65;
            if (e.dist > 250) e.dist = 18;
            const px = e.cxOff + Math.cos(e.ang) * e.dist;
            const py = e.cyOff + Math.sin(e.ang) * e.dist * 0.62;
            const fade = (1 - e.dist / 250) * (0.68 + 0.32 * Math.sin(t * 0.14 + e.fase));
            c.globalAlpha = limitar(fade * p, 0, 1);

            const dx = Math.cos(e.ang) * e.comp * 0.5;
            const dy = Math.sin(e.ang) * e.comp * 0.35;
            c.strokeStyle = i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#ffe57f' : '#ffae2b');
            c.lineWidth = e.tam * 0.72;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(px - dx, py - dy);
            c.lineTo(px + dx * 0.4, py + dy * 0.4);
            c.stroke();

            c.fillStyle = '#fff9d6';
            c.beginPath();
            c.arc(px + dx * 0.4, py + dy * 0.4, e.tam * 0.48, 0, TAU);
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
        fitasSalto.length = 0;
        choquesEstelares.length = 0;
        detritos.length = 0;
        ondasChoque.length = 0;
        resetarCombo();
    }

    const api = {
        emitirRastroMovimento,
        emitirArcoCorte,
        emitirArcoFoice,
        emitirConeVelocidade,
        emitirRastroSaltoContinuo,
        emitirChoqueEstelar,
        emitirDetritos,
        emitirOndaChoque,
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
