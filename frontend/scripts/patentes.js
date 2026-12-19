/* ==================================================================
   PATENTES DE MAESTRIA INDIVIDUAL — `maestria_patentes`
   Script clássico (sem import/export): expõe window.PvpMaestriaPatentes.
   TOTALMENTE independente e isolado do Ranking Global competitivo
   (não usa nem altera perfis.pontuacao, ranking_global ou disputas).
   ================================================================== */
(function(){
    const CHAVE_LOCAL = 'pvp_livre_maestria_patentes_v1';

    /* Escada piramidal / afunilada em 5 patentes medievais (15 degraus) */
    const ESCADA_PATENTES = Object.freeze([
        {
            indice: 0, patente: 'recruta', patenteNome: 'Recruta', subnivel: 1, romano: 'I',
            nome: 'Recruta I', codigo: 'R1', meta: 100,
            ornamento: 'Ferro batido com borda simples e 1 pino de bronze.'
        },
        {
            indice: 1, patente: 'recruta', patenteNome: 'Recruta', subnivel: 2, romano: 'II',
            nome: 'Recruta II', codigo: 'R2', meta: 120,
            ornamento: 'Ferro batido com rebite duplo e 2 pinos laterais.'
        },
        {
            indice: 2, patente: 'recruta', patenteNome: 'Recruta', subnivel: 3, romano: 'III',
            nome: 'Recruta III', codigo: 'R3', meta: 140,
            ornamento: 'Ferro escovado com cantoneiras reforçadas e 3 pinos.'
        },
        {
            indice: 3, patente: 'recruta', patenteNome: 'Recruta', subnivel: 4, romano: 'IV',
            nome: 'Recruta IV', codigo: 'R4', meta: 160,
            ornamento: 'Ferro polido com moldura dupla e 4 pinos alinhados.'
        },
        {
            indice: 4, patente: 'recruta', patenteNome: 'Recruta', subnivel: 5, romano: 'V',
            nome: 'Recruta V', codigo: 'R5', meta: 180,
            ornamento: 'Ferro temperado com crista superior, frisos e 5 pinos.'
        },

        {
            indice: 5, patente: 'soldado', patenteNome: 'Soldado', subnivel: 1, romano: 'I',
            nome: 'Soldado I', codigo: 'S1', meta: 220,
            ornamento: 'Aço de guarda com aro prateado e 1 gema celeste.'
        },
        {
            indice: 6, patente: 'soldado', patenteNome: 'Soldado', subnivel: 2, romano: 'II',
            nome: 'Soldado II', codigo: 'S2', meta: 250,
            ornamento: 'Aço de guarda com moldura chanfrada e 2 gemas celestes.'
        },
        {
            indice: 7, patente: 'soldado', patenteNome: 'Soldado', subnivel: 3, romano: 'III',
            nome: 'Soldado III', codigo: 'S3', meta: 280,
            ornamento: 'Aço reforçado com asas laterais curtas e 3 gemas.'
        },
        {
            indice: 8, patente: 'soldado', patenteNome: 'Soldado', subnivel: 4, romano: 'IV',
            nome: 'Soldado IV', codigo: 'S4', meta: 320,
            ornamento: 'Aço nobre com cantoneiras douradas, elmo e 4 gemas.'
        },

        {
            indice: 9, patente: 'veterano', patenteNome: 'Veterano', subnivel: 1, romano: 'I',
            nome: 'Veterano I', codigo: 'V1', meta: 380,
            ornamento: 'Safira real com moldura rúnica simples e 1 estrela.'
        },
        {
            indice: 10, patente: 'veterano', patenteNome: 'Veterano', subnivel: 2, romano: 'II',
            nome: 'Veterano II', codigo: 'V2', meta: 440,
            ornamento: 'Safira real com ramos de louro e 2 estrelas.'
        },
        {
            indice: 11, patente: 'veterano', patenteNome: 'Veterano', subnivel: 3, romano: 'III',
            nome: 'Veterano III', codigo: 'V3', meta: 500,
            ornamento: 'Safira real com louros duplos, halo azul e 3 estrelas.'
        },

        {
            indice: 12, patente: 'campeao', patenteNome: 'Campeão', subnivel: 1, romano: 'I',
            nome: 'Campeão I', codigo: 'C1', meta: 620,
            ornamento: 'Ametista imperial com pontas forjadas e 1 rubi real.'
        },
        {
            indice: 13, patente: 'campeao', patenteNome: 'Campeão', subnivel: 2, romano: 'II',
            nome: 'Campeão II', codigo: 'C2', meta: 750,
            ornamento: 'Ametista imperial com asas abertas, diadema e 2 rubis.'
        },

        {
            indice: 14, patente: 'soberano', patenteNome: 'Soberano', subnivel: 1, romano: '',
            nome: 'Soberano', codigo: 'SB', meta: null,
            ornamento: 'Ouro solar supremo com coroa real, asas e aura radiante.'
        }
    ]);

    const LIMITES_SUBNIVEL = Object.freeze({
        recruta: 5,
        soldado: 4,
        veterano: 3,
        campeao: 2,
        soberano: 1
    });

    /* Ordem visual da pirâmide: do topo (Soberano) até a base (Recruta) */
    const PATENTES_GRUPOS = Object.freeze([
        { chave: 'soberano', nome: 'Soberano', total: 1 },
        { chave: 'campeao',  nome: 'Campeão',  total: 2 },
        { chave: 'veterano', nome: 'Veterano', total: 3 },
        { chave: 'soldado',  nome: 'Soldado',  total: 4 },
        { chave: 'recruta',  nome: 'Recruta',  total: 5 }
    ]);

    /* Fórmula modular de pontos de maestria por partida (isolada do Ranking Global) */
    const CONFIG_PONTOS_MAESTRIA = {
        basePrimeiroSubnivel: 100,
        vitoria: 25,
        derrotaLutaReal: 10,
        bonusCombateMin: 5,
        bonusCombateMax: 15,
        tetoPorPartida: 40,
        tempoMinimoSeg: 8,
        danoMinimo: 1,
        ticksAtividadeMin: 18
    };

    const PALETAS_PATENTE = Object.freeze({
        recruta: {
            topo: '#b8855a', base: '#5f3b22', borda: '#d8ab7e', bordaEscura: '#3c2414',
            brasao: '#f0cfa6', gema: '#ffce8a', aura: 'rgba(216,171,126,0.28)', faixa: '#3f2616'
        },
        soldado: {
            topo: '#a8bed8', base: '#465d78', borda: '#d7e6f7', bordaEscura: '#243447',
            brasao: '#eef5fc', gema: '#8be2ff', aura: 'rgba(139,226,255,0.28)', faixa: '#1f3246'
        },
        veterano: {
            topo: '#48a4f2', base: '#15447a', borda: '#a8dcff', bordaEscura: '#0c2342',
            brasao: '#e3f4ff', gema: '#5ef2ff', aura: 'rgba(72,164,242,0.34)', faixa: '#0e2c52'
        },
        campeao: {
            topo: '#c06ef7', base: '#4b1a7a', borda: '#ecc9ff', bordaEscura: '#290d45',
            brasao: '#f6e7ff', gema: '#ff6ba9', aura: 'rgba(192,110,247,0.36)', faixa: '#341054'
        },
        soberano: {
            topo: '#ffe680', base: '#b87614', borda: '#fff6c2', bordaEscura: '#5c3804',
            brasao: '#fff9de', gema: '#ff5252', aura: 'rgba(255,214,82,0.48)', faixa: '#4d2b02'
        }
    });

    const RESET_PARCIAL_SUBNIVEIS = 5;
    const REGEX_TEMPORADA = /^\d{4}-(0[1-9]|1[0-2])$/;
    const listeners = [];
    let estado = criarEstadoPadrao();
    let indiceInspecao = 0;
    let modoVisualizacao = 'piramide';
    let abaAtiva = 'escada';
    let ondeEstouAberto = false;
    let painelAberto = false;
    let eventosInicializados = false;

    function obterTemporadaMes(dataRef){
        const dt = dataRef instanceof Date ? dataRef : (dataRef ? new Date(dataRef) : new Date());
        const ano = dt.getUTCFullYear();
        const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
        return ano + '-' + mes;
    }

    function encontrarIndice(patente, subnivel){
        const pat = String(patente || '').trim().toLowerCase();
        const sub = parseInt(subnivel, 10);
        return ESCADA_PATENTES.findIndex(d => d.patente === pat && d.subnivel === sub);
    }

    function criarEstadoPadrao(){
        const inicial = ESCADA_PATENTES[0];
        return {
            patente_atual: inicial.patente,
            subnivel_atual: inicial.subnivel,
            pontos_patente: 0,
            temporada_atual: obterTemporadaMes(),
            pico_patente_temporada: inicial.patente,
            pico_subnivel_temporada: inicial.subnivel,
            pontos_temporada_atual: 0,
            historico_mensal: [],
            historico_desbloqueios: [{
                codigo: inicial.codigo,
                patente: inicial.patente,
                subnivel: inicial.subnivel,
                nome: inicial.nome,
                desbloqueado_em: new Date().toISOString(),
                origem: 'inicial'
            }],
            atualizado_em: new Date().toISOString()
        };
    }

    function normalizarHistoricoMensal(lista){
        if(!Array.isArray(lista)) return [];
        const mapa = {};
        for(let i = 0; i < lista.length; i++){
            const item = lista[i];
            if(!item || typeof item !== 'object') continue;
            const tid = String(item.temporada_id || item.temporadaId || '').trim();
            if(!REGEX_TEMPORADA.test(tid)) continue;
            const idxAlc = Math.max(0, encontrarIndice(item.patente_alcancada || 'recruta', item.subnivel_alcancado || 1));
            const dAlc = ESCADA_PATENTES[idxAlc];
            const idxPico = Math.max(idxAlc, encontrarIndice(item.pico_patente || dAlc.patente, item.pico_subnivel || dAlc.subnivel));
            const dPico = ESCADA_PATENTES[idxPico];
            const idxPos = Math.max(0, encontrarIndice(item.patente_pos_reset || dAlc.patente, item.subnivel_pos_reset || dAlc.subnivel));
            const dPos = ESCADA_PATENTES[idxPos];
            const pts = Math.max(0, Math.min(1000000, parseInt(item.pontos_obtidos_temporada !== undefined ? item.pontos_obtidos_temporada : 0, 10) || 0));
            const resetQtd = Math.max(0, Math.min(RESET_PARCIAL_SUBNIVEIS, parseInt(item.reset_aplicado_subniveis !== undefined ? item.reset_aplicado_subniveis : 0, 10) || 0));
            mapa[tid] = {
                temporada_id: tid,
                patente_alcancada: dAlc.patente,
                subnivel_alcancado: dAlc.subnivel,
                codigo_alcancado: dAlc.codigo,
                pico_patente: dPico.patente,
                pico_subnivel: dPico.subnivel,
                pico_codigo: dPico.codigo,
                pontos_obtidos_temporada: pts,
                reset_aplicado_subniveis: resetQtd,
                patente_pos_reset: dPos.patente,
                subnivel_pos_reset: dPos.subnivel,
                codigo_pos_reset: dPos.codigo,
                encerrado_em: typeof item.encerrado_em === 'string' && item.encerrado_em.trim() ? item.encerrado_em.trim().slice(0, 40) : new Date().toISOString()
            };
        }
        return Object.keys(mapa).sort((a, b) => b.localeCompare(a)).map(k => mapa[k]);
    }

    function normalizarHistorico(bruto, idxAtual){
        const lista = Array.isArray(bruto) ? bruto : [];
        const limpo = [];
        const vistos = {};

        for(let i = 0; i < lista.length; i++){
            const item = lista[i];
            if(!item || typeof item !== 'object') continue;
            const pat = String(item.patente || item.patente_atual || '').trim().toLowerCase();
            const sub = parseInt(item.subnivel !== undefined ? item.subnivel : item.subnivel_atual, 10);
            if(!LIMITES_SUBNIVEL[pat] || !Number.isFinite(sub) || sub < 1 || sub > LIMITES_SUBNIVEL[pat]) continue;
            const idx = encontrarIndice(pat, sub);
            if(idx < 0) continue;
            const d = ESCADA_PATENTES[idx];
            if(vistos[d.codigo]) continue;
            vistos[d.codigo] = true;
            limpo.push({
                codigo: d.codigo,
                patente: d.patente,
                subnivel: d.subnivel,
                nome: d.nome,
                desbloqueado_em: typeof item.desbloqueado_em === 'string' && item.desbloqueado_em.trim()
                    ? item.desbloqueado_em.trim().slice(0, 40)
                    : new Date().toISOString(),
                origem: typeof item.origem === 'string' && item.origem.trim()
                    ? item.origem.trim().slice(0, 60)
                    : 'progressao'
            });
        }

        const limite = Math.max(0, Math.min(ESCADA_PATENTES.length - 1, idxAtual));
        for(let i = 0; i <= limite; i++){
            const d = ESCADA_PATENTES[i];
            if(!vistos[d.codigo]){
                vistos[d.codigo] = true;
                limpo.push({
                    codigo: d.codigo,
                    patente: d.patente,
                    subnivel: d.subnivel,
                    nome: d.nome,
                    desbloqueado_em: new Date().toISOString(),
                    origem: i === 0 ? 'inicial' : 'sequencial'
                });
            }
        }

        limpo.sort((a, b) => encontrarIndice(a.patente, a.subnivel) - encontrarIndice(b.patente, b.subnivel));
        return limpo.slice(0, ESCADA_PATENTES.length);
    }

    function normalizarEstado(bruto){
        const d = bruto && typeof bruto === 'object' ? bruto : {};
        let pat = String(d.patente_atual !== undefined ? d.patente_atual : (d.patenteAtual || 'recruta')).trim().toLowerCase();
        if(!LIMITES_SUBNIVEL[pat]) pat = 'recruta';
        let sub = parseInt(d.subnivel_atual !== undefined ? d.subnivel_atual : (d.subnivelAtual !== undefined ? d.subnivelAtual : 1), 10);
        if(!Number.isFinite(sub) || sub < 1) sub = 1;
        if(sub > LIMITES_SUBNIVEL[pat]) sub = LIMITES_SUBNIVEL[pat];
        let pontos = parseInt(d.pontos_patente !== undefined ? d.pontos_patente : (d.pontosPatente !== undefined ? d.pontosPatente : 0), 10);
        if(!Number.isFinite(pontos) || pontos < 0) pontos = 0;
        if(pontos > 1000000) pontos = 1000000;
        const idx = encontrarIndice(pat, sub);
        const hist = normalizarHistorico(d.historico_desbloqueios !== undefined ? d.historico_desbloqueios : d.historicoDesbloqueios, idx >= 0 ? idx : 0);
        const tempAtual = REGEX_TEMPORADA.test(String(d.temporada_atual || d.temporadaAtual || ''))
            ? String(d.temporada_atual || d.temporadaAtual)
            : obterTemporadaMes();
        const picoPatRaw = String(d.pico_patente_temporada || d.picoPatenteTemporada || pat).trim().toLowerCase();
        const picoPat = LIMITES_SUBNIVEL[picoPatRaw] ? picoPatRaw : pat;
        const picoSubRaw = parseInt(d.pico_subnivel_temporada !== undefined ? d.pico_subnivel_temporada : (d.picoSubnivelTemporada !== undefined ? d.picoSubnivelTemporada : sub), 10);
        const picoSub = (Number.isFinite(picoSubRaw) && picoSubRaw >= 1 && picoSubRaw <= LIMITES_SUBNIVEL[picoPat]) ? picoSubRaw : sub;
        const idxPico = Math.max(idx >= 0 ? idx : 0, encontrarIndice(picoPat, picoSub));
        const dPico = ESCADA_PATENTES[idxPico] || ESCADA_PATENTES[0];
        const ptsTemp = Math.max(0, Math.min(1000000, parseInt(d.pontos_temporada_atual !== undefined ? d.pontos_temporada_atual : (d.pontosTemporadaAtual || 0), 10) || 0));
        const histMensal = normalizarHistoricoMensal(d.historico_mensal !== undefined ? d.historico_mensal : d.historicoMensal);
        return {
            patente_atual: pat,
            subnivel_atual: sub,
            pontos_patente: pontos,
            temporada_atual: tempAtual,
            pico_patente_temporada: dPico.patente,
            pico_subnivel_temporada: dPico.subnivel,
            pontos_temporada_atual: ptsTemp,
            historico_mensal: histMensal,
            historico_desbloqueios: hist,
            atualizado_em: typeof d.atualizado_em === 'string' && d.atualizado_em.trim() ? d.atualizado_em : new Date().toISOString()
        };
    }

    function carregarLocal(){
        try{
            const raw = localStorage.getItem(CHAVE_LOCAL);
            if(!raw) return criarEstadoPadrao();
            return normalizarEstado(JSON.parse(raw));
        }catch(_e){
            return criarEstadoPadrao();
        }
    }

    function salvarLocal(){
        try{
            localStorage.setItem(CHAVE_LOCAL, JSON.stringify(estado));
        }catch(_e){}
    }

    function notificarAlteracao(){
        const snap = exportar();
        for(let i = 0; i < listeners.length; i++){
            try{ listeners[i](snap); }catch(_e){}
        }
    }

    function aoAlterar(cb){
        if(typeof cb === 'function') listeners.push(cb);
    }

    function exportar(){
        return {
            patente_atual: estado.patente_atual,
            subnivel_atual: estado.subnivel_atual,
            pontos_patente: estado.pontos_patente,
            temporada_atual: estado.temporada_atual,
            pico_patente_temporada: estado.pico_patente_temporada,
            pico_subnivel_temporada: estado.pico_subnivel_temporada,
            pontos_temporada_atual: estado.pontos_temporada_atual,
            historico_mensal: (estado.historico_mensal || []).map(item => ({ ...item })),
            historico_desbloqueios: estado.historico_desbloqueios.map(item => ({ ...item })),
            atualizado_em: estado.atualizado_em
        };
    }

    /**
     * Virada automática mensal (YYYY-MM UTC):
     * - Registra patente/subnível alcançados, pico e pontos obtidos no mês encerrado.
     * - Aplica reset parcial de -5 subníveis (nunca zera abaixo de R1 e nunca apaga o histórico).
     */
    function verificarViradaTemporada(dataRef){
        const mesAtual = obterTemporadaMes(dataRef);
        const tempAtual = REGEX_TEMPORADA.test(String(estado.temporada_atual || ''))
            ? estado.temporada_atual
            : mesAtual;
        if(tempAtual >= mesAtual){
            return { virou: false, registro: null, estado: exportar() };
        }

        const idxAtual = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));
        const dAlcancado = ESCADA_PATENTES[idxAtual];
        const idxPico = Math.max(idxAtual, encontrarIndice(estado.pico_patente_temporada, estado.pico_subnivel_temporada));
        const dPico = ESCADA_PATENTES[idxPico];
        const idxPos = Math.max(0, idxAtual - RESET_PARCIAL_SUBNIVEIS);
        const dPos = ESCADA_PATENTES[idxPos];
        const queda = idxAtual - idxPos;
        const agoraIso = (dataRef instanceof Date ? dataRef : (dataRef ? new Date(dataRef) : new Date())).toISOString();

        const registro = {
            temporada_id: tempAtual,
            patente_alcancada: dAlcancado.patente,
            subnivel_alcancado: dAlcancado.subnivel,
            codigo_alcancado: dAlcancado.codigo,
            pico_patente: dPico.patente,
            pico_subnivel: dPico.subnivel,
            pico_codigo: dPico.codigo,
            pontos_obtidos_temporada: Math.max(0, Number(estado.pontos_temporada_atual) || 0),
            reset_aplicado_subniveis: queda,
            patente_pos_reset: dPos.patente,
            subnivel_pos_reset: dPos.subnivel,
            codigo_pos_reset: dPos.codigo,
            encerrado_em: agoraIso
        };

        const histMensal = normalizarHistoricoMensal([registro].concat(estado.historico_mensal || []));
        estado = {
            ...estado,
            patente_atual: dPos.patente,
            subnivel_atual: dPos.subnivel,
            pontos_patente: 0,
            temporada_atual: mesAtual,
            pico_patente_temporada: dPos.patente,
            pico_subnivel_temporada: dPos.subnivel,
            pontos_temporada_atual: 0,
            historico_mensal: histMensal,
            atualizado_em: agoraIso
        };
        indiceInspecao = idxPos;
        salvarLocal();
        atualizarBadge();
        if(painelAberto) renderizar();
        notificarAlteracao();
        return { virou: true, registro, estado: exportar() };
    }

    /**
     * Avalia uma partida com regra anti-farm e teto máximo de +40 pontos.
     * - Vitória (bot ou online): +25
     * - Derrota com luta real: +10
     * - Bônus de combate (dano causado + tempo de duelo): +5 a +15
     * - Anti-farm (partida muito curta, inatividade ou zero dano): 0 pontos
     */
    function avaliarPartida(resumo){
        const r = resumo && typeof resumo === 'object' ? resumo : {};
        const venceu = !!r.venceu;
        const danoCausado = Math.max(0, Number(r.danoCausado) || 0);
        const duracaoSeg = Math.max(0, Number(r.duracaoSeg) || 0);

        if(
            r.inativo === true ||
            (r.ticksComAcaoJogador !== undefined && Number(r.ticksComAcaoJogador) < CONFIG_PONTOS_MAESTRIA.ticksAtividadeMin)
        ){
            return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'inatividade' };
        }
        if(duracaoSeg < CONFIG_PONTOS_MAESTRIA.tempoMinimoSeg){
            return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'partida_curta' };
        }
        if(danoCausado < CONFIG_PONTOS_MAESTRIA.danoMinimo){
            return { pontos: 0, base: 0, bonusCombate: 0, bloqueadoAntiFarm: true, motivoAntiFarm: 'zero_dano' };
        }

        const base = venceu ? CONFIG_PONTOS_MAESTRIA.vitoria : CONFIG_PONTOS_MAESTRIA.derrotaLutaReal;

        let bonusDano = 3;
        if(danoCausado >= 100) bonusDano = 9;
        else if(danoCausado >= 75) bonusDano = 7;
        else if(danoCausado >= 40) bonusDano = 5;

        let bonusTempo = 2;
        if(duracaoSeg >= 30) bonusTempo = 6;
        else if(duracaoSeg >= 18) bonusTempo = 4;

        const bonusCombate = Math.max(
            CONFIG_PONTOS_MAESTRIA.bonusCombateMin,
            Math.min(CONFIG_PONTOS_MAESTRIA.bonusCombateMax, bonusDano + bonusTempo)
        );
        const pontos = Math.min(CONFIG_PONTOS_MAESTRIA.tetoPorPartida, base + bonusCombate);

        return {
            pontos,
            base,
            bonusCombate,
            bloqueadoAntiFarm: false,
            motivoAntiFarm: null
        };
    }

    function calcularGanhoPontosPartida(resumo){
        return avaliarPartida(resumo).pontos;
    }

    /**
     * Avança estritamente um subnível por vez, sem pular nenhum degrau.
     */
    function adicionarPontos(pontosGanhos, origem){
        verificarViradaTemporada();
        const ganho = Math.max(0, Math.floor(Number(pontosGanhos) || 0));
        let idx = encontrarIndice(estado.patente_atual, estado.subnivel_atual);
        if(idx < 0) idx = 0;

        let pontos = estado.pontos_patente + ganho;
        const historico = estado.historico_desbloqueios.map(item => ({ ...item }));
        const vistos = {};
        for(let i = 0; i < historico.length; i++) vistos[historico[i].codigo] = true;

        const novosDesbloqueios = [];
        const agora = new Date().toISOString();
        const tagOrigem = String(origem || 'partida').slice(0, 60);

        while(idx < ESCADA_PATENTES.length - 1){
            const atual = ESCADA_PATENTES[idx];
            if(atual.meta === null || pontos < atual.meta) break;
            pontos -= atual.meta;
            idx += 1;
            const proximo = ESCADA_PATENTES[idx];
            const registro = {
                codigo: proximo.codigo,
                patente: proximo.patente,
                subnivel: proximo.subnivel,
                nome: proximo.nome,
                desbloqueado_em: agora,
                origem: tagOrigem
            };
            novosDesbloqueios.push(registro);
            if(!vistos[proximo.codigo]){
                vistos[proximo.codigo] = true;
                historico.push(registro);
            }
        }

        const degrauFinal = ESCADA_PATENTES[idx];
        const idxPicoAnt = Math.max(0, encontrarIndice(estado.pico_patente_temporada, estado.pico_subnivel_temporada));
        const dPicoNovo = idx >= idxPicoAnt ? degrauFinal : ESCADA_PATENTES[idxPicoAnt];
        estado = {
            patente_atual: degrauFinal.patente,
            subnivel_atual: degrauFinal.subnivel,
            pontos_patente: pontos,
            temporada_atual: estado.temporada_atual || obterTemporadaMes(),
            pico_patente_temporada: dPicoNovo.patente,
            pico_subnivel_temporada: dPicoNovo.subnivel,
            pontos_temporada_atual: Math.max(0, Number(estado.pontos_temporada_atual) || 0) + ganho,
            historico_mensal: (estado.historico_mensal || []).map(item => ({ ...item })),
            historico_desbloqueios: historico,
            atualizado_em: agora
        };

        if(novosDesbloqueios.length > 0 && !painelAberto){
            indiceInspecao = idx;
        }
        salvarLocal();
        atualizarBadge();
        if(painelAberto) renderizar();
        notificarAlteracao();

        return {
            pontosAdicionados: ganho,
            subiuNivel: novosDesbloqueios.length > 0,
            novosDesbloqueios,
            estado: exportar()
        };
    }

    function registrarPartida(resumoPartida){
        const avaliacao = avaliarPartida(resumoPartida);
        if(avaliacao.bloqueadoAntiFarm || avaliacao.pontos <= 0){
            return {
                pontosAdicionados: 0,
                bloqueadoAntiFarm: true,
                motivoAntiFarm: avaliacao.motivoAntiFarm,
                avaliacao,
                subiuNivel: false,
                novosDesbloqueios: [],
                estado: exportar()
            };
        }
        const origem = (resumoPartida && resumoPartida.modo === 'online') ? 'partida_online' : 'partida_bot';
        const resultado = adicionarPontos(avaliacao.pontos, origem);
        return {
            ...resultado,
            bloqueadoAntiFarm: false,
            motivoAntiFarm: null,
            avaliacao
        };
    }

    function obterOndeEstou(){
        const idx = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));
        const degrauAtual = ESCADA_PATENTES[idx];
        const ehMaximo = idx >= ESCADA_PATENTES.length - 1 || degrauAtual.meta === null;
        const proximoDegrau = ehMaximo ? null : ESCADA_PATENTES[idx + 1];
        const pontosMeta = ehMaximo ? null : degrauAtual.meta;
        const pontosAtuais = estado.pontos_patente;
        const pontosFaltando = ehMaximo ? 0 : Math.max(0, pontosMeta - pontosAtuais);
        const percentual = ehMaximo ? 100 : Math.max(0, Math.min(100, Math.round((pontosAtuais / pontosMeta) * 100)));

        return {
            degrauAtual,
            indiceAtual: idx,
            totalDegraus: ESCADA_PATENTES.length,
            pontosAtuais,
            pontosMeta,
            pontosFaltando,
            percentual,
            proximoDegrau,
            ehMaximo,
            totalDesbloqueados: estado.historico_desbloqueios.length,
            historico: estado.historico_desbloqueios.map(item => ({ ...item }))
        };
    }

    /* ---------------- Renderizador vetorial SVG de Escudos ---------------- */
    function renderizarEscudoSvg(degrau, tamanho){
        const d = degrau || ESCADA_PATENTES[0];
        const p = PALETAS_PATENTE[d.patente] || PALETAS_PATENTE.recruta;
        const s = d.subnivel || 1;
        const w = Number(tamanho) > 0 ? Number(tamanho) : 160;
        const h = Math.round(w * 1.14);
        const gid = 'pat-' + d.codigo + '-' + w;

        /* Silhueta principal do escudo medieval variando por patente */
        const pathExterno = d.patente === 'soberano'
            ? 'M60 12 L106 24 L102 68 Q94 102 60 122 Q26 102 18 68 L14 24 Z'
            : (d.patente === 'campeao'
                ? 'M60 14 L104 26 L99 70 Q92 100 60 120 Q28 100 21 70 L16 26 Z'
                : (d.patente === 'veterano'
                    ? 'M60 16 L102 28 L97 72 Q90 99 60 118 Q30 99 23 72 L18 28 Z'
                    : (d.patente === 'soldado'
                        ? 'M60 18 L100 28 L96 72 Q89 98 60 116 Q31 98 24 72 L20 28 Z'
                        : 'M24 24 L96 24 L96 68 Q92 96 60 114 Q28 96 24 68 Z')));

        const pathInterno = d.patente === 'soberano'
            ? 'M60 21 L98 31 L94 67 Q87 94 60 112 Q33 94 26 67 L22 31 Z'
            : 'M60 25 L92 33 L88 68 Q83 92 60 107 Q37 92 32 68 L28 33 Z';

        /* Ornamentos de moldura exclusivos por subnível e patente */
        let ornamentos = '';

        /* Halo / aura atrás do escudo para estágios mais altos */
        if(d.patente === 'soberano' || (d.patente === 'campeao' && s >= 2) || (d.patente === 'veterano' && s >= 3)){
            ornamentos += '<circle cx="60" cy="64" r="54" fill="' + p.aura + '" />';
        }

        /* Asas / louros / cantoneiras diferenciando cada estágio */
        if(d.patente === 'soberano'){
            ornamentos += '<path d="M18 46 L4 34 L10 56 L4 66 L19 72 Z" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="2" />';
            ornamentos += '<path d="M102 46 L116 34 L110 56 L116 66 L101 72 Z" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="2" />';
            ornamentos += '<path d="M38 18 L43 4 L52 13 L60 1 L68 13 L77 4 L82 18 Z" fill="' + p.topo + '" stroke="' + p.bordaEscura + '" stroke-width="2" />';
        } else if(d.patente === 'campeao'){
            ornamentos += '<path d="M16 40 L6 30 L12 52 L17 62 Z" fill="' + p.borda + '" opacity="0.88" />';
            ornamentos += '<path d="M104 40 L114 30 L108 52 L103 62 Z" fill="' + p.borda + '" opacity="0.88" />';
            if(s >= 2){
                ornamentos += '<path d="M40 16 L46 5 L60 12 L74 5 L80 16 Z" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="1.5" />';
                ornamentos += '<path d="M12 68 L5 78 L18 82 Z" fill="' + p.gema + '" opacity="0.9" />';
                ornamentos += '<path d="M108 68 L115 78 L102 82 Z" fill="' + p.gema + '" opacity="0.9" />';
            }
        } else if(d.patente === 'veterano'){
            if(s >= 2){
                ornamentos += '<path d="M19 82 Q6 60 19 34" fill="none" stroke="' + p.borda + '" stroke-width="3" stroke-linecap="round" />';
                ornamentos += '<path d="M101 82 Q114 60 101 34" fill="none" stroke="' + p.borda + '" stroke-width="3" stroke-linecap="round" />';
            }
            if(s >= 3){
                ornamentos += '<path d="M14 90 Q1 60 15 26" fill="none" stroke="' + p.gema + '" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 3" />';
                ornamentos += '<path d="M106 90 Q119 60 105 26" fill="none" stroke="' + p.gema + '" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 3" />';
                ornamentos += '<polygon points="60,3 64,13 74,13 66,18 69,27 60,21 51,27 54,18 46,13 56,13" fill="' + p.gema + '" stroke="' + p.bordaEscura + '" stroke-width="1" />';
            }
        } else if(d.patente === 'soldado'){
            if(s >= 3){
                ornamentos += '<path d="M22 46 L10 38 L14 58 L22 60 Z" fill="' + p.borda + '" opacity="0.82" />';
                ornamentos += '<path d="M98 46 L110 38 L106 58 L98 60 Z" fill="' + p.borda + '" opacity="0.82" />';
            }
            if(s >= 4){
                ornamentos += '<path d="M44 19 L60 7 L76 19 Z" fill="#ffd98a" stroke="' + p.bordaEscura + '" stroke-width="1.5" />';
            }
        } else {
            /* Recruta: reforços progressivos de borda e crista até V */
            if(s >= 3){
                ornamentos += '<polygon points="20,20 33,20 20,33" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="1.2" />';
                ornamentos += '<polygon points="100,20 87,20 100,33" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="1.2" />';
            }
            if(s >= 5){
                ornamentos += '<path d="M42 24 L60 9 L78 24 Z" fill="' + p.borda + '" stroke="' + p.bordaEscura + '" stroke-width="1.5" />';
            }
        }

        /* Moldura dupla para subníveis pares e superiores */
        const strokeExterno = s >= 4 || d.patente === 'soberano' ? 4.2 : (s >= 2 ? 3.4 : 2.6);
        const molduraInternaExtra = (s >= 2 || d.patente !== 'recruta')
            ? '<path d="' + pathInterno + '" fill="none" stroke="' + p.borda + '" stroke-width="' + (s >= 4 ? 2.4 : 1.5) + '" stroke-opacity="0.82" />'
            : '';

        /* Brasão central específico por patente */
        let brasao = '';
        if(d.patente === 'recruta'){
            brasao = '<path d="M60 36 L65 48 L63 72 L57 72 L55 48 Z" fill="' + p.brasao + '" opacity="0.92" />' +
                     '<rect x="49" y="66" width="22" height="5" rx="2" fill="' + p.borda + '" />';
        } else if(d.patente === 'soldado'){
            brasao = '<path d="M46 42 L74 72 M74 42 L46 72" stroke="' + p.brasao + '" stroke-width="5.2" stroke-linecap="round" />' +
                     '<circle cx="60" cy="57" r="6" fill="' + p.gema + '" stroke="' + p.bordaEscura + '" stroke-width="1.6" />';
        } else if(d.patente === 'veterano'){
            brasao = '<polygon points="60,34 74,56 60,76 46,56" fill="' + p.brasao + '" stroke="' + p.bordaEscura + '" stroke-width="1.8" />' +
                     '<polygon points="60,41 68,56 60,69 52,56" fill="' + p.gema + '" opacity="0.9" />';
        } else if(d.patente === 'campeao'){
            brasao = '<path d="M44 68 L48 44 L60 54 L72 44 L76 68 Z" fill="' + p.brasao + '" stroke="' + p.bordaEscura + '" stroke-width="1.8" />' +
                     '<circle cx="60" cy="60" r="5" fill="' + p.gema + '" />';
        } else {
            brasao = '<path d="M38 69 L42 40 L52 52 L60 34 L68 52 L78 40 L82 69 Z" fill="' + p.brasao + '" stroke="' + p.bordaEscura + '" stroke-width="2" />' +
                     '<circle cx="60" cy="59" r="6.5" fill="' + p.gema + '" stroke="' + p.bordaEscura + '" stroke-width="1.5" />';
        }

        /* Pinos / gemas correspondendo ao número exato do subnível */
        let gemas = '';
        const qtdGemas = d.patente === 'soberano' ? 3 : s;
        const espaco = 14;
        const inicioX = 60 - ((qtdGemas - 1) * espaco) / 2;
        for(let i = 0; i < qtdGemas; i++){
            const gx = inicioX + i * espaco;
            const gy = d.patente === 'soberano' ? 98 : 30;
            const raio = d.patente === 'soberano' ? 4.2 : 3.4;
            gemas += '<circle cx="' + gx.toFixed(1) + '" cy="' + gy + '" r="' + raio + '" fill="' + p.gema + '" stroke="' + p.bordaEscura + '" stroke-width="1.2" />';
        }

        /* Faixa inferior com identificador curto (R1..R5, S1..S4, V1..V3, C1..C2, SB) */
        const faixa = '<rect x="33" y="76" width="54" height="19" rx="9.5" fill="' + p.faixa + '" stroke="' + p.borda + '" stroke-width="1.8" />' +
                      '<text x="60" y="90" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="900" fill="' + p.brasao + '" letter-spacing="0.6">' + d.codigo + '</text>';

        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 136" width="' + w + '" height="' + h + '" ' +
               'data-codigo="' + d.codigo + '" data-patente="' + d.patente + '" data-subnivel="' + s + '" ' +
               'role="img" aria-label="Escudo ' + d.nome + ' (' + d.codigo + ')">' +
               '<defs>' +
                 '<linearGradient id="' + gid + '-bg" x1="0%" y1="0%" x2="0%" y2="100%">' +
                   '<stop offset="0%" stop-color="' + p.topo + '" />' +
                   '<stop offset="100%" stop-color="' + p.base + '" />' +
                 '</linearGradient>' +
                 '<linearGradient id="' + gid + '-sheen" x1="0%" y1="0%" x2="100%" y2="100%">' +
                   '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.32" />' +
                   '<stop offset="48%" stop-color="#ffffff" stop-opacity="0.06" />' +
                   '<stop offset="100%" stop-color="#000000" stop-opacity="0.18" />' +
                 '</linearGradient>' +
               '</defs>' +
               ornamentos +
               '<path d="' + pathExterno + '" fill="url(#' + gid + '-bg)" stroke="' + p.borda + '" stroke-width="' + strokeExterno + '" stroke-linejoin="round" />' +
               '<path d="' + pathExterno + '" fill="url(#' + gid + '-sheen)" />' +
               molduraInternaExtra +
               brasao +
               gemas +
               faixa +
               '</svg>';
    }

    /* ---------------- Controles de inspeção (sem alterar progresso) ---------------- */
    function inspecionarIndice(idx){
        const n = Math.max(0, Math.min(ESCADA_PATENTES.length - 1, parseInt(idx, 10) || 0));
        indiceInspecao = n;
        if(painelAberto) renderizar();
        return ESCADA_PATENTES[indiceInspecao];
    }

    function inspecionarAnterior(){
        return inspecionarIndice(indiceInspecao - 1);
    }

    function inspecionarProximo(){
        return inspecionarIndice(indiceInspecao + 1);
    }

    function definirVisualizacao(modo){
        modoVisualizacao = (modo === 'regua') ? 'regua' : 'piramide';
        if(painelAberto) renderizar();
        return modoVisualizacao;
    }

    function alternarVisualizacao(){
        return definirVisualizacao(modoVisualizacao === 'piramide' ? 'regua' : 'piramide');
    }

    function abrirOndeEstou(){
        ondeEstouAberto = true;
        renderizarOndeEstou();
    }

    function fecharOndeEstou(){
        ondeEstouAberto = false;
        renderizarOndeEstou();
    }

    function alternarOndeEstou(){
        ondeEstouAberto = !ondeEstouAberto;
        renderizarOndeEstou();
        return ondeEstouAberto;
    }

    function irParaOndeEstou(){
        const atual = obterOndeEstou();
        indiceInspecao = atual.indiceAtual;
        if(painelAberto) renderizar();
        return atual.degrauAtual;
    }

    /* ---------------- Renderização de DOM ---------------- */
    function atualizarBadge(){
        const badge = document.getElementById('patentes-badge');
        if(!badge) return;
        const onde = obterOndeEstou();
        badge.textContent = onde.degrauAtual.codigo;
    }

    function renderizarOndeEstou(){
        const sub = document.getElementById('patentes-submenu-onde-estou');
        const btn = document.getElementById('btn-patentes-onde-estou');
        if(btn) btn.setAttribute('aria-expanded', ondeEstouAberto ? 'true' : 'false');
        if(!sub) return;
        sub.classList.toggle('hidden', !ondeEstouAberto);
        if(!ondeEstouAberto) return;

        const onde = obterOndeEstou();
        const escudo = document.getElementById('patentes-onde-escudo');
        const codigo = document.getElementById('patentes-onde-codigo');
        const titulo = document.getElementById('patentes-onde-titulo');
        const prox = document.getElementById('patentes-onde-proximo');
        const fill = document.getElementById('patentes-onde-barra-fill');
        const barra = fill ? fill.parentElement : null;
        const faltam = document.getElementById('patentes-onde-faltam');
        const hist = document.getElementById('patentes-onde-historico');

        if(escudo) escudo.innerHTML = renderizarEscudoSvg(onde.degrauAtual, 68);
        if(codigo) codigo.textContent = onde.degrauAtual.codigo;
        if(titulo) titulo.textContent = onde.degrauAtual.nome;
        if(prox){
            prox.textContent = onde.ehMaximo
                ? 'Você alcançou o ápice da Maestria Individual!'
                : ('Próximo degrau: ' + onde.proximoDegrau.nome + ' (' + onde.proximoDegrau.codigo + ')');
        }
        if(fill) fill.style.width = onde.percentual + '%';
        if(barra) barra.setAttribute('aria-valuenow', String(onde.percentual));
        if(faltam){
            faltam.textContent = onde.ehMaximo
                ? (onde.pontosAtuais + ' pts acumulados no topo')
                : (onde.pontosAtuais + ' / ' + onde.pontosMeta + ' pts — faltam ' + onde.pontosFaltando + ' pontos');
        }
        if(hist){
            hist.textContent = 'Degraus desbloqueados: ' + onde.totalDesbloqueados + ' / ' + onde.totalDegraus;
        }
    }

    function renderizarPalco(){
        const onde = obterOndeEstou();
        const degrau = ESCADA_PATENTES[indiceInspecao] || onde.degrauAtual;
        const palco = document.getElementById('patentes-palco');
        const svgWrap = document.getElementById('patentes-palco-svg');
        const codigoEl = document.getElementById('patentes-palco-codigo');
        const statusEl = document.getElementById('patentes-palco-status');
        const nomeEl = document.getElementById('patentes-palco-nome');
        const ordemEl = document.getElementById('patentes-palco-ordem');
        const regraEl = document.getElementById('patentes-palco-regra');
        const ornamentoEl = document.getElementById('patentes-palco-ornamento');
        const btnAnt = document.getElementById('btn-patente-anterior');
        const btnProx = document.getElementById('btn-patente-proximo');

        if(palco) palco.setAttribute('data-patente', degrau.patente);
        if(svgWrap) svgWrap.innerHTML = renderizarEscudoSvg(degrau, 200);
        if(codigoEl) codigoEl.textContent = degrau.codigo;
        if(nomeEl) nomeEl.textContent = degrau.nome;
        if(ordemEl) ordemEl.textContent = 'Degrau ' + (degrau.indice + 1) + ' de ' + ESCADA_PATENTES.length + ' • Patente ' + degrau.patenteNome;
        if(ornamentoEl) ornamentoEl.textContent = degrau.ornamento;

        if(statusEl){
            statusEl.classList.remove('atual', 'desbloqueado', 'bloqueado');
            if(degrau.indice === onde.indiceAtual){
                statusEl.classList.add('atual');
                statusEl.textContent = 'SEU DEGRAU ATUAL';
            } else if(degrau.indice < onde.indiceAtual){
                statusEl.classList.add('desbloqueado');
                statusEl.textContent = 'DESBLOQUEADO';
            } else {
                statusEl.classList.add('bloqueado');
                statusEl.textContent = 'BLOQUEADO';
            }
        }

        if(regraEl){
            if(degrau.meta === null){
                regraEl.textContent = 'Nível máximo de Maestria Individual.';
            } else {
                const proximo = ESCADA_PATENTES[degrau.indice + 1];
                if(degrau.indice === onde.indiceAtual){
                    regraEl.textContent = 'Progresso: ' + onde.pontosAtuais + ' / ' + degrau.meta + ' pts (faltam ' + onde.pontosFaltando + ' para ' + proximo.nome + ')';
                } else {
                    regraEl.textContent = 'Meta: ' + degrau.meta + ' pontos para avançar a ' + proximo.nome;
                }
            }
        }

        if(btnAnt) btnAnt.disabled = indiceInspecao <= 0;
        if(btnProx) btnProx.disabled = indiceInspecao >= ESCADA_PATENTES.length - 1;
    }

    function criarBotaoNo(degrau, indiceAtual, ehRegua){
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.indice = String(degrau.indice);
        btn.dataset.codigo = degrau.codigo;
        const classes = [ehRegua ? 'patentes-regua-degrau' : 'patentes-no'];
        if(degrau.indice === indiceAtual) classes.push('atual');
        else if(degrau.indice < indiceAtual) classes.push('desbloqueado');
        else classes.push('bloqueado');
        if(degrau.indice === indiceInspecao) classes.push('inspecionado');
        btn.className = classes.join(' ');
        btn.title = degrau.nome + ' (' + degrau.codigo + ')' + (degrau.meta ? ' — ' + degrau.meta + ' pts' : ' — Ápice');
        if(ehRegua){
            const altura = 78 + degrau.indice * 8;
            btn.style.setProperty('--degrau-h', altura + 'px');
            btn.innerHTML =
                renderizarEscudoSvg(degrau, 34) +
                '<span class="patentes-no-codigo">' + degrau.codigo + '</span>' +
                '<span class="patentes-regua-meta">' + (degrau.meta === null ? 'MAX' : degrau.meta) + '</span>';
        } else {
            btn.innerHTML =
                renderizarEscudoSvg(degrau, 44) +
                '<span class="patentes-no-codigo">' + degrau.codigo + '</span>' +
                '<span class="patentes-no-nome">' + degrau.nome + '</span>';
        }
        btn.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            inspecionarIndice(degrau.indice);
        });
        return btn;
    }

    function renderizarEscada(){
        const visao = document.getElementById('patentes-escada-visao');
        const btnPir = document.getElementById('btn-patentes-modo-piramide');
        const btnReg = document.getElementById('btn-patentes-modo-regua');

        if(btnPir){
            const ativo = modoVisualizacao === 'piramide';
            btnPir.classList.toggle('ativo', ativo);
            btnPir.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        }
        if(btnReg){
            const ativo = modoVisualizacao === 'regua';
            btnReg.classList.toggle('ativo', ativo);
            btnReg.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        }
        if(!visao) return;

        const onde = obterOndeEstou();
        visao.innerHTML = '';

        if(modoVisualizacao === 'regua'){
            const scroll = document.createElement('div');
            scroll.className = 'patentes-regua-scroll';
            const regua = document.createElement('div');
            regua.className = 'patentes-regua';
            for(let i = 0; i < ESCADA_PATENTES.length; i++){
                regua.appendChild(criarBotaoNo(ESCADA_PATENTES[i], onde.indiceAtual, true));
            }
            scroll.appendChild(regua);
            visao.appendChild(scroll);
        } else {
            const piramide = document.createElement('div');
            piramide.className = 'patentes-piramide';
            for(let g = 0; g < PATENTES_GRUPOS.length; g++){
                const grp = PATENTES_GRUPOS[g];
                const wrap = document.createElement('div');
                wrap.className = 'patentes-fileira-wrap';
                const titulo = document.createElement('div');
                titulo.className = 'patentes-fileira-titulo';
                titulo.textContent = grp.nome + ' (' + grp.total + ')';
                wrap.appendChild(titulo);

                const fileira = document.createElement('div');
                fileira.className = 'patentes-fileira';
                const itens = ESCADA_PATENTES.filter(d => d.patente === grp.chave);
                for(let j = 0; j < itens.length; j++){
                    fileira.appendChild(criarBotaoNo(itens[j], onde.indiceAtual, false));
                }
                wrap.appendChild(fileira);
                piramide.appendChild(wrap);
            }
            visao.appendChild(piramide);
        }
    }

    function definirAba(aba){
        abaAtiva = (aba === 'historico') ? 'historico' : 'escada';
        if(painelAberto) renderizar();
        return abaAtiva;
    }

    function renderizarHistoricoTemporadas(){
        const cardAtual = document.getElementById('patentes-temporada-atual-card');
        const lista = document.getElementById('patentes-historico-lista');
        const onde = obterOndeEstou();
        const idxPico = Math.max(onde.indiceAtual, encontrarIndice(estado.pico_patente_temporada, estado.pico_subnivel_temporada));
        const dPico = ESCADA_PATENTES[idxPico] || onde.degrauAtual;

        if(cardAtual){
            cardAtual.innerHTML =
                '<div class="patentes-temp-info">' +
                    '<span class="patentes-temp-tag">Temporada em andamento • ' + (estado.temporada_atual || obterTemporadaMes()) + '</span>' +
                    '<strong>Atual: ' + onde.degrauAtual.nome + ' (' + onde.degrauAtual.codigo + ')</strong>' +
                    '<span class="patentes-temp-meta">Pico do mês: ' + dPico.nome + ' (' + dPico.codigo + ') • Pontos obtidos: ' + (estado.pontos_temporada_atual || 0) + ' pts</span>' +
                '</div>' +
                '<div class="patentes-temp-escudos">' +
                    '<div class="patentes-temp-escudo-item">' + renderizarEscudoSvg(onde.degrauAtual, 52) + '<span>ATUAL</span></div>' +
                    '<div class="patentes-temp-escudo-item">' + renderizarEscudoSvg(dPico, 52) + '<span>PICO</span></div>' +
                '</div>';
        }

        if(!lista) return;
        const hist = normalizarHistoricoMensal(estado.historico_mensal);
        lista.innerHTML = '';
        if(!hist.length){
            lista.innerHTML = '<p class="patentes-hist-vazio">Nenhuma temporada encerrada ainda. Ao final de ' + (estado.temporada_atual || obterTemporadaMes()) + ', seu escudo, pico e reset parcial (-5 subníveis) aparecerão aqui.</p>';
            return;
        }
        hist.forEach(item => {
            const dAlc = ESCADA_PATENTES[Math.max(0, encontrarIndice(item.patente_alcancada, item.subnivel_alcancado))];
            const dPic = ESCADA_PATENTES[Math.max(0, encontrarIndice(item.pico_patente, item.pico_subnivel))];
            const dPos = ESCADA_PATENTES[Math.max(0, encontrarIndice(item.patente_pos_reset, item.subnivel_pos_reset))];
            const card = document.createElement('div');
            card.className = 'patentes-hist-card';
            card.innerHTML =
                '<div class="patentes-hist-escudos">' +
                    '<div class="patentes-temp-escudo-item">' + renderizarEscudoSvg(dAlc, 46) + '<span>FIM</span></div>' +
                    '<div class="patentes-temp-escudo-item">' + renderizarEscudoSvg(dPic, 46) + '<span>PICO</span></div>' +
                '</div>' +
                '<div class="patentes-hist-dados">' +
                    '<span class="patentes-hist-mes">Temporada ' + item.temporada_id + '</span>' +
                    '<span class="patentes-hist-detalhe">Alcançada: <strong>' + dAlc.nome + ' (' + dAlc.codigo + ')</strong> • Pico: <strong>' + dPic.nome + ' (' + dPic.codigo + ')</strong></span>' +
                    '<span class="patentes-hist-detalhe">Pontos obtidos no mês: <strong>' + item.pontos_obtidos_temporada + ' pts</strong></span>' +
                '</div>' +
                '<span class="patentes-hist-reset-badge">Reset -' + item.reset_aplicado_subniveis + ' → ' + dPos.codigo + '</span>';
            lista.appendChild(card);
        });
    }

    function renderizar(){
        const btnAbaEsc = document.getElementById('btn-patentes-aba-escada');
        const btnAbaHist = document.getElementById('btn-patentes-aba-historico');
        const secEsc = document.getElementById('patentes-secao-escada');
        const secHist = document.getElementById('patentes-secao-historico');
        const ehHist = abaAtiva === 'historico';
        if(btnAbaEsc){ btnAbaEsc.classList.toggle('ativo', !ehHist); btnAbaEsc.setAttribute('aria-selected', !ehHist ? 'true' : 'false'); }
        if(btnAbaHist){ btnAbaHist.classList.toggle('ativo', ehHist); btnAbaHist.setAttribute('aria-selected', ehHist ? 'true' : 'false'); }
        if(secEsc) secEsc.classList.toggle('hidden', ehHist);
        if(secHist) secHist.classList.toggle('hidden', !ehHist);

        atualizarBadge();
        renderizarOndeEstou();
        renderizarPalco();
        renderizarEscada();
        renderizarHistoricoTemporadas();
    }

    function abrir(){
        const painel = document.getElementById('painel-patentes');
        if(!painel) return;
        painelAberto = true;
        indiceInspecao = obterOndeEstou().indiceAtual;
        painel.classList.remove('hidden');
        renderizar();
    }

    function fechar(){
        const painel = document.getElementById('painel-patentes');
        painelAberto = false;
        ondeEstouAberto = false;
        if(painel) painel.classList.add('hidden');
        renderizarOndeEstou();
    }

    function mostrar(visivel){
        const btn = document.getElementById('btn-patentes');
        if(btn) btn.classList.toggle('hidden', !visivel);
        if(!visivel) fechar();
        else atualizarBadge();
    }

    /**
     * Merge seguro entre estado local e remoto (preserva o maior avanço
     * sem pular subníveis nem perder registros de histórico).
     */
    function hidratar(dadosNuvem){
        if(!dadosNuvem || typeof dadosNuvem !== 'object') return exportar();
        const remoto = normalizarEstado(dadosNuvem);
        const idxLocal = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));
        const idxRemoto = Math.max(0, encontrarIndice(remoto.patente_atual, remoto.subnivel_atual));

        let escolhido = estado;
        if(idxRemoto > idxLocal){
            escolhido = remoto;
        } else if(idxRemoto === idxLocal && remoto.pontos_patente > estado.pontos_patente){
            escolhido = remoto;
        }

        const idxFinal = Math.max(0, encontrarIndice(escolhido.patente_atual, escolhido.subnivel_atual));
        const historicoCombinado = normalizarHistorico(
            estado.historico_desbloqueios.concat(remoto.historico_desbloqueios),
            idxFinal
        );
        const histMensalCombinado = normalizarHistoricoMensal(
            (estado.historico_mensal || []).concat(remoto.historico_mensal || [])
        );
        const idxPicoLocal = Math.max(0, encontrarIndice(estado.pico_patente_temporada, estado.pico_subnivel_temporada));
        const idxPicoRem = Math.max(0, encontrarIndice(remoto.pico_patente_temporada, remoto.pico_subnivel_temporada));
        const dPicoFinal = ESCADA_PATENTES[Math.max(idxFinal, idxPicoLocal, idxPicoRem)] || ESCADA_PATENTES[idxFinal];

        estado = {
            patente_atual: escolhido.patente_atual,
            subnivel_atual: escolhido.subnivel_atual,
            pontos_patente: escolhido.pontos_patente,
            temporada_atual: escolhido.temporada_atual || obterTemporadaMes(),
            pico_patente_temporada: dPicoFinal.patente,
            pico_subnivel_temporada: dPicoFinal.subnivel,
            pontos_temporada_atual: Math.max(estado.pontos_temporada_atual || 0, remoto.pontos_temporada_atual || 0),
            historico_mensal: histMensalCombinado,
            historico_desbloqueios: historicoCombinado,
            atualizado_em: escolhido.atualizado_em || new Date().toISOString()
        };
        verificarViradaTemporada();
        indiceInspecao = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));
        salvarLocal();
        atualizarBadge();
        if(painelAberto) renderizar();
        return exportar();
    }

    function resetar(){
        try{ localStorage.removeItem(CHAVE_LOCAL); }catch(_e){}
        estado = criarEstadoPadrao();
        indiceInspecao = 0;
        modoVisualizacao = 'piramide';
        ondeEstouAberto = false;
        renderizar();
    }

    function inicializarEventos(){
        if(eventosInicializados) return;
        const btnAbrir = document.getElementById('btn-patentes');
        const btnFechar = document.getElementById('btn-fechar-patentes');
        const painel = document.getElementById('painel-patentes');
        const btnAnt = document.getElementById('btn-patente-anterior');
        const btnProx = document.getElementById('btn-patente-proximo');
        const btnPir = document.getElementById('btn-patentes-modo-piramide');
        const btnReg = document.getElementById('btn-patentes-modo-regua');
        const btnOnde = document.getElementById('btn-patentes-onde-estou');
        const btnIrAtual = document.getElementById('btn-patentes-ir-atual');
        const btnAbaEsc = document.getElementById('btn-patentes-aba-escada');
        const btnAbaHist = document.getElementById('btn-patentes-aba-historico');

        if(btnAbaEsc) btnAbaEsc.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            definirAba('escada');
        });
        if(btnAbaHist) btnAbaHist.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            definirAba('historico');
        });

        if(btnAbrir) btnAbrir.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            abrir();
        });
        if(btnFechar) btnFechar.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            fechar();
        });
        if(painel){
            painel.addEventListener('click', ev => {
                if(ev.target === painel) fechar();
            });
        }
        if(btnAnt) btnAnt.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            inspecionarAnterior();
        });
        if(btnProx) btnProx.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            inspecionarProximo();
        });
        if(btnPir) btnPir.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            definirVisualizacao('piramide');
        });
        if(btnReg) btnReg.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            definirVisualizacao('regua');
        });
        if(btnOnde) btnOnde.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            alternarOndeEstou();
        });
        if(btnIrAtual) btnIrAtual.addEventListener('click', () => {
            if(typeof somClique === 'function') somClique();
            irParaOndeEstou();
        });

        document.addEventListener('keydown', ev => {
            if(!painelAberto) return;
            if(ev.key === 'Escape'){
                if(ondeEstouAberto) fecharOndeEstou();
                else fechar();
            } else if(ev.key === 'ArrowLeft'){
                inspecionarAnterior();
            } else if(ev.key === 'ArrowRight'){
                inspecionarProximo();
            }
        });

        eventosInicializados = true;
        atualizarBadge();
    }

    estado = carregarLocal();
    indiceInspecao = Math.max(0, encontrarIndice(estado.patente_atual, estado.subnivel_atual));

    window.PvpMaestriaPatentes = {
        CHAVE_LOCAL,
        RESET_PARCIAL_SUBNIVEIS,
        ESCADA_PATENTES,
        PATENTES_GRUPOS,
        CONFIG_PONTOS_MAESTRIA,
        obterTemporadaMes,
        verificarViradaTemporada,
        obterHistoricoMensal: () => (estado.historico_mensal || []).map(item => ({ ...item })),
        definirAba,
        obterAba: () => abaAtiva,
        avaliarPartida,
        calcularGanhoPontosPartida,
        adicionarPontos,
        registrarPartida,
        obterOndeEstou,
        renderizarEscudoSvg,
        inspecionarAnterior,
        inspecionarProximo,
        inspecionarIndice,
        obterIndiceInspecao: () => indiceInspecao,
        definirVisualizacao,
        alternarVisualizacao,
        obterVisualizacao: () => modoVisualizacao,
        abrirOndeEstou,
        fecharOndeEstou,
        alternarOndeEstou,
        irParaOndeEstou,
        abrir,
        fechar,
        mostrar,
        renderizar,
        exportar,
        hidratar,
        resetar,
        aoAlterar,
        inicializarEventos
    };

    if(document.readyState === 'complete' || document.readyState === 'interactive'){
        inicializarEventos();
    } else {
        window.addEventListener('DOMContentLoaded', inicializarEventos);
    }
})();
