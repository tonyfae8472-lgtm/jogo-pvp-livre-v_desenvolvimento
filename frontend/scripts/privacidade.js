/* ==================================================================
   PRIVACIDADE DO PERFIL & ESTATÍSTICAS DE ARENA
   Script clássico (sem import/export): expõe window.PvpPrivacidade.
   Fallback local seguro se offline + sincronização com Supabase.
   ================================================================== */
(function(){
    const CHAVE_PRIV = 'pvp_livre_privacidade_v1';
    const CHAVE_STATS = 'pvp_livre_estatisticas_arena_v1';
    const CHAVE_RANKING_TAMPAR = 'pvp_livre_ranking_tampar_v1';

    const PRIVACIDADE_PADRAO = Object.freeze({
        tudo_privado: false,
        mostrar_patente_atual: true,
        mostrar_historico_patentes: true,
        mostrar_ranking_global: true,
        mostrar_laminacoins: true,
        mostrar_partidas_totais: true,
        mostrar_partidas_online: true,
        mostrar_bots_detalhado: true,
        mostrar_total_amigos: true,
        mostrar_metricas_extras: true,
        ocultar_amigos_dos_amigos: false
    });

    const OPCOES_PRIVACIDADE = Object.freeze([
        { chave: 'mostrar_patente_atual',      rotulo: 'Patente atual e subnível de maestria', desc: 'Exibe seu escudo atual da escada individual.' },
        { chave: 'mostrar_historico_patentes', rotulo: 'Histórico mensal de patentes',         desc: 'Mostra seus escudos e picos por temporada (YYYY-MM).' },
        { chave: 'mostrar_ranking_global',     rotulo: 'Posição e pontos no Ranking Global',   desc: 'Exibe sua colocação e pontuação competitiva no modal.' },
        { chave: 'mostrar_laminacoins',        rotulo: 'Saldo de LâminaCoins',                 desc: 'Permite ver sua carteira de moedas.' },
        { chave: 'mostrar_partidas_totais',    rotulo: 'Total de partidas, vitórias e derrotas', desc: 'Resumo geral de duelos jogados.' },
        { chave: 'mostrar_partidas_online',    rotulo: 'Vitórias e derrotas online',           desc: 'Desempenho em partidas PvP multiplayer.' },
        { chave: 'mostrar_bots_detalhado',     rotulo: 'Vitórias e derrotas por bot',          desc: 'Detalhamento em Fácil, Médio, Difícil e Impossível.' },
        { chave: 'mostrar_total_amigos',       rotulo: 'Total e lista de amigos',              desc: 'Exibe amizades mútuas/aceitas (respeita anti-exposição).' },
        { chave: 'mostrar_metricas_extras',    rotulo: 'Métricas extras de arena',             desc: 'Sequência máxima, dano total, tempo em duelo e taxa de vitória.' }
    ]);

    const STATS_PADRAO = Object.freeze({
        partidas_totais: 0,
        vitorias_totais: 0,
        derrotas_totais: 0,
        vitorias_online: 0,
        derrotas_online: 0,
        bot_facil_vitorias: 0,
        bot_facil_derrotas: 0,
        bot_medio_vitorias: 0,
        bot_medio_derrotas: 0,
        bot_dificil_vitorias: 0,
        bot_dificil_derrotas: 0,
        bot_impossivel_vitorias: 0,
        bot_impossivel_derrotas: 0,
        sequencia_atual_vitorias: 0,
        sequencia_max_vitorias: 0,
        dano_total_causado: 0,
        tempo_total_duelo_seg: 0
    });

    const listenersPriv = [];
    const listenersStats = [];

    function normalizarPriv(bruto){
        const d = bruto && typeof bruto === 'object' ? bruto : {};
        const saida = {};
        Object.keys(PRIVACIDADE_PADRAO).forEach(k => {
            saida[k] = typeof d[k] === 'boolean' ? d[k] : PRIVACIDADE_PADRAO[k];
        });
        return saida;
    }

    function nInt(v){
        const n = parseInt(v, 10);
        return (Number.isFinite(n) && n >= 0) ? Math.min(100000000, n) : 0;
    }

    function normalizarStats(bruto){
        const d = bruto && typeof bruto === 'object' ? bruto : {};
        return {
            partidas_totais: nInt(d.partidas_totais),
            vitorias_totais: nInt(d.vitorias_totais),
            derrotas_totais: nInt(d.derrotas_totais),
            vitorias_online: nInt(d.vitorias_online),
            derrotas_online: nInt(d.derrotas_online),
            bot_facil_vitorias: nInt(d.bot_facil_vitorias),
            bot_facil_derrotas: nInt(d.bot_facil_derrotas),
            bot_medio_vitorias: nInt(d.bot_medio_vitorias),
            bot_medio_derrotas: nInt(d.bot_medio_derrotas),
            bot_dificil_vitorias: nInt(d.bot_dificil_vitorias),
            bot_dificil_derrotas: nInt(d.bot_dificil_derrotas),
            bot_impossivel_vitorias: nInt(d.bot_impossivel_vitorias),
            bot_impossivel_derrotas: nInt(d.bot_impossivel_derrotas),
            sequencia_atual_vitorias: nInt(d.sequencia_atual_vitorias),
            sequencia_max_vitorias: nInt(d.sequencia_max_vitorias),
            dano_total_causado: nInt(d.dano_total_causado),
            tempo_total_duelo_seg: Number(Math.max(0, Math.min(100000000, Number(d.tempo_total_duelo_seg) || 0)).toFixed(2))
        };
    }

    function carregarJson(chave, fallback){
        try{
            const raw = localStorage.getItem(chave);
            if(!raw) return fallback();
            return JSON.parse(raw);
        }catch(_e){
            return fallback();
        }
    }

    function salvarJson(chave, val){
        try{
            localStorage.setItem(chave, JSON.stringify(val));
        }catch(_e){}
    }

    let priv = normalizarPriv(carregarJson(CHAVE_PRIV, () => ({ ...PRIVACIDADE_PADRAO })));
    let stats = normalizarStats(carregarJson(CHAVE_STATS, () => ({ ...STATS_PADRAO })));

    function notificarPriv(){
        const snap = exportarPrivacidade();
        listenersPriv.forEach(cb => { try{ cb(snap); }catch(_e){} });
    }

    function notificarStats(){
        const snap = exportarEstatisticas();
        listenersStats.forEach(cb => { try{ cb(snap); }catch(_e){} });
    }

    function obterConfig(){ return { ...priv }; }
    function exportarPrivacidade(){ return { ...priv }; }

    function definirCampo(chave, valor){
        if(!Object.prototype.hasOwnProperty.call(PRIVACIDADE_PADRAO, chave)) return obterConfig();
        priv[chave] = !!valor;
        salvarJson(CHAVE_PRIV, priv);
        notificarPriv();
        return obterConfig();
    }

    function definirTudoPrivado(ativo){
        return definirCampo('tudo_privado', !!ativo);
    }

    function hidratarPrivacidade(dados){
        if(!dados || typeof dados !== 'object') return exportarPrivacidade();
        priv = normalizarPriv(dados);
        salvarJson(CHAVE_PRIV, priv);
        return exportarPrivacidade();
    }

    function aoAlterarPrivacidade(cb){
        if(typeof cb === 'function') listenersPriv.push(cb);
    }

    function obterEstatisticas(){ return { ...stats }; }
    function exportarEstatisticas(){ return { ...stats }; }

    function calcularTaxaVitoria(entrada){
        const s = entrada || stats;
        const tot = Number(s.partidas_totais) || 0;
        if(tot <= 0) return 0;
        return Number((((Number(s.vitorias_totais) || 0) * 100) / tot).toFixed(1));
    }

    function formatarTempoDuelo(seg){
        const s = Math.max(0, Math.round(Number(seg) || 0));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        if(h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
        if(m > 0) return m + 'm ' + String(r).padStart(2, '0') + 's';
        return r + 's';
    }

    function registrarPartidaArena(resumo){
        const r = resumo && typeof resumo === 'object' ? resumo : {};
        const venceu = !!r.venceu;
        const modo = String(r.modo || 'bot').toLowerCase();
        const diffRaw = String(r.dificuldade || 'facil').toLowerCase()
            .replace('á', 'a').replace('é', 'e').replace('í', 'i').replace('ó', 'o').replace('ú', 'u');
        const diff = diffRaw === 'humano' ? 'dificil' : diffRaw;
        const dano = Math.max(0, Math.round(Number(r.danoCausado) || 0));
        const dur = Math.max(0, Number(r.duracaoSeg) || 0);

        stats.partidas_totais += 1;
        stats.dano_total_causado += dano;
        stats.tempo_total_duelo_seg = Number((stats.tempo_total_duelo_seg + dur).toFixed(2));

        if(venceu){
            stats.vitorias_totais += 1;
            stats.sequencia_atual_vitorias += 1;
            if(stats.sequencia_atual_vitorias > stats.sequencia_max_vitorias){
                stats.sequencia_max_vitorias = stats.sequencia_atual_vitorias;
            }
        } else {
            stats.derrotas_totais += 1;
            stats.sequencia_atual_vitorias = 0;
        }

        if(modo === 'online'){
            if(venceu) stats.vitorias_online += 1;
            else stats.derrotas_online += 1;
        } else {
            if(diff === 'medio'){
                if(venceu) stats.bot_medio_vitorias += 1; else stats.bot_medio_derrotas += 1;
            } else if(diff === 'dificil'){
                if(venceu) stats.bot_dificil_vitorias += 1; else stats.bot_dificil_derrotas += 1;
            } else if(diff === 'impossivel'){
                if(venceu) stats.bot_impossivel_vitorias += 1; else stats.bot_impossivel_derrotas += 1;
            } else {
                if(venceu) stats.bot_facil_vitorias += 1; else stats.bot_facil_derrotas += 1;
            }
        }

        salvarJson(CHAVE_STATS, stats);
        notificarStats();
        return exportarEstatisticas();
    }

    function hidratarEstatisticas(dados){
        if(!dados || typeof dados !== 'object') return exportarEstatisticas();
        const rem = normalizarStats(dados);
        /* Preserva o maior acumulado entre local e nuvem */
        if(rem.partidas_totais >= stats.partidas_totais){
            stats = rem;
        } else {
            stats.sequencia_max_vitorias = Math.max(stats.sequencia_max_vitorias, rem.sequencia_max_vitorias);
        }
        salvarJson(CHAVE_STATS, stats);
        return exportarEstatisticas();
    }

    function aoAlterarEstatisticas(cb){
        if(typeof cb === 'function') listenersStats.push(cb);
    }

    /**
     * Camada adicional no frontend para a regra anti-exposição
     * "Ocultar para amigos dos amigos" (a filtragem primária roda na RPC do Supabase).
     */
    function filtrarAmigosVisiveis(listaAmigos, viewerId){
        if(!Array.isArray(listaAmigos)) return [];
        return listaAmigos.filter(a => {
            if(!a || typeof a !== 'object') return false;
            if(viewerId && a.id === viewerId) return true;
            if(a.ocultar_amigos_dos_amigos === true) return false;
            return true;
        });
    }

    function normalizarTamparRanking(bruto){
        const d = bruto && typeof bruto === 'object' ? bruto : {};
        const rawLista = Array.isArray(d.jogadores_tampados) ? d.jogadores_tampados : [];
        const limpa = [];
        for(let i = 0; i < rawLista.length; i++){
            const id = String(rawLista[i] || '').trim();
            if(id && id.length <= 64 && limpa.indexOf(id) < 0) limpa.push(id);
        }
        return {
            tampar_tudo: !!d.tampar_tudo,
            jogadores_tampados: limpa
        };
    }

    let tamparRanking = normalizarTamparRanking(carregarJson(CHAVE_RANKING_TAMPAR, () => ({
        tampar_tudo: false,
        jogadores_tampados: []
    })));

    function obterTamparRanking(){
        return {
            tampar_tudo: !!tamparRanking.tampar_tudo,
            jogadores_tampados: tamparRanking.jogadores_tampados.slice()
        };
    }

    function definirTamparTudoRanking(ativo){
        tamparRanking.tampar_tudo = !!ativo;
        salvarJson(CHAVE_RANKING_TAMPAR, tamparRanking);
        return obterTamparRanking();
    }

    function tamparJogadorRanking(jogadorId, tampado){
        const id = String(jogadorId || '').trim();
        if(!id) return obterTamparRanking();
        const idx = tamparRanking.jogadores_tampados.indexOf(id);
        if(tampado){
            if(idx < 0) tamparRanking.jogadores_tampados.push(id);
        } else if(idx >= 0){
            tamparRanking.jogadores_tampados.splice(idx, 1);
        }
        salvarJson(CHAVE_RANKING_TAMPAR, tamparRanking);
        return obterTamparRanking();
    }

    function alternarTamparJogadorRanking(jogadorId){
        const id = String(jogadorId || '').trim();
        if(!id) return false;
        const agoraTampado = tamparRanking.jogadores_tampados.indexOf(id) < 0;
        tamparJogadorRanking(id, agoraTampado);
        return agoraTampado;
    }

    function jogadorTampadoEspecifico(jogadorId){
        const id = String(jogadorId || '').trim();
        return !!id && tamparRanking.jogadores_tampados.indexOf(id) >= 0;
    }

    function jogadorEstaTampado(jogadorId){
        if(tamparRanking.tampar_tudo) return true;
        return jogadorTampadoEspecifico(jogadorId);
    }

    function resetar(){
        priv = { ...PRIVACIDADE_PADRAO };
        stats = { ...STATS_PADRAO };
        tamparRanking = { tampar_tudo: false, jogadores_tampados: [] };
        try{
            localStorage.removeItem(CHAVE_PRIV);
            localStorage.removeItem(CHAVE_STATS);
            localStorage.removeItem(CHAVE_RANKING_TAMPAR);
        }catch(_e){}
        notificarPriv();
        notificarStats();
    }

    window.PvpPrivacidade = {
        CHAVE_PRIV,
        CHAVE_STATS,
        CHAVE_RANKING_TAMPAR,
        PRIVACIDADE_PADRAO,
        OPCOES_PRIVACIDADE,
        STATS_PADRAO,
        obterConfig,
        definirCampo,
        definirTudoPrivado,
        hidratarPrivacidade,
        exportarPrivacidade,
        aoAlterarPrivacidade,
        obterEstatisticas,
        registrarPartidaArena,
        calcularTaxaVitoria,
        formatarTempoDuelo,
        hidratarEstatisticas,
        exportarEstatisticas,
        aoAlterarEstatisticas,
        filtrarAmigosVisiveis,
        obterTamparRanking,
        definirTamparTudoRanking,
        tamparJogadorRanking,
        alternarTamparJogadorRanking,
        jogadorTampadoEspecifico,
        jogadorEstaTampado,
        resetar
    };
})();
