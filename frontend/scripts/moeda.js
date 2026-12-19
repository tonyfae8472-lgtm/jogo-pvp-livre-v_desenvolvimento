/* ==================================================================
   LÂMINACOIN — carteira e inventário da loja
   Script clássico (sem import/export): expõe window.LaminaCoin.
   Os dados ficam no localStorage, separados das configurações do jogo.
   ================================================================== */
(function(){
    const CHAVE_LOJA = 'pvp_livre_loja_v1';
    const MAX_POR_VITORIA = 10;
    const PRECO_TICKET = 10;
    const CATEGORIAS = { personagem:'personagens', espada:'espadas', escudo:'escudos', emote:'emotes' };
    const RECOMPENSA_BASE = { 'fácil':4, 'médio':6, 'difícil':8, 'impossível':10, 'humano':8, online:8 };

    function dadosPadrao(){
        return {
            saldo: 0,
            tickets: 0,
            personagens: ['guerreiro'],
            espadas: ['guerreiro'],
            escudos: ['guerreiro'],
            emotes: ['guerreiro'],
            espada: 'guerreiro',
            escudo: 'guerreiro',
            emote: 'guerreiro'
        };
    }

    function listaValida(v){
        return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length > 0 && x.length <= 32) : [];
    }

    function normalizarInteiroNaoNegativo(valor, limite){
        const n = parseInt(valor, 10);
        return Number.isFinite(n) && n > 0 ? Math.min(n, limite || 999999) : 0;
    }

    function carregar(){
        const d = dadosPadrao();
        try{
            const bruto = localStorage.getItem(CHAVE_LOJA);
            if(!bruto) return d;
            const s = JSON.parse(bruto);
            if(s && typeof s === 'object'){
                d.saldo = normalizarInteiroNaoNegativo(s.saldo, 999999);
                d.tickets = normalizarInteiroNaoNegativo(s.tickets, 999999);
                ['personagens','espadas','escudos','emotes'].forEach(k => {
                    listaValida(s[k]).forEach(id => { if(!d[k].includes(id)) d[k].push(id); });
                });
                if(typeof s.espada === 'string') d.espada = s.espada;
                if(typeof s.escudo === 'string') d.escudo = s.escudo;
                if(typeof s.emote === 'string') d.emote = s.emote;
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

    function salvarLoja(){
        try{ localStorage.setItem(CHAVE_LOJA, JSON.stringify(dados)); }catch(err){}
        notificarAlteracao();
    }

    function exportar(){
        return {
            saldo: dados.saldo,
            tickets: dados.tickets,
            personagens: dados.personagens.slice(),
            espadas: dados.espadas.slice(),
            escudos: dados.escudos.slice(),
            emotes: dados.emotes.slice(),
            espada: dados.espada,
            escudo: dados.escudo,
            emote: dados.emote
        };
    }

    function hidratar(novos){
        if(!novos || typeof novos !== 'object') return exportar();
        const d = dadosPadrao();
        d.saldo = normalizarInteiroNaoNegativo(novos.saldo, 999999);
        d.tickets = normalizarInteiroNaoNegativo(novos.tickets, 999999);
        ['personagens','espadas','escudos','emotes'].forEach(k => {
            listaValida(novos[k]).forEach(id => { if(!d[k].includes(id)) d[k].push(id); });
            if(!d[k].includes('guerreiro')) d[k].unshift('guerreiro');
        });
        if(typeof novos.espada === 'string' && novos.espada) d.espada = novos.espada;
        if(typeof novos.escudo === 'string' && novos.escudo) d.escudo = novos.escudo;
        if(typeof novos.emote === 'string' && novos.emote) d.emote = novos.emote;
        dados = d;
        hidratando = true;
        try{ salvarLoja(); }finally{ hidratando = false; }
        atualizarVisores();
        return exportar();
    }

    function lista(categoria){
        const chave = CATEGORIAS[categoria];
        return chave ? dados[chave] : null;
    }

    function saldo(){ return dados.saldo; }

    function tickets(){ return dados.tickets; }

    function ganhar(qtd){
        const n = Math.max(0, Math.floor(Number(qtd) || 0));
        if(n === 0) return 0;
        dados.saldo = Math.min(999999, dados.saldo + n);
        salvarLoja();
        atualizarVisores();
        animarGanho(n);
        return n;
    }

    function gastar(qtd){
        const n = Math.max(0, Math.floor(Number(qtd) || 0));
        if(n > dados.saldo) return false;
        dados.saldo -= n;
        salvarLoja();
        atualizarVisores();
        return true;
    }

    function ganharTickets(qtd){
        const n = Math.max(0, Math.floor(Number(qtd) || 0));
        if(n <= 0) return 0;
        dados.tickets = Math.min(999999, dados.tickets + n);
        salvarLoja();
        atualizarVisores();
        animarGanhoTicket(n);
        return n;
    }

    function gastarTickets(qtd){
        const n = Math.max(0, Math.floor(Number(qtd) || 0));
        if(n <= 0 || n > dados.tickets) return false;
        dados.tickets -= n;
        salvarLoja();
        atualizarVisores();
        return true;
    }

    function comprarTicket(qtd){
        const v = (qtd === undefined || qtd === null) ? 1 : Math.floor(Number(qtd));
        if(!Number.isFinite(v) || v <= 0){
            return {
                ok: false,
                motivo: 'quantidade_invalida',
                falta: 0,
                preco: 0,
                saldo: dados.saldo,
                tickets: dados.tickets
            };
        }
        const custo = v * PRECO_TICKET;
        if(dados.saldo < custo){
            return {
                ok: false,
                motivo: 'saldo_insuficiente',
                falta: custo - dados.saldo,
                preco: custo,
                saldo: dados.saldo,
                tickets: dados.tickets
            };
        }
        dados.saldo -= custo;
        dados.tickets = Math.min(999999, dados.tickets + v);
        salvarLoja();
        atualizarVisores();
        animarGanhoTicket(v);
        return {
            ok: true,
            motivo: 'comprado',
            comprados: v,
            custo: custo,
            saldo: dados.saldo,
            tickets: dados.tickets
        };
    }

    function possui(categoria, id){
        const l = lista(categoria);
        return !!(l && l.includes(id));
    }

    function liberar(categoria, id){
        const l = lista(categoria);
        if(!l || l.includes(id)) return;
        l.push(id);
        salvarLoja();
    }

    function comprar(categoria, id, preco){
        if(!lista(categoria)) return { ok:false, motivo:'categoria' };
        if(possui(categoria, id)) return { ok:true, motivo:'ja_possui' };
        const valor = Math.max(0, Math.floor(Number(preco) || 0));
        if(valor > dados.saldo) return { ok:false, motivo:'saldo', falta: valor - dados.saldo };
        dados.saldo -= valor;
        lista(categoria).push(id);
        salvarLoja();
        atualizarVisores();
        return { ok:true, motivo:'comprado' };
    }

    function equipado(categoria){
        if(categoria === 'espada') return dados.espada;
        if(categoria === 'escudo') return dados.escudo;
        if(categoria === 'emote') return dados.emote;
        return null;
    }

    function equipar(categoria, id){
        if(categoria !== 'espada' && categoria !== 'escudo' && categoria !== 'emote') return;
        dados[categoria] = id;
        salvarLoja();
    }

    /* Até 10 LâminaCoins por vitória: base pela dificuldade + bônus de vitória limpa */
    function calcularRecompensa(modo, dificuldade, vidaRestante){
        const base = modo === 'online' ? RECOMPENSA_BASE.online : (RECOMPENSA_BASE[dificuldade] || RECOMPENSA_BASE['fácil']);
        const bonus = (Number(vidaRestante) || 0) >= 70 ? 2 : 0;
        return Math.min(MAX_POR_VITORIA, base + bonus);
    }

    function atualizarVisores(){
        document.querySelectorAll('[data-moeda-saldo]').forEach(el => {
            el.textContent = String(dados.saldo);
        });
        document.querySelectorAll('[data-ticket-saldo]').forEach(el => {
            el.textContent = String(dados.tickets);
        });
    }

    function mostrar(visivel){
        const hud = document.getElementById('moeda-hud');
        if(hud) hud.classList.toggle('hidden', !visivel);
    }

    let animT = null;
    function animarGanho(n){
        const hud = document.getElementById('moeda-hud');
        const aviso = document.getElementById('moeda-ganho');
        if(!hud || !aviso) return;
        aviso.textContent = '+' + n;
        hud.classList.remove('ganhou');
        void hud.offsetWidth;
        hud.classList.add('ganhou');
        clearTimeout(animT);
        animT = setTimeout(() => hud.classList.remove('ganhou'), 1600);
    }

    let animTicketT = null;
    function animarGanhoTicket(n){
        const hud = document.getElementById('moeda-hud');
        const aviso = document.getElementById('ticket-ganho');
        if(!hud || !aviso) return;
        aviso.textContent = '+' + n + ' 🎟️';
        hud.classList.remove('ganhou-ticket');
        void hud.offsetWidth;
        hud.classList.add('ganhou-ticket');
        clearTimeout(animTicketT);
        animTicketT = setTimeout(() => hud.classList.remove('ganhou-ticket'), 1600);
    }

    function resetar(){
        try{ localStorage.removeItem(CHAVE_LOJA); }catch(err){}
        dados = dadosPadrao();
        atualizarVisores();
    }

    window.LaminaCoin = {
        MAX_POR_VITORIA,
        PRECO_TICKET,
        saldo, tickets, ganhar, gastar,
        ganharTickets, gastarTickets, comprarTicket,
        possui, liberar, comprar,
        equipado, equipar,
        calcularRecompensa,
        atualizarVisores, mostrar, resetar,
        exportar, hidratar, aoAlterar
    };
})();
