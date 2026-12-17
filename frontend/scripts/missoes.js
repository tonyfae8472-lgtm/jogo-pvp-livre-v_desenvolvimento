/* ==================================================================
   MISSÕES DA ARENA — progresso persistente e resgate de LâminaCoins
   Script clássico (sem import/export): expõe window.Missoes.
   ================================================================== */
(function(){
    const CHAVE_MISSOES = 'pvp_livre_missoes_v1';
    const ORDEM_ESCADA = ['fácil', 'médio', 'difícil', 'impossível'];
    const COOLDOWN_RECICLADA_MS = 24 * 60 * 60 * 1000;
    const ID_MISSAO_RECICLADA_ONLINE = 'vitoria_online_reciclada';

    const LISTA_MISSOES = [
        {
            id: ID_MISSAO_RECICLADA_ONLINE,
            tipo: 'reciclada',
            titulo: 'Vitória Online',
            descricao: 'Jogar e vencer 1 partida no modo Online para ganhar 10 Tickets.',
            meta: 1,
            recompensa: 10,
            recompensaTipo: 'tickets',
            cooldownMs: COOLDOWN_RECICLADA_MS,
            progresso: p => {
                const r = p.recicladas && p.recicladas[ID_MISSAO_RECICLADA_ONLINE];
                return r ? (r.progresso || 0) : 0;
            }
        },
        {
            id: 'aquecimento',
            titulo: 'Aquecimento na Arena',
            descricao: 'Vencer 3 partidas em qualquer modo.',
            meta: 3,
            recompensa: 15,
            progresso: p => p.vitoriasTotal
        },
        {
            id: 'mistura',
            titulo: 'Mistura Louca',
            descricao: 'Vencer 1 partida misturando personagem, espada e escudo de conjuntos diferentes.',
            meta: 1,
            recompensa: 15,
            progresso: p => p.vitoriaMistura
        },
        {
            id: 'cacador_dificil',
            titulo: 'Caçador de Difícil',
            descricao: 'Vencer o bot Difícil 5 vezes.',
            meta: 5,
            recompensa: 30,
            progresso: p => p.vitoriasDificil
        },
        {
            id: 'rei_sala',
            titulo: 'Rei da Sala',
            descricao: 'Vencer 3 partidas no modo multiplayer.',
            meta: 3,
            recompensa: 35,
            progresso: p => p.vitoriasOnline
        },
        {
            id: 'escada_gradual',
            titulo: 'Escada Gradual',
            descricao: 'Derrotar os 4 bots na ordem gradual (Fácil, Médio, Difícil e Impossível).',
            meta: 4,
            recompensa: 45,
            progresso: p => p.escadaPasso
        },
        {
            id: 'dominio_medio',
            titulo: 'Domínio do Bot Médio',
            descricao: 'Derrotar o bot Médio 10 vezes seguidas sem perder para ele.',
            meta: 10,
            recompensa: 50,
            progresso: p => p.melhorSeqMedio
        },
        {
            id: 'desafio_impossivel',
            titulo: 'Desafio Impossível',
            descricao: 'Vencer o bot Impossível 1 vez.',
            meta: 1,
            recompensa: 60,
            progresso: p => p.vitoriasImpossivel
        }
    ];

    function ehReciclada(m){
        return !!(m && m.tipo === 'reciclada');
    }

    function criarRecicladasPadrao(){
        const mapa = {};
        LISTA_MISSOES.forEach(m => {
            if(ehReciclada(m)){
                mapa[m.id] = { progresso: 0, ultimaConclusao: null, totalResgates: 0 };
            }
        });
        return mapa;
    }

    function normalizarRecicladas(bruto){
        const mapa = criarRecicladasPadrao();
        if(!bruto || typeof bruto !== 'object') return mapa;
        LISTA_MISSOES.forEach(m => {
            if(!ehReciclada(m)) return;
            const src = bruto[m.id];
            if(!src || typeof src !== 'object') return;
            const prog = parseInt(src.progresso, 10);
            const ult = (src.ultimaConclusao !== null && src.ultimaConclusao !== undefined) ? Number(src.ultimaConclusao) : null;
            const res = parseInt(src.totalResgates, 10);
            mapa[m.id] = {
                progresso: Number.isFinite(prog) && prog > 0 ? Math.min(m.meta, prog) : 0,
                ultimaConclusao: Number.isFinite(ult) && ult > 0 ? Math.floor(ult) : null,
                totalResgates: Number.isFinite(res) && res > 0 ? res : 0
            };
        });
        return mapa;
    }

    function estadoPadrao(){
        return {
            vitoriasTotal: 0,
            vitoriaMistura: 0,
            vitoriasDificil: 0,
            vitoriasOnline: 0,
            escadaPasso: 0,
            seqMedio: 0,
            melhorSeqMedio: 0,
            vitoriasImpossivel: 0,
            resgatadas: {},
            recicladas: criarRecicladasPadrao()
        };
    }

    function agoraValido(agora){
        return (typeof agora === 'number' && Number.isFinite(agora)) ? agora : Date.now();
    }

    function obterEstadoReciclada(id){
        if(!dados.recicladas || typeof dados.recicladas !== 'object'){
            dados.recicladas = criarRecicladasPadrao();
        }
        if(!dados.recicladas[id]){
            dados.recicladas[id] = { progresso: 0, ultimaConclusao: null, totalResgates: 0 };
        }
        return dados.recicladas[id];
    }

    function tempoRestanteReciclada(m, agora){
        if(!ehReciclada(m)) return 0;
        const r = obterEstadoReciclada(m.id);
        if(!r.ultimaConclusao) return 0;
        const t = agoraValido(agora);
        const cooldown = m.cooldownMs || COOLDOWN_RECICLADA_MS;
        return Math.max(0, (r.ultimaConclusao + cooldown) - t);
    }

    function emCooldownReciclada(m, agora){
        return tempoRestanteReciclada(m, agora) > 0;
    }

    function formatarTempoRestante(ms){
        if(!Number.isFinite(ms) || ms <= 0) return '0m';
        const totalMin = Math.ceil(ms / 60000);
        const horas = Math.floor(totalMin / 60);
        const mins = totalMin % 60;
        if(horas > 0) return horas + 'h ' + String(mins).padStart(2, '0') + 'm';
        return mins + 'm';
    }

    function sincronizarRecicladasEmEstado(alvoDados, agora){
        const t = agoraValido(agora);
        let alterou = false;
        LISTA_MISSOES.forEach(m => {
            if(!ehReciclada(m)) return;
            const r = alvoDados.recicladas && alvoDados.recicladas[m.id];
            if(!r || !r.ultimaConclusao) return;
            const cooldown = m.cooldownMs || COOLDOWN_RECICLADA_MS;
            if(t >= r.ultimaConclusao + cooldown){
                r.ultimaConclusao = null;
                r.progresso = 0;
                alterou = true;
            }
        });
        return alterou;
    }

    function sincronizarRecicladas(agora, silencioso){
        const alterou = sincronizarRecicladasEmEstado(dados, agora);
        if(alterou && !silencioso){
            salvar();
        }
        return alterou;
    }

    function carregar(){
        const d = estadoPadrao();
        try{
            const bruto = localStorage.getItem(CHAVE_MISSOES);
            if(!bruto) return d;
            const s = JSON.parse(bruto);
            if(s && typeof s === 'object'){
                ['vitoriasTotal','vitoriaMistura','vitoriasDificil','vitoriasOnline',
                 'escadaPasso','seqMedio','melhorSeqMedio','vitoriasImpossivel'].forEach(k => {
                    const n = parseInt(s[k], 10);
                    d[k] = Number.isFinite(n) && n > 0 ? n : 0;
                });
                if(s.resgatadas && typeof s.resgatadas === 'object'){
                    LISTA_MISSOES.forEach(m => {
                        if(!ehReciclada(m) && s.resgatadas[m.id] === true) d.resgatadas[m.id] = true;
                    });
                }
                d.recicladas = normalizarRecicladas(s.recicladas);
                sincronizarRecicladasEmEstado(d, Date.now());
            }
        }catch(err){}
        return d;
    }

    let dados = carregar();
    let hidratando = false;
    let intervaloReciclada = null;
    const ouvintes = [];

    function aoAlterar(fn){
        if(typeof fn === 'function') ouvintes.push(fn);
    }

    function notificarAlteracao(){
        if(hidratando) return;
        const snap = exportar();
        ouvintes.forEach(fn => { try{ fn(snap); }catch(err){} });
    }

    function salvar(){
        try{ localStorage.setItem(CHAVE_MISSOES, JSON.stringify(dados)); }catch(err){}
        notificarAlteracao();
    }

    function exportar(){
        return {
            vitoriasTotal: dados.vitoriasTotal,
            vitoriaMistura: dados.vitoriaMistura,
            vitoriasDificil: dados.vitoriasDificil,
            vitoriasOnline: dados.vitoriasOnline,
            escadaPasso: dados.escadaPasso,
            seqMedio: dados.seqMedio,
            melhorSeqMedio: dados.melhorSeqMedio,
            vitoriasImpossivel: dados.vitoriasImpossivel,
            resgatadas: Object.assign({}, dados.resgatadas),
            recicladas: normalizarRecicladas(dados.recicladas)
        };
    }

    function contarResgatadas(){
        return Object.keys(dados.resgatadas).filter(k => dados.resgatadas[k] === true).length;
    }

    function hidratar(novos){
        if(!novos || typeof novos !== 'object') return exportar();
        const d = estadoPadrao();
        ['vitoriasTotal','vitoriaMistura','vitoriasDificil','vitoriasOnline',
         'escadaPasso','seqMedio','melhorSeqMedio','vitoriasImpossivel'].forEach(k => {
            const n = parseInt(novos[k], 10);
            d[k] = Number.isFinite(n) && n > 0 ? n : 0;
        });
        if(novos.resgatadas && typeof novos.resgatadas === 'object'){
            LISTA_MISSOES.forEach(m => {
                if(!ehReciclada(m) && novos.resgatadas[m.id] === true) d.resgatadas[m.id] = true;
            });
        }
        d.recicladas = normalizarRecicladas(novos.recicladas);
        sincronizarRecicladasEmEstado(d, Date.now());
        dados = d;
        hidratando = true;
        try{ salvar(); }finally{ hidratando = false; }
        renderizar();
        return exportar();
    }

    function prontaParaResgate(m, agora){
        if(ehReciclada(m)){
            if(emCooldownReciclada(m, agora)) return false;
            return m.progresso(dados) >= m.meta;
        }
        return !dados.resgatadas[m.id] && m.progresso(dados) >= m.meta;
    }

    function contarProntas(agora){
        const t = agoraValido(agora);
        return LISTA_MISSOES.filter(m => prontaParaResgate(m, t)).length;
    }

    function atualizarBadge(agora){
        const badge = document.getElementById('missoes-badge');
        if(!badge) return;
        const n = contarProntas(agora);
        badge.textContent = String(n);
        badge.classList.toggle('hidden', n === 0);
    }

    function estadoReciclada(id, agora){
        const t = agoraValido(agora);
        sincronizarRecicladas(t, false);
        const m = LISTA_MISSOES.find(x => x.id === id && ehReciclada(x));
        if(!m) return null;
        const r = obterEstadoReciclada(m.id);
        const restanteMs = tempoRestanteReciclada(m, t);
        return {
            id: m.id,
            tipo: m.tipo,
            progresso: r.progresso || 0,
            meta: m.meta,
            ultimaConclusao: r.ultimaConclusao || null,
            totalResgates: r.totalResgates || 0,
            emCooldown: restanteMs > 0,
            restanteMs: restanteMs,
            restanteTexto: restanteMs > 0 ? formatarTempoRestante(restanteMs) : ''
        };
    }

    function verificarRecicladas(agora){
        const t = agoraValido(agora);
        const resetou = sincronizarRecicladas(t, false);
        renderizar(t);
        return resetou;
    }

    function renderizar(agora){
        const t = agoraValido(agora);
        sincronizarRecicladas(t, false);
        const lista = document.getElementById('missoes-lista');
        if(!lista){
            atualizarBadge(t);
            return;
        }
        lista.textContent = '';

        LISTA_MISSOES.forEach(m => {
            const reciclada = ehReciclada(m);
            const restanteMs = reciclada ? tempoRestanteReciclada(m, t) : 0;
            const emCooldown = reciclada && restanteMs > 0;
            const atual = emCooldown ? 0 : Math.min(m.meta, m.progresso(dados));
            const pct = emCooldown ? 0 : Math.round((atual / m.meta) * 100);
            const resgatada = !reciclada && !!dados.resgatadas[m.id];
            const pronta = !emCooldown && !resgatada && atual >= m.meta;

            const card = document.createElement('div');
            card.className = 'missao-card'
                + (reciclada ? ' reciclada' : '')
                + (emCooldown ? ' em-cooldown' : (resgatada ? ' resgatada' : (pronta ? ' pronta' : '')));

            const info = document.createElement('div');
            info.className = 'missao-info';

            const tit = document.createElement('div');
            tit.className = 'missao-titulo';
            tit.textContent = m.titulo;
            if(reciclada){
                const tag = document.createElement('span');
                tag.className = 'missao-tag-reciclada';
                tag.textContent = '♻️ MISSÃO RECICLADA (24h)';
                tit.appendChild(document.createTextNode(' '));
                tit.appendChild(tag);
            }

            const desc = document.createElement('div');
            desc.className = 'missao-desc';
            desc.textContent = m.descricao;

            const barraWrap = document.createElement('div');
            barraWrap.className = 'missao-barra-wrap';

            const barra = document.createElement('div');
            barra.className = 'missao-barra';

            const fill = document.createElement('div');
            fill.className = 'missao-barra-fill';
            fill.style.width = pct + '%';
            barra.appendChild(fill);

            const prog = document.createElement('span');
            prog.className = 'missao-prog' + (emCooldown ? ' missao-cooldown-txt' : '');
            prog.textContent = emCooldown
                ? ('Restaura em ' + formatarTempoRestante(restanteMs))
                : (atual + '/' + m.meta);

            barraWrap.appendChild(barra);
            barraWrap.appendChild(prog);

            info.appendChild(tit);
            info.appendChild(desc);
            info.appendChild(barraWrap);

            const acoes = document.createElement('div');
            acoes.className = 'missao-acoes';

            const rec = document.createElement('div');
            rec.className = 'missao-recompensa' + (m.recompensaTipo === 'tickets' ? ' tickets' : '');
            if(m.recompensaTipo === 'tickets'){
                const tkIcon = document.createElement('span');
                tkIcon.className = 'missao-ticket-icone';
                tkIcon.setAttribute('aria-hidden', 'true');
                tkIcon.textContent = '🎟️';
                rec.appendChild(tkIcon);
                rec.appendChild(document.createTextNode(' +' + m.recompensa + ' Tickets'));
            } else {
                const coin = document.createElement('span');
                coin.className = 'lamina-coin pequena';
                coin.setAttribute('aria-hidden', 'true');
                rec.appendChild(coin);
                rec.appendChild(document.createTextNode(' +' + m.recompensa));
            }

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-resgatar-missao' + (pronta ? ' disponivel' : '');
            if(emCooldown){
                btn.textContent = '⏳ ' + formatarTempoRestante(restanteMs);
                btn.disabled = true;
            } else if(resgatada){
                btn.textContent = '✔️ RESGATADA';
                btn.disabled = true;
            } else if(pronta){
                btn.textContent = 'RESGATAR';
                btn.addEventListener('click', () => resgatar(m.id));
            } else {
                btn.textContent = 'EM ANDAMENTO';
                btn.disabled = true;
            }

            acoes.appendChild(rec);
            acoes.appendChild(btn);

            card.appendChild(info);
            card.appendChild(acoes);
            lista.appendChild(card);
        });

        atualizarBadge(t);
    }

    function resgatar(id, agora){
        const t = agoraValido(agora);
        sincronizarRecicladas(t, false);
        const m = LISTA_MISSOES.find(x => x.id === id);
        if(!m || !prontaParaResgate(m, t)) return false;

        if(ehReciclada(m)){
            const r = obterEstadoReciclada(m.id);
            if(emCooldownReciclada(m, t) || r.progresso < m.meta) return false;
            r.ultimaConclusao = t;
            r.progresso = 0;
            r.totalResgates = (r.totalResgates || 0) + 1;
            salvar();
            if(window.LaminaCoin){
                if(m.recompensaTipo === 'tickets') LaminaCoin.ganharTickets(m.recompensa);
                else LaminaCoin.ganhar(m.recompensa);
            }
            renderizar(t);
            if(typeof toast === 'function'){
                toast('Missão reciclada "' + m.titulo + '" resgatada: +' + m.recompensa + ' Tickets!');
            }
            return true;
        }

        dados.resgatadas[m.id] = true;
        salvar();
        if(window.LaminaCoin) LaminaCoin.ganhar(m.recompensa);
        renderizar(t);
        if(typeof toast === 'function'){
            toast('Missão "' + m.titulo + '" resgatada: +' + m.recompensa + ' LâminaCoins!');
        }
        return true;
    }

    function registrarPartida(info, agora){
        if(!info || typeof info !== 'object') return;
        const t = agoraValido(agora);
        const resetou = sincronizarRecicladas(t, false);
        const { venceu, modo, dificuldade, skin, espada, escudo } = info;

        if(!venceu){
            if(modo === 'bot' && dificuldade === 'médio' && dados.melhorSeqMedio < 10){
                dados.seqMedio = 0;
                salvar();
                renderizar(t);
                return;
            }
            if(resetou) renderizar(t);
            return;
        }

        dados.vitoriasTotal++;

        if(skin && espada && escudo && skin !== espada && skin !== escudo && espada !== escudo){
            dados.vitoriaMistura = Math.max(1, dados.vitoriaMistura);
        }

        if(modo === 'online'){
            dados.vitoriasOnline++;
            LISTA_MISSOES.forEach(m => {
                if(!ehReciclada(m)) return;
                if(emCooldownReciclada(m, t)) return;
                const r = obterEstadoReciclada(m.id);
                if(r.progresso < m.meta){
                    r.progresso = Math.min(m.meta, r.progresso + 1);
                }
            });
        } else if(modo === 'bot'){
            if(dificuldade === 'difícil') dados.vitoriasDificil++;
            if(dificuldade === 'impossível') dados.vitoriasImpossivel++;

            if(dificuldade === 'médio'){
                dados.seqMedio++;
                if(dados.seqMedio > dados.melhorSeqMedio){
                    dados.melhorSeqMedio = dados.seqMedio;
                }
            }

            if(dados.escadaPasso < ORDEM_ESCADA.length && dificuldade === ORDEM_ESCADA[dados.escadaPasso]){
                dados.escadaPasso++;
            }
        }

        salvar();
        renderizar(t);
    }

    function limparIntervaloReciclada(){
        if(intervaloReciclada && typeof clearInterval === 'function'){
            clearInterval(intervaloReciclada);
            intervaloReciclada = null;
        }
    }

    function abrir(){
        const painel = document.getElementById('painel-missoes');
        if(!painel) return;
        renderizar();
        painel.classList.remove('hidden');
        limparIntervaloReciclada();
        if(typeof setInterval === 'function'){
            intervaloReciclada = setInterval(() => {
                const p = document.getElementById('painel-missoes');
                if(!p || (p.classList && typeof p.classList.contains === 'function' && p.classList.contains('hidden'))){
                    limparIntervaloReciclada();
                    return;
                }
                renderizar();
            }, 30000);
        }
    }

    function fechar(){
        limparIntervaloReciclada();
        const painel = document.getElementById('painel-missoes');
        if(painel) painel.classList.add('hidden');
    }

    function mostrar(visivel){
        const btn = document.getElementById('btn-missoes');
        if(btn) btn.classList.toggle('hidden', !visivel);
        if(!visivel) fechar();
        else {
            sincronizarRecicladas(Date.now(), false);
            atualizarBadge();
        }
    }

    function resetar(){
        limparIntervaloReciclada();
        try{ localStorage.removeItem(CHAVE_MISSOES); }catch(err){}
        dados = estadoPadrao();
        renderizar();
    }

    function inicializarEventos(){
        const btn = document.getElementById('btn-missoes');
        const fecharBtn = document.getElementById('btn-fechar-missoes');
        const painel = document.getElementById('painel-missoes');
        if(btn) btn.addEventListener('click', abrir);
        if(fecharBtn) fecharBtn.addEventListener('click', fechar);
        if(painel){
            painel.addEventListener('click', ev => {
                if(ev.target === painel) fechar();
            });
        }
        renderizar();
    }

    window.Missoes = {
        COOLDOWN_RECICLADA_MS,
        LISTA_MISSOES,
        registrarPartida,
        resgatar,
        abrir,
        fechar,
        mostrar,
        renderizar,
        resetar,
        inicializarEventos,
        exportar,
        hidratar,
        contarResgatadas,
        estadoReciclada,
        verificarRecicladas,
        formatarTempoRestante,
        aoAlterar
    };

    if(document.readyState === 'complete' || document.readyState === 'interactive'){
        inicializarEventos();
    } else {
        window.addEventListener('DOMContentLoaded', inicializarEventos);
    }
})();
