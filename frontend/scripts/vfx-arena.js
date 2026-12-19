/* =====================================================================
   PvP Livre — Motor Visual 60 FPS em Canvas (VFX, Motion Ribbons e -999)
   - Faixas contínuas (polygon ribbon trails) azul/ciano (J1) e vermelho
     carmesim (P2) para salto/ar, dash rasteiro (3–5 faixas) e lâmina.
   - Explosão radial 360° massiva no golpe finalizador -999 (85 raios
     longos + 52 fagulhas flutuantes + arco em foice + detritos quicantes).
   - Fogos dourados caindo suavemente no banner VITÓRIA!
   - Combo HUD dinâmico (COMBO!, BRUTAL!, IMBATÍVEL!, FINALIZADOR!).
   Expõe window.PvpVfxArena sem alterar física ou balanceamento.
   ===================================================================== */
(function (global) {
    'use strict';

    const TAU = Math.PI * 2;
    const Y_CHAO_ARENA = 1080 - (1080 * 0.16); // ~907.2
    const MAX_RASTROS = 120;
    const MAX_ARCOS = 16;
    const MAX_RAIOS = 120;
    const MAX_FAISCAS = 160;
    const MAX_FAGULHAS = 80;
    const MAX_POPUPS = 40;
    const MAX_NOS_FAIXA_CORPO = 14;
    const MAX_NOS_FAIXA_ESPADA = 8;
    const COMBO_JANELA_TICKS = 175;

    const rastros = [];
    const arcos = [];
    const raios = [];
    const faiscas = [];
    const fagulhasFlutuantes = [];
    const popups = [];
    const fitasSalto = [];
    const choquesEstelares = [];
    const detritos = [];
    const ondasChoque = [];
    const estrelasVitoria = [];

    // Faixas contínuas (polygon ribbons) por lutador
    const faixasCorpo = { p1: [], p2: [] };
    const faixasEspada = { p1: [], p2: [] };
    const faixaCorpoAtiva = { p1: false, p2: false };
    const faixaEspadaAtiva = { p1: false, p2: false };
    let fundoDesenhadoNoFrame = false;
    let ultimoTempoVitoria = -1;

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

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function aleatorio(min, max) {
        return min + Math.random() * (max - min);
    }

    /**
     * Paleta luminosa oficial por lutador:
     * - J1: núcleo branco-azulado (#e0f7ff), faixa ciano/azul (#00d4ff -> #0066ff)
     * - P2: núcleo vermelho-claro (#ff8a80), faixa carmesim intenso (#ff1744 -> #b71c1c)
     */
    function corPorLado(lado) {
        if (lado === 'p2') {
            return {
                externa: '255, 23, 68',     // #ff1744
                secundaria: '183, 28, 28',  // #b71c1c
                media: '255, 92, 82',
                nucleo: '255, 138, 128',    // #ff8a80
                hex: '#ff1744'
            };
        }
        return {
            externa: '0, 212, 255',         // #00d4ff
            secundaria: '0, 102, 255',      // #0066ff
            media: '92, 232, 255',
            nucleo: '224, 247, 255',        // #e0f7ff
            hex: '#00d4ff'
        };
    }

    /**
     * Atualiza a faixa contínua (polygon ribbon) do corpo no salto/queda/arremesso.
     * Mantém histórico suavizado de até 14 frames e some suavemente em ~220ms–280ms.
     * Marca quebra de continuidade quando reativa após toque no chão ou teleporte.
     */
    function atualizarFaixaCorpo(lado, x, y, ativo, largBase) {
        const chave = lado === 'p2' ? 'p2' : 'p1';
        const lista = faixasCorpo[chave];

        if (ativo) {
            const ult = lista.length ? lista[lista.length - 1] : null;
            const salto = ult ? Math.hypot(x - ult.x, y - ult.y) : 0;
            const quebra = !faixaCorpoAtiva[chave] || !ult || salto > 220;
            const sx = quebra ? x : lerp(ult.x, x, 0.72);
            const sy = quebra ? y : lerp(ult.y, y, 0.72);
            lista.push({
                x: sx,
                y: sy,
                larg: Number(largBase) || 24,
                vida: 1,
                dec: 0.068, // ~15 ticks (~250ms a 60 Hz)
                quebra
            });
            faixaCorpoAtiva[chave] = true;
            while (lista.length > MAX_NOS_FAIXA_CORPO) {
                lista.shift();
            }
        } else {
            faixaCorpoAtiva[chave] = false;
        }
    }

    /**
     * Atualiza a faixa contínua da espada (blade ribbon) rastreando ponta e base nos últimos 6–8 frames.
     * Suporta dissipação lenta ao aterrissar no final da partida e protege contra saltos entre golpes.
     */
    function atualizarFaixaEspada(lado, bx, by, tx, ty, ativo, dissiparLento) {
        const chave = lado === 'p2' ? 'p2' : 'p1';
        const lista = faixasEspada[chave];

        if (ativo) {
            const ult = lista.length ? lista[lista.length - 1] : null;
            const salto = ult ? Math.hypot(tx - ult.tx, ty - ult.ty) : 0;
            const quebra = !faixaEspadaAtiva[chave] || !ult || salto > 360;
            lista.push({
                bx,
                by,
                tx,
                ty,
                vida: 1,
                dec: dissiparLento ? 0.032 : 0.125,
                quebra
            });
            faixaEspadaAtiva[chave] = true;
            while (lista.length > MAX_NOS_FAIXA_ESPADA) {
                lista.shift();
            }
        } else {
            faixaEspadaAtiva[chave] = false;
            if (dissiparLento && lista.length) {
                for (let i = 0; i < lista.length; i++) {
                    lista[i].dec = Math.min(lista[i].dec, 0.034);
                }
            }
        }
    }

    /**
     * Gera 4 faixas horizontais afiladas saindo atrás das costas e da espada durante o Dash Rasteiro.
     */
    function emitirFaixasDash(x, y, dir, lado) {
        const pal = corPorLado(lado);
        const dirNorm = dir < 0 ? -1 : 1;
        const angBase = dirNorm === 1 ? Math.PI : 0;
        const offsetsY = [-34, -14, 6, 22];

        for (let i = 0; i < offsetsY.length; i++) {
            if (rastros.length >= MAX_RASTROS) rastros.shift();
            rastros.push({
                x: x - dirNorm * aleatorio(8, 22),
                y: y + offsetsY[i] + aleatorio(-4, 4),
                ang: angBase + aleatorio(-0.08, 0.08),
                comp: aleatorio(125, 220),
                larg: aleatorio(4.2, 8.2),
                vx: -dirNorm * aleatorio(3.0, 6.2),
                vy: aleatorio(-0.3, 0.3),
                vida: 1,
                dec: 0.085,
                externa: pal.externa,
                secundaria: pal.secundaria,
                media: pal.media,
                nucleo: pal.nucleo
            });
        }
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
        const qtd = 2;
        for (let i = 0; i < qtd; i++) {
            if (rastros.length >= MAX_RASTROS) rastros.shift();
            rastros.push({
                x: x + aleatorio(-10, 10),
                y: y + aleatorio(-22, 18),
                ang: ang + aleatorio(-0.14, 0.14),
                comp: aleatorio(52, 92) * (opts.escala || 1),
                larg: aleatorio(3.4, 7.0),
                vx: (vx || 0) * -0.06,
                vy: (vy || 0) * -0.06,
                vida: 1,
                dec: 0.095,
                externa: pal.externa,
                secundaria: pal.secundaria,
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
            raio: gigante ? 275 : (forte ? 140 : 102),
            esp: gigante ? 42 : (forte ? 22 : 14),
            vida: 1,
            dec: gigante ? 0.028 : (forte ? 0.065 : 0.095),
            gigante,
            forte,
            externa: pal.externa,
            secundaria: pal.secundaria,
            media: pal.media,
            nucleo: pal.nucleo
        });

        const qtdFaiscas = gigante ? 20 : (forte ? 10 : 5);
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
                comp: aleatorio(12, gigante ? 40 : 20),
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
        emitirArcoCorte(x, y - 18, dir, -0.18, {
            lado: lado || 'p1',
            forte: true,
            gigante: true
        });
    }

    /**
     * Explosão radial 360° de alta densidade no impacto -999 (sem esfera azul):
     * - 85 raios/estilhaços 360° longos e afiados (~350ms-550ms)
     * - 52 partículas de brilho/fagulhas flutuantes desacelerando (drag ~0.93)
     * - Arco gigante em foice + faíscas direcionais
     */
    function dispararExplosaoFinal(x, y, dir, lado) {
        const pal = corPorLado(lado || 'p1');
        emitirArcoFoice(x, y, dir, lado || 'p1');

        // 85 raios/estilhaços 360° (faixa 70–100) cobrindo toda a arena
        const totalRaios = 85;
        for (let i = 0; i < totalRaios; i++) {
            if (raios.length >= MAX_RAIOS) raios.shift();
            const ang = (i / totalRaios) * TAU + aleatorio(-0.04, 0.04);
            const altVel = aleatorio(14, 38);
            raios.push({
                x,
                y,
                ang,
                dist: aleatorio(12, 48),
                vel: altVel,
                comp: aleatorio(110, 320),
                larg: aleatorio(2.2, 6.8),
                vida: 1,
                dec: aleatorio(0.030, 0.048), // ~350ms a ~550ms a 60 Hz
                cor: i % 3 === 0 ? '255, 255, 255' : pal.externa,
                halo: pal.secundaria
            });
        }

        // 52 fagulhas flutuantes (faixa 40–60) que desaceleram e piscam suavemente no ar
        const totalFagulhas = 52;
        for (let i = 0; i < totalFagulhas; i++) {
            if (fagulhasFlutuantes.length >= MAX_FAGULHAS) fagulhasFlutuantes.shift();
            const ang = aleatorio(0, TAU);
            const vel = aleatorio(5.5, 24);
            fagulhasFlutuantes.push({
                x: x + aleatorio(-14, 14),
                y: y + aleatorio(-14, 14),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - aleatorio(0.5, 3.0),
                tam: aleatorio(2.2, 5.4),
                fase: aleatorio(0, TAU),
                vida: 1,
                dec: aleatorio(0.015, 0.026),
                cor: i % 2 === 0 ? pal.nucleo : pal.externa
            });
        }

        // Faíscas cinéticas complementares
        for (let i = 0; i < 32; i++) {
            if (faiscas.length >= MAX_FAISCAS) faiscas.shift();
            const ang = aleatorio(0, TAU);
            const vel = aleatorio(8, 28);
            faiscas.push({
                x,
                y,
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2.5,
                g: 0.30,
                comp: aleatorio(16, 44),
                esp: aleatorio(2.0, 4.2),
                vida: 1,
                dec: aleatorio(0.028, 0.052),
                cor: pal.externa,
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

    function emitirConeVelocidade(x, y, dir, lado) {
        emitirFaixasDash(x, y, dir, lado);
    }

    function emitirRastroSaltoContinuo(x0, y0, x1, y1, lado) {
        const pal = corPorLado(lado);
        if (fitasSalto.length >= 28) fitasSalto.shift();
        fitasSalto.push({
            x0,
            y0,
            x1,
            y1,
            larg: 12,
            vida: 1,
            dec: 0.068, // ~250ms em 60 Hz
            externa: pal.externa,
            secundaria: pal.secundaria,
            media: pal.media,
            nucleo: pal.nucleo
        });
    }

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
            dec: 0.10,
            corExt: pal.externa
        });
    }

    /**
     * 10 a 16 pedrinhas/fragmentos escuros de pedra e terra saltando e quicando levemente no chão.
     */
    function emitirDetritos(x, y, dir, qtd) {
        const total = limitar(Math.round(qtd || 14), 10, 16);
        const dirNorm = dir < 0 ? -1 : 1;
        for (let i = 0; i < total; i++) {
            if (detritos.length >= 56) detritos.shift();
            const ang = (dirNorm === 1 ? -0.45 : Math.PI + 0.45) + aleatorio(-0.95, 0.95);
            const vel = aleatorio(6.5, 19);
            detritos.push({
                x: x + aleatorio(-22, 22),
                y: y + aleatorio(-16, 16),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - aleatorio(3.5, 9.5),
                g: 0.52,
                tam: aleatorio(4, 10),
                ang: aleatorio(0, TAU),
                spin: aleatorio(-0.24, 0.24),
                quiques: 0,
                vida: 1,
                dec: aleatorio(0.012, 0.022)
            });
        }
    }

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

        for (const chave of ['p1', 'p2']) {
            const fc = faixasCorpo[chave];
            for (let i = fc.length - 1; i >= 0; i--) {
                fc[i].vida -= fc[i].dec * dt;
                if (fc[i].vida <= 0) fc.splice(i, 1);
            }
            const fe = faixasEspada[chave];
            for (let i = fe.length - 1; i >= 0; i--) {
                fe[i].vida -= fe[i].dec * dt;
                if (fe[i].vida <= 0) fe.splice(i, 1);
            }
        }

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

        for (let i = fagulhasFlutuantes.length - 1; i >= 0; i--) {
            const f = fagulhasFlutuantes[i];
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vx *= 0.93;
            f.vy = f.vy * 0.93 + 0.03 * dt;
            f.fase += 0.24 * dt;
            f.vida -= f.dec * dt;
            if (f.vida <= 0) fagulhasFlutuantes.splice(i, 1);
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
            if (d.y >= Y_CHAO_ARENA && d.vy > 0) {
                d.y = Y_CHAO_ARENA;
                if (d.quiques < 2 && d.vy > 2.2) {
                    d.vy = -d.vy * 0.34;
                    d.vx *= 0.72;
                    d.spin *= 0.65;
                    d.quiques++;
                } else {
                    d.vy = 0;
                    d.vx *= 0.78;
                    d.spin = 0;
                }
            }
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

    /**
     * Desenha uma faixa poligonal contínua (polygon ribbon) com largura e opacidade
     * progressivas até 0 na cauda, dividindo sub-segmentos quando há quebra de continuidade.
     */
    function desenharRibbonCorpo(c, lista, pal) {
        if (!lista || lista.length < 2) return;
        const n = lista.length;

        c.save();
        c.globalCompositeOperation = 'lighter';

        let segInicio = 0;
        while (segInicio < n - 1) {
            let segFim = segInicio + 1;
            while (segFim < n && !lista[segFim].quebra) {
                segFim++;
            }
            const segLen = segFim - segInicio;
            if (segLen >= 2) {
                const esq = [];
                const dir = [];
                const esqMed = [];
                const dirMed = [];
                const esqNuc = [];
                const dirNuc = [];
                const progs = [];

                for (let j = 0; j < segLen; j++) {
                    const idx = segInicio + j;
                    const pt = lista[idx];
                    const tCauda = j / Math.max(1, segLen - 1); // 0 = cauda, 1 = lutador
                    const prog = tCauda * limitar(pt.vida, 0, 1);
                    const meiaLarg = pt.larg * 0.5 * prog; // afina até 0px na cauda
                    const pA = j > 0 ? lista[idx - 1] : pt;
                    const pB = j < segLen - 1 ? lista[idx + 1] : pt;
                    const dx = pB.x - pA.x;
                    const dy = pB.y - pA.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const nx = -dy / dist;
                    const ny = dx / dist;

                    progs.push(prog);
                    esq.push({ x: pt.x - nx * meiaLarg, y: pt.y - ny * meiaLarg });
                    dir.push({ x: pt.x + nx * meiaLarg, y: pt.y + ny * meiaLarg });
                    esqMed.push({ x: pt.x - nx * meiaLarg * 0.68, y: pt.y - ny * meiaLarg * 0.68 });
                    dirMed.push({ x: pt.x + nx * meiaLarg * 0.68, y: pt.y + ny * meiaLarg * 0.68 });
                    esqNuc.push({ x: pt.x - nx * meiaLarg * 0.34, y: pt.y - ny * meiaLarg * 0.34 });
                    dirNuc.push({ x: pt.x + nx * meiaLarg * 0.34, y: pt.y + ny * meiaLarg * 0.34 });
                }

                for (let j = 1; j < segLen; j++) {
                    const alfa = (progs[j - 1] + progs[j]) * 0.5;
                    if (alfa <= 0.015) continue;

                    // Glow externo (azul #0066ff para J1 / carmesim #b71c1c para P2)
                    c.globalAlpha = alfa * 0.42;
                    c.fillStyle = 'rgba(' + pal.secundaria + ', 0.92)';
                    c.beginPath();
                    c.moveTo(esq[j - 1].x, esq[j - 1].y);
                    c.lineTo(esq[j].x, esq[j].y);
                    c.lineTo(dir[j].x, dir[j].y);
                    c.lineTo(dir[j - 1].x, dir[j - 1].y);
                    c.closePath();
                    c.fill();

                    // Faixa principal vibrante (#00d4ff J1 / #ff1744 P2)
                    c.globalAlpha = alfa * 0.70;
                    c.fillStyle = 'rgba(' + pal.externa + ', 0.96)';
                    c.beginPath();
                    c.moveTo(esqMed[j - 1].x, esqMed[j - 1].y);
                    c.lineTo(esqMed[j].x, esqMed[j].y);
                    c.lineTo(dirMed[j].x, dirMed[j].y);
                    c.lineTo(dirMed[j - 1].x, dirMed[j - 1].y);
                    c.closePath();
                    c.fill();

                    // Núcleo luminoso claro (#e0f7ff J1 / #ff8a80 P2)
                    c.globalAlpha = alfa * 0.90;
                    c.fillStyle = 'rgba(' + pal.nucleo + ', 0.98)';
                    c.beginPath();
                    c.moveTo(esqNuc[j - 1].x, esqNuc[j - 1].y);
                    c.lineTo(esqNuc[j].x, esqNuc[j].y);
                    c.lineTo(dirNuc[j].x, dirNuc[j].y);
                    c.lineTo(dirNuc[j - 1].x, dirNuc[j - 1].y);
                    c.closePath();
                    c.fill();
                }
            }
            segInicio = segFim;
        }

        c.restore();
    }

    /**
     * Desenha a faixa poligonal contínua da espada (Blade Ribbon) afinando suavemente até 0px na cauda.
     * Pula quads com quebra de continuidade entre golpes distintos.
     */
    function desenharRibbonEspada(c, lista, pal) {
        if (!lista || lista.length < 2) return;
        const n = lista.length;

        c.save();
        c.globalCompositeOperation = 'lighter';

        let segInicio = 0;
        while (segInicio < n - 1) {
            let segFim = segInicio + 1;
            while (segFim < n && !lista[segFim].quebra) {
                segFim++;
            }
            const segLen = segFim - segInicio;
            if (segLen >= 2) {
                for (let j = 1; j < segLen; j++) {
                    const p0 = lista[segInicio + j - 1];
                    const p1 = lista[segInicio + j];
                    const t0 = ((j - 1) / Math.max(1, segLen - 1)) * limitar(p0.vida, 0, 1);
                    const t1 = (j / Math.max(1, segLen - 1)) * limitar(p1.vida, 0, 1);
                    const alfa = (t0 + t1) * 0.5;
                    if (alfa <= 0.02) continue;

                    // A base da lâmina se aproxima da ponta na cauda para afinar suavemente até 0px
                    const b0x = lerp(p0.tx, p0.bx, t0);
                    const b0y = lerp(p0.ty, p0.by, t0);
                    const b1x = lerp(p1.tx, p1.bx, t1);
                    const b1y = lerp(p1.ty, p1.by, t1);

                    // Halo externo
                    c.globalAlpha = alfa * 0.42;
                    c.fillStyle = 'rgba(' + pal.secundaria + ', 0.92)';
                    c.beginPath();
                    c.moveTo(b0x, b0y);
                    c.lineTo(p0.tx, p0.ty);
                    c.lineTo(p1.tx, p1.ty);
                    c.lineTo(b1x, b1y);
                    c.closePath();
                    c.fill();

                    // Faixa principal vibrante
                    const m0x = lerp(b0x, p0.tx, 0.25);
                    const m0y = lerp(b0y, p0.ty, 0.25);
                    const m1x = lerp(b1x, p1.tx, 0.25);
                    const m1y = lerp(b1y, p1.ty, 0.25);
                    c.globalAlpha = alfa * 0.68;
                    c.fillStyle = 'rgba(' + pal.externa + ', 0.96)';
                    c.beginPath();
                    c.moveTo(m0x, m0y);
                    c.lineTo(p0.tx, p0.ty);
                    c.lineTo(p1.tx, p1.ty);
                    c.lineTo(m1x, m1y);
                    c.closePath();
                    c.fill();

                    // Núcleo branco/claro na metade externa da lâmina
                    const n0x = lerp(b0x, p0.tx, 0.62);
                    const n0y = lerp(b0y, p0.ty, 0.62);
                    const n1x = lerp(b1x, p1.tx, 0.62);
                    const n1y = lerp(b1y, p1.ty, 0.62);
                    c.globalAlpha = alfa * 0.88;
                    c.fillStyle = 'rgba(' + pal.nucleo + ', 0.98)';
                    c.beginPath();
                    c.moveTo(n0x, n0y);
                    c.lineTo(p0.tx, p0.ty);
                    c.lineTo(p1.tx, p1.ty);
                    c.lineTo(n1x, n1y);
                    c.closePath();
                    c.fill();
                }
            }
            segInicio = segFim;
        }
        c.restore();
    }

    /**
     * Desenha apenas as camadas traseiras (faixas de salto/corpo, fitas de salto e linhas de dash)
     * para ficarem atrás das silhuetas dos lutadores.
     */
    function desenharCamadaFundo(c) {
        // 0A. Faixas contínuas do corpo (salto/queda/arremesso) para J1 e P2
        desenharRibbonCorpo(c, faixasCorpo.p1, corPorLado('p1'));
        desenharRibbonCorpo(c, faixasCorpo.p2, corPorLado('p2'));

        // 1. Fitas diagonais complementares de salto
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
                const wCauda = 0.8 * k;

                c.globalAlpha = k * 0.58;
                c.fillStyle = 'rgba(' + f.externa + ', 0.92)';
                c.beginPath();
                c.moveTo(f.x0 - nx * wCauda, f.y0 - ny * wCauda);
                c.lineTo(f.x1 - nx * wBase, f.y1 - ny * wBase);
                c.lineTo(f.x1 + nx * wBase, f.y1 + ny * wBase);
                c.lineTo(f.x0 + nx * wCauda, f.y0 + ny * wCauda);
                c.closePath();
                c.fill();

                c.globalAlpha = k * 0.86;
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

        // 3. Faixas horizontais afiladas do Dash Rasteiro
        if (rastros.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < rastros.length; i++) {
                const r = rastros[i];
                const k = limitar(r.vida, 0, 1);
                c.save();
                c.translate(r.x, r.y);
                c.rotate(r.ang);

                c.globalAlpha = k * 0.45;
                c.fillStyle = 'rgba(' + (r.secundaria || r.externa) + ', 0.9)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.75 * k);
                c.lineTo(r.comp * (1.22 - k * 0.18), 0);
                c.lineTo(0, r.larg * 0.75 * k);
                c.closePath();
                c.fill();

                c.globalAlpha = k * 0.72;
                c.fillStyle = 'rgba(' + r.externa + ', 0.95)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.48 * k);
                c.lineTo(r.comp * (1.14 - k * 0.15), 0);
                c.lineTo(0, r.larg * 0.48 * k);
                c.closePath();
                c.fill();

                c.globalAlpha = k * 0.94;
                c.fillStyle = 'rgba(' + r.nucleo + ', 0.98)';
                c.beginPath();
                c.moveTo(0, -r.larg * 0.2 * k);
                c.lineTo(r.comp * 0.72, 0);
                c.lineTo(0, r.larg * 0.2 * k);
                c.closePath();
                c.fill();
                c.restore();
            }
            c.restore();
        }
    }

    function desenharFundoMundo(c) {
        if (!c) return;
        desenharCamadaFundo(c);
        fundoDesenhadoNoFrame = true;
    }

    function desenharMundo(c) {
        if (!c) return;

        if (!fundoDesenhadoNoFrame) {
            desenharCamadaFundo(c);
        }
        fundoDesenhadoNoFrame = false;

        // 0B. Faixas contínuas da espada (blade ribbons) sobre os personagens
        desenharRibbonEspada(c, faixasEspada.p1, corPorLado('p1'));
        desenharRibbonEspada(c, faixasEspada.p2, corPorLado('p2'));

        // 2. Ondas de choque claras (bloqueio e modo sem sangue 16+)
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

        // 4. Arco gigante em foice exclusivo do Golpe Finalizador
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

                c.globalAlpha = k * 0.55;
                c.fillStyle = 'rgba(' + (a.secundaria || a.externa) + ', 0.9)';
                c.beginPath();
                c.arc(0, 0, raioExterno + a.esp * 0.5, start, end, false);
                c.arc(raioExterno * 0.14, 0, Math.max(8, raioInterno * 0.85), end, start, true);
                c.closePath();
                c.fill();

                c.globalAlpha = k * (a.gigante ? 0.9 : 0.75);
                c.fillStyle = 'rgba(' + a.externa + ', 0.95)';
                c.beginPath();
                c.arc(0, 0, raioExterno + a.esp * 0.28, start, end, false);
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

        // 5. 85 Raios/Estilhaços radiais 360° do Golpe Finalizador (-999)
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

                c.globalAlpha = k * 0.74;
                c.strokeStyle = 'rgba(' + r.halo + ', 0.9)';
                c.lineWidth = r.larg * 1.9 * k;
                c.lineCap = 'round';
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();

                c.globalAlpha = k;
                c.strokeStyle = 'rgba(' + r.cor + ', 1)';
                c.lineWidth = Math.max(1.4, r.larg * 0.72 * k);
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();
            }
            c.restore();
        }

        // 5B. Fagulhas flutuantes piscantes do Golpe Finalizador (drag ~0.93)
        if (fagulhasFlutuantes.length) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < fagulhasFlutuantes.length; i++) {
                const f = fagulhasFlutuantes[i];
                const k = limitar(f.vida, 0, 1);
                const pisca = 0.55 + 0.45 * Math.sin(f.fase);
                c.globalAlpha = k * pisca;
                c.fillStyle = 'rgba(' + f.cor + ', 0.95)';
                c.beginPath();
                c.arc(f.x, f.y, f.tam * (0.5 + 0.5 * k), 0, TAU);
                c.fill();

                c.globalAlpha = k * pisca * 0.95;
                c.fillStyle = '#ffffff';
                c.beginPath();
                c.arc(f.x, f.y, f.tam * 0.35, 0, TAU);
                c.fill();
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

        // 8. Pedras e detritos quicantes no Golpe Finalizador
        if (detritos.length) {
            c.save();
            for (let i = 0; i < detritos.length; i++) {
                const d = detritos[i];
                const k = limitar(d.vida, 0, 1);
                c.save();
                c.translate(d.x, d.y);
                c.rotate(d.ang);
                c.globalAlpha = k * 0.92;
                c.fillStyle = i % 2 === 0 ? '#4e473f' : '#7b7164';
                c.strokeStyle = 'rgba(0,0,0,0.5)';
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

        // 9. Números flutuantes (-8, -14, -16, -999) e BLOQUEOU!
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

    /**
     * Explosão radial de fagulhas e raios dourados caindo suavemente com gravidade leve no topo do banner VITÓRIA!
     */
    function desenharVitoriaBurst(c, cx, cy, tempoTick, venceu) {
        if (!c || !venceu) return;
        const t = tempoTick || 0;
        const p = limitar(t / 22, 0, 1);

        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(cx, cy - 30);

        if (estrelasVitoria.length < 64) {
            for (let s = estrelasVitoria.length; s < 64; s++) {
                const ang = (s / 64) * TAU + aleatorio(-0.08, 0.08);
                estrelasVitoria.push({
                    ang,
                    vx: Math.cos(ang) * aleatorio(2.2, 6.2),
                    vy: Math.sin(ang) * aleatorio(1.4, 4.4) - 1.2,
                    x: 0,
                    y: 0,
                    tam: aleatorio(2.0, 5.0),
                    comp: aleatorio(16, 40),
                    fase: aleatorio(0, TAU),
                    vida: aleatorio(0.3, 1)
                });
            }
        }

        const avancarPasso60Hz = t !== ultimoTempoVitoria;
        ultimoTempoVitoria = t;

        for (let i = 0; i < estrelasVitoria.length; i++) {
            const e = estrelasVitoria[i];
            if (avancarPasso60Hz) {
                e.x += e.vx * 0.78;
                e.y += e.vy * 0.78;
                e.vy += 0.045; // gravidade leve na queda dourada travada a 60Hz
                e.vx *= 0.988;
                e.vida -= 0.011;
                if (e.vida <= 0 || e.y > 260) {
                    e.x = aleatorio(-120, 120);
                    e.y = aleatorio(-22, 14);
                    e.vx = Math.cos(e.ang) * aleatorio(2.4, 6.4);
                    e.vy = Math.sin(e.ang) * aleatorio(1.4, 4.2) - 1.4;
                    e.vida = 1;
                }
            }

            const fade = limitar(e.vida, 0, 1) * (0.68 + 0.32 * Math.sin(t * 0.16 + e.fase));
            c.globalAlpha = limitar(fade * p, 0, 1);

            const dx = e.vx * 2.4;
            const dy = e.vy * 2.4;
            c.strokeStyle = i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#ffe885' : '#ffb830');
            c.lineWidth = e.tam * 0.72;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(e.x - dx, e.y - dy);
            c.lineTo(e.x, e.y);
            c.stroke();

            c.fillStyle = '#fff9d6';
            c.beginPath();
            c.arc(e.x, e.y, e.tam * 0.52, 0, TAU);
            c.fill();
        }

        c.restore();
    }

    function limpar() {
        faixasCorpo.p1.length = 0;
        faixasCorpo.p2.length = 0;
        faixasEspada.p1.length = 0;
        faixasEspada.p2.length = 0;
        faixaCorpoAtiva.p1 = false;
        faixaCorpoAtiva.p2 = false;
        faixaEspadaAtiva.p1 = false;
        faixaEspadaAtiva.p2 = false;
        fundoDesenhadoNoFrame = false;
        ultimoTempoVitoria = -1;
        rastros.length = 0;
        arcos.length = 0;
        raios.length = 0;
        faiscas.length = 0;
        fagulhasFlutuantes.length = 0;
        popups.length = 0;
        fitasSalto.length = 0;
        choquesEstelares.length = 0;
        detritos.length = 0;
        ondasChoque.length = 0;
        estrelasVitoria.length = 0;
        resetarCombo();
    }

    function obterContagens() {
        return {
            raios: raios.length,
            fagulhas: fagulhasFlutuantes.length,
            faiscas: faiscas.length,
            detritos: detritos.length,
            faixaCorpoP1: faixasCorpo.p1.length,
            faixaCorpoP2: faixasCorpo.p2.length,
            faixaEspadaP1: faixasEspada.p1.length,
            faixaEspadaP2: faixasEspada.p2.length,
            rastros: rastros.length
        };
    }

    const api = {
        corPorLado,
        atualizarFaixaCorpo,
        atualizarFaixaEspada,
        emitirFaixasDash,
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
        obterContagens,
        atualizar,
        desenharFundoMundo,
        desenharMundo,
        desenharVitoriaBurst,
        limpar
    };

    global.PvpVfxArena = api;
})(typeof window !== 'undefined' ? window : globalThis);
