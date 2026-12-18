/* =====================================================================
   PvP Livre — Motor Isolado de Efeitos Visuais (DOM + Aceleração GPU)
   Fiel ao vídeo de apoio; expõe window.PvpEfeitos sem alterar mecânicas.
   ===================================================================== */
(function (global) {
    'use strict';

    const V_WIDTH = 1920;
    const V_HEIGHT = 1080;
    const MAX_NOS_TEMP = 96;
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const estado = {
        iniciado: false,
        container: null,
        canvas: null,
        camada: null,
        larguraCamada: 1920,
        alturaCamada: 1080,
        nosTemporarios: [],
        hitstopInicio: 0,
        hitstopCongelaMs: 0,
        hitstopRecuperaMs: 0,
        hitstopEscalaMin: 0.08,
        shakeTimer: null,
        resizeTimer: null,
        camCache: ''
    };

    function prefereMovimentoReduzido() {
        return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function limitar(valor, min, max) {
        return valor < min ? min : (valor > max ? max : valor);
    }

    function aleatorio(min, max) {
        return min + Math.random() * (max - min);
    }

    function paraPctX(x) {
        return ((x / V_WIDTH) * 100).toFixed(3) + '%';
    }

    function paraPctY(y) {
        return ((y / V_HEIGHT) * 100).toFixed(3) + '%';
    }

    function paraPxX(x) {
        return (x / V_WIDTH) * estado.larguraCamada;
    }

    function paraPxY(y) {
        return (y / V_HEIGHT) * estado.alturaCamada;
    }

    function criarSvgEl(tag, attrs) {
        const el = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            for (const chave of Object.keys(attrs)) {
                el.setAttribute(chave, attrs[chave]);
            }
        }
        return el;
    }

    function criarRastroSvg(forte) {
        const svg = criarSvgEl('svg', {
            viewBox: '0 0 220 220',
            class: 'fx-rastro-svg'
        });

        const corHalo = forte ? 'rgba(255, 200, 72, 0.52)' : 'rgba(0, 212, 255, 0.55)';
        const corLamina = forte ? 'rgba(255, 232, 138, 0.94)' : 'rgba(92, 238, 255, 0.95)';
        const corNucleo = '#ffffff';

        svg.appendChild(criarSvgEl('path', {
            d: 'M 42 22 C 138 14, 198 76, 178 172 C 166 96, 118 46, 42 22 Z',
            fill: corHalo
        }));

        svg.appendChild(criarSvgEl('path', {
            d: 'M 48 26 C 134 22, 188 82, 170 164 C 158 96, 114 52, 48 26 Z',
            fill: corLamina
        }));

        svg.appendChild(criarSvgEl('path', {
            d: 'M 64 34 C 134 36, 176 86, 162 150 C 150 94, 114 56, 64 34 Z',
            fill: corNucleo,
            opacity: '0.96'
        }));

        return svg;
    }

    function atualizarDimensoes() {
        if (!estado.camada) return;
        const w = estado.camada.clientWidth || (estado.container && estado.container.clientWidth) || global.innerWidth || V_WIDTH;
        const h = estado.camada.clientHeight || (estado.container && estado.container.clientHeight) || global.innerHeight || V_HEIGHT;
        if (w > 0) estado.larguraCamada = w;
        if (h > 0) estado.alturaCamada = h;
    }

    function removerNo(el) {
        if (!el) return;
        const idx = estado.nosTemporarios.indexOf(el);
        if (idx !== -1) estado.nosTemporarios.splice(idx, 1);
        if (el.parentNode) el.parentNode.removeChild(el);
    }

    function registrarNoTemporario(el, fallbackMs) {
        if (!estado.camada || !el) return;
        while (estado.nosTemporarios.length >= MAX_NOS_TEMP) {
            const antigo = estado.nosTemporarios.shift();
            if (antigo && antigo.parentNode) antigo.parentNode.removeChild(antigo);
        }
        estado.nosTemporarios.push(el);
        estado.camada.appendChild(el);

        let removido = false;
        const encerrar = () => {
            if (removido) return;
            removido = true;
            removerNo(el);
        };

        el.addEventListener('animationend', encerrar, { once: true });
        global.setTimeout(encerrar, fallbackMs || 1050);
    }

    function iniciar() {
        if (estado.iniciado && estado.camada && estado.camada.parentNode) {
            atualizarDimensoes();
            return true;
        }
        const container = document.getElementById('game-container');
        if (!container) return false;

        estado.container = container;
        estado.canvas = document.getElementById('gameCanvas');

        let camada = document.getElementById('efeitos-camada');
        if (!camada) {
            camada = document.createElement('div');
            camada.id = 'efeitos-camada';
            camada.setAttribute('aria-hidden', 'true');
            container.appendChild(camada);
        }
        estado.camada = camada;

        if (!estado.iniciado) {
            const agendarMedida = () => {
                global.clearTimeout(estado.resizeTimer);
                estado.resizeTimer = global.setTimeout(atualizarDimensoes, 60);
            };
            global.addEventListener('resize', agendarMedida);
            global.addEventListener('orientationchange', agendarMedida);
        }

        estado.iniciado = true;
        atualizarDimensoes();
        return true;
    }

    function assegurarPronto() {
        return estado.iniciado && estado.camada ? true : iniciar();
    }

    function rastroEspada(entidade, opcoes) {
        if (!assegurarPronto() || !entidade) return;
        const cfg = opcoes || {};
        const dir = entidade.direcao < 0 ? -1 : 1;
        const forte = !!cfg.forte;
        const cx = entidade.x + entidade.width * 0.5 + dir * (forte ? 46 : 36);
        const cy = entidade.y + entidade.height * (forte ? 0.34 : 0.42);

        const arco = document.createElement('div');
        arco.className = 'fx-rastro-espada ' + (forte ? 'fx-rastro-forte' : 'fx-rastro-normal');
        arco.style.setProperty('--fx-x', paraPctX(cx));
        arco.style.setProperty('--fx-y', paraPctY(cy));
        arco.style.setProperty('--fx-dir', String(dir));
        arco.appendChild(criarRastroSvg(forte));
        registrarNoTemporario(arco, forte ? 620 : 500);
    }

    function propulsaoDash(entidade, tipo) {
        if (!assegurarPronto() || !entidade) return;
        const modo = tipo === 'pulo' ? 'pulo' : 'dash';
        const dir = entidade.direcao < 0 ? -1 : 1;
        const centroX = entidade.x + entidade.width * 0.5;
        const baseY = modo === 'pulo' ? entidade.y + entidade.height * 0.95 : entidade.y + entidade.height * 0.55;
        const origemX = modo === 'pulo' ? centroX : centroX - dir * 24;

        const cone = document.createElement('div');
        cone.className = 'fx-dash-cone ' + (modo === 'pulo' ? 'fx-dash-pulo' : 'fx-dash-horizontal');
        cone.style.setProperty('--fx-x', paraPctX(origemX));
        cone.style.setProperty('--fx-y', paraPctY(baseY));
        if (modo !== 'pulo') {
            cone.style.setProperty('--fx-dir', String(dir));
        }
        registrarNoTemporario(cone, modo === 'pulo' ? 560 : 520);

        if (modo === 'pulo') {
            const anel = document.createElement('div');
            anel.className = 'fx-dash-anel';
            anel.style.setProperty('--fx-x', paraPctX(origemX));
            anel.style.setProperty('--fx-y', paraPctY(baseY));
            registrarNoTemporario(anel, 560);
        }

        const totalParticulas = 11;
        for (let i = 0; i < totalParticulas; i++) {
            const p = document.createElement('div');
            p.className = 'fx-dash-particula';
            const angBase = modo === 'pulo' ? 90 : (dir === 1 ? 180 : 0);
            const angulo = angBase + aleatorio(-42, 42);
            const deslocX = origemX + aleatorio(-12, 12);
            const deslocY = baseY + aleatorio(-16, 16);
            const dist = Math.round(aleatorio(55, 135));
            const dur = aleatorio(0.36, 0.54).toFixed(2) + 's';

            p.style.setProperty('--fx-x', paraPctX(deslocX));
            p.style.setProperty('--fx-y', paraPctY(deslocY));
            p.style.setProperty('--rot', angulo.toFixed(1) + 'deg');
            p.style.setProperty('--dist', dist + 'px');
            p.style.setProperty('--dur', dur);
            registrarNoTemporario(p, 620);
        }
    }

    function danoRecebido(x, y, opcoes) {
        if (!assegurarPronto()) return;
        const cfg = opcoes || {};
        const critico = !!cfg.critico;
        const dir = cfg.dir && cfg.dir < 0 ? -1 : 1;

        const pulso = document.createElement('div');
        pulso.className = 'fx-dano-pulso' + (critico ? ' fx-dano-critico' : '');
        pulso.style.setProperty('--fx-x', paraPctX(x));
        pulso.style.setProperty('--fx-y', paraPctY(y));
        registrarNoTemporario(pulso, 480);

        const qtd = critico ? 12 : 8;
        for (let i = 0; i < qtd; i++) {
            const f = document.createElement('div');
            f.className = 'fx-faisca ' + (critico ? 'fx-faisca-dourada' : 'fx-faisca-branca');
            const angBase = dir === 1 ? 0 : 180;
            const ang = angBase + aleatorio(-75, 75);
            const dist = Math.round(aleatorio(50, critico ? 150 : 95));

            f.style.setProperty('--fx-x', paraPctX(x));
            f.style.setProperty('--fx-y', paraPctY(y));
            f.style.setProperty('--ang', ang.toFixed(1) + 'deg');
            f.style.setProperty('--dist', dist + 'px');
            f.style.setProperty('--tam', aleatorio(0.75, 1.35).toFixed(2));
            f.style.setProperty('--dur', aleatorio(0.38, 0.56).toFixed(2) + 's');
            registrarNoTemporario(f, 640);
        }
    }

    function impactoFinal(x, y, opcoes) {
        if (!assegurarPronto()) return;
        const cfg = opcoes || {};
        const qtdFaiscas = limitar(Math.round(cfg.quantidade || 36), 30, 40);

        const clarao = document.createElement('div');
        clarao.className = 'fx-clarao-radial';
        clarao.style.setProperty('--fx-x', paraPctX(x));
        clarao.style.setProperty('--fx-y', paraPctY(y));
        registrarNoTemporario(clarao, 800);

        const onda1 = document.createElement('div');
        onda1.className = 'fx-onda-choque';
        onda1.style.setProperty('--fx-x', paraPctX(x));
        onda1.style.setProperty('--fx-y', paraPctY(y));
        registrarNoTemporario(onda1, 860);

        const onda2 = document.createElement('div');
        onda2.className = 'fx-onda-choque-interna';
        onda2.style.setProperty('--fx-x', paraPctX(x));
        onda2.style.setProperty('--fx-y', paraPctY(y));
        registrarNoTemporario(onda2, 780);

        for (let i = 0; i < qtdFaiscas; i++) {
            const faisca = document.createElement('div');
            const mod = i % 3;
            const classeCor = mod === 0 ? ' fx-faisca-dourada' : (mod === 1 ? ' fx-faisca-branca' : '');
            faisca.className = 'fx-faisca' + classeCor;

            const ang = (i / qtdFaiscas) * 360 + aleatorio(-9, 9);
            const dist = Math.round(aleatorio(170, 460));
            const tam = aleatorio(1.0, 2.35).toFixed(2);
            const dur = aleatorio(0.58, 0.92).toFixed(2) + 's';

            faisca.style.setProperty('--fx-x', paraPctX(x));
            faisca.style.setProperty('--fx-y', paraPctY(y));
            faisca.style.setProperty('--ang', ang.toFixed(1) + 'deg');
            faisca.style.setProperty('--dist', dist + 'px');
            faisca.style.setProperty('--tam', tam);
            faisca.style.setProperty('--dur', dur);
            registrarNoTemporario(faisca, 1000);
        }
    }

    function aplicarClasseShake(alvos, forte) {
        const classes = forte ? ['fx-shake-ativo', 'fx-shake-forte'] : ['fx-shake-ativo'];
        for (const alvo of alvos) {
            if (!alvo) continue;
            alvo.classList.remove('fx-shake-ativo', 'fx-shake-forte');
            void alvo.offsetWidth;
            alvo.classList.add(...classes);
        }
    }

    function removerClasseShake(alvos) {
        for (const alvo of alvos) {
            if (!alvo) continue;
            alvo.classList.remove('fx-shake-ativo', 'fx-shake-forte');
        }
    }

    function hitstopETremor(opcoes) {
        if (!assegurarPronto()) return;
        const cfg = opcoes || {};
        const reduzido = prefereMovimentoReduzido();

        if (!reduzido) {
            estado.hitstopInicio = performance.now();
            estado.hitstopCongelaMs = Number(cfg.congelamentoMs) || 160;
            estado.hitstopRecuperaMs = Number(cfg.recuperacaoMs) || 420;
            estado.hitstopEscalaMin = limitar(Number(cfg.escalaMinima) || 0.08, 0.05, 0.6);

            estado.camada.classList.remove('fx-hitstop-pulso');
            void estado.camada.offsetWidth;
            estado.camada.classList.add('fx-hitstop-pulso');
        }

        if (cfg.tremor === false || reduzido) return;

        const alvos = [estado.canvas, estado.camada];
        const atrasoShake = Math.min(estado.hitstopCongelaMs || 160, 180);
        const duracaoShakeMs = cfg.forte !== false ? 600 : 480;
        global.clearTimeout(estado.shakeTimer);

        estado.shakeTimer = global.setTimeout(() => {
            aplicarClasseShake(alvos, cfg.forte !== false);
            estado.shakeTimer = global.setTimeout(() => {
                removerClasseShake(alvos);
                if (estado.camada) estado.camada.classList.remove('fx-hitstop-pulso');
            }, duracaoShakeMs);
        }, atrasoShake);
    }

    function obterFatorTempo() {
        if (!estado.hitstopInicio) return 1;
        const decorrido = performance.now() - estado.hitstopInicio;
        const total = estado.hitstopCongelaMs + estado.hitstopRecuperaMs;
        if (decorrido >= total) {
            estado.hitstopInicio = 0;
            return 1;
        }
        if (decorrido <= estado.hitstopCongelaMs) {
            return estado.hitstopEscalaMin;
        }
        const progresso = (decorrido - estado.hitstopCongelaMs) / Math.max(1, estado.hitstopRecuperaMs);
        const suavizado = 1 - Math.pow(1 - progresso, 2);
        return estado.hitstopEscalaMin + (1 - estado.hitstopEscalaMin) * suavizado;
    }

    function limpar() {
        while (estado.nosTemporarios.length > 0) {
            const el = estado.nosTemporarios.pop();
            if (el && el.parentNode) el.parentNode.removeChild(el);
        }
        estado.hitstopInicio = 0;
        global.clearTimeout(estado.shakeTimer);
        removerClasseShake([estado.canvas, estado.camada]);
        if (estado.camada) {
            estado.camada.classList.remove('fx-hitstop-pulso');
            estado.camada.style.transform = '';
            estado.camada.style.transformOrigin = '';
            estado.camCache = '';
        }
    }

    function sincronizarCamera(tx, ty, zoom) {
        if (!estado.camada && !iniciar()) return;
        const z = Number.isFinite(zoom) ? zoom : 1;
        const x = Number.isFinite(tx) ? tx : 0;
        const y = Number.isFinite(ty) ? ty : 0;
        if (Math.abs(z - 1) < 0.0008 && Math.abs(x) < 0.2 && Math.abs(y) < 0.2) {
            if (estado.camCache !== '') {
                estado.camada.style.transformOrigin = '';
                estado.camada.style.transform = '';
                estado.camCache = '';
            }
            return;
        }
        const pxPct = (x / V_WIDTH) * 100;
        const pyPct = (y / V_HEIGHT) * 100;
        const valor = 'translate3d(' + pxPct.toFixed(3) + '%,' + pyPct.toFixed(3) + '%,0) scale(' + z.toFixed(4) + ')';
        if (valor !== estado.camCache) {
            if (estado.camCache === '') estado.camada.style.transformOrigin = '0 0';
            estado.camada.style.transform = valor;
            estado.camCache = valor;
        }
    }

    function golpeFinalCinematografico(x, y, opcoes) {
        if (!assegurarPronto()) return;
        const cfg = opcoes || {};
        impactoFinal(x, y, { quantidade: cfg.quantidade || 40 });

        if (!prefereMovimentoReduzido()) {
            const foco = document.createElement('div');
            foco.className = 'fx-foco-final';
            foco.style.setProperty('--fx-x', paraPctX(x));
            foco.style.setProperty('--fx-y', paraPctY(y));
            registrarNoTemporario(foco, 1550);
        }

        hitstopETremor({
            forte: true,
            congelamentoMs: cfg.congelamentoMs !== undefined ? cfg.congelamentoMs : 190,
            recuperacaoMs: cfg.recuperacaoMs !== undefined ? cfg.recuperacaoMs : 1350,
            escalaMinima: cfg.escalaMinima !== undefined ? cfg.escalaMinima : 0.025,
            tremor: cfg.tremor === true
        });
    }

    const api = {
        iniciar,
        atualizarDimensoes,
        sincronizarCamera,
        rastroEspada,
        propulsaoDash,
        danoRecebido,
        impactoFinal,
        golpeFinalCinematografico,
        hitstopETremor,
        obterFatorTempo,
        limpar
    };

    global.PvpEfeitos = api;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar, { once: true });
    } else {
        iniciar();
    }
})(window);
