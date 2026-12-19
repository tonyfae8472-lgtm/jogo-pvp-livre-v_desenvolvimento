/* ==================================================================
   EMOTES AUTOMÁTICOS DE PROVOCAÇÃO (FARPA) PÓS-LUTAS
   Script clássico (sem import/export): expõe window.PvpEmotes.
   100% cosmético, compatível com trava <16 (sem sangue/gore),
   sprite offscreen em cache (zero createCanvas/gradient por frame)
   e validação estrita por whitelist + cooldown anti-spam online.
   ================================================================== */
(function(){
    const EMOTE_PADRAO = 'guerreiro';
    const WHITELIST_EMOTES = Object.freeze(['guerreiro', 'mago', 'cyber']);

    const EMOTES = {
        guerreiro: {
            id: 'guerreiro',
            nome: 'Emote do Guerreiro',
            subtitulo: 'Saudação de Aço',
            descricao: 'Farpa honrosa com elmo dourado e lâminas cruzadas.',
            frase: 'FÁCIL DEMAIS!',
            preco: 0,
            paleta: {
                fundoTopo: '#463218',
                fundoBase: '#181109',
                borda: '#ffd166',
                nucleo: '#fff4d4',
                destaque: '#e63946',
                acento: '#a8b5c7'
            }
        },
        mago: {
            id: 'mago',
            nome: 'Emote do Mago',
            subtitulo: 'Selo Arcano',
            descricao: 'Provocação mística com capuz sombrio e runas violetas.',
            frase: 'PREVISÍVEL...',
            preco: 35,
            paleta: {
                fundoTopo: '#341957',
                fundoBase: '#12081f',
                borda: '#d08cff',
                nucleo: '#f7eaff',
                destaque: '#8f43ee',
                acento: '#6ce5ff'
            }
        },
        cyber: {
            id: 'cyber',
            nome: 'Emote do Robô / Cyber',
            subtitulo: 'Protocolo GG',
            descricao: 'Holograma cibernético com visor neon e pulso digital.',
            frase: 'GG EZ // 01',
            preco: 50,
            paleta: {
                fundoTopo: '#0f394a',
                fundoBase: '#06141c',
                borda: '#00f0ff',
                nucleo: '#e0fbff',
                destaque: '#00d4ff',
                acento: '#7bffb8'
            }
        }
    };

    const CONFIG = {
        janelaAntiSkipMs: 3200,
        cooldownRemotoMs: 2500,
        duracaoIntroTicks: 18
    };

    /* Cache offscreen de sprites (criado uma única vez por emote) */
    const cacheSprites = {};

    /* Pool fixo de glifos decorativos (zero alocação em render) */
    const MAX_GLIFOS = 24;
    const poolGlifos = [];
    for(let i = 0; i < MAX_GLIFOS; i++){
        poolGlifos.push({ ativo: false, x: 0, y: 0, vx: 0, vy: 0, vida: 0, maxVida: 1, tam: 4, ang: 0 });
    }

    let estadoAtivo = {
        ativo: false,
        emoteId: EMOTE_PADRAO,
        lado: 'p1',
        nomeVencedor: '',
        tick: 0
    };
    let ultimoPacoteRemotoMs = 0;

    function validarEmoteId(id){
        if(typeof id !== 'string') return null;
        const limpo = id.trim().toLowerCase();
        return WHITELIST_EMOTES.indexOf(limpo) >= 0 ? limpo : null;
    }

    function emoteExiste(id){
        return validarEmoteId(id) !== null;
    }

    function emoteInfo(id){
        const valid = validarEmoteId(id) || EMOTE_PADRAO;
        return EMOTES[valid];
    }

    function listarEmotes(){
        return WHITELIST_EMOTES.map(id => EMOTES[id]);
    }

    function resolverEmoteBot(entidadeBot){
        const skin = entidadeBot && typeof entidadeBot.skin === 'string'
            ? entidadeBot.skin.trim().toLowerCase()
            : '';
        if(skin === 'cyber') return 'cyber';
        if(skin === 'mago') return 'mago';
        return 'guerreiro';
    }

    function obterJanelaAntiSkipMs(cfg){
        const custom = cfg && cfg.emote && Number(cfg.emote.janelaAntiSkipMs);
        const valor = Number.isFinite(custom) ? custom : CONFIG.janelaAntiSkipMs;
        return Math.max(3000, Math.min(8000, Math.round(valor)));
    }

    function criarPacoteOnline(emoteId, tick){
        const idVal = validarEmoteId(emoteId) || EMOTE_PADRAO;
        const t = Math.max(0, Math.floor(Number(tick) || 0));
        return {
            tipo: 'fim_emote',
            emoteId: idVal,
            tick: t,
            emitidoEm: Date.now()
        };
    }

    function validarPacoteRemoto(pacote, agoraMs){
        if(!pacote || typeof pacote !== 'object' || pacote.tipo !== 'fim_emote'){
            return { ok: false, motivo: 'tipo_invalido' };
        }
        const idVal = validarEmoteId(pacote.emoteId);
        if(!idVal){
            return { ok: false, motivo: 'emote_invalido' };
        }
        const tick = Math.floor(Number(pacote.tick));
        if(!Number.isFinite(tick) || tick < 0){
            return { ok: false, motivo: 'tick_invalido' };
        }
        const agora = Number.isFinite(Number(agoraMs)) ? Number(agoraMs) : Date.now();
        if(ultimoPacoteRemotoMs > 0 && (agora - ultimoPacoteRemotoMs) < CONFIG.cooldownRemotoMs){
            return { ok: false, motivo: 'cooldown' };
        }
        ultimoPacoteRemotoMs = agora;
        return { ok: true, emoteId: idVal, tick };
    }

    function resetarCooldownRemoto(){
        ultimoPacoteRemotoMs = 0;
    }

    /* ---------------- Sprite Offscreen Cacheado (sem gradiente no loop) ---------------- */
    function desenharArteEmoteNoCanvas(c, id, S){
        const cx = S / 2;
        const cy = S / 2;
        const r = S * 0.43;
        const p = EMOTES[id].paleta;

        c.clearRect(0, 0, S, S);

        // Medalhão base com gradiente pré-renderizado apenas UMA vez
        const bg = c.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r);
        bg.addColorStop(0, p.fundoTopo);
        bg.addColorStop(1, p.fundoBase);
        c.fillStyle = bg;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();

        c.lineWidth = S * 0.04;
        c.strokeStyle = p.borda;
        c.stroke();

        c.lineWidth = S * 0.012;
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.beginPath();
        c.arc(cx, cy, r * 0.87, 0, Math.PI * 2);
        c.stroke();

        c.save();
        c.translate(cx, cy);

        if(id === 'guerreiro'){
            // Espadas cruzadas + elmo com penacho carmesim
            c.strokeStyle = p.acento;
            c.lineWidth = S * 0.045;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(-r * 0.56, r * 0.44); c.lineTo(r * 0.56, -r * 0.46);
            c.moveTo(r * 0.56, r * 0.44); c.lineTo(-r * 0.56, -r * 0.46);
            c.stroke();

            // Elmo
            c.fillStyle = p.acento;
            c.beginPath();
            c.moveTo(-r * 0.34, r * 0.24);
            c.lineTo(-r * 0.34, -r * 0.18);
            c.quadraticCurveTo(0, -r * 0.46, r * 0.34, -r * 0.18);
            c.lineTo(r * 0.34, r * 0.24);
            c.quadraticCurveTo(0, r * 0.4, -r * 0.34, r * 0.24);
            c.closePath();
            c.fill();
            c.strokeStyle = '#1b1d22';
            c.lineWidth = S * 0.018;
            c.stroke();

            // Visor escuro
            c.fillStyle = '#0d1016';
            c.fillRect(-r * 0.24, -r * 0.05, r * 0.48, r * 0.1);
            c.fillRect(-r * 0.06, -r * 0.05, r * 0.12, r * 0.28);

            // Penacho de vitória
            c.fillStyle = p.destaque;
            c.beginPath();
            c.moveTo(0, -r * 0.32);
            c.quadraticCurveTo(-r * 0.22, -r * 0.72, -r * 0.34, -r * 0.48);
            c.quadraticCurveTo(-r * 0.05, -r * 0.58, r * 0.2, -r * 0.38);
            c.closePath();
            c.fill();
        } else if(id === 'mago'){
            // Círculo rúnico + capuz sombrio + olhos arcanos brilhantes
            c.strokeStyle = p.acento;
            c.lineWidth = S * 0.018;
            c.beginPath();
            c.arc(0, 0, r * 0.66, 0, Math.PI * 2);
            c.stroke();

            // Estrela arcana de 4 pontas no topo
            c.fillStyle = p.acento;
            c.beginPath();
            c.moveTo(0, -r * 0.78);
            c.lineTo(r * 0.09, -r * 0.58);
            c.lineTo(r * 0.25, -r * 0.52);
            c.lineTo(r * 0.09, -r * 0.46);
            c.lineTo(0, -r * 0.26);
            c.lineTo(-r * 0.09, -r * 0.46);
            c.lineTo(-r * 0.25, -r * 0.52);
            c.lineTo(-r * 0.09, -r * 0.58);
            c.closePath();
            c.fill();

            // Capuz
            c.fillStyle = p.destaque;
            c.beginPath();
            c.moveTo(-r * 0.44, r * 0.42);
            c.quadraticCurveTo(-r * 0.48, -r * 0.24, 0, -r * 0.52);
            c.quadraticCurveTo(r * 0.48, -r * 0.24, r * 0.44, r * 0.42);
            c.quadraticCurveTo(0, r * 0.24, -r * 0.44, r * 0.42);
            c.closePath();
            c.fill();
            c.strokeStyle = '#140821';
            c.lineWidth = S * 0.018;
            c.stroke();

            // Sombra interna e olhos brilhantes
            c.fillStyle = '#090312';
            c.beginPath();
            c.ellipse(0, r * 0.05, r * 0.26, r * 0.28, 0, 0, Math.PI * 2);
            c.fill();

            c.fillStyle = p.nucleo;
            c.beginPath();
            c.ellipse(-r * 0.1, r * 0.02, r * 0.07, r * 0.04, -0.25, 0, Math.PI * 2);
            c.ellipse(r * 0.1, r * 0.02, r * 0.07, r * 0.04, 0.25, 0, Math.PI * 2);
            c.fill();
        } else {
            // Robô / Cyber: antena + cabeça metálica + visor holográfico + sorriso digital
            c.strokeStyle = p.borda;
            c.lineWidth = S * 0.024;
            c.beginPath();
            c.moveTo(0, -r * 0.36); c.lineTo(0, -r * 0.62);
            c.stroke();
            c.fillStyle = p.acento;
            c.beginPath();
            c.arc(0, -r * 0.66, r * 0.09, 0, Math.PI * 2);
            c.fill();

            // Cabeça octogonal
            c.fillStyle = '#2d4659';
            c.strokeStyle = p.borda;
            c.lineWidth = S * 0.022;
            c.beginPath();
            c.moveTo(-r * 0.32, -r * 0.34);
            c.lineTo(r * 0.32, -r * 0.34);
            c.lineTo(r * 0.44, -r * 0.18);
            c.lineTo(r * 0.44, r * 0.24);
            c.lineTo(r * 0.3, r * 0.38);
            c.lineTo(-r * 0.3, r * 0.38);
            c.lineTo(-r * 0.44, r * 0.24);
            c.lineTo(-r * 0.44, -r * 0.18);
            c.closePath();
            c.fill();
            c.stroke();

            // Visor luminoso
            c.fillStyle = '#07131a';
            c.fillRect(-r * 0.32, -r * 0.16, r * 0.64, r * 0.24);
            c.fillStyle = p.borda;
            c.fillRect(-r * 0.24, -r * 0.09, r * 0.18, r * 0.1);
            c.fillRect(r * 0.06, -r * 0.09, r * 0.18, r * 0.1);

            // Sorriso/barra digital "GG"
            c.strokeStyle = p.acento;
            c.lineWidth = S * 0.028;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(-r * 0.18, r * 0.22);
            c.lineTo(-r * 0.06, r * 0.28);
            c.lineTo(r * 0.06, r * 0.22);
            c.lineTo(r * 0.18, r * 0.28);
            c.stroke();
        }

        c.restore();
    }

    function obterSpriteEmote(id){
        const valid = validarEmoteId(id) || EMOTE_PADRAO;
        if(cacheSprites[valid]) return cacheSprites[valid];
        if(typeof document === 'undefined' || !document.createElement) return null;
        const S = 220;
        const cv = document.createElement('canvas');
        cv.width = S;
        cv.height = S;
        const ctx = cv.getContext('2d');
        if(ctx) desenharArteEmoteNoCanvas(ctx, valid, S);
        cacheSprites[valid] = cv;
        return cv;
    }

    function desenharMiniatura(ctx, id, w, h){
        if(!ctx) return;
        const sprite = obterSpriteEmote(id);
        const largura = Number(w) || 180;
        const altura = Number(h) || 180;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, largura, altura);
        if(sprite){
            ctx.drawImage(sprite, 0, 0, largura, altura);
        }
    }

    function emitirGlifos(cx, cy){
        let emitidos = 0;
        for(let i = 0; i < MAX_GLIFOS && emitidos < 14; i++){
            const g = poolGlifos[i];
            if(g.ativo) continue;
            const ang = (Math.PI * 2 * emitidos) / 14 + (Math.random() - 0.5) * 0.25;
            const vel = 2.4 + Math.random() * 4.2;
            g.ativo = true;
            g.x = cx;
            g.y = cy;
            g.vx = Math.cos(ang) * vel;
            g.vy = Math.sin(ang) * vel - 1.5;
            g.vida = 0;
            g.maxVida = 36 + Math.floor(Math.random() * 24);
            g.tam = 4 + Math.random() * 5;
            g.ang = Math.random() * Math.PI * 2;
            emitidos++;
        }
    }

    function iniciar(emoteId, opts){
        const idVal = validarEmoteId(emoteId) || EMOTE_PADRAO;
        const o = opts && typeof opts === 'object' ? opts : {};
        estadoAtivo = {
            ativo: true,
            emoteId: idVal,
            lado: o.lado === 'p2' ? 'p2' : 'p1',
            nomeVencedor: typeof o.nomeVencedor === 'string' ? o.nomeVencedor.slice(0, 24) : '',
            tick: 0
        };
        for(let i = 0; i < MAX_GLIFOS; i++) poolGlifos[i].ativo = false;
        emitirGlifos(0, 0);
        return { ...estadoAtivo };
    }

    function atualizar(dtTicks){
        if(!estadoAtivo.ativo) return;
        const passo = Math.max(0, Number(dtTicks) || 1);
        estadoAtivo.tick += passo;

        if(Math.floor(estadoAtivo.tick) % 52 === 0){
            emitirGlifos(0, 0);
        }

        for(let i = 0; i < MAX_GLIFOS; i++){
            const g = poolGlifos[i];
            if(!g.ativo) continue;
            g.x += g.vx * passo;
            g.y += g.vy * passo;
            g.vx *= 0.96;
            g.vy = g.vy * 0.96 + 0.04 * passo;
            g.ang += 0.08 * passo;
            g.vida += passo;
            if(g.vida >= g.maxVida) g.ativo = false;
        }
    }

    /**
     * Renderiza o overlay de farpa pós-luta em camada de UI sem criar
     * gradientes nem canvases dentro do loop de 60 Hz.
     */
    function desenharOverlay(c, vw, vh, vencedorRef){
        if(!c || !estadoAtivo.ativo) return;
        const info = emoteInfo(estadoAtivo.emoteId);
        const p = info.paleta;
        const sprite = obterSpriteEmote(info.id);

        const tIntro = Math.min(1, estadoAtivo.tick / CONFIG.duracaoIntroTicks);
        // easeOutBack suave para entrada impactante sem engasgo
        const inv = 1 - tIntro;
        const escIntro = Math.max(0.05, 1 + 2.2 * inv * inv * inv - 1.2 * inv * inv);
        const flutuacao = Math.sin(estadoAtivo.tick * 0.11) * 8;

        const baseX = vencedorRef && Number.isFinite(vencedorRef.x)
            ? Math.max(220, Math.min(vw - 220, vencedorRef.x + (vencedorRef.width || 85) * 0.5))
            : (estadoAtivo.lado === 'p2' ? vw * 0.68 : vw * 0.32);
        const baseY = vencedorRef && Number.isFinite(vencedorRef.y)
            ? Math.max(290, Math.min(vh * 0.58, vencedorRef.y - 120))
            : vh * 0.48;

        c.save();
        c.translate(baseX, baseY + flutuacao);
        c.scale(escIntro, escIntro);
        c.globalAlpha = Math.min(1, tIntro * 1.4);

        // Glifos do pool fixo (formas simples sem gradiente)
        c.fillStyle = p.borda;
        for(let i = 0; i < MAX_GLIFOS; i++){
            const g = poolGlifos[i];
            if(!g.ativo) continue;
            const alphaG = Math.max(0, 1 - g.vida / g.maxVida);
            c.globalAlpha = alphaG * 0.85;
            c.save();
            c.translate(g.x, g.y);
            c.rotate(g.ang);
            c.fillRect(-g.tam * 0.5, -g.tam * 0.5, g.tam, g.tam);
            c.restore();
        }
        c.globalAlpha = Math.min(1, tIntro * 1.4);

        // Halo circular simples pulsante
        const pulso = 1 + Math.sin(estadoAtivo.tick * 0.16) * 0.06;
        c.strokeStyle = p.borda;
        c.lineWidth = 5;
        c.beginPath();
        c.arc(0, 0, 88 * pulso, 0, Math.PI * 2);
        c.stroke();

        // Sprite offscreen cacheado
        if(sprite){
            c.drawImage(sprite, -84, -84, 168, 168);
        } else {
            c.fillStyle = p.fundoTopo;
            c.beginPath();
            c.arc(0, 0, 74, 0, Math.PI * 2);
            c.fill();
        }

        // Balão/faixa com frase curta de provocação (farpa)
        c.fillStyle = p.fundoBase;
        c.strokeStyle = p.borda;
        c.lineWidth = 4;
        const bw = 256, bh = 44, bx = -bw / 2, by = 78;
        c.beginPath();
        c.moveTo(bx + 14, by);
        c.lineTo(bx + bw - 14, by);
        c.quadraticCurveTo(bx + bw, by, bx + bw, by + 14);
        c.lineTo(bx + bw, by + bh - 14);
        c.quadraticCurveTo(bx + bw, by + bh, bx + bw - 14, by + bh);
        c.lineTo(bx + 14, by + bh);
        c.quadraticCurveTo(bx, by + bh, bx, by + bh - 14);
        c.lineTo(bx, by + 14);
        c.quadraticCurveTo(bx, by, bx + 14, by);
        c.closePath();
        c.fill();
        c.stroke();

        c.font = "900 24px 'Segoe UI',system-ui,sans-serif";
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = p.nucleo;
        c.fillText(info.frase, 0, by + bh * 0.5 + 1);

        c.restore();
    }

    function limpar(){
        estadoAtivo = {
            ativo: false,
            emoteId: EMOTE_PADRAO,
            lado: 'p1',
            nomeVencedor: '',
            tick: 0
        };
        for(let i = 0; i < MAX_GLIFOS; i++) poolGlifos[i].ativo = false;
    }

    window.PvpEmotes = {
        EMOTE_PADRAO,
        WHITELIST_EMOTES,
        EMOTES,
        CONFIG,
        validarEmoteId,
        emoteExiste,
        emoteInfo,
        listarEmotes,
        resolverEmoteBot,
        obterJanelaAntiSkipMs,
        criarPacoteOnline,
        validarPacoteRemoto,
        resetarCooldownRemoto,
        obterSpriteEmote,
        desenharMiniatura,
        iniciar,
        atualizar,
        desenharOverlay,
        limpar,
        obterEstadoAtivo: () => ({ ...estadoAtivo })
    };
})();
