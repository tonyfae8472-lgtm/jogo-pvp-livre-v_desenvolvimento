/* ==================================================================
   LÂMINACOIN — carteira e inventário da loja
   Script clássico (sem import/export): expõe window.LaminaCoin.
   Os dados ficam no localStorage, separados das configurações do jogo.
   ================================================================== */
(function(){
    const CHAVE_LOJA = 'pvp_livre_loja_v1';
    const MAX_POR_VITORIA = 10;
    const CATEGORIAS = { personagem:'personagens', espada:'espadas', escudo:'escudos' };
    const RECOMPENSA_BASE = { 'fácil':4, 'médio':6, 'difícil':8, 'impossível':10, online:8 };

    function dadosPadrao(){
        return {
            saldo: 0,
            personagens: ['guerreiro'],
            espadas: ['guerreiro'],
            escudos: ['guerreiro'],
            espada: 'guerreiro',
            escudo: 'guerreiro'
        };
    }

    function listaValida(v){
        return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length > 0 && x.length <= 32) : [];
    }

    function carregar(){
        const d = dadosPadrao();
        try{
            const bruto = localStorage.getItem(CHAVE_LOJA);
            if(!bruto) return d;
            const s = JSON.parse(bruto);
            if(s && typeof s === 'object'){
                const saldo = parseInt(s.saldo, 10);
                d.saldo = Number.isFinite(saldo) && saldo > 0 ? Math.min(saldo, 999999) : 0;
                ['personagens','espadas','escudos'].forEach(k => {
                    listaValida(s[k]).forEach(id => { if(!d[k].includes(id)) d[k].push(id); });
                });
                if(typeof s.espada === 'string') d.espada = s.espada;
                if(typeof s.escudo === 'string') d.escudo = s.escudo;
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
            personagens: dados.personagens.slice(),
            espadas: dados.espadas.slice(),
            escudos: dados.escudos.slice(),
            espada: dados.espada,
            escudo: dados.escudo
        };
    }

    function hidratar(novos){
        if(!novos || typeof novos !== 'object') return exportar();
        const d = dadosPadrao();
        const saldoVal = parseInt(novos.saldo, 10);
        d.saldo = Number.isFinite(saldoVal) && saldoVal > 0 ? Math.min(saldoVal, 999999) : 0;
        ['personagens','espadas','escudos'].forEach(k => {
            listaValida(novos[k]).forEach(id => { if(!d[k].includes(id)) d[k].push(id); });
            if(!d[k].includes('guerreiro')) d[k].unshift('guerreiro');
        });
        if(typeof novos.espada === 'string' && novos.espada) d.espada = novos.espada;
        if(typeof novos.escudo === 'string' && novos.escudo) d.escudo = novos.escudo;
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

    function ganhar(qtd){
        const n = Math.max(0, Math.floor(Number(qtd) || 0));
        if(n === 0) return 0;
        dados.saldo += n;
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
        return null;
    }

    function equipar(categoria, id){
        if(categoria !== 'espada' && categoria !== 'escudo') return;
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

    function resetar(){
        try{ localStorage.removeItem(CHAVE_LOJA); }catch(err){}
        dados = dadosPadrao();
        atualizarVisores();
    }

    window.LaminaCoin = {
        MAX_POR_VITORIA,
        saldo, ganhar, gastar,
        possui, liberar, comprar,
        equipado, equipar,
        calcularRecompensa,
        atualizarVisores, mostrar, resetar,
        exportar, hidratar, aoAlterar
    };
})();
