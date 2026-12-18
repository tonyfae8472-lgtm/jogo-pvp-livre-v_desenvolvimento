/* =====================================================================
   PvP Livre — Gravador & Gerenciador de Replays Locais (100% no Cliente)
   Armazena em IndexedDB local (fallback em localStorage) sem nenhum upload
   automático. Envio para Tutorial do Suporte ocorre somente por ação manual
   e após confirmação explícita de consentimento.
   Expõe window.PvpReplays.
   ===================================================================== */
(function (global) {
    'use strict';

    const DB_NOME = 'pvp_livre_replays_v1';
    const DB_VERSAO = 1;
    const STORE_NOME = 'replays';
    const CHAVE_FALLBACK = 'pvp_livre_replays_fallback_v1';
    const MAX_REPLAYS_LOCAIS = 20;
    const MAX_REPLAYS_FALLBACK = 3;
    const MAX_FRAMES_MEMORIA = 6000;
    const TAXA_TICKS_PADRAO = 3; // 20 quadros/s a partir do loop de 60 Hz

    let dbPromise = null;
    let memoriaFallback = [];

    const gravacaoAtiva = {
        emAndamento: false,
        id: null,
        modo: 'bot',
        dificuldade: null,
        climaIdx: 0,
        taxaTicks: TAXA_TICKS_PADRAO,
        iniciadoEm: 0,
        ultimoTickCapturado: -999,
        jogadorInfo: { nome: 'Você', skin: 'guerreiro', espada: 'guerreiro', escudo: 'guerreiro' },
        oponenteInfo: { nome: 'Oponente', skin: 'cyber', espada: 'cyber', escudo: 'cyber' },
        frames: [],
        eventos: []
    };

    function temIndexedDb() {
        return typeof global.indexedDB !== 'undefined' && global.indexedDB !== null;
    }

    function abrirDb() {
        if (!temIndexedDb()) return Promise.resolve(null);
        if (dbPromise) return dbPromise;
        dbPromise = new Promise((resolve) => {
            try {
                const req = global.indexedDB.open(DB_NOME, DB_VERSAO);
                req.onupgradeneeded = (ev) => {
                    const db = ev.target.result;
                    if (!db.objectStoreNames.contains(STORE_NOME)) {
                        const store = db.createObjectStore(STORE_NOME, { keyPath: 'id' });
                        store.createIndex('criadoEm', 'criadoEm', { unique: false });
                    }
                };
                req.onsuccess = (ev) => resolve(ev.target.result);
                req.onerror = () => resolve(null);
                req.onblocked = () => resolve(null);
            } catch (_e) {
                resolve(null);
            }
        });
        return dbPromise;
    }

    function lerFallback() {
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                const bruto = global.localStorage.getItem(CHAVE_FALLBACK);
                if (bruto) {
                    const parsed = JSON.parse(bruto);
                    if (Array.isArray(parsed)) return parsed;
                }
            }
        } catch (_e) {}
        return memoriaFallback.slice();
    }

    function gravarFallback(lista) {
        const ordenada = (Array.isArray(lista) ? lista : []).slice()
            .sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0))
            .slice(0, MAX_REPLAYS_FALLBACK);
        memoriaFallback = ordenada.slice();
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                global.localStorage.setItem(CHAVE_FALLBACK, JSON.stringify(ordenada));
            }
        } catch (_e) {}
    }

    async function salvarRegistroDb(registro) {
        const db = await abrirDb();
        if (!db) {
            const lista = lerFallback().filter(item => item && item.id !== registro.id);
            lista.unshift(registro);
            gravarFallback(lista);
            return registro;
        }
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readwrite');
                const store = tx.objectStore(STORE_NOME);
                store.put(registro);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
                tx.onabort = () => resolve(false);
            } catch (_e) {
                resolve(false);
            }
        });
        await podarAntigosDb(db);
        return registro;
    }

    async function podarAntigosDb(db) {
        const todos = await listarTodosDb(db);
        if (todos.length <= MAX_REPLAYS_LOCAIS) return;
        const remover = todos.slice(MAX_REPLAYS_LOCAIS);
        await new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readwrite');
                const store = tx.objectStore(STORE_NOME);
                for (const item of remover) {
                    if (item && item.id) store.delete(item.id);
                }
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_e) {
                resolve(false);
            }
        });
    }

    async function listarTodosDb(db) {
        if (!db) return lerFallback().sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
        return new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readonly');
                const store = tx.objectStore(STORE_NOME);
                const req = store.getAll();
                req.onsuccess = (ev) => {
                    const lista = Array.isArray(ev.target.result) ? ev.target.result : [];
                    lista.sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
                    resolve(lista);
                };
                req.onerror = () => resolve([]);
            } catch (_e) {
                resolve([]);
            }
        });
    }

    function gerarIdReplay() {
        return 'rep_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    }

    function limparTexto(valor, maxLen) {
        return String(valor || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen || 36);
    }

    function estimarBytes(obj) {
        try {
            return JSON.stringify(obj).length;
        } catch (_e) {
            return 0;
        }
    }

    function iniciarGravacao(meta) {
        const m = meta || {};
        gravacaoAtiva.emAndamento = true;
        gravacaoAtiva.id = gerarIdReplay();
        gravacaoAtiva.modo = m.modo === 'online' ? 'online' : 'bot';
        gravacaoAtiva.dificuldade = gravacaoAtiva.modo === 'bot' ? (m.dificuldade || 'fácil') : null;
        gravacaoAtiva.climaIdx = Number.isFinite(Number(m.climaIdx)) ? Number(m.climaIdx) : 0;
        gravacaoAtiva.taxaTicks = TAXA_TICKS_PADRAO;
        gravacaoAtiva.iniciadoEm = Date.now();
        gravacaoAtiva.ultimoTickCapturado = -999;
        gravacaoAtiva.jogadorInfo = {
            nome: limparTexto(m.jogadorNome || 'Você', 28) || 'Você',
            skin: limparTexto(m.jogadorSkin || 'guerreiro', 32) || 'guerreiro',
            espada: limparTexto(m.jogadorEspada || 'guerreiro', 32) || 'guerreiro',
            escudo: limparTexto(m.jogadorEscudo || 'guerreiro', 32) || 'guerreiro'
        };
        gravacaoAtiva.oponenteInfo = {
            nome: limparTexto(m.oponenteNome || 'Oponente', 28) || 'Oponente',
            skin: limparTexto(m.oponenteSkin || 'cyber', 32) || 'cyber',
            espada: limparTexto(m.oponenteEspada || 'cyber', 32) || 'cyber',
            escudo: limparTexto(m.oponenteEscudo || 'cyber', 32) || 'cyber'
        };
        gravacaoAtiva.frames = [];
        gravacaoAtiva.eventos = [];
        return gravacaoAtiva.id;
    }

    function capturarTick(tick, jogador, oponente) {
        if (!gravacaoAtiva.emAndamento || !jogador || !oponente) return;
        const t = Math.max(0, Math.round(Number(tick) || 0));
        if (t - gravacaoAtiva.ultimoTickCapturado < gravacaoAtiva.taxaTicks) return;
        if (gravacaoAtiva.frames.length >= MAX_FRAMES_MEMORIA) return;

        gravacaoAtiva.ultimoTickCapturado = t;
        // Vetor compacto de 13 números por keyframe (~20 Hz) para manter zero lag e pouco uso em disco
        gravacaoAtiva.frames.push([
            t,
            Math.round(jogador.x || 0),
            Math.round(jogador.y || 0),
            jogador.direcao < 0 ? -1 : 1,
            Math.max(0, Math.round(jogador.hp || 0)),
            jogador.slotAtivo === 2 ? 2 : 1,
            jogador.atacando ? 1 : 0,
            Math.round(oponente.x || 0),
            Math.round(oponente.y || 0),
            oponente.direcao < 0 ? -1 : 1,
            Math.max(0, Math.round(oponente.hp || 0)),
            oponente.slotAtivo === 2 ? 2 : 1,
            oponente.atacando ? 1 : 0
        ]);
    }

    function registrarEvento(tick, tipo, dados) {
        if (!gravacaoAtiva.emAndamento || gravacaoAtiva.eventos.length >= 250) return;
        const d = dados || {};
        gravacaoAtiva.eventos.push({
            t: Math.max(0, Math.round(Number(tick) || 0)),
            tipo: limparTexto(tipo, 24) || 'hit',
            autor: d.autor === 'oponente' ? 'oponente' : 'jogador',
            x: Math.round(Number(d.x) || 960),
            y: Math.round(Number(d.y) || 720),
            dir: Number(d.dir) < 0 ? -1 : 1,
            dano: Math.max(0, Math.round(Number(d.dano) || 0))
        });
    }

    function cancelarGravacao() {
        gravacaoAtiva.emAndamento = false;
        gravacaoAtiva.id = null;
        gravacaoAtiva.frames = [];
        gravacaoAtiva.eventos = [];
    }

    async function finalizarGravacao(resultado) {
        if (!gravacaoAtiva.emAndamento || !gravacaoAtiva.frames.length) {
            cancelarGravacao();
            return null;
        }
        const res = resultado || {};
        const duracaoSeg = Number.isFinite(Number(res.duracaoSeg))
            ? Math.max(0, Number(Number(res.duracaoSeg).toFixed(2)))
            : Number((Math.max(1, Date.now() - gravacaoAtiva.iniciadoEm) / 1000).toFixed(2));

        const registro = {
            id: gravacaoAtiva.id,
            versao: 1,
            criadoEm: gravacaoAtiva.iniciadoEm || Date.now(),
            modo: gravacaoAtiva.modo,
            dificuldade: gravacaoAtiva.dificuldade,
            climaIdx: gravacaoAtiva.climaIdx,
            taxaTicks: gravacaoAtiva.taxaTicks,
            duracaoSeg,
            resultado: res.venceu ? 'vitoria' : 'derrota',
            venceu: !!res.venceu,
            moedas: Math.max(0, Math.round(Number(res.moedas) || 0)),
            jogador: Object.assign({}, gravacaoAtiva.jogadorInfo),
            oponente: Object.assign({}, gravacaoAtiva.oponenteInfo),
            frames: gravacaoAtiva.frames.slice(),
            eventos: gravacaoAtiva.eventos.slice(),
            enviadoTutorialEm: null
        };
        registro.tamanhoBytes = estimarBytes(registro);

        cancelarGravacao();
        await salvarRegistroDb(registro);
        return registro.id;
    }

    async function listarReplays() {
        const db = await abrirDb();
        const todos = await listarTodosDb(db);
        let bytesTotais = 0;
        const itens = todos.map((rep) => {
            const tam = Number(rep.tamanhoBytes) || estimarBytes(rep);
            bytesTotais += tam;
            return {
                id: rep.id,
                criadoEm: rep.criadoEm,
                modo: rep.modo,
                dificuldade: rep.dificuldade,
                duracaoSeg: rep.duracaoSeg,
                resultado: rep.resultado,
                venceu: !!rep.venceu,
                jogador: rep.jogador,
                oponente: rep.oponente,
                qtdFrames: Array.isArray(rep.frames) ? rep.frames.length : 0,
                tamanhoBytes: tam,
                enviadoTutorialEm: rep.enviadoTutorialEm || null
            };
        });
        return { itens, bytesTotais };
    }

    async function obterReplay(id) {
        if (!id) return null;
        const db = await abrirDb();
        if (!db) {
            return lerFallback().find(item => item && item.id === id) || null;
        }
        return new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readonly');
                const store = tx.objectStore(STORE_NOME);
                const req = store.get(id);
                req.onsuccess = (ev) => resolve(ev.target.result || null);
                req.onerror = () => resolve(null);
            } catch (_e) {
                resolve(null);
            }
        });
    }

    async function apagarReplay(id) {
        if (!id) return false;
        const db = await abrirDb();
        if (!db) {
            const filtrado = lerFallback().filter(item => item && item.id !== id);
            gravarFallback(filtrado);
            return true;
        }
        return new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readwrite');
                tx.objectStore(STORE_NOME).delete(id);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_e) {
                resolve(false);
            }
        });
    }

    async function apagarTodos() {
        const db = await abrirDb();
        memoriaFallback = [];
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                global.localStorage.removeItem(CHAVE_FALLBACK);
            }
        } catch (_e) {}
        if (!db) return true;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction([STORE_NOME], 'readwrite');
                tx.objectStore(STORE_NOME).clear();
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_e) {
                resolve(false);
            }
        });
    }

    function reamostrarFrames(frames, maxQtd) {
        if (!Array.isArray(frames) || frames.length <= maxQtd) return frames || [];
        const passo = frames.length / maxQtd;
        const out = [];
        for (let i = 0; i < maxQtd; i++) {
            out.push(frames[Math.min(frames.length - 1, Math.floor(i * passo))]);
        }
        return out;
    }

    async function enviarParaTutorialSuporte(id, opcoes) {
        const opts = opcoes || {};
        // Trava estrita de consentimento voluntário
        if (opts.consentimentoConfirmado !== true) {
            return {
                ok: false,
                erro: 'O envio de replay é estritamente voluntário e requer consentimento explícito.'
            };
        }

        const replay = await obterReplay(id);
        if (!replay) {
            return { ok: false, erro: 'Replay local não encontrado neste dispositivo.' };
        }

        const payload = {
            enviadoPorUid: opts.enviadoPorUid ? limparTexto(opts.enviadoPorUid, 120) : null,
            autorNick: limparTexto(opts.autorNick || (replay.jogador && replay.jogador.nome) || 'Jogador', 32) || 'Jogador',
            modo: replay.modo || 'bot',
            dificuldade: replay.dificuldade || null,
            resultado: replay.resultado || (replay.venceu ? 'vitoria' : 'derrota'),
            duracaoSeg: Number(replay.duracaoSeg) || 0,
            consentimentoConfirmado: true,
            observacao: opts.observacao ? limparTexto(opts.observacao, 400) : null,
            resumo: {
                jogadorSkin: replay.jogador && replay.jogador.skin,
                jogadorEspada: replay.jogador && replay.jogador.espada,
                jogadorEscudo: replay.jogador && replay.jogador.escudo,
                oponenteNome: replay.oponente && replay.oponente.nome,
                oponenteSkin: replay.oponente && replay.oponente.skin,
                qtdFramesOriginal: Array.isArray(replay.frames) ? replay.frames.length : 0
            },
            framesAmostra: reamostrarFrames(replay.frames, 600),
            eventos: Array.isArray(replay.eventos) ? replay.eventos.slice(0, 180) : []
        };

        let enviado = { ok: false, erro: 'Serviço indisponível no momento.' };
        if (global.PvpNuvem && typeof global.PvpNuvem.enviarReplayTutorial === 'function') {
            enviado = await global.PvpNuvem.enviarReplayTutorial(payload);
        } else if (typeof global.fetch === 'function' && opts.apiBaseUrl) {
            try {
                const resp = await global.fetch(String(opts.apiBaseUrl).replace(/\/+$/, '') + '/online/replays-tutorial', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const json = await resp.json().catch(() => ({}));
                enviado = resp.ok ? { ok: true, dados: json } : { ok: false, erro: json.erro || 'Falha no envio.' };
            } catch (_e) {
                enviado = { ok: false, erro: 'Sem conexão com o servidor.' };
            }
        }

        if (enviado && enviado.ok) {
            replay.enviadoTutorialEm = Date.now();
            await salvarRegistroDb(replay);
        }

        return enviado;
    }

    function formatarBytes(bytes) {
        const b = Math.max(0, Number(bytes) || 0);
        if (b < 1024) return b + ' B';
        if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
        return (b / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function estaGravando() {
        return !!gravacaoAtiva.emAndamento;
    }

    const api = {
        MAX_REPLAYS_LOCAIS,
        estaGravando,
        iniciarGravacao,
        capturarTick,
        registrarEvento,
        cancelarGravacao,
        finalizarGravacao,
        listarReplays,
        obterReplay,
        apagarReplay,
        apagarTodos,
        enviarParaTutorialSuporte,
        formatarBytes
    };

    global.PvpReplays = api;
})(typeof window !== 'undefined' ? window : globalThis);
