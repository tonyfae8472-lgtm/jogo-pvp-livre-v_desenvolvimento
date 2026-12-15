/* ==================================================================
   MISSÕES DA ARENA — progresso persistente e resgate de LâminaCoins
   Script clássico (sem import/export): expõe window.Missoes.
   ================================================================== */
(function(){
    const CHAVE_MISSOES = 'pvp_livre_missoes_v1';
    const ORDEM_ESCADA = ['fácil', 'médio', 'difícil', 'impossível'];

    const LISTA_MISSOES = [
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
            resgatadas: {}
        };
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
                        if(s.resgatadas[m.id] === true) d.resgatadas[m.id] = true;
                    });
                }
            }
        }catch(err){}
        return d;
    }

    let dados = carregar();
    let hidratando = false;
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
            resgatadas: Object.assign({}, dados.resgatadas)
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
                if(novos.resgatadas[m.id] === true) d.resgatadas[m.id] = true;
            });
        }
        dados = d;
        hidratando = true;
        try{ salvar(); }finally{ hidratando = false; }
        renderizar();
        return exportar();
    }

    function prontaParaResgate(m){
        return !dados.resgatadas[m.id] && m.progresso(dados) >= m.meta;
    }

    function contarProntas(){
        return LISTA_MISSOES.filter(prontaParaResgate).length;
    }

    function atualizarBadge(){
        const badge = document.getElementById('missoes-badge');
        if(!badge) return;
        const n = contarProntas();
        badge.textContent = String(n);
        badge.classList.toggle('hidden', n === 0);
    }

    function renderizar(){
        const lista = document.getElementById('missoes-lista');
        if(!lista) return;
        lista.textContent = '';

        LISTA_MISSOES.forEach(m => {
            const atual = Math.min(m.meta, m.progresso(dados));
            const pct = Math.round((atual / m.meta) * 100);
            const resgatada = !!dados.resgatadas[m.id];
            const pronta = !resgatada && atual >= m.meta;

            const card = document.createElement('div');
            card.className = 'missao-card' + (resgatada ? ' resgatada' : (pronta ? ' pronta' : ''));

            const info = document.createElement('div');
            info.className = 'missao-info';

            const tit = document.createElement('div');
            tit.className = 'missao-titulo';
            tit.textContent = m.titulo;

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
            prog.className = 'missao-prog';
            prog.textContent = atual + '/' + m.meta;

            barraWrap.appendChild(barra);
            barraWrap.appendChild(prog);

            info.appendChild(tit);
            info.appendChild(desc);
            info.appendChild(barraWrap);

            const acoes = document.createElement('div');
            acoes.className = 'missao-acoes';

            const rec = document.createElement('div');
            rec.className = 'missao-recompensa';
            const coin = document.createElement('span');
            coin.className = 'lamina-coin pequena';
            coin.setAttribute('aria-hidden', 'true');
            rec.appendChild(coin);
            rec.appendChild(document.createTextNode(' +' + m.recompensa));

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-resgatar-missao' + (pronta ? ' disponivel' : '');
            if(resgatada){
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

        atualizarBadge();
    }

    function resgatar(id){
        const m = LISTA_MISSOES.find(x => x.id === id);
        if(!m || !prontaParaResgate(m)) return false;
        dados.resgatadas[m.id] = true;
        salvar();
        if(window.LaminaCoin) LaminaCoin.ganhar(m.recompensa);
        renderizar();
        if(typeof toast === 'function'){
            toast('Missão "' + m.titulo + '" resgatada: +' + m.recompensa + ' LâminaCoins!');
        }
        return true;
    }

    function registrarPartida(info){
        if(!info || typeof info !== 'object') return;
        const { venceu, modo, dificuldade, skin, espada, escudo } = info;

        if(!venceu){
            if(modo === 'bot' && dificuldade === 'médio' && dados.melhorSeqMedio < 10){
                dados.seqMedio = 0;
                salvar();
                renderizar();
            }
            return;
        }

        dados.vitoriasTotal++;

        if(skin && espada && escudo && skin !== espada && skin !== escudo && espada !== escudo){
            dados.vitoriaMistura = Math.max(1, dados.vitoriaMistura);
        }

        if(modo === 'online'){
            dados.vitoriasOnline++;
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
        renderizar();
    }

    function abrir(){
        const painel = document.getElementById('painel-missoes');
        if(!painel) return;
        renderizar();
        painel.classList.remove('hidden');
    }

    function fechar(){
        const painel = document.getElementById('painel-missoes');
        if(painel) painel.classList.add('hidden');
    }

    function mostrar(visivel){
        const btn = document.getElementById('btn-missoes');
        if(btn) btn.classList.toggle('hidden', !visivel);
        if(!visivel) fechar();
        else atualizarBadge();
    }

    function resetar(){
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
        aoAlterar
    };

    if(document.readyState === 'complete' || document.readyState === 'interactive'){
        inicializarEventos();
    } else {
        window.addEventListener('DOMContentLoaded', inicializarEventos);
    }
})();
