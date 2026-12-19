/* ==================================================================
   PVP LIVRE — versão única para celular e PC
   Mesma jogabilidade, física e protocolo de rede das versões anteriores.
   ================================================================== */

/* ---------- rede (carregada dinamicamente do Supabase / API via config-nuvem.js) ---------- */
let CLUSTER_ID = "";
let API_KEY    = "";
let promessaConfigCliente = null;

function aplicarConfigDoEnv(){
    const env=(typeof window!=='undefined'&&window.__PVP_ENV__)||{};
    if(env.PIESOCKET_CLUSTER_ID) CLUSTER_ID=String(env.PIESOCKET_CLUSTER_ID);
    if(env.PIESOCKET_API_KEY) API_KEY=String(env.PIESOCKET_API_KEY);
    const pixEl=$('pix-chave');
    if(pixEl&&env.DOACAO_PIX_CHAVE){
        pixEl.textContent=String(env.DOACAO_PIX_CHAVE);
    }
    return !!(CLUSTER_ID && API_KEY);
}

async function carregarConfigCliente(forcar){
    if(!forcar && aplicarConfigDoEnv()) return true;
    if(!forcar && promessaConfigCliente) return promessaConfigCliente;
    promessaConfigCliente = (async ()=>{
        if(typeof navigator!=='undefined' && navigator.onLine===false) return false;
        try{
            if(window.PvpConfigNuvem && typeof window.PvpConfigNuvem.carregar==='function'){
                await window.PvpConfigNuvem.carregar(!!forcar);
                if(aplicarConfigDoEnv()) return true;
            }
            const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
            const timer=ctrl?setTimeout(()=>ctrl.abort(),3500):null;
            try{
                const resp=await fetch(obterApiBaseUrl()+'/config/cliente',{
                    method:'GET',
                    signal:ctrl?ctrl.signal:undefined
                });
                if(timer) clearTimeout(timer);
                if(!resp.ok) return false;
                const cfg=await resp.json().catch(()=>null);
                if(!cfg) return false;
                if(cfg.piesocket){
                    if(cfg.piesocket.clusterId) CLUSTER_ID=String(cfg.piesocket.clusterId);
                    if(cfg.piesocket.apiKey) API_KEY=String(cfg.piesocket.apiKey);
                }
                const pixEl=$('pix-chave');
                if(pixEl){
                    pixEl.textContent=(cfg.doacaoPix&&cfg.doacaoPix.chave)?String(cfg.doacaoPix.chave):'Indisponível no momento';
                }
                return !!(CLUSTER_ID && API_KEY);
            }catch(e){
                if(timer) clearTimeout(timer);
                return false;
            }
        } finally {
            promessaConfigCliente = null;
        }
    })();
    return promessaConfigCliente;
}

/* ---------- constantes de jogo e combate com espaçamento real ---------- */
const V_WIDTH = 1920, V_HEIGHT = 1080;
const GRAVIDADE = 1.16, VEL_ANDAR = 17.0, FORCA_PULO = -21;
const LARG_BARREIRA = V_WIDTH * 0.07;
const Y_CHAO = V_HEIGHT - (V_HEIGHT * 0.16);
const TETO_ARENA_Y = 72;                  /* limite superior visível abaixo do HUD */
const BODY_PUSH_MIN_DIST = 56;            /* separação mínima horizontal (~1 corpo) */
const MARGEM_DERROTA_X = LARG_BARREIRA + 90; /* mantém derrotado visível dentro da arena */
const PASSO = 1000/60;          /* a física roda sempre a 60 passos por segundo */

/* ---------- utilitários ---------- */
/* ---- EXTENSÕES DE OPERADOR (carregadas exclusivamente via Supabase RLS) ---- */
let operadorPacoteAtivo = false;
let seloTokenOperador = '';
const RENDERIZADORES_SKIN = {};
const RENDERIZADORES_ESPADA = {};
const IDS_OPERADOR = { personagem: [], espada: [], escudo: [] };

/* ---- LOJA: personagens à venda (espadas e escudos ficam em espada.js / escudo.js) ---- */
const LOJA_PERSONAGENS = {
    guerreiro: { nome:'Guerreiro de Armadura', preco:(typeof CONFIG_ECONOMIA!=='undefined'&&CONFIG_ECONOMIA.equipamentos&&CONFIG_ECONOMIA.equipamentos.personagem.guerreiro.compra)||0 },
    cyber:     { nome:'Robô Cibernético',      preco:(typeof CONFIG_ECONOMIA!=='undefined'&&CONFIG_ECONOMIA.equipamentos&&CONFIG_ECONOMIA.equipamentos.personagem.cyber.compra)||40 },
    mago:      { nome:'Mago Sombrio',          preco:(typeof CONFIG_ECONOMIA!=='undefined'&&CONFIG_ECONOMIA.equipamentos&&CONFIG_ECONOMIA.equipamentos.personagem.mago.compra)||60 }
};
function itemLoja(cat,id){
    if(cat==='personagem') return LOJA_PERSONAGENS[id]||null;
    if(cat==='espada') return (typeof ESPADAS!=='undefined'&&ESPADAS[id])||null;
    if(cat==='escudo') return (typeof ESCUDOS!=='undefined'&&ESCUDOS[id])||null;
    if(cat==='emote') return (window.PvpEmotes&&PvpEmotes.emoteExiste(id))?PvpEmotes.emoteInfo(id):null;
    return null;
}
function obterEmoteEquipadoLocal(){
    const bruto=(window.LaminaCoin&&LaminaCoin.equipado('emote'))||'guerreiro';
    const valid=(window.PvpEmotes&&PvpEmotes.validarEmoteId(bruto))||'guerreiro';
    return itemLiberado('emote',valid)?valid:'guerreiro';
}
function dispararEmoteVitoriaSePronto(){
    if(!fim||fim.emoteDisparado||!window.PvpEmotes) return;
    fim.emoteDisparado=true;
    const vencedorEl=fim.venceu?jogador:oponente;
    const nomeVenc=fim.venceu?(C.nome||'Jogador'):(($('name-p2')&&$('name-p2').textContent.trim())||'Oponente');
    PvpEmotes.iniciar(fim.emoteId||'guerreiro',{
        lado:fim.emoteLado||(fim.venceu?'p1':'p2'),
        nomeVencedor:nomeVenc
    });
    if(vencedorEl&&vencedorEl.rigState){
        vencedorEl.rigState.finisherFase='victory';
    }
}
function itemLiberado(cat,id){
    const it=itemLoja(cat,id);
    if(!it) return false;
    if(it.soOperador) return C.operador===true && operadorPacoteAtivo;
    if(it.preco===0) return true;
    if(window.LaminaCoin&&LaminaCoin.possui(cat,id)) return true;
    return !!(window.PvpProgressao&&typeof PvpProgressao.equipamentoDisponivel==='function'&&PvpProgressao.equipamentoDisponivel(cat,id));
}
const skinLiberada = s => itemLiberado('personagem', s);
const TAU = Math.PI * 2;
const clamp = (v,a,b)=> v<a?a:(v>b?b:v);
const lerp  = (a,b,t)=> a+(b-a)*t;
const rnd   = (a,b)=> a+Math.random()*(b-a);
const rint  = (a,b)=> Math.floor(rnd(a,b+1));
const $ = id => document.getElementById(id);
function hexRGB(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');
    return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function mix(cor,f,a){
    if(typeof cor!=='string'||cor[0]!=='#') return cor;
    const[r,g,b]=hexRGB(cor);
    return `rgba(${clamp(r*f,0,255)|0},${clamp(g*f,0,255)|0},${clamp(b*f,0,255)|0},${a===undefined?1:a})`;}
function variar(cor,f){
    const[r,g,b]=hexRGB(cor), h=v=>clamp(Math.round(v*f),0,255).toString(16).padStart(2,'0');
    return '#'+h(r)+h(g)+h(b);}
function novaCamada(w,h){const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c;}

/* ==================================================================
   CONFIGURAÇÕES DO JOGADOR
   ================================================================== */
const CHAVE_SALVA = 'pvp_livre_v3';

const PRESETS = {
  baixa:{resolucao:.55,bloom:false,grao:false,sombras:'simples',particulas:.45,chuva:false,
         nevoa:false,raiosLuz:false,nuvens:true,vinheta:true,rastro:false,suavizar:false},
  media:{resolucao:.72,bloom:false,grao:true,sombras:'simples',particulas:.8,chuva:true,
         nevoa:true,raiosLuz:false,nuvens:true,vinheta:true,rastro:true,suavizar:true},
  alta: {resolucao:.88,bloom:true,grao:true,sombras:'suave',particulas:1,chuva:true,
         nevoa:true,raiosLuz:true,nuvens:true,vinheta:true,rastro:true,suavizar:true},
  ultra:{resolucao:1,bloom:true,grao:true,sombras:'suave',particulas:1.45,chuva:true,
         nevoa:true,raiosLuz:true,nuvens:true,vinheta:true,rastro:true,suavizar:true}
};

const CFG_PADRAO = {
  nome:"", skin:"guerreiro", dificuldade:"fácil",
  idade:null, menor16:false, telemetriaBot:false, gravarPartidas:false,
  operador:false, seloAtivo:true, seloToken:"", usados:"",
  modoControle:"auto",
  teclas: (typeof PvpControles!=='undefined' ? PvpControles.padraoMapa() : {
    left:{p:"KeyA",s:"ArrowLeft"}, right:{p:"KeyD",s:"ArrowRight"}, jump:{p:"Space",s:"KeyW"},
    atacar:{p:"KeyJ",s:""}, ataqueForte:{p:"KeyK",s:""}, bloquear:{p:"KeyL",s:"KeyS"},
    dash:{p:"ShiftLeft",s:"KeyE"}, swap:{p:"KeyQ",s:""},
    relic_1:{p:"Digit1",s:""}, relic_2:{p:"Digit2",s:""}, relic_3:{p:"Digit3",s:""},
    relic_4:{p:"Digit4",s:""}, relic_5:{p:"Digit5",s:""}
  }),
  mouseAtaque:true,
  toque:{ tamanho:140, opacidade:.5, vibrar:true, botaoAtaque:true, toqueAtaca:true,
    pos:{ left:{left:"3.5%",bottom:"7%"}, right:{left:"17%",bottom:"7%"},
          atacar:{right:"3.5%",bottom:"7%"}, jump:{right:"17%",bottom:"11%"},
          swap:{right:"11%",bottom:"34%"} } },
  video:{ preset:"auto", resolucao:.88, fps:60, mostrarFps:false, clima:"auto",
    bloom:true, grao:true, vinheta:true, sombras:"suave", particulas:1,
    chuva:true, nevoa:true, raiosLuz:true, nuvens:true,
    rastro:true, tremor:true, numerosDano:true, suavizar:true, sangue:true, quantidadeSangue:5, gore:true },
  audio:{ master:.9, sfx:1, ambiente:1, mudo:false },
  rede:{ taxa:30, interpolar:true },
  iaInteracao:{
    habilitada:false,
    permissoes:{
      rankings:false, conta:false, amigos:false, loja:false,
      loja_personagem:false, loja_espada:false, loja_escudo:false,
      modos_bot:false, missoes:false, online_lobby:false, replays:false,
      config_menu:false, config_video:false, config_controles:false, config_audio:false, config_jogo:false
    }
  }
};

let C = JSON.parse(JSON.stringify(CFG_PADRAO));
if(!skinLiberada(C.skin)) C.skin='guerreiro';

let contaBloqueada = false, idadeObrigatoria = false, hidratandoNuvem = false, syncNuvemTimer = null;
function obterQuantidadeSanguePct(){
    const v = C && C.video ? Number(C.video.quantidadeSangue) : 5;
    return Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : 5;
}
function sincronizarIntensidadeSangue(){
    if(typeof window!=='undefined' && window.PvpBloodSystem && typeof PvpBloodSystem.definirIntensidade==='function'){
        PvpBloodSystem.definirIntensidade(obterQuantidadeSanguePct());
    }
}
function ehMenor16(){
    return !!(C.menor16 || (C.idade !== null && C.idade < 16) || (window.PvpNuvem && PvpNuvem.restricaoIdade()));
}
function aplicarTravaIdade(){
    if(ehMenor16()){
        C.menor16 = true;
        C.telemetriaBot = false;
        C.video.sangue = false;
        C.video.gore = false;
    }
    sincronizarIntensidadeSangue();
}

function fundir(alvo,fonte){
    if(!fonte||typeof fonte!=='object') return;
    for(const k in fonte){
        if(!(k in alvo)) continue;
        if(k==='teclas'&&typeof PvpControles!=='undefined'&&fonte.teclas&&typeof fonte.teclas==='object'){
            alvo.teclas = PvpControles.normalizarMapa(fonte.teclas);
            continue;
        }
        const v=fonte[k];
        if(v&&typeof v==='object'&&!Array.isArray(v)&&alvo[k]&&typeof alvo[k]==='object') fundir(alvo[k],v);
        else if(v!==null&&v!==undefined&&typeof v!=='object') alvo[k]=v;
    }
}
try{
    const s=localStorage.getItem(CHAVE_SALVA);
    if(s) fundir(C,JSON.parse(s));
    else {  /* aproveita o que existia nas versões separadas */
        const antigo = localStorage.getItem('pvp_swords_online_v1') || localStorage.getItem('pvp_swords_mobile_v1');
        if(antigo){
            const a=JSON.parse(antigo);
            if(a.name) C.nome=a.name;
            if(a.skin && skinLiberada(a.skin)) C.skin=a.skin;
            if(a.controls&&typeof PvpControles!=='undefined') C.teclas=PvpControles.normalizarMapa(a.controls);
            if(a.buttonSize) C.toque.tamanho=parseInt(a.buttonSize)||140;
            if(a.buttonOpacity) C.toque.opacidade=parseFloat(a.buttonOpacity)||.5;
            if(a.buttonPositions) fundir(C.toque.pos,a.buttonPositions);
        }
    }
}catch(err){}
if(typeof PvpControles!=='undefined') C.teclas=PvpControles.normalizarMapa(C.teclas);
C.operador = false;
C.seloToken = '';
C.nome=(C.nome||'').replace(/\u2714\uFE0F?/g,'').trim();
if(!skinLiberada(C.skin)) C.skin='guerreiro';
aplicarTravaIdade();
function salvarLocal(){
    try{
        const copia = Object.assign({}, C, { operador:false, seloToken:'' });
        localStorage.setItem(CHAVE_SALVA,JSON.stringify(copia));
    }catch(err){}
}
function salvar(){
    aplicarTravaIdade();
    salvarLocal();
    if(typeof agendarSyncNuvem==='function') agendarSyncNuvem();
}

/* ==================================================================
   RESGATE DE CÓDIGO
   Os códigos NÃO ficam escritos aqui: só o "hash" (impressão digital) deles.
   Para criar um código público novo: me peça, ou gere o hash de 'pvp|CODIGO'
   (SHA-256, código em MAIÚSCULAS) e adicione na lista CODIGOS_RESGATE.
   ================================================================== */
function sha256(str){
    const enc=new TextEncoder().encode(str), l=enc.length;
    const primos=[]; for(let n=2;primos.length<64;n++){ if(primos.every(p=>n%p)) primos.push(n); }
    const fr=x=>Math.floor((x-Math.floor(x))*4294967296)>>>0;
    const K=primos.map(p=>fr(Math.cbrt(p)));
    let H=primos.slice(0,8).map(p=>fr(Math.sqrt(p)));
    const buf=new Uint8Array((Math.floor((l+8)/64)+1)*64); buf.set(enc); buf[l]=0x80;
    const dv=new DataView(buf.buffer);
    dv.setUint32(buf.length-8,Math.floor(l*8/4294967296)); dv.setUint32(buf.length-4,(l*8)>>>0);
    const rr=(x,n)=>(x>>>n)|(x<<(32-n));
    for(let o=0;o<buf.length;o+=64){
        const w=new Array(64);
        for(let i=0;i<16;i++) w[i]=dv.getUint32(o+i*4);
        for(let i=16;i<64;i++){
            const s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3), s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10);
            w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
        }
        let [a,b,c,d,e,f,g,h]=H;
        for(let i=0;i<64;i++){
            const S1=rr(e,6)^rr(e,11)^rr(e,25), ch=(e&f)^(~e&g), t1=(h+S1+ch+K[i]+w[i])>>>0;
            const S0=rr(a,2)^rr(a,13)^rr(a,22), mj=(a&b)^(a&c)^(b&c), t2=(S0+mj)>>>0;
            h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
        }
        const v=[a,b,c,d,e,f,g,h]; H=H.map((x,i)=>(x+v[i])>>>0);
    }
    return H.map(v=>v.toString(16).padStart(8,'0')).join('');
}
const SELO='\u2714\uFE0F';
const CODIGOS_RESGATE=[
    /* exemplo de código público futuro:
    { id:'bemvindo', hash:'<sha256 de pvp|BEMVINDO>', msg:'Código resgatado!', aplicar(cod){ ... } } */
];
function normalizarCodigo(s){ return String(s||'').toUpperCase().replace(/\s+/g,''); }
function nomeComSelo(){ return (C.nome||'')+((C.operador&&C.seloAtivo)?' '+SELO:''); }
function seloEnvio(){ return (C.operador&&C.seloAtivo&&C.seloToken)?C.seloToken:''; }
function renderizarNomeComSelo(el,nome,ativo){
    if(!el) return;
    el.textContent=nome||'';
    if(ativo){
        el.appendChild(document.createTextNode(' '));
        const s=document.createElement('span');
        s.className='selo-op ativo';
        s.title='Operador';
        el.appendChild(s);
    }
}
function aplicarSeloRival(nome,sel){
    nome=String(nome||'').replace(/\u2714\uFE0F?/g,'').trim().slice(0,16);
    return { nome, ativo: !!(sel&&seloTokenOperador&&sel===seloTokenOperador) };
}
function atualizarNomes(){ renderizarNomeComSelo(document.getElementById('name-p1'), C.nome||'Você', C.operador&&C.seloAtivo); }

function aplicarPreset(nome){
    const p=PRESETS[nome]; if(!p) return;
    for(const k in p) C.video[k]=p[k];
    atualizarEscala(); aplicarSuavizacao(); gerarGotas(); gerarAmbientes();
}
function marcarPersonalizado(){ if(C.video.preset!=='custom'){ C.video.preset='custom'; } }
function escalaPart(){ return C.video.particulas; }

/* ==================================================================
   ÁUDIO
   ================================================================== */
let audioCtx=null,gMaster=null,gSfx=null,gAmb=null,ambienteNo=null,ambienteGain=null;
function initAudio(){
    if(!audioCtx){
        try{
            audioCtx=new (window.AudioContext||window.webkitAudioContext)();
            gMaster=audioCtx.createGain(); gMaster.connect(audioCtx.destination);
            gSfx=audioCtx.createGain();    gSfx.connect(gMaster);
            gAmb=audioCtx.createGain();    gAmb.connect(gMaster);
            aplicarVolumes();
        }catch(e){}
    }
    if(audioCtx && audioCtx.state==='suspended') audioCtx.resume();
}
function aplicarVolumes(){
    if(!audioCtx) return;
    gMaster.gain.value = C.audio.mudo?0:C.audio.master;
    gSfx.gain.value    = C.audio.sfx;
    gAmb.gain.value    = C.audio.ambiente;
}
function tom(tipo,f0,f1,dur,vol,curva){
    if(!audioCtx||C.audio.mudo) return;
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.connect(g); g.connect(gSfx); o.type=tipo;
    o.frequency.setValueAtTime(f0,audioCtx.currentTime);
    if(curva==='exp') o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),audioCtx.currentTime+dur);
    else o.frequency.linearRampToValueAtTime(f1,audioCtx.currentTime+dur);
    g.gain.setValueAtTime(vol,audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(0.001,audioCtx.currentTime+dur);
    o.start(); o.stop(audioCtx.currentTime+dur);
}
function ruido(dur,vol,corte,queda){
    if(!audioCtx||C.audio.mudo) return;
    const n=Math.floor(audioCtx.sampleRate*dur);
    const bf=audioCtx.createBuffer(1,n,audioCtx.sampleRate), d=bf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,queda||2);
    const s=audioCtx.createBufferSource(); s.buffer=bf;
    const f=audioCtx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=corte||2400;
    const g=audioCtx.createGain(); g.gain.value=vol;
    s.connect(f); f.connect(g); g.connect(gSfx); s.start();
}
function somAtaque(){ tom('triangle',580,80,.12,.16,'exp'); ruido(.09,.05,5200,3); }
function somDano(){ tom('sawtooth',160,30,.15,.22,'lin'); ruido(.13,.16,1400,2); }
function somBloqueio(){ tom('square',900,300,.08,.07,'exp'); ruido(.12,.14,6000,1.6); }
function somPulo(){ tom('sine',150,450,.14,.11,'exp'); }
function somTrovao(){ ruido(1.5,.32,320,1.1); tom('sine',52,26,1.4,.16,'exp'); }
function somClique(){ tom('triangle',420,620,.06,.05,'exp'); }
function somVitoria(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tom('triangle',f,f,.22,.11,'lin'),i*110)); }
function somDerrota(){ [392,330,262,196].forEach((f,i)=>setTimeout(()=>tom('sine',f,f*.98,.3,.11,'lin'),i*150)); }

function ambienteIniciar(intensidade){
    initAudio(); if(!audioCtx||ambienteNo) return;
    try{
        const n=audioCtx.sampleRate*2, bf=audioCtx.createBuffer(1,n,audioCtx.sampleRate), d=bf.getChannelData(0);
        for(let i=0;i<n;i++) d[i]=Math.random()*2-1;
        ambienteNo=audioCtx.createBufferSource(); ambienteNo.buffer=bf; ambienteNo.loop=true;
        const f=audioCtx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1100;
        ambienteGain=audioCtx.createGain(); ambienteGain.gain.value=0;
        ambienteNo.connect(f); f.connect(ambienteGain); ambienteGain.connect(gAmb);
        ambienteNo.start();
        ambienteGain.gain.linearRampToValueAtTime(.035*intensidade, audioCtx.currentTime+1.6);
    }catch(e){}
}
function ambienteParar(){
    if(!ambienteNo) return;
    try{ ambienteGain.gain.linearRampToValueAtTime(0,audioCtx.currentTime+.4);
         const n=ambienteNo; setTimeout(()=>{try{n.stop()}catch(e){}},500); }catch(e){}
    ambienteNo=null; ambienteGain=null;
}
function vibrar(ms){ if(C.toque.vibrar && navigator.vibrate) { try{ navigator.vibrate(ms); }catch(e){} } }

/* ==================================================================
   CANVAS, ESCALA DE RENDER E CAMADAS
   ================================================================== */
const container = $('game-container');
const canvas    = $('gameCanvas');
const ctx       = canvas.getContext('2d');

let ESC=1, RW=V_WIDTH, RH=V_HEIGHT;
let buf,bctx,cSky,xSky,cMont,xMont,cArv,xArv,cChao,xChao,cGram,xGram,cFore,xFore,cBloom,xBloom;
let cSilhueta,xSil, SPR_RW=400, SPR_RH=340;
let gradVinheta=null;

const cGrao = novaCamada(256,256); const xGrao = cGrao.getContext('2d');
(function gerarGrao(){
    const img=xGrao.createImageData(256,256), d=img.data;
    for(let i=0;i<d.length;i+=4){const v=200+Math.random()*55;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;}
    xGrao.putImageData(img,0,0);
})();

/* brilhos pré-desenhados: evita criar um gradiente por partícula a cada quadro */
const cacheGlow=new Map();
function glow(cor){
    let g=cacheGlow.get(cor);
    if(g) return g;
    const s=64, cv=novaCamada(s,s), c=cv.getContext('2d');
    const gr=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    gr.addColorStop(0,`rgba(${cor},1)`); gr.addColorStop(.32,`rgba(${cor},.45)`);
    gr.addColorStop(1,`rgba(${cor},0)`);
    c.fillStyle=gr; c.fillRect(0,0,s,s);
    cacheGlow.set(cor,cv); return cv;
}

function base(c){ c.setTransform(ESC,0,0,ESC,0,0); c.clearRect(0,0,V_WIDTH,V_HEIGHT); }

function criarCamadas(){
    RW=Math.max(320,Math.round(V_WIDTH*ESC));
    RH=Math.max(180,Math.round(V_HEIGHT*ESC));
    const nova=()=>novaCamada(RW,RH);
    buf =nova(); bctx =buf.getContext('2d');
    cSky=nova(); xSky =cSky.getContext('2d');
    cMont=nova();xMont=cMont.getContext('2d');
    cArv=nova(); xArv =cArv.getContext('2d');
    cChao=nova();xChao=cChao.getContext('2d');
    cGram=nova();xGram=cGram.getContext('2d');
    cFore=nova();xFore=cFore.getContext('2d');
    const bw=Math.max(240,Math.round(480*Math.min(1,ESC*1.25)));
    cBloom=novaCamada(bw,Math.round(bw*9/16)); xBloom=cBloom.getContext('2d');
    gradVinheta=null;
    criarSprites();
    if(CL) gerarCamadas();
}
function criarSprites(){
    SPR_RW=Math.max(120,Math.round(SPR_W*ESC));
    SPR_RH=Math.max(100,Math.round(SPR_H*ESC));
    const lista=[]; if(typeof jogador!=='undefined'&&jogador) lista.push(jogador);
    if(typeof oponente!=='undefined'&&oponente) lista.push(oponente);
    if(typeof previews!=='undefined'&&previews) previews.forEach(p=>lista.push(p));
    lista.forEach(e=>{ e.spr=novaCamada(SPR_RW,SPR_RH); e.sctx=e.spr.getContext('2d'); });
    cSilhueta=novaCamada(SPR_RW,SPR_RH); xSil=cSilhueta.getContext('2d');
}

function aplicarSuavizacao(){
    ctx.imageSmoothingEnabled=C.video.suavizar;
    ctx.imageSmoothingQuality='high';
}

const ehCelular = (window.matchMedia && matchMedia('(any-pointer: coarse)').matches)
               || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const elsSoCelular=[], elsSoOperador=[];

function suporteTelaCheia(){
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}
function estaEmTelaCheia(){
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function atualizarBotaoTelaCheia(){
    const btn=$('btn-tela-cheia'); if(!btn) return;
    const visivel=(ehCelular||usarToque()) && suporteTelaCheia() && (telaAtual==='screen-main'||telaAtual==='game');
    btn.classList.toggle('hidden',!visivel);
    const ativo=estaEmTelaCheia();
    btn.classList.toggle('ativo',ativo);
    btn.textContent=ativo?'✕':'⛶';
    btn.title=ativo?'Sair da tela cheia':'Tela cheia';
}
function aplicarLayout(){
    const vv=window.visualViewport;
    const vw=Math.round(vv?vv.width:window.innerWidth);
    const vh=Math.round(vv?vv.height:window.innerHeight);
    const telaCombate=(typeof modoEdicao!=='undefined'&&modoEdicao)||(typeof telaAtual!=='undefined'&&telaAtual==='game');
    const usarT=typeof usarToque==='function'?usarToque():false;
    const girar=usarT && telaCombate && vh>vw;

    container.style.width =(girar?vh:vw)+'px';
    container.style.height=(girar?vw:vh)+'px';
    if(vv && !girar){
        container.style.left=Math.round(vv.offsetLeft + vw/2)+'px';
        container.style.top =Math.round(vv.offsetTop  + vh/2)+'px';
    } else {
        container.style.left='50%';
        container.style.top ='50%';
    }
    container.style.transform='translate(-50%,-50%)'+(girar?' rotate(90deg)':'');
    container.dataset.girado = girar?'1':'0';
    container.dataset.mobile = (ehCelular||usarT||Math.min(vw,vh)<=560)?'1':'0';
    container.dataset.tecladoAberto = (vv && (window.innerHeight - vv.height) > 140)?'1':'0';
    container.dataset.tela = typeof telaAtual!=='undefined'?telaAtual:'screen-main';
    redimensionar();
}
function redimensionar(){
    const cw=container.clientWidth||window.innerWidth, ch=container.clientHeight||window.innerHeight;
    const dpr=window.devicePixelRatio||1;
    const teto = C.video.resolucao>=.85?2:(C.video.resolucao>=.65?1.5:1.2);
    const f=Math.max(.75,Math.min(dpr,teto));
    canvas.width =Math.max(320,Math.round(cw*f));
    canvas.height=Math.max(180,Math.round(ch*f));
    aplicarSuavizacao();

    const fit=Math.min(canvas.width/V_WIDTH, canvas.height/V_HEIGHT);
    const iw=V_WIDTH*fit/f, ih=V_HEIGHT*fit/f;
    container.style.setProperty('--jx',Math.round((cw-iw)/2)+'px');
    container.style.setProperty('--jy',Math.round((ch-ih)/2)+'px');
    container.style.setProperty('--jw',Math.round(iw)+'px');
    container.style.setProperty('--jh',Math.round(ih)+'px');

    const retrato=ch>cw;
    container.dataset.orientacao=retrato?'retrato':'paisagem';
    container.dataset.compacto=(ch<=500||cw<=480)?'1':'0';
    const ui = retrato
        ? clamp(Math.min(cw/26.5, ch/46), 12.5, 16.5)
        : (ch<=500 ? clamp(Math.min(ch/29, cw/56), 11.8, 15.5) : clamp(ch/40, 13, 20));
    container.style.setProperty('--ui',ui.toFixed(2)+'px');
    atualizarEscala();
    if(window.PvpEfeitos) PvpEfeitos.atualizarDimensoes();
    if(typeof aplicarEstiloBotoes==='function') aplicarEstiloBotoes();
    atualizarBotaoTelaCheia();
}
function atualizarEscala(forcar){
    const fit=Math.min(canvas.width/V_WIDTH, canvas.height/V_HEIGHT);
    let e=clamp(fit*C.video.resolucao,.26,1);
    e=Math.round(e*40)/40;
    if(forcar||Math.abs(e-ESC)>1e-6||!buf){ ESC=e; criarCamadas(); }
}
let tempoResize=null;
window.addEventListener('resize',()=>{ clearTimeout(tempoResize); tempoResize=setTimeout(aplicarLayout,100); });
window.addEventListener('orientationchange',()=>{ clearTimeout(tempoResize); tempoResize=setTimeout(aplicarLayout,200); });
if(window.visualViewport){
    const aoMudarVV=()=>{ clearTimeout(tempoResize); tempoResize=setTimeout(aplicarLayout,70); };
    window.visualViewport.addEventListener('resize',aoMudarVV);
    window.visualViewport.addEventListener('scroll',aoMudarVV);
}
document.addEventListener('fullscreenchange',atualizarBotaoTelaCheia);
document.addEventListener('webkitfullscreenchange',atualizarBotaoTelaCheia);

/* ==================================================================
   CLIMA / ATMOSFERA
   ================================================================== */
const CLIMAS = [
  { nome:"Manhã clara", peso:14,
    ceu:[[0,"#12437f"],[.34,"#2f7cc0"],[.68,"#8fc9e8"],[1,"#e7f3fa"]],
    luz:{x:1470,y:190,r:104,cor:"255,246,214",int:1,lua:false},
    ambiente:[1.0,.98,.92], sombra:.34, nevoa:.16, nevoaCor:"214,234,247",
    chuva:0, vento:.9, raios:false, estrelas:0, vagalumes:0, tinta:"rgba(255,225,170,.06)" },

  { nome:"Pôr do sol", peso:50,
    ceu:[[0,"#9e1848"],[.25,"#d83a56"],[.54,"#f57d36"],[.80,"#fbb949"],[1,"#ffe894"]],
    luz:{x:240,y:510,r:136,cor:"255,214,128",int:1.35,lua:false},
    ambiente:[1.08,.88,.72], sombra:.42, nevoa:.28, nevoaCor:"255,196,134",
    chuva:0, vento:.65, raios:false, estrelas:0, vagalumes:44, particulasDouradas:true, tinta:"rgba(255,152,58,.11)" },

  { nome:"Céu nublado", peso:13,
    ceu:[[0,"#2d3a48"],[.45,"#54646f"],[.8,"#8d9aa2"],[1,"#c3ccd1"]],
    luz:{x:1120,y:250,r:90,cor:"226,236,244",int:.45,lua:false},
    ambiente:[.86,.9,.95], sombra:.18, nevoa:.34, nevoaCor:"190,203,212",
    chuva:0, vento:1.5, raios:false, estrelas:0, vagalumes:0, tinta:"rgba(120,150,180,.08)" },

  { nome:"Tempestade", peso:14,
    ceu:[[0,"#0a0f16"],[.42,"#1d2a35"],[.78,"#3b4a55"],[1,"#5d6d75"]],
    luz:{x:960,y:150,r:70,cor:"180,205,225",int:.28,lua:false},
    ambiente:[.72,.8,.92], sombra:.12, nevoa:.42, nevoaCor:"140,158,172",
    chuva:1, vento:2.6, raios:true, estrelas:0, vagalumes:0, tinta:"rgba(70,110,150,.16)" },

  { nome:"Noite estrelada", peso:14,
    ceu:[[0,"#02040c"],[.38,"#07122b"],[.72,"#12294d"],[1,"#2b4a72"]],
    luz:{x:1520,y:200,r:62,cor:"214,232,255",int:.5,lua:true},
    ambiente:[.55,.68,1.0], sombra:.28, nevoa:.2, nevoaCor:"70,96,138",
    chuva:0, vento:.7, raios:false, estrelas:340, vagalumes:46, tinta:"rgba(30,60,120,.2)" },

  { nome:"Névoa da manhã", peso:10,
    ceu:[[0,"#4a5f72"],[.4,"#89a2ad"],[.75,"#c5d3d6"],[1,"#eef3f2"]],
    luz:{x:620,y:330,r:112,cor:"255,244,222",int:.6,lua:false},
    ambiente:[1.0,.99,.96], sombra:.14, nevoa:.72, nevoaCor:"226,236,238",
    chuva:0, vento:.5, raios:false, estrelas:0, vagalumes:0, tinta:"rgba(220,235,240,.12)" },

  { nome:"Chuva fina", peso:10,
    ceu:[[0,"#1a2630"],[.45,"#3a4d59"],[.8,"#6c8089"],[1,"#a4b6ba"]],
    luz:{x:1300,y:220,r:78,cor:"205,222,232",int:.32,lua:false},
    ambiente:[.8,.87,.95], sombra:.16, nevoa:.45, nevoaCor:"168,186,194",
    chuva:.55, vento:1.4, raios:false, estrelas:0, vagalumes:0, tinta:"rgba(90,130,160,.12)" }
];
let CL=null, luzDir=-1, tempo=0, ventoFase=0;

function escolherClima(forcado){
    if(typeof forcado === 'number' && CLIMAS[forcado]) return CLIMAS[forcado];
    return CLIMAS[1];
}
function sortearClima(){
    CL = escolherClima(C.video.clima==='auto' ? undefined : parseInt(C.video.clima));
    luzDir = CL.luz.x > V_WIDTH/2 ? -1 : 1;
    gradVinheta=null;
    gerarGotas(); gerarNuvens(); gerarPocas(); gerarCamadas(); gerarAmbientes();
}

/* ==================================================================
   CAMADAS ESTÁTICAS DO CENÁRIO
   ================================================================== */
function gerarCamadas(){ gerarCeu(); gerarMontanhas(); gerarArvores(); gerarChao(); gerarGrama(); gerarPrimeiroPlano(); }

function gerarCeu(){
    const c=xSky; base(c);
    const g=c.createLinearGradient(0,0,0,Y_CHAO+70);
    CL.ceu.forEach(s=>g.addColorStop(s[0],s[1]));
    c.fillStyle=g; c.fillRect(0,0,V_WIDTH,Y_CHAO+80);

    if(CL.estrelas){
        for(let i=0;i<CL.estrelas;i++){
            const x=rnd(0,V_WIDTH), y=rnd(0,Y_CHAO*.88), r=rnd(.5,2.1);
            const a=rnd(.2,1)*(1-y/(Y_CHAO*1.05));
            c.fillStyle=`rgba(255,253,244,${a.toFixed(3)})`;
            c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
            if(r>1.7){ const gg=c.createRadialGradient(x,y,0,x,y,r*7);
                gg.addColorStop(0,`rgba(255,255,240,${a*.5})`); gg.addColorStop(1,'rgba(255,255,240,0)');
                c.fillStyle=gg; c.beginPath(); c.arc(x,y,r*7,0,TAU); c.fill(); }
        }
        c.save(); c.globalAlpha=.16; c.translate(900,240); c.rotate(-.24);
        for(let i=0;i<220;i++){
            const x=rnd(-900,900), y=rnd(-70,70)*(1-Math.abs(x)/1100);
            c.fillStyle='rgba(200,215,255,'+rnd(.15,.6).toFixed(2)+')';
            c.beginPath(); c.arc(x,y,rnd(.6,2.4),0,TAU); c.fill();
        }
        c.restore();
    }

    const L=CL.luz;
    const halo=c.createRadialGradient(L.x,L.y,0,L.x,L.y,L.r*7.5);
    halo.addColorStop(0,`rgba(${L.cor},${.95*L.int})`);
    halo.addColorStop(.08,`rgba(${L.cor},${.55*L.int})`);
    halo.addColorStop(.3,`rgba(${L.cor},${.16*L.int})`);
    halo.addColorStop(1,`rgba(${L.cor},0)`);
    c.fillStyle=halo; c.beginPath(); c.arc(L.x,L.y,L.r*7.5,0,TAU); c.fill();

    const disco=c.createRadialGradient(L.x,L.y,0,L.x,L.y,L.r);
    disco.addColorStop(0,'rgba(255,255,255,1)');
    disco.addColorStop(.55,`rgba(${L.cor},.95)`);
    disco.addColorStop(1,`rgba(${L.cor},0)`);
    c.fillStyle=disco; c.beginPath(); c.arc(L.x,L.y,L.r,0,TAU); c.fill();

    if(L.lua){
        c.save(); c.globalCompositeOperation='destination-out';
        c.beginPath(); c.arc(L.x+L.r*.46,L.y-L.r*.3,L.r*.62,0,TAU); c.fill();
        c.restore();
        c.fillStyle='rgba(150,172,200,.3)';
        [[-12,10,9],[16,22,6],[4,-16,5]].forEach(m=>{
            c.beginPath(); c.arc(L.x+m[0]*.9,L.y+m[1]*.9,m[2],0,TAU); c.fill(); });
    }

    const hz=c.createLinearGradient(0,Y_CHAO-330,0,Y_CHAO+20);
    hz.addColorStop(0,`rgba(${CL.nevoaCor},0)`);
    hz.addColorStop(1,`rgba(${CL.nevoaCor},${.55*CL.nevoa+.1})`);
    c.fillStyle=hz; c.fillRect(0,Y_CHAO-330,V_WIDTH,350);
}

function serra(c,yBase,alt,cor,alpha,semente,neve){
    c.save(); c.globalAlpha=alpha; c.beginPath(); c.moveTo(0,V_HEIGHT); c.lineTo(0,yBase);
    const pts=[];
    for(let x=0;x<=V_WIDTH;x+=14){
        const y = yBase
            - alt*(.52+.48*Math.sin(x*.0015+semente))
            * (.62+.38*Math.sin(x*.0043+semente*2.1))
            - alt*.2*Math.sin(x*.0121+semente*4.7)
            - alt*.07*Math.sin(x*.038+semente*9.3);
        pts.push([x,y]); c.lineTo(x,y);
    }
    c.lineTo(V_WIDTH,V_HEIGHT); c.closePath();
    c.fillStyle=cor; c.fill();
    if(neve){
        c.save(); c.clip();
        c.fillStyle='rgba(255,255,255,.55)';
        pts.forEach(p=>{ if(p[1]<yBase-alt*.66){ c.fillRect(p[0]-8,p[1],18,alt*.16); } });
        c.restore();
    }
    c.restore();
}

function gerarMontanhas(){
    const c=xMont; base(c);
    const b=Y_CHAO+6;
    const porSol = CL && CL.nome==='Pôr do sol';
    serra(c,b,470,mix(porSol?'#924c68':'#8fa7bd',1,1),.34*(1-CL.nevoa*.4)+.28,1.7,!porSol);
    serra(c,b,330,mix(porSol?'#61314a':'#5a7188',1,1),.58,4.2,!porSol);
    serra(c,b,215,mix(porSol?'#381c2e':'#3c5062',1,1),.8,8.9,false);

    c.save(); c.globalAlpha=.85;
    for(let x=-20;x<V_WIDTH+20;x+=rint(9,22)){
        const h=rnd(26,64), w=h*rnd(.32,.48), y=Y_CHAO-rnd(-2,8);
        c.fillStyle=`rgba(${28+rnd(0,16)|0},${44+rnd(0,22)|0},${34+rnd(0,16)|0},${rnd(.6,.95).toFixed(2)})`;
        c.beginPath(); c.moveTo(x,y); c.lineTo(x+w/2,y-h); c.lineTo(x+w,y); c.closePath(); c.fill();
    }
    c.restore();

    const n=c.createLinearGradient(0,Y_CHAO-430,0,Y_CHAO);
    n.addColorStop(0,`rgba(${CL.nevoaCor},0)`);
    n.addColorStop(1,`rgba(${CL.nevoaCor},${.35+CL.nevoa*.5})`);
    c.fillStyle=n; c.fillRect(0,Y_CHAO-430,V_WIDTH,432);
}

function galho(c,x,y,ang,comp,esp,prof,cor){
    if(prof<=0||comp<3) return;
    const x2=x+Math.cos(ang)*comp, y2=y+Math.sin(ang)*comp;
    c.strokeStyle=cor; c.lineWidth=esp; c.lineCap='round';
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke();
    galho(c,x2,y2,ang-rnd(.25,.66),comp*rnd(.62,.78),esp*.66,prof-1,cor);
    galho(c,x2,y2,ang+rnd(.25,.66),comp*rnd(.62,.78),esp*.66,prof-1,cor);
}
function copa(c,x,y,r,tom){
    for(let i=0;i<26;i++){
        const a=rnd(0,TAU), d=Math.sqrt(Math.random())*r;
        const px=x+Math.cos(a)*d, py=y+Math.sin(a)*d*.72, pr=r*rnd(.2,.36);
        const g=c.createRadialGradient(px-pr*.35,py-pr*.45,pr*.1,px,py,pr);
        g.addColorStop(0,mix(tom,1.32,.95)); g.addColorStop(.55,mix(tom,.92,.95)); g.addColorStop(1,mix(tom,.5,.8));
        c.fillStyle=g; c.beginPath(); c.arc(px,py,pr,0,TAU); c.fill();
    }
}
function gerarArvores(){
    const c=xArv; base(c);
    const tomFolha = CL.nome==='Noite estrelada' ? '#16301f' : (CL.nome==='Pôr do sol' ? '#2f3a1c' : '#2c5a2e');
    const troncos=[[238,1,-380],[1688,.92,-352],[96,.7,-250],[1834,.66,-236]];
    troncos.forEach(t=>{
        const x=t[0], s=t[1], topo=Y_CHAO+t[2];
        const g=c.createLinearGradient(x-22*s,0,x+22*s,0);
        g.addColorStop(0,'#2b1d10'); g.addColorStop(.45,'#5b402a'); g.addColorStop(.7,'#3d2a1a'); g.addColorStop(1,'#1e140b');
        c.fillStyle=g; c.beginPath();
        c.moveTo(x-26*s,Y_CHAO+6); c.quadraticCurveTo(x-13*s,(Y_CHAO+topo)/2,x-9*s,topo);
        c.lineTo(x+9*s,topo); c.quadraticCurveTo(x+13*s,(Y_CHAO+topo)/2,x+26*s,Y_CHAO+6); c.closePath(); c.fill();
        c.save(); c.globalAlpha=.32; c.strokeStyle='#1a1109'; c.lineWidth=2;
        for(let i=0;i<9;i++){ const ox=rnd(-18,18)*s;
            c.beginPath(); c.moveTo(x+ox,Y_CHAO); c.lineTo(x+ox*.4,topo+rnd(10,80)); c.stroke(); }
        c.restore();
        galho(c,x,topo+22,-Math.PI/2-.2,64*s,8*s,4,'#3d2a1a');
        galho(c,x,topo+40,-Math.PI/2+.35,52*s,7*s,4,'#3d2a1a');
        copa(c,x,topo-26*s,132*s,tomFolha);
    });
}

function pedra(c,x,y,r,tom){
    c.save(); c.translate(x,y);
    c.beginPath();
    for(let i=0;i<=9;i++){ const a=i/9*TAU, rr=r*rnd(.75,1.12);
        const px=Math.cos(a)*rr, py=Math.sin(a)*rr*.72; i?c.lineTo(px,py):c.moveTo(px,py); }
    c.closePath();
    const g=c.createLinearGradient(0,-r,0,r);
    g.addColorStop(0,mix(tom,1.45)); g.addColorStop(.5,mix(tom,1)); g.addColorStop(1,mix(tom,.5));
    c.fillStyle=g; c.fill();
    c.strokeStyle='rgba(0,0,0,.28)'; c.lineWidth=1.4; c.stroke();
    c.restore();
}
function muralha(c,x0,larg){
    const topo=Y_CHAO-470;
    for(let y=topo;y<V_HEIGHT;y+=44){
        const desl=((y-topo)/44)%2 ? -32 : 0;
        for(let x=x0+desl;x<x0+larg+40;x+=66){
            const w=64,h=42;
            const g=c.createLinearGradient(x,y,x+w,y+h);
            const t=rnd(.82,1.14);
            g.addColorStop(0,mix('#7a7468',1.16*t)); g.addColorStop(.45,mix('#5f5a50',t)); g.addColorStop(1,mix('#3b382f',.9*t));
            c.save(); c.beginPath(); c.rect(x0-4,topo,larg+8,V_HEIGHT-topo); c.clip();
            c.fillStyle=g; c.fillRect(x,y,w,h);
            c.strokeStyle='rgba(0,0,0,.42)'; c.lineWidth=2; c.strokeRect(x,y,w,h);
            c.fillStyle='rgba(255,255,255,.06)'; c.fillRect(x+2,y+2,w-4,4);
            if(Math.random()<.35){ c.strokeStyle='rgba(0,0,0,.25)'; c.lineWidth=1.2;
                c.beginPath(); c.moveTo(x+rnd(6,50),y+4); c.lineTo(x+rnd(6,58),y+h-4); c.stroke(); }
            if(Math.random()<.22){ c.fillStyle='rgba(74,110,52,.4)'; c.beginPath();
                c.ellipse(x+rnd(8,56),y+rnd(4,14),rnd(7,18),rnd(3,7),0,0,TAU); c.fill(); }
            c.restore();
        }
    }
    for(let x=x0;x<x0+larg;x+=54){
        const g=c.createLinearGradient(x,topo-42,x,topo);
        g.addColorStop(0,'#6e675c'); g.addColorStop(1,'#4a463d');
        c.fillStyle=g; c.fillRect(x,topo-40,38,42);
        c.fillStyle='rgba(255,255,255,.08)'; c.fillRect(x+2,topo-38,34,5);
        c.strokeStyle='rgba(0,0,0,.4)'; c.lineWidth=2; c.strokeRect(x,topo-40,38,42);
    }
    const s=c.createLinearGradient(0,Y_CHAO-10,0,Y_CHAO+60);
    s.addColorStop(0,'rgba(0,0,0,.45)'); s.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=s; c.fillRect(x0-40,Y_CHAO-10,larg+80,70);
}

function gerarChao(){
    const c=xChao; base(c);
    const yGrama=Y_CHAO, yTerra=V_HEIGHT-(V_HEIGHT*.12);
    const molhado = CL.chuva>0;

    const gg=c.createLinearGradient(0,yGrama,0,yTerra+10);
    if(molhado){ gg.addColorStop(0,'#2c5f34'); gg.addColorStop(.5,'#1d4726'); gg.addColorStop(1,'#12301a'); }
    else{ gg.addColorStop(0,'#5aa04a'); gg.addColorStop(.45,'#3c8038'); gg.addColorStop(1,'#26591f'); }
    c.fillStyle=gg; c.fillRect(0,yGrama-4,V_WIDTH,yTerra-yGrama+14);

    c.beginPath(); c.moveTo(0,yTerra);
    for(let x=0;x<=V_WIDTH;x+=16) c.lineTo(x,yTerra+Math.sin(x*.021)*5+Math.sin(x*.07)*3+rnd(-2,2));
    c.lineTo(V_WIDTH,V_HEIGHT); c.lineTo(0,V_HEIGHT); c.closePath();
    const gt=c.createLinearGradient(0,yTerra,0,V_HEIGHT);
    gt.addColorStop(0,molhado?'#4b3418':'#7e5228');
    gt.addColorStop(.42,molhado?'#33230f':'#5a3818');
    gt.addColorStop(1,'#2a1a0a');
    c.fillStyle=gt; c.fill();

    c.save(); c.clip();
    for(let i=0;i<7;i++){
        const y=yTerra+rnd(10,V_HEIGHT-yTerra);
        c.strokeStyle=`rgba(${rnd(120,160)|0},${rnd(85,115)|0},${rnd(50,70)|0},.22)`;
        c.lineWidth=rnd(2,7); c.beginPath(); c.moveTo(0,y);
        for(let x=0;x<=V_WIDTH;x+=40) c.lineTo(x,y+Math.sin(x*.01+i)*7);
        c.stroke();
    }
    for(let i=0;i<120;i++) pedra(c,rnd(0,V_WIDTH),rnd(yTerra+6,V_HEIGHT),rnd(3,11),'#6b6259');
    for(let i=0;i<14;i++) pedra(c,rnd(0,V_WIDTH),rnd(yTerra+16,V_HEIGHT-10),rnd(14,30),'#6f6960');
    c.restore();

    for(let i=0;i<12;i++) pedra(c,rnd(60,V_WIDTH-60),rnd(yGrama+8,yTerra-6),rnd(6,16),'#6f6960');

    muralha(c,0,LARG_BARREIRA);
    muralha(c,V_WIDTH-LARG_BARREIRA,LARG_BARREIRA);

    const so=c.createLinearGradient(0,yGrama-6,0,yGrama+26);
    so.addColorStop(0,'rgba(0,0,0,.3)'); so.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=so; c.fillRect(0,yGrama-6,V_WIDTH,34);
}

function tufo(c,x,y,alt,cor,largura){
    const lean=rnd(-.34,.34);
    for(let i=0;i<3;i++){
        const h=alt*rnd(.65,1), l=lean+rnd(-.2,.2);
        c.beginPath(); c.moveTo(x-largura,y);
        c.quadraticCurveTo(x+h*l*.4,y-h*.6,x+h*l,y-h);
        c.quadraticCurveTo(x+h*l*.55,y-h*.55,x+largura,y);
        c.closePath();
        const g=c.createLinearGradient(x,y,x+h*l,y-h);
        g.addColorStop(0,mix(cor,.55)); g.addColorStop(1,mix(cor,1.3));
        c.fillStyle=g; c.fill();
    }
}
function gerarGrama(){
    const c=xGram; base(c);
    const b=CL.chuva>0?'#2f7038':'#57a045';
    const qtd=Math.round(620*clamp(ESC*1.4,.5,1));
    for(let i=0;i<qtd;i++){
        const x=rnd(-10,V_WIDTH+10), y=Y_CHAO+rnd(-2,V_HEIGHT*.055);
        tufo(c,x,y,rnd(13,34),variar(b,rnd(.75,1.25)),rnd(1.4,3));
    }
    if(CL.chuva===0){
        const cores=['#ffd34d','#ff7d9c','#f2f2f2','#b98cff'];
        for(let i=0;i<46;i++){
            const x=rnd(0,V_WIDTH), y=Y_CHAO+rnd(2,V_HEIGHT*.04);
            c.strokeStyle='rgba(60,110,50,.9)'; c.lineWidth=1.6;
            c.beginPath(); c.moveTo(x,y); c.lineTo(x+rnd(-3,3),y-rnd(10,20)); c.stroke();
            c.fillStyle=cores[rint(0,cores.length-1)];
            c.beginPath(); c.arc(x,y-rnd(12,22),rnd(2.2,3.6),0,TAU); c.fill();
        }
    }
}
function gerarPrimeiroPlano(){
    const c=xFore; base(c);
    const tmp=novaCamada(RW,RH); const t=tmp.getContext('2d');
    t.setTransform(ESC,0,0,ESC,0,0);
    for(let i=0;i<150;i++) tufo(t,rnd(-40,V_WIDTH+40),V_HEIGHT+14,rnd(60,190),'#12280f',rnd(4,9));
    c.setTransform(1,0,0,1,0,0);
    c.filter='blur(5px)'; c.drawImage(tmp,0,0); c.filter='none';
    c.setTransform(ESC,0,0,ESC,0,0);
}

/* ==================================================================
   NUVENS, CHUVA, POÇAS, NÉVOA, RAIOS
   ================================================================== */
let nuvens=[], spritesNuvem=[];
function spriteNuvem(tomTopo,tomBase){
    const w=520,h=260, cv=novaCamada(w,h), c=cv.getContext('2d');
    const n=rint(10,16);
    for(let i=0;i<n;i++){
        const px=rnd(w*.14,w*.86), py=rnd(h*.36,h*.68), pr=rnd(h*.16,h*.3);
        const g=c.createRadialGradient(px,py-pr*.5,pr*.08,px,py,pr);
        g.addColorStop(0,tomTopo); g.addColorStop(.55,tomTopo); g.addColorStop(1,'rgba(255,255,255,0)');
        c.fillStyle=g; c.beginPath(); c.arc(px,py,pr,0,TAU); c.fill();
    }
    c.globalCompositeOperation='source-atop';
    const s=c.createLinearGradient(0,h*.3,0,h*.78);
    s.addColorStop(0,'rgba(255,255,255,0)'); s.addColorStop(1,tomBase);
    c.fillStyle=s; c.fillRect(0,0,w,h);
    const out=novaCamada(w,h), o=out.getContext('2d');
    o.filter='blur(9px)'; o.drawImage(cv,0,0);
    return out;
}
function gerarNuvens(){
    const escuro = CL.chuva>0 || CL.nome==='Céu nublado';
    const topo = escuro?'rgba(150,160,170,.9)':'rgba(255,255,255,.95)';
    const baseC = escuro?'rgba(50,60,70,.75)':'rgba(120,145,170,.55)';
    spritesNuvem=[spriteNuvem(topo,baseC),spriteNuvem(topo,baseC),spriteNuvem(topo,baseC)];
    nuvens=[];
    const qtd = escuro?9:5;
    for(let i=0;i<qtd;i++) nuvens.push({
        x:rnd(-400,V_WIDTH), y:rnd(20,Y_CHAO*.52), v:rnd(.12,.55)*(1+CL.vento*.35),
        s:rnd(.7,1.9), a:rnd(.45,.95), sp:rint(0,2)
    });
    nuvens.sort((a,b)=>a.s-b.s);
}
function moverNuvens(){ nuvens.forEach(n=>{ n.x+=n.v; if(n.x>V_WIDTH+300) n.x=-620*n.s; }); }
function desenharNuvens(c){
    if(!C.video.nuvens||!spritesNuvem.length) return;
    nuvens.forEach(n=>{
        c.globalAlpha=n.a*(1-CL.nevoa*.25);
        c.drawImage(spritesNuvem[n.sp],n.x,n.y,520*n.s,260*n.s);
    });
    c.globalAlpha=1;
}

let gotas=[];
function gerarGotas(){
    gotas=[];
    if(!CL||CL.chuva<=0||!C.video.chuva) return;
    const n=Math.round(460*CL.chuva*clamp(escalaPart(),.2,1.3));
    for(let i=0;i<n;i++){
        const cam=Math.random();
        gotas.push({x:rnd(-200,V_WIDTH+200),y:rnd(0,V_HEIGHT),
            v:rnd(20,34)*(.5+cam), comp:rnd(16,44)*(.4+cam), a:rnd(.12,.42)*(.4+cam), cam});
    }
}
function moverChuva(){
    if(!gotas.length) return;
    const desvio = CL.vento*4.2;
    for(const g of gotas){
        g.y+=g.v; g.x-=desvio*.22;
        if(g.y>V_HEIGHT){
            if(g.cam>.55 && Math.random()<.3) respingo(g.x,rnd(Y_CHAO,V_HEIGHT));
            g.y=rnd(-60,-10); g.x=rnd(-200,V_WIDTH+200);
        }
    }
}
function desenharChuva(c){
    if(!gotas.length||!C.video.chuva) return;
    const desvio = CL.vento*4.2;
    c.lineCap='round';
    for(const g of gotas){
        c.strokeStyle=`rgba(190,222,240,${g.a})`;
        c.lineWidth=.8+g.cam*1.6;
        c.beginPath(); c.moveTo(g.x,g.y); c.lineTo(g.x-desvio*(g.comp/30),g.y+g.comp); c.stroke();
    }
}

let pocas=[];
function gerarPocas(){
    pocas=[];
    if(!CL||CL.chuva<=0) return;
    for(let i=0;i<7;i++) pocas.push({x:rnd(180,V_WIDTH-180),y:rnd(Y_CHAO+34,V_HEIGHT-24),
        rx:rnd(50,140),ry:rnd(9,20),ondas:[]});
}
function moverPocas(){
    if(!C.video.chuva) return;
    pocas.forEach(p=>{
        if(Math.random()<.14) p.ondas.push({r:2,a:.5});
        p.ondas=p.ondas.filter(o=>{ o.r+=.9; o.a-=.012; return o.a>0 && o.r<p.rx*.9; });
    });
}
function desenharPocas(c){
    pocas.forEach(p=>{
        const g=c.createLinearGradient(0,p.y-p.ry,0,p.y+p.ry);
        g.addColorStop(0,'rgba(150,185,205,.5)'); g.addColorStop(.45,'rgba(40,60,75,.65)'); g.addColorStop(1,'rgba(18,26,32,.7)');
        c.fillStyle=g; c.beginPath(); c.ellipse(p.x,p.y,p.rx,p.ry,0,0,TAU); c.fill();
        c.strokeStyle='rgba(200,225,240,.25)'; c.lineWidth=1.4; c.stroke();
        p.ondas.forEach(o=>{
            c.strokeStyle=`rgba(210,235,250,${o.a})`; c.lineWidth=1;
            c.beginPath(); c.ellipse(p.x,p.y,o.r,o.r*p.ry/p.rx,0,0,TAU); c.stroke();
        });
    });
}

function desenharNevoa(c){
    if(!C.video.nevoa||CL.nevoa<.12) return;
    const k=CL.nevoa;
    for(let i=0;i<3;i++){
        const y=Y_CHAO-40-i*46, desl=(tempo*(.22+i*.14))%(V_WIDTH+600)-300;
        const g=c.createLinearGradient(0,y-70,0,y+56);
        g.addColorStop(0,`rgba(${CL.nevoaCor},0)`);
        g.addColorStop(.5,`rgba(${CL.nevoaCor},${(.1+k*.2).toFixed(3)})`);
        g.addColorStop(1,`rgba(${CL.nevoaCor},0)`);
        c.fillStyle=g;
        c.beginPath(); c.moveTo(-300,y+56);
        for(let x=-300;x<=V_WIDTH+300;x+=60)
            c.lineTo(x, y + Math.sin((x+desl)*.0032+i*2)*20 + Math.sin((x+desl)*.011+i)*7);
        c.lineTo(V_WIDTH+300,y+56); c.closePath(); c.fill();
    }
}
function desenharRaiosDeLuz(c){
    if(!C.video.raiosLuz||CL.luz.int<.4) return;
    const L=CL.luz;
    c.save(); c.globalCompositeOperation='lighter'; c.translate(L.x,L.y);
    const baseAng = L.x < V_WIDTH*0.4 ? -0.58 : -1.4;
    for(let i=0;i<8;i++){
        const a=baseAng+i*.21+Math.sin(tempo*.0035+i)*.04;
        const larg=.05+Math.sin(tempo*.006+i*1.7)*.018;
        const g=c.createLinearGradient(0,0,Math.cos(a)*1650,Math.sin(a)*1650);
        g.addColorStop(0,`rgba(${L.cor},${(.13*L.int).toFixed(3)})`);
        g.addColorStop(1,`rgba(${L.cor},0)`);
        c.fillStyle=g; c.beginPath(); c.moveTo(0,0);
        c.lineTo(Math.cos(a-larg)*1750,Math.sin(a-larg)*1750);
        c.lineTo(Math.cos(a+larg)*1750,Math.sin(a+larg)*1750);
        c.closePath(); c.fill();
    }
    c.restore();
}

let flash=0, raioPath=null, raioVida=0;
function dispararRaio(){
    flash=1; raioVida=8; raioPath=[];
    let x=rnd(200,V_WIDTH-200), y=0;
    while(y<Y_CHAO-120){ raioPath.push([x,y]); x+=rnd(-46,46); y+=rnd(26,64); }
    somTrovao();
}
function desenharRaio(c){
    if(raioVida<=0||!raioPath) return;
    c.save(); c.globalCompositeOperation='lighter';
    c.strokeStyle='rgba(215,235,255,.95)'; c.lineWidth=5; c.lineJoin='round';
    c.shadowColor='rgba(180,215,255,.9)'; c.shadowBlur=42;
    c.beginPath(); raioPath.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke();
    c.lineWidth=2; c.strokeStyle='rgba(255,255,255,1)'; c.stroke();
    c.restore();
}

/* ==================================================================
   SANGUE, RAGDOLL E GORE
   ================================================================== */
let manchas=[], rag=null;
function sanguePermitido(){
    return !ehMenor16() && C.video.sangue!==false;
}
function sangrar(x,y,n,dir,f){
    if(!sanguePermitido()){
        if(window.PvpVfxArena&&n>=4){
            PvpVfxArena.emitirFaiscasMetalicas(x,y,dir,(f||0)>=0.9);
            if(typeof PvpVfxArena.emitirOndaChoque==='function'){
                PvpVfxArena.emitirOndaChoque(x,y,'195, 240, 255',(f||0)>=0.9?1.05:0.75);
            }
            poeira(x,Math.min(y+30,Y_CHAO+4),Math.min(6,Math.ceil(n/5)),.85);
        }
        return;
    }
    const qtd=Math.round(n*clamp(escalaPart(),.5,1.5));
    if(window.PvpBloodSystem){
        PvpBloodSystem.emitirImpacto(x,y,dir,{quantidade:qtd,forca:f,yChao:Y_CHAO},true);
        return;
    }
    if(particulas.length>2400) return;
    for(let i=0;i<qtd;i++) particulas.push({x:x+rnd(-8,8),y:y+rnd(-8,8),vx:dir*rnd(1,11)*f+rnd(-3,3),vy:rnd(-13,-1)*f,
        g:.62,vida:1,dec:.003,tam:rnd(2,6.5),cor:'150,8,14',tipo:'sangue',chao:Y_CHAO+rnd(0,64)});
}
let cSangue=null, xSangue=null, nSangue=0, lente=[], jorros=[];
function jorrar(x,y,dir,forte){
    if(!sanguePermitido()) return;
    jorros.push({pos:()=>({x,y}),ang:()=>0,dir,t:0,dur:forte?46:26,f:forte?1:.55});
}
function passoJorros(){
    for(let i=jorros.length-1;i>=0;i--){
        const j=jorros[i]; j.t++;
        if(j.t>j.dur||!sanguePermitido()){ jorros.splice(i,1); continue; }
        const ph=j.t%22;
        if(ph<9){
            const P=j.pos(), a=j.ang(), pr=j.f*(1-j.t/j.dur)*(1-ph/14);
            for(let n=0;n<3&&particulas.length<2400;n++){
                const ang=-Math.PI/2+a*.6+(j.dir||0)*.55+rnd(-.12,.12), v=rnd(15,22)*pr+2;
                particulas.push({x:P.x,y:P.y,vx:Math.cos(ang)*v,vy:Math.sin(ang)*v,g:.62,vida:1,dec:.003,
                    tam:rnd(3.5,6.5)*(.6+pr*.5),cor:'150,8,14',tipo:'sangue',chao:Y_CHAO+rnd(0,64)});
            }
        }
    }
}
function gotejar(e,f){
    if(!sanguePermitido()) return;
    const pct = obterQuantidadeSanguePct();
    const len=Math.min(f.r*3+f.t*.12,70);
    const gx=e.x+e.width/2+(f.x-200), gy=e.y+e.height-(286-(f.y+len));
    if(window.PvpBloodSystem && typeof PvpBloodSystem.emitirGota==='function'){
        PvpBloodSystem.emitirGota(gx, gy, rnd(-0.6,0.6), rnd(0.2,1.4), rnd(2.4,4.2), Y_CHAO, true);
        if(pct>=40){
            PvpBloodSystem.emitirGota(gx+rnd(-4,4), gy+rnd(-3,3), rnd(-0.9,0.9), rnd(-0.2,1.2), rnd(1.9,3.4), Y_CHAO, true);
        }
        return;
    }
    if(particulas.length>2400) return;
    particulas.push({x:gx,y:gy,vx:0,vy:0,g:.35,vida:1,dec:.003,
        tam:rnd(3,5),cor:'150,8,14',tipo:'sangue',chao:Y_CHAO+rnd(0,40)});
}
const SG_Y0=Y_CHAO-20, SG_H=V_HEIGHT-SG_Y0+10;
function iniciarSangue(){ if(!cSangue){ cSangue=novaCamada(V_WIDTH/2,SG_H/2); xSangue=cSangue.getContext('2d'); } }
function limparSangue(){ if(xSangue){ xSangue.setTransform(1,0,0,1,0,0); xSangue.clearRect(0,0,cSangue.width,cSangue.height); } nSangue=0; }
function pintarMancha(c,m){
    const sc=m.t<120?.55+.45*(1-Math.pow(1-m.t/120,3)):1, k=clamp(m.t/150,0,1), col=`rgb(${lerp(172,92,k)|0},${lerp(14,6,k)|0},${lerp(20,10,k)|0})`;
    c.fillStyle=col; c.strokeStyle=col; c.lineCap='round';
    for(const l of m.lobos){ c.beginPath(); c.ellipse(m.x+l.dx*sc,m.y+l.dy*sc,l.rx*sc,l.ry*sc,0,0,TAU); c.fill(); }
    for(const f of m.fios){ c.lineWidth=f.w; c.beginPath(); c.moveTo(m.x,m.y); c.lineTo(m.x+Math.cos(f.a)*f.l*sc,m.y+Math.sin(f.a)*f.l*.3*sc); c.stroke(); }
    if(k<.7){ const l=m.lobos[0]; c.globalAlpha=(1-k/.7)*.55; c.fillStyle='#ffb0b0';
        c.beginPath(); c.ellipse(m.x-l.rx*.25,m.y-l.ry*.3,l.rx*.3,l.ry*.25,0,0,TAU); c.fill(); c.globalAlpha=1; }
}
function assarMancha(m){
    iniciarSangue(); m.t=150;
    xSangue.save(); xSangue.setTransform(.5,0,0,.5,0,-SG_Y0*.5); pintarMancha(xSangue,m); xSangue.restore(); nSangue++;
}
function atualizarManchas(){
    for(let i=manchas.length-1;i>=0;i--){ const m=manchas[i]; m.t++; if(m.t>150){ assarMancha(m); manchas.splice(i,1); } }
}
function addMancha(x,y,r){
    if(!sanguePermitido()) return;
    const rx=r*rnd(1.4,2.6), lobos=[{dx:0,dy:0,rx,ry:rx*rnd(.26,.36)}];
    for(let i=rint(1,3);i>0;i--){ const s=rx*rnd(.25,.55); lobos.push({dx:rnd(-1.2,1.2)*rx,dy:rnd(-.3,.3)*rx*.3,rx:s,ry:s*.32}); }
    const fios=[]; for(let i=rint(2,5);i>0;i--) fios.push({a:(Math.random()<.5?0:Math.PI)+rnd(-.35,.35),l:rx*rnd(1.3,3),w:Math.max(1,rx*rnd(.05,.12))});
    if(manchas.length>150) assarMancha(manchas.shift());
    manchas.push({x,y,lobos,fios,t:0});
}
function ferir(e,d){
    if(!sanguePermitido()||!e.feridas) return;
    if(e.feridas.length>16) e.feridas.shift();
    e.feridas.push({x:200+rnd(-26,26),y:rnd(172,262),r:rnd(6,11)*(d>4?1.5:.8),t:0,dx:rnd(-1,1)});
}
function jato(x,y,dir,forte){
    if(!sanguePermitido()) return;
    particulas.push({x,y,vx:0,vy:0,g:0,vida:1,dec:.1,tam:forte?46:28,dir,cor:'165,10,18',tipo:'arco',tam2:rnd(.5,1.1)});
    for(let i=forte?5:2;i>0;i--) addP({x:x+rnd(-12,12),y:y+rnd(-12,12),vx:dir*rnd(.5,4),vy:rnd(-2,.5),g:-.01,tam:rnd(14,30),cor:'150,10,16',dec:rnd(.02,.035),tipo:'poeira'});
}
function desenharLente(c){
    if(!lente.length||!sanguePermitido()) return;
    c.save(); c.lineCap='round';
    for(const b of lente){
        b.a-=.0022; if(b.a<=0) continue; b.dl+=b.v;
        c.globalAlpha=clamp(b.a,0,1)*.85; c.fillStyle='#7a060c'; c.strokeStyle='#7a060c';
        c.lineWidth=b.r*.35; c.beginPath(); c.moveTo(b.x,b.y); c.lineTo(b.x,b.y+b.dl); c.stroke();
        c.beginPath(); c.ellipse(b.x,b.y,b.r,b.r*1.1,0,0,TAU); c.fill();
        c.fillStyle='rgba(255,150,150,.35)'; c.beginPath(); c.ellipse(b.x-b.r*.3,b.y-b.r*.35,b.r*.25,b.r*.15,-.5,0,TAU); c.fill();
    }
    c.restore();
}
function desenharManchas(c){
    if(!sanguePermitido()) return;
    c.save();
    if(nSangue>0&&cSangue){ c.globalAlpha=.92; c.drawImage(cSangue,0,SG_Y0,V_WIDTH,SG_H); c.globalAlpha=1; }
    for(const m of manchas) pintarMancha(c,m);
    const R=rag;
    if(R&&R.pool>0){
        const k=clamp(R.t/700,0,1);
        c.fillStyle=`rgb(${lerp(150,95,k)|0},${lerp(10,5,k)|0},${lerp(16,9,k)|0})`;
        for(const l of R.lobos){ const rr=R.pool*l.k; c.beginPath(); c.ellipse(R.poolX+l.dx*R.pool,Y_CHAO+26+l.dy*R.pool,rr,rr*.3,0,0,TAU); c.fill(); }
        if(k<.8){ c.globalAlpha=(1-k)*.4; c.fillStyle='#ffb0b0'; c.beginPath(); c.ellipse(R.poolX-R.pool*.25,Y_CHAO+22,R.pool*.35,R.pool*.07,0,0,TAU); c.fill(); }
    }
    c.restore();
}
const angV=(dx,dy)=>Math.atan2(dx,-dy);
function fatiar(e,sx,sy,sw,sh,corte){
    const cv=novaCamada(Math.round(sw*ESC),Math.round(sh*ESC)), c=cv.getContext('2d');
    c.drawImage(e.spr,sx*ESC,sy*ESC,sw*ESC,sh*ESC,0,0,cv.width,cv.height);
    if(corte){
        c.globalCompositeOperation='source-atop';
        const faixa=(y0,y1)=>{ const g=c.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'rgba(160,6,12,.95)'); g.addColorStop(1,'rgba(160,6,12,0)');
            c.fillStyle=g; c.fillRect(0,Math.min(y0,y1),cv.width,Math.abs(y1-y0)); };
        if(corte.includes('t')) faixa(0,cv.height*.3);
        if(corte.includes('b')) faixa(cv.height,cv.height*.7);
    }
    return {cv,w:sw,h:sh};
}
function matar(e,dir,dano,opcoes){
    const d=(dir<0?-1:1);
    const opts=opcoes||{};
    e.derrubado=true;
    e.derruboDir=d;
    e.derruboAng=e.derruboAng||0;
    e.vx=Number.isFinite(opts.vx)?opts.vx:(d*24);
    e.vy=Number.isFinite(opts.vy)?opts.vy:-13.5;
    e.noChao=false;

    if(!sanguePermitido()){
        e.morto=false;
        if(window.PvpVfxArena){
            PvpVfxArena.emitirFaiscasMetalicas(e.x+e.width/2,e.y+e.height*.45,d,true);
        }
        poeira(e.x+e.width/2,Y_CHAO+4,10,1.4);
        return;
    }
    if(opts.preservarCorpo){
        e.morto=false;
        sangrar(e.x+e.width/2,e.y+e.height*.45,32,d,1.35);
        ferir(e,dano);
        poeira(e.x+e.width/2,Y_CHAO+4,8,1.25);
        return;
    }
    const gore=!ehMenor16() && C.video.gore!==false, forte=dano>4, cx=e.x+e.width/2, y0=e.y;
    const sevC=gore&&forte&&Math.random()<.55, sevE=gore&&forte&&Math.random()<.28, sevD=gore&&forte&&Math.random()<.28;
    const mk=(x,y,img,solto)=>({x,y,px:x,py:y,img,solto,ang:0,spin:solto?rnd(-.35,.35):0,a0:0});
    const LL=mk(cx-24,y0+118,fatiar(e,150,256,52,36,sevE?'t':''),sevE);
    const LR=mk(cx+24,y0+118,fatiar(e,198,256,52,36,sevD?'t':''),sevD);
    const T =mk(cx,y0+75,fatiar(e,120,206,160,50,(sevC?'t':'')+((sevE||sevD)?'b':'')),false);
    const H =mk(cx,y0+12,fatiar(e,160,130,80,76,sevC?'b':''),sevC);
    const L1=Math.hypot(24,43), L2=63;
    const cons=[{a:LL,b:T,len:L1,on:!sevE},{a:LR,b:T,len:L1,on:!sevD},{a:H,b:T,len:L2,on:!sevC},
                {a:LL,b:LR,len:30,min:1},{a:H,b:LL,len:60,min:1},{a:H,b:LR,len:60,min:1}];
    const f=forte?1:.6;
    [LL,LR,T,H].forEach(p=>{ const vx=dir*rnd(8,17)*f, vy=-rnd(6,15)*f; p.px=p.x-vx; p.py=p.y-vy; });
    H.px-=dir*rnd(0,5); H.py+=rnd(2,8);
    LL.a0=angV(LL.x-T.x,LL.y-T.y); LR.a0=angV(LR.x-T.x,LR.y-T.y);
    rag={ps:[LL,LR,T,H],LL,LR,T,H,cons,sevC,sevE,sevD,t:0,pool:0,poolX:cx,poolMax:gore?170:80,lobos:Array.from({length:6},()=>({dx:rnd(-.5,.5),k:rnd(.45,1),dy:rnd(-.1,.15)}))};
    e.morto=true;
    sangrar(cx,y0+65,gore?80:30,dir,1.5);
    const pescoco=()=>({x:rag.T.x+Math.sin(rag.T.ang)*30,y:rag.T.y-Math.cos(rag.T.ang)*30});
    jorros.push({pos:sevC?pescoco:()=>({x:rag.T.x,y:rag.T.y-8}),ang:()=>rag.T.ang,dir,t:0,dur:sevC?200:120,f:sevC?1.3:.8});
    if(sevE) jorros.push({pos:()=>({x:rag.T.x-Math.sin(rag.T.ang)*22-8,y:rag.T.y+Math.cos(rag.T.ang)*22}),ang:()=>rag.T.ang,dir:-1,t:0,dur:110,f:.7});
    if(sevD) jorros.push({pos:()=>({x:rag.T.x-Math.sin(rag.T.ang)*22+8,y:rag.T.y+Math.cos(rag.T.ang)*22}),ang:()=>rag.T.ang,dir:1,t:0,dur:110,f:.7});
    if(gore) for(let i=0;i<10;i++) sangrar(cx+rnd(-30,30),y0+rnd(20,110),3,dir,rnd(.8,1.8));
}
function passoRagdoll(){
    const R=rag; if(!R) return;
    R.t++;
    const floor=Y_CHAO+16;
    for(const p of R.ps){
        const vx=(p.x-p.px)*.992, vy=(p.y-p.py)*.992;
        p.px=p.x; p.py=p.y; p.x+=vx; p.y+=vy+GRAVIDADE*.9; if(p.solto) p.ang+=p.spin*clamp(Math.abs(vx)+Math.abs(vy),0,1);
    }
    for(let it=0;it<5;it++){
        for(const k of R.cons){
            if(k.on===false) continue;
            const dx=k.b.x-k.a.x, dy=k.b.y-k.a.y, d=Math.hypot(dx,dy)||1e-4;
            if(k.min&&d>=k.len) continue;
            const s=(d-k.len)/d*.5; k.a.x+=dx*s; k.a.y+=dy*s; k.b.x-=dx*s; k.b.y-=dy*s;
        }
        for(const p of R.ps){ p.x=clamp(p.x,LARG_BARREIRA,V_WIDTH-LARG_BARREIRA); if(p.y>floor) p.y=floor; }
    }
    for(const p of R.ps){
        if(p.y>=floor-.5){ const vy=p.y-p.py; p.py=vy>3?p.y+vy*.25:p.y; p.px=p.x-(p.x-p.px)*.8; if(p.solto) p.spin*=.97; }
    }
    /* ângulos das partes ligadas */
    const {LL,LR,T,H}=R;
    if(!R.sevC) H.ang=angV(H.x-T.x,H.y-T.y);
    if(!R.sevE) LL.ang=angV(LL.x-T.x,LL.y-T.y)-LL.a0;
    if(!R.sevD) LR.ang=angV(LR.x-T.x,LR.y-T.y)-LR.a0;
    const m=(!R.sevE&&!R.sevD)?{x:(LL.x+LR.x)/2,y:(LL.y+LR.y)/2}:(!R.sevE?LL:(!R.sevD?LR:null));
    if(m) T.ang=angV(T.x-m.x,T.y-m.y)*(m===LL||m===LR?.6:1);
    else T.ang+=T.spin*.2;
    if(R.t===30) R.poolX=T.x;
    if(R.t>25) R.pool=Math.min(R.poolMax,R.pool+.6);
}
function desenharRagdoll(c){
    const R=rag; if(!R||!sanguePermitido()) return;
    c.save();
    for(const p of R.ps){
        c.save(); c.translate(p.x,p.y); c.rotate(p.ang);
        c.drawImage(p.img.cv,-p.img.w/2,-p.img.h/2,p.img.w,p.img.h);
        c.restore();
    }
    c.restore();
}

/* ==================================================================
   PARTÍCULAS
   ================================================================== */
let particulas=[], flutuantes=[], ambientes=[];
const MAX_PART=900;
function addP(p){
    if(particulas.length<MAX_PART*clamp(escalaPart(),.3,1.5))
        particulas.push(Object.assign({vx:0,vy:0,g:.42,vida:1,dec:.02,tam:4,cor:'255,255,255',tipo:'faisca'},p));
}
function faiscas(x,y,n,cor,forca){
    const lim=Math.round(n*escalaPart()); if(lim<=0) return;
    for(let i=0;i<lim;i++){
        const a=rnd(0,TAU), v=rnd(3,13)*forca;
        addP({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3,g:.55,tam:rnd(1.6,4.4),
              cor,dec:rnd(.028,.06),tipo:'faisca'});
    }
}
function poeira(x,y,n,forca){
    const lim=Math.round(n*escalaPart()); if(lim<=0) return;
    for(let i=0;i<lim;i++){
        const a=rnd(-Math.PI,0), v=rnd(1,5)*(forca||1);
        addP({x:x+rnd(-14,14),y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.6,g:.06,tam:rnd(7,22),
              cor:'190,168,132',dec:rnd(.014,.03),tipo:'poeira'});
    }
}
function respingo(x,y){
    if(escalaPart()<=0) return;
    for(let i=0;i<3;i++){
        const a=rnd(-2.6,-.5), v=rnd(2,5);
        addP({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:.5,tam:rnd(1,2.4),
              cor:'200,228,245',dec:.06,tipo:'faisca'});
    }
}
function anel(x,y,cor){ if(escalaPart()>0) addP({x,y,vx:0,vy:0,g:0,tam:8,cor,dec:.04,tipo:'anel'}); }
function textoDano(x,y,v,forte,opcoes){
    if(!C.video.numerosDano) return;
    if(window.PvpVfxArena&&typeof PvpVfxArena.emitirNumeroDano==='function'){
        PvpVfxArena.emitirNumeroDano(x,y,v,Object.assign({forte},opcoes||{}));
        return;
    }
    flutuantes.push({x,y,v,t:0,forte});
}
function textoBloqueio(x,y){
    if(!C.video.numerosDano) return;
    if(window.PvpVfxArena&&typeof PvpVfxArena.emitirBloqueio==='function'){
        PvpVfxArena.emitirBloqueio(x,y);
        return;
    }
    flutuantes.push({x,y,v:0,t:0,forte:false,txt:'BLOQUEOU!',cor:'#ffffff'});
}

function gerarAmbientes(){
    ambientes=[];
    if(!CL||escalaPart()<=0) return;
    const dourado=!!CL.particulasDouradas;
    const n = Math.round((CL.vagalumes ? CL.vagalumes : (CL.chuva>0?0:34))*clamp(escalaPart(),.3,1.3));
    for(let i=0;i<n;i++) ambientes.push({
        x:rnd(0,V_WIDTH), y:rnd(dourado?110:(Y_CHAO-330),V_HEIGHT-10),
        a:rnd(0,TAU), v:rnd(.2,.85), tam:rnd(1.6,3.8), fase:rnd(0,TAU), vaga:!!CL.vagalumes, dourado
    });
}
function moverAmbientes(){
    ambientes.forEach(p=>{
        p.a+=rnd(-.05,.05); p.x+=Math.cos(p.a)*p.v+CL.vento*.25;
        p.y+=p.dourado ? (-Math.abs(Math.sin(p.a))*p.v*.42-.14) : (Math.sin(p.a)*p.v*.5);
        if(p.x>V_WIDTH+20)p.x=-20; if(p.x<-20)p.x=V_WIDTH+20;
        const yMin=p.dourado?80:(Y_CHAO-340);
        if(p.y>V_HEIGHT)p.y=yMin; if(p.y<yMin)p.y=V_HEIGHT-10;
    });
}
function desenharAmbientes(c){
    if(!ambientes.length) return;
    c.save(); c.globalCompositeOperation='lighter';
    const gv=glow('190,255,120'), gd=glow('255,214,98'), gw=glow('255,240,200');
    ambientes.forEach(p=>{
        const pulso = p.vaga ? (.35+.65*Math.max(0,Math.sin(tempo*.045+p.fase)))
                             : (.35+.25*Math.sin(tempo*.02+p.fase));
        const r=p.tam*(p.vaga?(p.dourado?6.5:9):5);
        c.globalAlpha=.74*pulso;
        c.drawImage(p.dourado?gd:(p.vaga?gv:gw),p.x-r,p.y-r,r*2,r*2);
    });
    c.restore();
}

function atualizarParticulas(){
    atualizarManchas();
    for(let i=particulas.length-1;i>=0;i--){
        const p=particulas[i];
        p.x+=p.vx; p.y+=p.vy; p.vy+=p.g; p.vx*=.985; p.vida-=p.dec;
        if(p.tipo==='sangue') p.vx*=.975;
        if(p.tipo==='sangue'&&p.vy>0&&p.y>=p.chao){
            addMancha(p.x,p.chao,p.tam);
            if(p.tam>3.5) for(let j=0;j<3;j++) particulas.push({x:p.x,y:p.chao-2,vx:rnd(-3,3),vy:rnd(-5,-1.5),g:.6,vida:1,dec:.01,tam:rnd(1,2.2),cor:'150,8,14',tipo:'sangue',chao:p.chao});
            particulas.splice(i,1); continue; }
        if(p.vida<=0 || p.y>V_HEIGHT+60) particulas.splice(i,1);
    }
    for(let i=flutuantes.length-1;i>=0;i--){
        flutuantes[i].t++;
        if(flutuantes[i].t>62) flutuantes.splice(i,1);
    }
}
function desenharParticulas(c){
    c.save();
    for(const p of particulas){
        if(p.tipo==='faisca'){
            c.globalCompositeOperation='lighter';
            const r=p.tam*p.vida;
            c.globalAlpha=clamp(p.vida,0,1);
            const g=glow(p.cor);
            c.drawImage(g,p.x-r*4,p.y-r*4,r*8,r*8);
            c.strokeStyle=`rgba(${p.cor},${clamp(p.vida,0,1).toFixed(2)})`;
            c.lineWidth=r*.9; c.lineCap='round';
            c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*1.6,p.y-p.vy*1.6); c.stroke();
        } else if(p.tipo==='arco'){
            c.globalCompositeOperation='source-over';
            const k=1-p.vida, L=p.tam*(3+k*9)*p.tam2*2;
            c.globalAlpha=clamp(p.vida*1.2,0,1); c.strokeStyle=`rgb(${p.cor})`; c.lineCap='round';
            c.lineWidth=Math.max(1,p.tam*.28*p.vida);
            c.beginPath(); c.moveTo(p.x,p.y); c.quadraticCurveTo(p.x+p.dir*L*.55,p.y-L*.55,p.x+p.dir*L,p.y-L*.1+k*L*.35); c.stroke();
            c.lineWidth=Math.max(1,c.lineWidth*.5);
            c.beginPath(); c.moveTo(p.x,p.y+4); c.quadraticCurveTo(p.x+p.dir*L*.4,p.y-L*.25,p.x+p.dir*L*.8,p.y+L*.1+k*L*.3); c.stroke();
        } else if(p.tipo==='sangue'){
            c.globalCompositeOperation='source-over'; c.globalAlpha=1;
            c.strokeStyle='rgb(140,8,14)'; c.lineWidth=p.tam*.9; c.lineCap='round';
            c.lineWidth=p.tam*1.05; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*2.5,p.y-p.vy*2.5); c.stroke();
            c.strokeStyle='rgba(95,4,8,.55)'; c.lineWidth=p.tam*.45; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*2.5,p.y-p.vy*2.5); c.stroke();
            c.fillStyle='rgba(255,130,130,.45)'; c.beginPath(); c.arc(p.x-p.tam*.2,p.y-p.tam*.2,p.tam*.25,0,TAU); c.fill();
        } else if(p.tipo==='poeira'){
            c.globalCompositeOperation='source-over';
            c.globalAlpha=p.vida*.45;
            c.fillStyle=`rgb(${p.cor})`;
            c.beginPath(); c.arc(p.x,p.y,p.tam*(2-p.vida),0,TAU); c.fill();
        } else {
            c.globalCompositeOperation='lighter';
            const r=(1-p.vida)*130;
            c.globalAlpha=1;
            c.strokeStyle=`rgba(${p.cor},${(p.vida*.75).toFixed(2)})`;
            c.lineWidth=7*p.vida; c.beginPath(); c.ellipse(p.x,p.y,r,r*.62,0,0,TAU); c.stroke();
        }
    }
    c.restore();

    if(!flutuantes.length) return;
    c.save(); c.textAlign='center'; c.lineJoin='round';
    for(const f of flutuantes){
        const p=f.t/62, y=f.y-p*90, a=1-p*p;
        const esc=f.forte?(1+Math.max(0,.5-p)*.9):1;
        c.globalAlpha=a;
        c.font=`800 ${(f.forte?54:38)*esc}px 'Segoe UI',sans-serif`;
        const txt=f.txt||('-'+f.v);
        c.lineWidth=7; c.strokeStyle='rgba(0,0,0,.75)'; c.strokeText(txt,f.x,y);
        c.fillStyle=f.cor||(f.forte?'#ffd45c':'#dfe7ee'); c.fillText(txt,f.x,y);
    }
    c.restore();
}

/* ==================================================================
   PERSONAGENS
   ================================================================== */
const SKINS={
 guerreiro:{
   pele:'#c48a61', metal:'#98a4b2', metalEsc:'#4d545e', ouro:'#d8a63c',
   pano:'#8e2222', panoEsc:'#4a0f0f', couro:'#6b4526',
   emissivo:null, capa:true, capuz:false, penacho:'#c22a2a' },
 cyber:{
   pele:'#39434d', metal:'#5c7186', metalEsc:'#1b232b', ouro:'#00d6b4',
   pano:'#182530', panoEsc:'#0a1016', couro:'#2b3742',
   emissivo:'#4dffe0', capa:false, capuz:false, penacho:null },
 mago:{
   pele:'#1a1226', metal:'#6c4aa0', metalEsc:'#2a1740', ouro:'#c9a2f5',
   pano:'#4b2a78', panoEsc:'#1e0f33', couro:'#31194a',
   emissivo:'#c77dff', capa:true, capuz:true, penacho:null }
};
const SPR_W=400, SPR_H=340, SPR_PES=286, ANIM_ATAQUE_DUR=17;

function initEntidade(e){
    e.fase=Math.random()*TAU; e.mov=0; e.prevX=e.x; e.velVis=0; e.velYVis=0; e.prevY=e.y; e.flash=0;
    e.animAtaque=0; e.trail=[]; e.squash=1; e.arAnt=0; e.passoLado=0;
    e.alvoX=e.x; e.alvoY=e.y; e.feridas=[];
    e.derrubado=false; e.derruboAng=0; e.derruboDir=1; e.pousouDerrota=false;
    e.kbVx=0; e.lungeVx=0; e.ataqueEstado=null;
    e.cooldownAtaqueForte=0; e.cooldownDash=0; e.dashTicks=0; e.dashDir=1;
    e.bloqueandoPorTecla=false; e.slotAntesBloqueio=1;
    e.ehOponente=!!e.ehOponente;
    e.relicState=(typeof PvpReliquias!=='undefined')?PvpReliquias.criarEstadoCombate():null;
    e.rigState=(typeof FighterRigV2!=='undefined')?FighterRigV2.criarEstado(e):null;
    return e;
}

function desenharEspada(c,S,k,lado){
    const L=112*k, w=9*k;
    const g=c.createLinearGradient(-w,0,w,0);
    g.addColorStop(0,'#5d6773'); g.addColorStop(.32,'#dfe9f2');
    g.addColorStop(.5,'#ffffff'); g.addColorStop(.66,'#aab8c6'); g.addColorStop(1,'#414a55');
    c.beginPath();
    c.moveTo(-w,0); c.lineTo(-w*.85,-L*.86); c.lineTo(0,-L); c.lineTo(w*.85,-L*.86); c.lineTo(w,0); c.closePath();
    c.fillStyle=g; c.fill();
    c.strokeStyle='rgba(255,255,255,.55)'; c.lineWidth=1.2; c.stroke();
    c.fillStyle='rgba(40,50,62,.55)'; c.fillRect(-w*.22,-L*.84,w*.44,L*.8);
    c.fillStyle='rgba(255,255,255,.75)'; c.fillRect(-w*.05,-L*.84,w*.1,L*.8);
    if(S.emissivo){ c.save(); c.globalCompositeOperation='lighter';
        c.fillStyle=S.emissivo; c.globalAlpha=.55; c.fillRect(-w*.16,-L*.82,w*.32,L*.78); c.restore(); }

    /* Brilho por jogador: P1 azul-ciano com núcleo branco, P2 vermelho-alaranjado incandescente */
    if(lado==='p1'||lado==='p2'){
        const ehP2 = lado==='p2';
        const corHalo = ehP2 ? 'rgba(255, 76, 20, 0.78)' : 'rgba(0, 229, 255, 0.75)';
        const corMedia = ehP2 ? 'rgba(255, 162, 52, 0.88)' : 'rgba(110, 245, 255, 0.88)';
        const corNucleo = ehP2 ? 'rgba(255, 248, 224, 0.96)' : 'rgba(255, 255, 255, 0.98)';
        c.save();
        c.globalCompositeOperation='lighter';
        c.fillStyle=corHalo;
        c.beginPath();
        c.moveTo(-w*1.55,0); c.lineTo(-w*1.32,-L*.88); c.lineTo(0,-L*1.07); c.lineTo(w*1.32,-L*.88); c.lineTo(w*1.55,0);
        c.closePath(); c.fill();
        c.fillStyle=corMedia;
        c.beginPath();
        c.moveTo(-w*.95,0); c.lineTo(-w*.8,-L*.86); c.lineTo(0,-L*1.02); c.lineTo(w*.8,-L*.86); c.lineTo(w*.95,0);
        c.closePath(); c.fill();
        c.fillStyle=corNucleo;
        c.beginPath();
        c.moveTo(-w*.36,-L*.03); c.lineTo(-w*.26,-L*.84); c.lineTo(0,-L*.97); c.lineTo(w*.26,-L*.84); c.lineTo(w*.36,-L*.03);
        c.closePath(); c.fill();
        c.restore();
    }

    const gp=((tempo*.02)%1);
    c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=.8;
    const gl=c.createRadialGradient(0,-L*gp,0,0,-L*gp,16*k);
    gl.addColorStop(0,'rgba(255,255,255,.9)'); gl.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=gl; c.fillRect(-16*k,-L*gp-16*k,32*k,32*k); c.restore();
    const go=c.createLinearGradient(0,-4*k,0,8*k);
    go.addColorStop(0,mix(S.ouro,1.6)); go.addColorStop(.5,S.ouro); go.addColorStop(1,mix(S.ouro,.5));
    c.fillStyle=go;
    c.beginPath(); c.moveTo(-24*k,-2*k); c.quadraticCurveTo(0,-11*k,24*k,-2*k);
    c.lineTo(20*k,8*k); c.quadraticCurveTo(0,2*k,-20*k,8*k); c.closePath(); c.fill();
    c.fillStyle=mix(S.couro,1); c.fillRect(-4.5*k,6*k,9*k,26*k);
    c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=1.1;
    for(let i=0;i<5;i++){ c.beginPath(); c.moveTo(-4.5*k,(9+i*5)*k); c.lineTo(4.5*k,(11+i*5)*k); c.stroke(); }
    const gp2=c.createRadialGradient(-2*k,32*k,0,0,34*k,8*k);
    gp2.addColorStop(0,mix(S.ouro,1.7)); gp2.addColorStop(1,mix(S.ouro,.55));
    c.fillStyle=gp2; c.beginPath(); c.arc(0,34*k,7.5*k,0,TAU); c.fill();
}

function desenharEscudo(c,S,k){
    const w=54*k,h=70*k;
    c.beginPath();
    c.moveTo(-w/2,-h/2); c.lineTo(w/2,-h/2); c.lineTo(w/2,h*.16);
    c.quadraticCurveTo(w/2,h*.44,0,h/2); c.quadraticCurveTo(-w/2,h*.44,-w/2,h*.16); c.closePath();
    const g=c.createLinearGradient(-w/2,-h/2,w/2,h/2);
    g.addColorStop(0,mix(S.metal,1.45)); g.addColorStop(.42,mix(S.metal,1));
    g.addColorStop(.75,mix(S.metalEsc,1.15)); g.addColorStop(1,mix(S.metalEsc,.6));
    c.fillStyle=g; c.fill();
    c.lineWidth=5*k; c.strokeStyle=mix(S.ouro,.85); c.stroke();
    c.lineWidth=1.6*k; c.strokeStyle='rgba(255,255,255,.35)'; c.stroke();
    c.fillStyle=mix(S.pano,1,.85);
    c.beginPath(); c.moveTo(0,-h*.26); c.lineTo(w*.16,0); c.lineTo(0,h*.26); c.lineTo(-w*.16,0); c.closePath(); c.fill();
    const gb=c.createRadialGradient(-3*k,-3*k,0,0,0,11*k);
    gb.addColorStop(0,'#ffffff'); gb.addColorStop(.4,mix(S.ouro,1.2)); gb.addColorStop(1,mix(S.ouro,.4));
    c.fillStyle=gb; c.beginPath(); c.arc(0,0,11*k,0,TAU); c.fill();
    c.fillStyle=mix(S.ouro,1.3);
    [[-w*.36,-h*.36],[w*.36,-h*.36],[-w*.36,h*.1],[w*.36,h*.1]].forEach(p=>{
        c.beginPath(); c.arc(p[0],p[1],3*k,0,TAU); c.fill(); });
    c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=.3;
    const gr=c.createLinearGradient(-w/2,-h/2,0,h/2);
    gr.addColorStop(0,'rgba(255,255,255,.9)'); gr.addColorStop(.5,'rgba(255,255,255,0)');
    c.fillStyle=gr; c.fillRect(-w/2,-h/2,w,h); c.restore();
}

/* ---- espada e escudo equipados (loja): o visual vem do catálogo, o dano não muda ---- */
function idEspadaDe(e){
    const id=e.espada||e.skin;
    return (typeof ESPADAS!=='undefined'&&ESPADAS[id]) ? id : 'guerreiro';
}
function idEscudoDe(e){
    const id=e.escudo||e.skin;
    return (typeof ESCUDOS!=='undefined'&&ESCUDOS[id]) ? id : 'guerreiro';
}
function desenharEspadaDe(c,e,S,k,brilho){
    const lado=(typeof jogador!=='undefined'&&e===jogador)?'p1':((typeof oponente!=='undefined'&&e===oponente)?'p2':'preview');
    if(typeof ESPADAS==='undefined'){ desenharEspada(c,S,k,lado); return; }
    const id=idEspadaDe(e);
    const info=ESPADAS[id];
    if(info.pixel && typeof RENDERIZADORES_ESPADA[id]==='function') RENDERIZADORES_ESPADA[id](c,k*130/32,info.paleta,brilho,lado);
    else desenharEspada(c,info.paleta,k,lado);
}
function desenharEscudoDe(c,e,S,k){
    if(typeof ESCUDOS==='undefined'){ desenharEscudo(c,S,k); return; }
    desenharEscudo(c,ESCUDOS[idEscudoDe(e)].paleta,k);
}

/* Renderização dos lutadores delegada integralmente a FighterRigV2 (scripts/fighterRigV2.js) */
function renderPersonagem(e){
    const c=e.sctx;
    const S=SKINS[e.skin]||SKINS.guerreiro, h=e.height;
    c.setTransform(ESC,0,0,ESC,0,0); c.clearRect(0,0,SPR_W,SPR_H);
    c.save();
    c.translate(SPR_W/2,SPR_PES);
    if(e.direcao===-1) c.scale(-1,1);
    c.scale(1/e.squash, e.squash);
    if(typeof RENDERIZADORES_SKIN[e.skin]==='function'){
        RENDERIZADORES_SKIN[e.skin](c,e,S,h);
    } else if(window.FighterRigV2){
        FighterRigV2.desenharLutador(c,e,S,{
            tempo,
            rastroAtivo: C.video.rastro!==false && !(emPartida||fim||modoReplay),
            desenharEspada: desenharEspadaDe,
            desenharEscudo: desenharEscudoDe
        });
    }
    c.restore();

    c.setTransform(ESC,0,0,ESC,0,0);
    c.globalCompositeOperation='source-atop';
    const gl=c.createLinearGradient(luzDir<0?SPR_W:0,0,luzDir<0?0:SPR_W,0);
    gl.addColorStop(0,`rgba(255,246,222,${(.16*CL.luz.int).toFixed(3)})`);
    gl.addColorStop(.45,'rgba(0,0,0,0)');
    gl.addColorStop(1,'rgba(10,16,30,.3)');
    c.fillStyle=gl; c.fillRect(0,0,SPR_W,SPR_H);

    const amb=CL.ambiente;
    c.fillStyle=`rgba(${(amb[0]*110)|0},${(amb[1]*110)|0},${(amb[2]*110)|0},.14)`;
    c.fillRect(0,0,SPR_W,SPR_H);

    const gb=c.createLinearGradient(0,SPR_PES-e.height,0,SPR_PES);
    gb.addColorStop(0,'rgba(0,0,0,0)'); gb.addColorStop(1,'rgba(0,0,0,.28)');
    c.fillStyle=gb; c.fillRect(0,0,SPR_W,SPR_H);

    if(e.flash>0){ c.fillStyle=`rgba(255,${180-e.flash*120|0},${150-e.flash*130|0},${(e.flash*.75).toFixed(3)})`;
        c.fillRect(0,0,SPR_W,SPR_H); }
    if(e.feridas&&e.feridas.length&&sanguePermitido()){
        for(const f of e.feridas){
            f.t++; const r=f.r, len=Math.min(r*3+f.t*.12,70);
            const g=c.createRadialGradient(f.x,f.y,0,f.x,f.y,r);
            g.addColorStop(0,'rgba(120,4,8,.95)'); g.addColorStop(.7,'rgba(150,8,14,.8)'); g.addColorStop(1,'rgba(150,8,14,0)');
            c.fillStyle=g; c.beginPath(); c.arc(f.x,f.y,r,0,TAU); c.fill();
            c.strokeStyle='rgba(135,6,12,.75)'; c.lineWidth=Math.max(2,r*.28); c.lineCap='round';
            c.beginPath(); c.moveTo(f.x,f.y); c.lineTo(f.x+f.dx*len*.12,f.y+len); c.stroke();
        }
    }
    c.globalCompositeOperation='source-over';
}

function blitPersonagem(c,e){
    if(e.morto) return;
    const px=e.x+e.width/2-SPR_W/2, py=e.y+e.height-SPR_PES;
    const ar=clamp((Y_CHAO-e.height-e.y)/220,0,1);
    const som=C.video.sombras;
    const skinCustom = typeof RENDERIZADORES_SKIN[e.skin]==='function';
    const S=SKINS[e.skin]||SKINS.guerreiro;

    if(window.FighterRigV2 && !skinCustom && C.video.rastro!==false){
        FighterRigV2.desenharOverlayMundo(c,e,S,{tempo});
    }

    if(som==='suave'&&!e.derrubado){
        xSil.setTransform(1,0,0,1,0,0); xSil.clearRect(0,0,SPR_RW,SPR_RH);
        xSil.drawImage(e.spr,0,0);
        xSil.globalCompositeOperation='source-in';
        xSil.fillStyle='#000'; xSil.fillRect(0,0,SPR_RW,SPR_RH);
        xSil.globalCompositeOperation='source-over';
        c.save();
        c.filter='blur(5px)';
        c.globalAlpha=(CL.sombra+.12)*(1-ar*.55);
        c.translate(e.x+e.width/2,Y_CHAO+6);
        const s=1-ar*.28;
        c.transform(s,0,luzDir*.85*s,-0.3*s,0,0);
        c.drawImage(cSilhueta,-SPR_W/2,-SPR_PES,SPR_W,SPR_H);
        c.restore();
    }

    if(som!=='nenhuma'){
        c.save(); c.globalAlpha=(1-ar)*.45;
        const gc=c.createRadialGradient(e.x+e.width/2,Y_CHAO+4,2,e.x+e.width/2,Y_CHAO+4,e.width*(e.derrubado?.95:.6));
        gc.addColorStop(0,'rgba(0,0,0,.6)'); gc.addColorStop(1,'rgba(0,0,0,0)');
        c.fillStyle=gc; c.beginPath(); c.ellipse(e.x+e.width/2,Y_CHAO+4,e.width*(e.derrubado?.95:.6),12,0,0,TAU); c.fill();
        c.restore();
    }

    if(e.derrubado && (skinCustom || !e.rigState)){
        const pivoX=e.x+e.width/2, pivoY=e.y+e.height;
        c.save();
        c.translate(pivoX,pivoY);
        c.rotate(e.derruboAng||0);
        c.drawImage(e.spr,-SPR_W/2,-SPR_PES,SPR_W,SPR_H);
        c.restore();
    } else {
        c.drawImage(e.spr,px,py,SPR_W,SPR_H);
    }

    if(S&&S.emissivo&&C.video.bloom&&!e.derrubado){
        c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=.2; c.filter='blur(7px)';
        c.drawImage(e.spr,px,py,SPR_W,SPR_H); c.restore();
    }
}

function atualizarAnim(e){
    const dx=e.x-e.prevX, dy=e.y-(e.prevY!==undefined?e.prevY:e.y);
    e.prevX=e.x; e.prevY=e.y;
    e.velVis=lerp(e.velVis,dx,.4);
    e.velYVis=lerp(e.velYVis||0,dy,.38);

    const vel=Math.abs(dx);
    e.mov=lerp(e.mov,clamp(vel/VEL_ANDAR,0,1),.22);
    if(!e.noChao) e.fase+=.1; else e.fase+=.032+vel*.056;
    if(e.animAtaque>0) e.animAtaque--;
    if(e.flash>0) e.flash=Math.max(0,e.flash-.055);

    if(e.derrubado&&!e.morto){
        e.vy=(e.vy||0)+GRAVIDADE;
        e.x+=(e.vx||0);
        // Trava o derrotado dentro da área visível (margem de ~90px da parede)
        const minDerrotaX=MARGEM_DERROTA_X;
        const maxDerrotaX=V_WIDTH-MARGEM_DERROTA_X-e.width;
        if(e.x<minDerrotaX){ e.x=minDerrotaX; if((e.vx||0)<0) e.vx=-e.vx*0.25; }
        if(e.x>maxDerrotaX){ e.x=maxDerrotaX; if((e.vx||0)>0) e.vx=-e.vx*0.25; }
        e.y+=e.vy;
        const angAlvo=(e.derruboDir||1)*(Math.PI*0.48);
        e.derruboAng=lerp(e.derruboAng||0,angAlvo,.15);
        if(!e.noChao && !e.pousouDerrota && sanguePermitido() && window.PvpBloodSystem && typeof PvpBloodSystem.emitirGota==='function'){
            const pctSangue = obterQuantidadeSanguePct();
            if(pctSangue>0 || tempo%3===0){
                const qtdQueda = pctSangue===0 ? 1 : Math.max(1, Math.round(5 * (pctSangue / 100)));
                const bxQueda=e.x+e.width/2, byQueda=e.y+e.height*0.55;
                for(let g=0;g<qtdQueda;g++){
                    PvpBloodSystem.emitirGota(
                        bxQueda+rnd(-18,18),
                        byQueda+rnd(-16,14),
                        (e.vx||0)*rnd(0.25,0.58)+rnd(-3.0,3.0),
                        (e.vy||0)*0.25+rnd(-3.2,1.8),
                        rnd(2.6,6.0),
                        Y_CHAO,
                        true
                    );
                }
            }
        }
        if(e.y+e.height>=Y_CHAO){
            e.y=Y_CHAO-e.height;
            if(Math.abs(e.vy)>4){
                e.vy=-e.vy*0.30;
                e.vx*=0.62;
                poeira(e.x+e.width/2,Y_CHAO+4,5,1.0);
            } else {
                e.vy=0;
                e.vx*=0.76;
                if(!e.pousouDerrota){
                    e.pousouDerrota=true;
                    poeira(e.x+e.width/2,Y_CHAO+4,6,0.9);
                    if(sanguePermitido() && window.PvpBloodSystem){
                        PvpBloodSystem.emitirPuffQueda(e.x+e.width/2,Y_CHAO-4,true);
                    } else if(!sanguePermitido() && window.PvpVfxArena && typeof PvpVfxArena.emitirFaiscasMetalicas==='function'){
                        PvpVfxArena.emitirFaiscasMetalicas(e.x+e.width/2,Y_CHAO-6,e.derruboDir||1,false);
                    }
                }
            }
            e.noChao=true;
        }
    }

    if(window.FighterRigV2){
        const vencedorParado = !!(fim && !e.derrubado && (!fim.finisherAtivo || (fim.finisherTick||0)>=27));
        const comboAtual = (e===jogador && window.PvpVfxArena) ? PvpVfxArena.obterEstadoCombo().contagem : 0;
        FighterRigV2.atualizar(e, {
            tempo,
            vel,
            dx,
            dy,
            animAtaqueDur: ANIM_ATAQUE_DUR,
            comboAtual,
            vencedorParado
        });
    }

    const ar=clamp((Y_CHAO-e.height-e.y)/220,0,1);
    if(e.arAnt>.12 && ar<.02){
        e.squash=1.16;
        poeira(e.x+e.width/2,Y_CHAO+4,5,1.05);
        if(e.rigState) e.rigState.landingTicks=5;
    }
    e.arAnt=ar;
    e.squash=lerp(e.squash,1,.18);

    if(window.PvpVfxArena && (emPartida || fim || modoReplay) && C.video.rastro!==false){
        const lado=(e===jogador)?'p1':'p2';
        const st=e.rigState;
        const pesX=e.x+e.width/2, pesY=e.y+e.height;
        if(!e.derrubado){
            if(st && st.estado===FighterRigV2.ESTADOS.DASH && (st.tempoEstado===1 || tempo%2===0)){
                if(typeof PvpVfxArena.emitirFaixasDash==='function') PvpVfxArena.emitirFaixasDash(pesX, e.y+e.height*0.58, e.direcao, lado);
                else if(PvpVfxArena.emitirConeVelocidade) PvpVfxArena.emitirConeVelocidade(pesX, e.y+e.height*0.58, e.direcao, lado);
            }
            if(typeof PvpVfxArena.atualizarFaixaCorpo==='function'){
                PvpVfxArena.atualizarFaixaCorpo(lado, pesX, e.y+e.height*0.62, (!e.noChao || Math.abs(dy)>2.2), 28);
            }
            const ptsLamina=(window.FighterRigV2 && typeof FighterRigV2.obterPontosLaminaMundo==='function')
                ? FighterRigV2.obterPontosLaminaMundo(e) : null;
            const atkVisual=!!(st && (st.spinAtivo || st.estado===FighterRigV2.ESTADOS.GROUND_SLASH || st.estado===FighterRigV2.ESTADOS.AIR_SPIN_SLASH || st.estado===FighterRigV2.ESTADOS.FINISHER_APEX || st.estado===FighterRigV2.ESTADOS.FINISHER_SLASH));
            if(ptsLamina && typeof PvpVfxArena.atualizarFaixaEspada==='function'){
                PvpVfxArena.atualizarFaixaEspada(lado, ptsLamina.bx, ptsLamina.by, ptsLamina.tx, ptsLamina.ty, atkVisual, !!(fim && !e.derrubado));
            }
            if(vel>12 && e.noChao && tempo%3===0){
                PvpVfxArena.emitirRastroMovimento(pesX,e.y+e.height*0.55,dx,dy,lado,{pulo:false});
            }
        } else {
            if(typeof PvpVfxArena.atualizarFaixaCorpo==='function'){
                PvpVfxArena.atualizarFaixaCorpo(lado, pesX, e.y+e.height*0.62, (e.y+e.height)<(Y_CHAO-6), 22);
            }
            if(typeof PvpVfxArena.atualizarFaixaEspada==='function'){
                PvpVfxArena.atualizarFaixaEspada(lado, 0, 0, 0, 0, false, false);
            }
        }
    }

    if(e.noChao && vel>6 && !e.derrubado){
        e.passoLado+=vel;
        if(e.passoLado>150){ e.passoLado=0;
            poeira(e.x+e.width/2-Math.sign(dx)*16,Y_CHAO+4,2,.6);
            if(CL.chuva>0&&C.video.chuva) respingo(e.x+e.width/2,Y_CHAO+rnd(6,20));
        }
    }
}

/* ==================================================================
   ESTADO DE JOGO
   ================================================================== */
let emPartida=false, pausado=false, rafId=null, gameMode="bot", botDifficulty="fácil";
let socket=null, isHost=false, salaID="", handshakeInterval=null;
let shake=0, fim=null, introT=0, modoEdicao=false, telaAtual='screen-main';
let impactoFinalDisparado=false, ultimoDashFx=0;
let entradaAtual = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 'toque' : 'teclado';

let ultimoDerrotadoLado = null;
let jogador  = initEntidade({x:300, y:Y_CHAO-130, vx:0,vy:0,width:85,height:130,hp:100,noChao:true,
    slotAtivo:1,atacando:false,cooldownAtaque:0,direcao:1, ehOponente:false, skin:C.skin||"guerreiro",
    espada:(window.LaminaCoin&&LaminaCoin.equipado('espada'))||'guerreiro',
    escudo:(window.LaminaCoin&&LaminaCoin.equipado('escudo'))||'guerreiro'});
let oponente = initEntidade({x:1535,y:Y_CHAO-130, vx:0,vy:0,width:85,height:130,hp:100,noChao:true,
    slotAtivo:1,atacando:false,cooldownAtaque:0,direcao:-1, ehOponente:true, skin:"cyber"});
let inputs={left:false,right:false,jump:false};
const coletorAcoes=(typeof PvpControles!=='undefined'&&typeof PvpControles.criarColetorAcoes==='function')?PvpControles.criarColetorAcoes():null;

const previews=['guerreiro','cyber','mago'].map(s=>{
    const e=initEntidade({x:0,y:0,width:85,height:130,hp:100,noChao:true,slotAtivo:1,
        atacando:false,cooldownAtaque:0,direcao:1,skin:s,mov:0});
    e.cv=$('prev-'+s); e.cx=e.cv?e.cv.getContext('2d'):null;
    e.espera=rnd(60,200);
    return e;
});

function usarToque(){
    return C.modoControle==='toque' || (C.modoControle==='auto' && entradaAtual==='toque');
}
function trocarEntrada(nova){
    if(C.modoControle!=='auto'||entradaAtual===nova) return;
    entradaAtual=nova;
    aplicarLayout();
    if(telaAtual==='game') $('mobile-controls').classList.toggle('hidden',!usarToque());
    atualizarAjuda();
}

/* ==================================================================
   TELAS E HUD
   ================================================================== */
function showScreen(id){
    if(contaBloqueada && id!=='screen-punicao') id='screen-punicao';
    else if(!contaBloqueada && idadeObrigatoria && id!=='screen-idade' && id!=='screen-punicao') id='screen-idade';
    const telaAnterior=telaAtual;
    telaAtual=id;
    container.dataset.tela=id;
    document.querySelectorAll('.screen').forEach(s=>s.classList.add('hidden'));
    const hud=$('hud'), ctr=$('mobile-controls'), pb=$('btn-pausa');
    if(id!=='game'){
        limparTimersFim();
        if(typeof fecharPainelPosPartida==='function') fecharPainelPosPartida();
        if(typeof ocultarControlesReplay==='function') ocultarControlesReplay();
        if(window.PvpEfeitos) PvpEfeitos.limpar();
        if(window.PvpVfxArena) PvpVfxArena.limpar();
        if(window.PvpBloodSystem) PvpBloodSystem.limpar();
        if(window.PvpEmotes) PvpEmotes.limpar();
        if(window.PvpCamera) PvpCamera.resetar();
        const el=$(id); if(el){ el.classList.remove('hidden'); el.scrollTop=0; }
        hud.classList.add('hidden'); pb.classList.add('hidden');
        if($('reliquias-hud')) $('reliquias-hud').classList.add('hidden');
        if(!modoEdicao) ctr.classList.add('hidden');
        inputs.left=inputs.right=inputs.jump=false;
        if(typeof coletorAcoes!=='undefined'&&coletorAcoes) coletorAcoes.limparEstado();
        document.querySelectorAll('.mobile-btn').forEach(b=>b.classList.remove('press'));
    } else {
        hud.classList.remove('hidden'); pb.classList.toggle('hidden', !!modoReplay);
        if($('reliquias-hud')) $('reliquias-hud').classList.toggle('hidden', !!modoReplay);
        if(!modoReplay && typeof atualizarHudReliquias==='function') atualizarHudReliquias(true);
        ctr.classList.toggle('hidden',!!modoReplay || !usarToque());
    }
    $('fps').classList.toggle('hidden',!C.video.mostrarFps);
    const mostrarCarteira=(id==='screen-main'||id==='screen-loja'||id==='screen-online-lobby'||id==='screen-client-input');
    if(window.LaminaCoin) LaminaCoin.mostrar(mostrarCarteira);
    if(window.Missoes) Missoes.mostrar(id==='screen-main'||id==='screen-loja'||id==='screen-online-lobby');
    if(window.PvpMaestriaPatentes) PvpMaestriaPatentes.mostrar(id==='screen-main'||id==='screen-loja'||id==='screen-online-lobby');
    if(typeof atualizarBotaoReplays==='function') atualizarBotaoReplays(id);
    if((id==='screen-online-lobby'||id==='screen-client-input')&&typeof atualizarPainelOnlineTickets==='function'){
        atualizarPainelOnlineTickets();
    }
    if(typeof verificarExpiracaoEquipamentos==='function'&&(id==='screen-main'||id==='screen-loja'||id==='screen-bot-difficulty'||id==='screen-modes')){
        verificarExpiracaoEquipamentos(id==='screen-loja');
    }
    if(id==='screen-modes'&&typeof atualizarModoOnline==='function') atualizarModoOnline();
    if(id==='screen-bot-difficulty'&&typeof atualizarEscadaBots==='function') atualizarEscadaBots();
    const mostrarSuporte=(id==='screen-main'||id==='screen-loja');
    if($('btn-suporte-ia')) $('btn-suporte-ia').classList.toggle('hidden',!mostrarSuporte);
    if(!mostrarSuporte&&$('painel-suporte-ia')&&!$('painel-suporte-ia').classList.contains('hidden')){
        if(typeof fecharSuporteIA==='function') fecharSuporteIA();
    }
    if((telaAnterior==='game')!==(id==='game')) aplicarLayout();
    else atualizarBotaoTelaCheia();
    if(typeof atualizarContaBarra==='function') atualizarContaBarra();
    sincronizarBadgeCriador();
}
function sincronizarBadgeCriador(){
    if(!window.PvpCreatorBadge||typeof PvpCreatorBadge.sincronizarEstado!=='function') return;
    const painelSup=$('painel-suporte-ia');
    const suporteAberto=!!(painelSup&&!painelSup.classList.contains('hidden'));
    PvpCreatorBadge.sincronizarEstado({
        tela: telaAtual,
        emPartida: !!emPartida,
        pausado: !!pausado,
        fim: !!fim,
        modoReplay: !!modoReplay,
        suporteAberto
    }, container);
}
let toastT=null;
function toast(msg){
    const t=$('toast'); t.textContent=msg; t.classList.add('on');
    clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),1900);
}
function corVidaP1(p){ return p>30 ? 'linear-gradient(180deg,#74ff9c,#26d367 52%,#138a3e)'
    : 'linear-gradient(180deg,#a6ff8c,#2ee05a 52%,#157536)'; }
function corVidaP2(p){ return p>30 ? 'linear-gradient(180deg,#ffd074,#ff8c2b 52%,#d94e14)'
    : 'linear-gradient(180deg,#ffae52,#ff681c 52%,#b52c0c)'; }
function atualizarHUD(){
    const hp1 = clamp(Math.round(jogador.hp || 0), 0, 100);
    const hp2 = clamp(Math.round(oponente.hp || 0), 0, 100);
    const b1=$('hp-p1'), b2=$('hp-p2');
    if(b1&&b2){
        b1.style.width=hp1+"%";  b1.style.background=corVidaP1(hp1);
        b2.style.width=hp2+"%"; b2.style.background=corVidaP2(hp2);
    }
    const t1=$('hp-txt-p1'), t2=$('hp-txt-p2');
    if(t1) t1.textContent=hp1+' / 100';
    if(t2) t2.textContent=hp2+' / 100';
    [['p1-s1',jogador.slotAtivo===1],['p1-s2',jogador.slotAtivo===2],
     ['p2-s1',oponente.slotAtivo===1],['p2-s2',oponente.slotAtivo===2]]
    .forEach(([id,on])=>{ const el=$(id); if(el) el.className=on?"slot active":"slot"; });

    const abs1=$('p1-absorcao'), abs2=$('p2-absorcao');
    if(abs1){
        const v1=(jogador.relicState&&jogador.relicState.ativos.sigilo_ferro>0)?Math.round(jogador.relicState.escudoAbsorcao||0):0;
        abs1.classList.toggle('hidden', v1<=0);
        if(v1>0) abs1.textContent='🛡️ +'+v1+(jogador.relicState.sigiloReforcado?' ★':'');
    }
    if(abs2){
        const v2=(oponente.relicState&&oponente.relicState.ativos.sigilo_ferro>0)?Math.round(oponente.relicState.escudoAbsorcao||0):0;
        abs2.classList.toggle('hidden', v2<=0);
        if(v2>0) abs2.textContent='🛡️ +'+v2;
    }
}

/* ---------- HUD de Relíquias em Combate (cache para 60 Hz) ---------- */
const hudRelicCache=[{key:'',id:'',cls:'',pct:-1,txt:''},{key:'',id:'',cls:'',pct:-1,txt:''},{key:'',id:'',cls:'',pct:-1,txt:''},{key:'',id:'',cls:'',pct:-1,txt:''},{key:'',id:'',cls:'',pct:-1,txt:''}];
function atualizarHudReliquias(forcarCanvas){
    const bar=$('reliquias-hud');
    if(!bar||!window.PvpReliquias) return;
    const slots=PvpReliquias.obterSlots();
    const st=jogador.relicState;
    let algumVisivel=false;
    for(let i=0;i<5;i++){
        const slotEl=$('relic-hud-'+i);
        if(!slotEl) continue;
        const s=slots[i];
        const visivel=!!(s && s.desbloqueado);
        slotEl.classList.toggle('hidden', !visivel);
        if(!visivel) continue;
        algumVisivel=true;

        const keyEl=$('relic-hud-key-'+i);
        const teclaCfg=C.teclas&&C.teclas['relic_'+(i+1)];
        const codePrim=typeof teclaCfg==='string'?teclaCfg:(teclaCfg&&teclaCfg.p?teclaCfg.p:(teclaCfg&&teclaCfg.s?teclaCfg.s:''));
        const rotuloTecla=(window.PvpControles&&codePrim)?PvpControles.nomeTeclaCurto(codePrim):String(i+1);
        if(keyEl && hudRelicCache[i].key!==rotuloTecla){
            hudRelicCache[i].key=rotuloTecla;
            keyEl.textContent=rotuloTecla||String(i+1);
        }

        const idAtual=s.id||'';
        if(forcarCanvas || hudRelicCache[i].id!==idAtual){
            hudRelicCache[i].id=idAtual;
            const cv=$('relic-hud-cv-'+i);
            if(cv){
                const cx=cv.getContext('2d');
                cx.clearRect(0,0,cv.width,cv.height);
                PvpReliquias.desenharMedalhao(cx, idAtual||null, cv.width/2, cv.height/2, cv.width*0.46, { bloqueado:false });
            }
            slotEl.title=s.info?(s.info.nome+' — '+s.info.descricao):('Espaço '+(i+1)+' vazio');
            slotEl.setAttribute('aria-label', s.info?(s.info.nome+' (Tecla '+rotuloTecla+')'):('Espaço '+(i+1)+' vazio'));
        }

        const cd=st?(st.cooldowns[i]||0):0;
        const cdMax=st?(st.cooldownsMax[i]||1):1;
        const ativa=!!(st&&idAtual&&st.ativos[idAtual]>0);
        const cls=(!idAtual)?'vazio':(ativa?'ativa':(cd>0?'em-recarga':'pronta'));
        if(hudRelicCache[i].cls!==cls){
            hudRelicCache[i].cls=cls;
            slotEl.classList.remove('vazio','ativa','em-recarga','pronta');
            slotEl.classList.add(cls);
        }

        const pct=cd>0?Math.min(100,Math.max(0,Math.round((cd/Math.max(1,cdMax))*100))):0;
        if(hudRelicCache[i].pct!==pct){
            hudRelicCache[i].pct=pct;
            slotEl.style.setProperty('--cd-pct', String(pct));
        }

        const txt=(cd>0)?(Math.ceil(cd/60)+'s'):'';
        if(hudRelicCache[i].txt!==txt){
            hudRelicCache[i].txt=txt;
            const txtEl=slotEl.querySelector('.relic-hud-cd-txt');
            if(txtEl) txtEl.textContent=txt;
        }
    }
    bar.classList.toggle('oculta-vazia', !algumVisivel);
}

function ativarReliquiaSlot(slotIndex){
    if(!emPartida||pausado||fim||modoReplay||!window.PvpReliquias||!jogador.relicState) return false;
    const res=PvpReliquias.ativarSlotCombate(jogador.relicState, slotIndex);
    if(!res.ok){
        if(res.motivo==='recarga') somClique();
        return false;
    }
    const cx=jogador.x+jogador.width*0.5, cy=jogador.y+jogador.height*0.5;
    if(res.id==='orbe_eter'){
        tom('sine',320,640,.28,.22,'exp');
        anel(cx,cy,'199,125,255');
        faiscas(cx,cy,18,'199,125,255',.9);
        flutuantes.push({x:cx,y:jogador.y-24,v:0,txt:'ORBE DE ÉTER!',forte:true,cor:'#dfb3ff',t:0});
    } else if(res.id==='sigilo_ferro'){
        tom('triangle',240,420,.26,.24,'exp');
        anel(cx,cy,'242,193,78');
        faiscas(cx,cy,20,'255,215,120',.95);
        flutuantes.push({x:cx,y:jogador.y-24,v:0,txt:res.reforcado?'SIGILO REFORÇADO! ★':'SIGILO DE FERRO!',forte:true,cor:'#ffe08a',t:0});
        // Se ativado com parry recente, emite contra-pulso repelente!
        if(res.reforcado && Math.abs((oponente.x+oponente.width/2)-cx)<260){
            const dirRep=oponente.x>=jogador.x?1:-1;
            oponente.x=clamp(oponente.x+dirRep*64, LARG_BARREIRA, V_WIDTH-LARG_BARREIRA-oponente.width);
            faiscas(oponente.x+oponente.width/2, oponente.y+oponente.height*0.5, 16, '255,225,130', .85);
        }
    } else if(res.id==='nucleo_sobrecarga'){
        tom('sawtooth',420,960,.22,.16,'exp');
        anel(cx,cy,'0,229,255');
        faiscas(cx,cy,22,'0,229,255',1.0);
        flutuantes.push({x:cx,y:jogador.y-24,v:0,txt:'OVERCLOCK!',forte:true,cor:'#7bf7ff',t:0});
    } else {
        anel(cx,cy,'255,215,120');
    }
    vibrar(22);
    atualizarHUD();
    atualizarHudReliquias(false);
    return true;
}

function executarDash(entidade, dirEntrada){
    if(!entidade || entidade.derrubado || (entidade.cooldownDash||0)>0) return false;
    if(entidade.rigState && entidade.rigState.getupAtivo) return false;
    const dir = dirEntrada!==0 ? (dirEntrada<0?-1:1) : (entidade.direcao<0?-1:1);
    entidade.dashDir = dir;
    entidade.direcao = dir;
    entidade.dashTicks = 9;
    entidade.cooldownDash = 48;
    somPulo();
    poeira(entidade.x+entidade.width/2,Y_CHAO+4,4,.9);
    if(window.PvpVfxArena && C.video.rastro!==false){
        const lado = entidade===jogador?'p1':'p2';
        if(PvpVfxArena.emitirConeVelocidade) PvpVfxArena.emitirConeVelocidade(entidade.x+entidade.width/2,entidade.y+entidade.height*.58,dir,lado);
    }
    return true;
}

/* ==================================================================
   COMBATE COM ESPAÇAMENTO REAL, KNOCKBACK E CADÊNCIA LIMPA
   ================================================================== */
let metricasPartida={ iniciadaEm:0, ticksAtivos:0, ticksComAcaoJogador:0, danoCausado:0, danoSofrido:0, usouEscudo:false };

function swapSlot(){
    jogador.slotAtivo=jogador.slotAtivo===1?2:1;
    if(jogador.slotAtivo===2 && jogador.relicState){
        jogador.relicState.parryJanelaTicks=14;
    }
    if(emPartida&&!pausado&&!fim&&jogador.slotAtivo===2){
        metricasPartida.usouEscudo=true;
    }
    atualizarHUD(); somClique();
    if(emPartida&&gameMode==='bot'&&botDifficulty==='humano'&&window.PvpBotHumano&&PvpBotHumano.registrarTrocaSlot){
        PvpBotHumano.registrarTrocaSlot('jogador', jogador.slotAtivo);
    }
}
function entityDirectionX(ent,range){ return ent.direcao===1 ? ent.x+ent.width : ent.x-range; }
function entityYCollision(ent,target){ return ent.y < target.y+target.height; }

/**
 * Impede que os dois lutadores fiquem colados no mesmo X (pushbox mínimo de ~56 px).
 */
function aplicarSeparacaoCorpos(){
    if(!jogador || !oponente || jogador.derrubado || oponente.derrubado || fim) return;
    const jCy = jogador.y + jogador.height * 0.5;
    const oCy = oponente.y + oponente.height * 0.5;
    if(Math.abs(jCy - oCy) > 110) return;

    const jCx = jogador.x + jogador.width * 0.5;
    const oCx = oponente.x + oponente.width * 0.5;
    const dx = oCx - jCx;
    const dist = Math.abs(dx);
    if(dist >= BODY_PUSH_MIN_DIST) return;

    const sinal = dx !== 0 ? (dx > 0 ? 1 : -1) : (jogador.direcao || 1);
    const falta = BODY_PUSH_MIN_DIST - dist;
    const empurrao = Math.min(falta, falta * 0.45 + 1.5);
    if(gameMode === 'bot'){
        jogador.x -= sinal * empurrao * 0.5;
        oponente.x += sinal * empurrao * 0.5;
    } else {
        jogador.x -= sinal * empurrao;
    }
}

/**
 * Aplica knockback horizontal real no alvo (e leve elevação em combos aéreos).
 * Regra Anti-Voo: nunca altera vy nem gravidade do atacante.
 */
function aplicarKnockbackGolpe(alvo, dir, forcaX, impulsoAereoY){
    if(!alvo) return;
    const d = dir < 0 ? -1 : 1;
    alvo.kbVx = d * (Number(forcaX) || 11);
    if(!alvo.noChao && impulsoAereoY){
        alvo.vy = Math.min(alvo.vy || 0, -Math.abs(impulsoAereoY));
    }
}

let ultimoGolpe={dir:1,dano:8};
function escudoBloqueiaAtaque(atacante, alvo){
    if(!atacante || !alvo || alvo.slotAtivo !== 2) return false;
    const atacanteCx = atacante.x + atacante.width * 0.5;
    const alvoCx = alvo.x + alvo.width * 0.5;
    const dirAlvo = alvo.direcao < 0 ? -1 : 1;
    // Bloqueio 100% frontal (lado de alvo.direcao); ataques pelas costas furam o escudo
    return ((atacanteCx - alvoCx) * dirAlvo) >= 0;
}

function resolverAcertoAtaque(entidade){
    if(!entidade || entidade.derrubado || !entidade.ataqueEstado || entidade.ataqueEstado.acertou) return;
    if(entidade.slotAtivo !== 1) return; // Escudo serve apenas para defender, nunca atacar
    const atk = entidade.ataqueEstado;
    const alvo = (entidade===jogador) ? oponente : jogador;
    const hitX = entityDirectionX(entidade, atk.alcance);
    const vaiAcertar = hitX + atk.alcance > alvo.x && hitX < alvo.x + alvo.width &&
        entidade.y + entidade.height > alvo.y && entityYCollision(entidade, alvo);

    if(!vaiAcertar) return;
    atk.acertou = true;

    const bloqueouFrontal = escudoBloqueiaAtaque(entidade, alvo);
    const golpePelasCostas = alvo.slotAtivo === 2 && !bloqueouFrontal;

    if(gameMode==='bot'&&botDifficulty==='humano'&&window.PvpBotHumano&&PvpBotHumano.registrarAtaque){
        PvpBotHumano.registrarAtaque({
            autor: entidade===jogador?'jogador':'bot',
            acertou: true,
            bloqueado: bloqueouFrontal,
            slot: entidade.slotAtivo
        });
    }

    const ladoAtacante = entidade===jogador ? 'p1' : 'p2';
    const bx = entidade.direcao===1
        ? Math.min(alvo.x+alvo.width*.4, entidade.x+entidade.width+70)
        : Math.max(alvo.x+alvo.width*.6, entidade.x-70);
    const by = alvo.y + alvo.height*.42;

    if(bloqueouFrontal){
        /* BLOQUEIO FIRME: empurra ambos para trás, faísca estrelada no ponto das lâminas e texto BLOQUEOU! */
        if(emPartida&&!fim&&alvo===jogador){
            metricasPartida.usouEscudo=true;
        }
        const ehParry = !!(alvo.relicState && alvo.relicState.parryJanelaTicks>0);
        if(alvo.rigState) alvo.rigState.parryFlashTicks = ehParry ? 14 : 7;
        if(ehParry){
            alvo.relicState.parrySucessoTicks=150;
            alvo.relicState.parryJanelaTicks=0;
            entidade.cooldownAtaque=Math.max(entidade.cooldownAtaque,26);
            aplicarKnockbackGolpe(entidade, -entidade.direcao, 16, 0);
            aplicarKnockbackGolpe(alvo, entidade.direcao, 6, 0);
            if(alvo.relicState.ativos.sigilo_ferro>0){
                alvo.relicState.sigiloReforcado=true;
                alvo.relicState.escudoAbsorcao=Math.max(alvo.relicState.escudoAbsorcao,36);
                alvo.relicState.escudoAbsorcaoMax=36;
            }
            tom('sine',580,980,.18,.24,'exp');
            faiscas(bx,by,24,'255,225,115',1.0);
            if(window.PvpVfxArena && PvpVfxArena.emitirChoqueEstelar) PvpVfxArena.emitirChoqueEstelar(bx,by,ladoAtacante);
            flutuantes.push({x:bx,y:by-34,v:0,txt:'PARRY!',forte:true,cor:'#7bf7ff',t:0});
        } else {
            aplicarKnockbackGolpe(alvo, entidade.direcao, 9.5, 0);
            aplicarKnockbackGolpe(entidade, -entidade.direcao, 9.5, 0);
            somBloqueio();
            faiscas(bx,by,18,'255,232,140',.95);
            if(window.PvpVfxArena && PvpVfxArena.emitirChoqueEstelar) PvpVfxArena.emitirChoqueEstelar(bx,by,ladoAtacante);
            textoBloqueio(bx,by-30);
        }
        if(C.video.tremor){
            shake=Math.max(shake,ehParry?9:5);
            if(window.PvpCamera) PvpCamera.tremer({ intensidade:ehParry?11:6, decaimento:0.8, dirX:entidade.direcao, pesoDirecional:0.75, ativo:true });
        }
        if(emPartida&&!fim&&window.PvpReplays&&PvpReplays.estaGravando()){
            PvpReplays.registrarEvento(metricasPartida.ticksAtivos,'block',{autor:entidade===jogador?'jogador':'oponente',x:bx,y:by,dir:entidade.direcao,dano:0});
        }
        if(entidade===jogador||alvo===jogador) vibrar(ehParry?28:14);
        atualizarHUD();
        return;
    }

    // Balanceamento clássico de dano (100 HP iniciais -> ~12-13 golpes por duelo)
    const choqueAereo = !entidade.noChao && !alvo.noChao &&
        (alvo.atacando || (alvo.ataqueEstado && alvo.ataqueEstado.ativo) || Math.abs((entidade.vy||0)-(alvo.vy||0))>8.5);

    let dano = 8;
    let kbForca = 11.5;
    let kbAereoY = 4.5;
    if(choqueAereo){
        dano = 16;
        kbForca = 17.5;
        kbAereoY = 7.0;
    } else if(atk.tipo==='forte'){
        dano = 14;
        kbForca = 15.5;
        kbAereoY = 6.0;
    } else if(!entidade.noChao){
        dano = 8;
        kbForca = 12.5;
        kbAereoY = 5.0;
    }

    const golpeForte = choqueAereo || atk.tipo==='forte' || (!entidade.noChao && dano>=8);
    if(window.PvpReliquias && alvo.relicState && alvo.relicState.ativos.sigilo_ferro>0 && alvo.relicState.escudoAbsorcao>0){
        const resAbs=PvpReliquias.absorverDano(alvo.relicState, dano);
        dano=resAbs.danoFinal;
        if(resAbs.absorvido>0){
            somBloqueio();
            faiscas(bx,by,14,'255,215,110',.8);
            flutuantes.push({x:bx,y:by-42,v:0,txt:'🛡️ -'+resAbs.absorvido,forte:false,cor:'#ffe08a',t:0});
        }
        if(dano<=0){
            aplicarKnockbackGolpe(alvo, entidade.direcao, kbForca*0.75, 0);
            atualizarHUD();
            return;
        }
    }

    const danoReal = Math.min(alvo.hp, dano);
    if(emPartida&&!fim){
        if(entidade===jogador) metricasPartida.danoCausado += danoReal;
        else if(alvo===jogador) metricasPartida.danoSofrido += danoReal;
    }
    alvo.hp-=dano; if(alvo.hp<0) alvo.hp=0;
    ultimoGolpe={dir:entidade.direcao,dano};
    somDano();

    alvo.flash=1;
    const golpeLetal = alvo.hp<=0;
    if(window.PvpVfxArena){
        if(entidade===jogador) PvpVfxArena.registrarHitCombo('p1');
        else if(alvo===jogador) PvpVfxArena.resetarCombo();
    }
    if(golpeLetal){
        if(emPartida&&!fim&&window.PvpReplays&&PvpReplays.estaGravando()){
            PvpReplays.registrarEvento(metricasPartida.ticksAtivos,'final',{autor:entidade===jogador?'jogador':'oponente',x:bx,y:by,dir:entidade.direcao,dano});
        }
        if(entidade===jogador) vibrar([35,45,35]);
        atualizarHUD();
        encerrarPartida(alvo===oponente, { usarFinisher:true, atacante:entidade, alvo, dir:entidade.direcao });
        return;
    }

    // Knockback real no alvo criando espaço para o próximo salto ou dash (sem alterar vy do atacante)
    aplicarKnockbackGolpe(alvo, entidade.direcao, kbForca, kbAereoY);
    if(alvo.rigState) alvo.rigState.hitstunTicks = choqueAereo ? 16 : 12;

    if((!entidade.noChao || choqueAereo) && window.PvpVfxArena && PvpVfxArena.emitirChoqueEstelar){
        PvpVfxArena.emitirChoqueEstelar(bx,by,ladoAtacante);
    }
    const comboHit = (entidade===jogador && window.PvpVfxArena) ? PvpVfxArena.obterEstadoCombo().contagem : 0;
    if(window.PvpEfeitos){
        PvpEfeitos.danoRecebido(bx,by,{critico:golpeForte,dir:entidade.direcao});
        if(gameMode!=='online'){
            PvpEfeitos.hitstopETremor({congelamentoMs:(choqueAereo||golpeForte||comboHit>=4)?75:45,recuperacaoMs:1,escalaMinima:0.01,forte:false,tremor:false});
        }
    }
    if(C.video.tremor){
        const intShake=choqueAereo?28:(golpeForte?20:13);
        shake=Math.max(shake,choqueAereo?20:12);
        if(window.PvpCamera){
            PvpCamera.tremer({
                intensidade:intShake,
                decaimento:golpeForte?0.86:0.83,
                dirX:entidade.direcao,
                dirY:entidade.noChao?0.12:0.35,
                pesoDirecional:0.7,
                ativo:true
            });
        }
    }
    if(emPartida&&!fim&&window.PvpReplays&&PvpReplays.estaGravando()){
        PvpReplays.registrarEvento(metricasPartida.ticksAtivos,'hit',{autor:entidade===jogador?'jogador':'oponente',x:bx,y:by,dir:entidade.direcao,dano});
    }
    faiscas(bx,by,dano>4?22:12,dano>4?'255,236,190':'190,225,255',dano>4?1:.65);
    textoDano(bx,by-30,dano,dano>4||golpeForte);
    if(golpePelasCostas){
        flutuantes.push({x:bx,y:by-56,v:0,txt:'COSTAS!',forte:true,cor:'#ff9f43',t:0});
    }
    sangrar(bx,by,dano>4?36:18,entidade.direcao,dano>4?1.25:.85);
    if((golpeForte || choqueAereo || comboHit>=2 || !entidade.noChao)){
        if(sanguePermitido() && window.PvpBloodSystem){
            PvpBloodSystem.emitirRespingoCombo(bx,by,entidade.direcao,Math.max(2,comboHit),true);
        } else if(!sanguePermitido() && window.PvpVfxArena && typeof PvpVfxArena.emitirOndaChoque==='function'){
            PvpVfxArena.emitirOndaChoque(bx,by,'220, 240, 255',0.9);
        }
    }
    ferir(alvo,dano);
    poeira(alvo.x+alvo.width/2,Y_CHAO+4,4,.8);
    if(entidade===jogador) vibrar(dano>4?40:18);
    if(dano<=4) somBloqueio();
    atualizarHUD();
}

function atualizarAtaquesAtivos(entidade){
    if(!entidade || !entidade.ataqueEstado || !entidade.ataqueEstado.ativo) return;
    const atk = entidade.ataqueEstado;
    atk.tick++;
    if(atk.tick >= atk.inicioAtivo && atk.tick <= atk.fimAtivo && !atk.acertou){
        resolverAcertoAtaque(entidade);
    }
    if(atk.tick >= atk.duracao){
        if(!atk.acertou && gameMode==='bot'&&botDifficulty==='humano'&&window.PvpBotHumano&&PvpBotHumano.registrarAtaque){
            PvpBotHumano.registrarAtaque({
                autor: entidade===jogador?'jogador':'bot',
                acertou: false,
                bloqueado: false,
                slot: entidade.slotAtivo
            });
        }
        atk.ativo = false;
    }
}

function executarAtaque(entidade, opcoes){
    if(!entidade || entidade.derrubado) return;
    if((jogador.rigState && jogador.rigState.getupAtivo) || (oponente.rigState && oponente.rigState.getupAtivo)) return;
    if(entidade.slotAtivo === 2) return; // Escudo serve apenas para defender, nunca atacar
    const tipoAtaque = (opcoes && opcoes.tipo==='forte') ? 'forte' : 'basico';
    if(tipoAtaque==='forte' && (entidade.cooldownAtaqueForte||0)>0) return;
    if(entidade.cooldownAtaque<=0){
        const sobrecarga = !!(entidade.relicState && entidade.relicState.ativos.nucleo_sobrecarga>0);
        const desacelerado = !!(entidade.relicState && entidade.relicState.desaceleradoTicks>0);
        const noAr = !entidade.noChao;
        const dur = noAr ? 20 : (tipoAtaque==='forte' ? 24 : 17);
        let cd = noAr ? (sobrecarga?16:22) : (tipoAtaque==='forte' ? (sobrecarga?20:30) : (sobrecarga?15:23));
        if(desacelerado) cd = Math.round(cd*1.45);

        entidade.atacando=true;
        entidade.cooldownAtaque=cd;
        if(tipoAtaque==='forte') entidade.cooldownAtaqueForte=90;
        entidade.animAtaque=sobrecarga?Math.max(10,Math.round(dur*0.75)):dur;
        entidade.trail=[];
        somAtaque();

        // Lunge curto apenas no chão; no ar NUNCA altera vy ou gravidade
        if(!noAr){
            entidade.lungeVx = (entidade.direcao<0?-1:1) * (tipoAtaque==='forte' ? 10.5 : 7.5);
        }
        if(entidade.rigState){
            if(noAr){
                entidade.rigState.ataqueModo='air';
                entidade.rigState.spinAtivo=true;
                entidade.rigState.spinTick=0;
                entidade.rigState.spinDuracao=20; // ~333ms para giro 360° mais legível
            } else {
                entidade.rigState.comboSlashIdx = (entidade.rigState.comboSlashIdx + 1) % 3;
                entidade.rigState.ataqueModo='ground';
                poeira(entidade.x+entidade.width/2,Y_CHAO+4,3,.75);
            }
        }
        if(emPartida&&!fim&&entidade===jogador&&jogador.slotAtivo===2){
            metricasPartida.usouEscudo=true;
        }

        const alcance = tipoAtaque==='forte' ? 185 : 155;
        entidade.ataqueEstado = {
            ativo: true,
            tick: 0,
            inicioAtivo: noAr ? 4 : (tipoAtaque==='forte' ? 7 : 4),
            fimAtivo: noAr ? 14 : (tipoAtaque==='forte' ? 14 : 10),
            duracao: dur,
            tipo: tipoAtaque,
            alcance,
            acertou: false
        };
    }
}

function processarBotIA(){
    const lentoBot = !!(oponente.relicState && oponente.relicState.desaceleradoTicks>0);
    const fatorVelBot = lentoBot ? 0.56 : 1;
    if(botDifficulty==="humano"&&window.PvpBotHumano&&typeof PvpBotHumano.atualizarTick==='function'){
        PvpBotHumano.atualizarTick({
            jogador,
            oponente,
            velAndar: VEL_ANDAR*fatorVelBot,
            forcaPulo: FORCA_PULO,
            aoAtacar: ent => executarAtaque(ent),
            aoPular: ent => {
                somPulo();
                poeira(ent.x+ent.width/2,Y_CHAO+4,4,.9);
                if(ent.rigState) ent.rigState.takeoffTicks=2;
            }
        });
        return;
    }
    if(oponente.cooldownAtaque>0) oponente.cooldownAtaque--;
    if(oponente.cooldownAtaque===0) oponente.atacando=false;

    const dist=jogador.x-oponente.x; oponente.direcao=dist>0?1:-1;
    let chanceAtaque=.04, chancePulo=.02, velMult=.75;
    if(botDifficulty==="médio"){ chanceAtaque=.09; chancePulo=.03; velMult=.85; }
    if(botDifficulty==="difícil"){ chanceAtaque=.18; chancePulo=.05; velMult=.95; }
    if(botDifficulty==="impossível"){ chanceAtaque=.35; chancePulo=.09; velMult=1.10; }
    velMult *= fatorVelBot;
    if(lentoBot) chanceAtaque *= 0.65;

    if(oponente.slotAtivo!==1) oponente.slotAtivo=1;

    if(Math.abs(dist)>128) oponente.vx=(dist>0?VEL_ANDAR*velMult:-VEL_ANDAR*velMult);
    else { oponente.vx=0; if(Math.random()<chanceAtaque) executarAtaque(oponente); }

    if(jogador.y<oponente.y-50 && Math.random()<chancePulo && oponente.noChao){
        oponente.vy=FORCA_PULO; oponente.noChao=false; somPulo();
        poeira(oponente.x+oponente.width/2,Y_CHAO+4,4,.9);
        if(oponente.rigState) oponente.rigState.takeoffTicks=2;
    }
}

/* ==================================================================
   REDE (protocolo inalterado)
   ================================================================== */
let acumRede=0;
let ticketDescontadoNaPartida=false;
let matchmakingTicketId=null, matchmakingPollInterval=null, matchmakingCronoInterval=null, matchmakingSeg=0;
let radioNumeroAtual='', radioPeerId='', radioPingInterval=null;
let desafioRankingAtivo=false, rankingDesafiosCache=new Map();

const REVANCHE_TIMEOUT_MS = 20000;
let revancheEstado = {
    localPronto: false,
    rivalPronto: false,
    desconectado: false,
    iniciando: false,
    timerTimeout: null
};
let ultimoReplaySalvoId = null;
let modoReplay = false, replayAtual = null, replayPausado = false, replayFrameFloat = 0, replayVel = 1, replayUltimoEventoIdx = -1;
let consentimentoReplayId = null, consentimentoCallback = null;

function obterQtdTickets(){
    return (window.LaminaCoin&&typeof LaminaCoin.tickets==='function') ? LaminaCoin.tickets() : 0;
}
function mensagemFaltaTicket(){
    const saldo=window.LaminaCoin?LaminaCoin.saldo():0;
    const preco=(window.LaminaCoin&&LaminaCoin.PRECO_TICKET)?LaminaCoin.PRECO_TICKET:10;
    const falta=Math.max(0,preco-saldo);
    if(falta>0){
        return 'Você precisa de pelo menos 1 Ticket para jogar Online. Faltam '+falta+' LâminaCoins para comprar 1 Ticket.';
    }
    return 'Você precisa de 1 Ticket para jogar Online. Compre 1 Ticket por '+preco+' LâminaCoins!';
}
function atualizarPainelOnlineTickets(){
    if(window.LaminaCoin&&LaminaCoin.atualizarVisores) LaminaCoin.atualizarVisores();
    const btn=$('btn-comprar-ticket');
    const aviso=$('online-ticket-aviso');
    const saldo=window.LaminaCoin?LaminaCoin.saldo():0;
    const preco=(window.LaminaCoin&&LaminaCoin.PRECO_TICKET)?LaminaCoin.PRECO_TICKET:10;
    if(btn){
        btn.classList.toggle('sem-saldo',saldo<preco);
        btn.textContent='🎟️ COMPRAR 1 TICKET ('+preco+' LâminaCoins)';
    }
    if(aviso&&obterQtdTickets()>=1){
        aviso.textContent='';
        aviso.classList.add('hidden');
    }
}
function verificarTicketOnline(){
    if(obterQtdTickets()>=1){
        const aviso=$('online-ticket-aviso');
        if(aviso){ aviso.textContent=''; aviso.classList.add('hidden'); }
        return true;
    }
    const msg=mensagemFaltaTicket();
    const aviso=$('online-ticket-aviso');
    if(aviso){ aviso.textContent=msg; aviso.classList.remove('hidden'); }
    toast(msg);
    return false;
}
function gerarCodigoSala(){
    const car="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; let r="";
    for(let i=0;i<4;i++) r+=car.charAt(Math.floor(Math.random()*car.length));
    return r;
}
function pararPartida(){
    emPartida=false; pausado=false;
    if(handshakeInterval){ clearInterval(handshakeInterval); handshakeInterval=null; }
    ambienteParar();
}
function fecharSocket(){
    if(socket){ socket.onopen=null; socket.onmessage=null; socket.onclose=null; socket.onerror=null;
        try{ socket.close(); }catch(e){} socket=null; }
}
function limparTimersMatchmakingERadio(){
    if(matchmakingPollInterval){ clearInterval(matchmakingPollInterval); matchmakingPollInterval=null; }
    if(matchmakingCronoInterval){ clearInterval(matchmakingCronoInterval); matchmakingCronoInterval=null; }
    if(radioPingInterval){ clearInterval(radioPingInterval); radioPingInterval=null; }
    radioNumeroAtual='';
    if(matchmakingTicketId){
        const idTemp=matchmakingTicketId;
        matchmakingTicketId=null;
        if(window.PvpNuvem&&typeof PvpNuvem.sairFilaMatchmaking==='function'){
            PvpNuvem.sairFilaMatchmaking(idTemp).catch(()=>{});
        }
    }
}
function cancelarDesafioRankingAtivo(){
    if(!desafioRankingAtivo) return;
    desafioRankingAtivo=false;
    if(window.PvpNuvem&&typeof PvpNuvem.cancelarDesafioRanking==='function'){
        PvpNuvem.cancelarDesafioRanking().catch(()=>{});
    }
}
function limparRevancheEstado(){
    if(revancheEstado.timerTimeout){ clearTimeout(revancheEstado.timerTimeout); revancheEstado.timerTimeout=null; }
    revancheEstado.localPronto=false;
    revancheEstado.rivalPronto=false;
    revancheEstado.desconectado=false;
    revancheEstado.iniciando=false;
}
function fecharPainelPosPartida(){
    limparRevancheEstado();
    const painel=$('painel-pos-partida');
    if(painel) painel.classList.add('hidden');
    const st=$('pos-revanche-status');
    if(st){ st.textContent=''; st.classList.add('hidden'); st.classList.remove('aviso'); }
    const btnRev=$('btn-pos-revanche');
    if(btnRev){ btnRev.disabled=false; btnRev.textContent='⚔️ REVANCHE'; }
    const btnRep=$('btn-pos-enviar-replay');
    if(btnRep) btnRep.classList.add('hidden');
}
function atualizarUiRevancheOnline(){
    const st=$('pos-revanche-status'), btn=$('btn-pos-revanche');
    if(!st||!btn) return;
    if(gameMode!=='online'){
        st.textContent=''; st.classList.add('hidden'); st.classList.remove('aviso');
        btn.disabled=false; btn.textContent='⚔️ REVANCHE';
        return;
    }
    if(revancheEstado.desconectado){
        st.textContent='⚠️ Oponente desconectou da sala.';
        st.classList.remove('hidden'); st.classList.add('aviso');
        btn.disabled=true; btn.textContent='INDISPONÍVEL';
        return;
    }
    if(revancheEstado.localPronto && revancheEstado.rivalPronto){
        st.textContent='⚔️ Ambos prontos! Reiniciando duelo...';
        st.classList.remove('hidden','aviso');
        btn.disabled=true; btn.textContent='INICIANDO...';
        return;
    }
    if(revancheEstado.localPronto){
        st.textContent='⏳ Aguardando oponente confirmar revanche...';
        st.classList.remove('hidden','aviso');
        btn.disabled=true; btn.textContent='AGUARDANDO...';
        return;
    }
    if(revancheEstado.rivalPronto){
        st.textContent='⚔️ Oponente quer revanche! Clique para aceitar.';
        st.classList.remove('hidden'); st.classList.remove('aviso');
        btn.disabled=false; btn.textContent='⚔️ ACEITAR REVANCHE';
        return;
    }
    st.textContent=''; st.classList.add('hidden'); st.classList.remove('aviso');
    btn.disabled=false; btn.textContent='⚔️ REVANCHE';
}
function iniciarRevancheOnlineHost(){
    if(!isHost||revancheEstado.iniciando||revancheEstado.desconectado) return;
    if(!socket||socket.readyState!==WebSocket.OPEN){
        revancheEstado.desconectado=true;
        atualizarUiRevancheOnline();
        return;
    }
    if(obterQtdTickets()<1||!(window.LaminaCoin&&LaminaCoin.gastarTickets(1))){
        try{ socket.send(JSON.stringify({tipo:'sem_ticket'})); }catch(_e){}
        encerrarConexao(); showScreen('screen-online-lobby'); verificarTicketOnline();
        return;
    }
    revancheEstado.iniciando=true;
    ticketDescontadoNaPartida=true;
    atualizarPainelOnlineTickets();
    try{
        socket.send(JSON.stringify({
            tipo:'revanche_iniciar',
            rivalName:C.nome,
            rivalSkin:C.skin,
            rivalEspada:jogador.espada,
            rivalEscudo:jogador.escudo,
            selo:seloEnvio(),
            temTicket:true
        }));
    }catch(_e){}
    fecharPainelPosPartida();
    startGame({ revanche:true });
}
function solicitarRevanche(){
    if(!fim) return;
    if(gameMode==='bot'){
        somClique();
        fecharPainelPosPartida();
        startGame({ revanche:true });
        return;
    }
    if(gameMode==='online'){
        if(revancheEstado.desconectado||revancheEstado.localPronto||revancheEstado.iniciando) return;
        if(!socket||socket.readyState!==WebSocket.OPEN){
            revancheEstado.desconectado=true;
            atualizarUiRevancheOnline();
            toast('Conexão com o oponente encerrada.');
            return;
        }
        if(!verificarTicketOnline()) return;
        somClique();
        if(fimTimerEncerrar){ clearTimeout(fimTimerEncerrar); fimTimerEncerrar=null; }
        revancheEstado.localPronto=true;
        try{ socket.send(JSON.stringify({tipo:'revanche_pronto',temTicket:true})); }catch(_e){}
        if(revancheEstado.timerTimeout) clearTimeout(revancheEstado.timerTimeout);
        revancheEstado.timerTimeout=setTimeout(()=>{
            if(!fim||revancheEstado.iniciando) return;
            revancheEstado.desconectado=true;
            const st=$('pos-revanche-status'), btn=$('btn-pos-revanche');
            if(st){ st.textContent='⏱️ Tempo esgotado aguardando oponente.'; st.classList.remove('hidden'); st.classList.add('aviso'); }
            if(btn){ btn.disabled=true; btn.textContent='TEMPO ESGOTADO'; }
        },REVANCHE_TIMEOUT_MS);
        atualizarUiRevancheOnline();
        if(isHost&&revancheEstado.rivalPronto){
            iniciarRevancheOnlineHost();
        }
    }
}
function mostrarPainelPosPartida(){
    if(!fim) return;
    const painel=$('painel-pos-partida');
    if(!painel) return;
    const tit=$('pos-partida-titulo'), resEl=$('pos-partida-resumo'), btnRep=$('btn-pos-enviar-replay');
    if(tit) tit.textContent=fim.venceu?'🏆 VITÓRIA NA ARENA':'💀 DERROTA NA ARENA';
    if(resEl){
        const modoTxt=gameMode==='online'?'PvP Online':('Bot '+(botDifficulty||'fácil').toUpperCase());
        const moedaTxt=(fim.venceu&&fim.moedas>0)?(' · +'+fim.moedas+' LâminaCoins'):'';
        resEl.textContent='Modo: '+modoTxt+moedaTxt;
    }
    if(btnRep){
        const podeEnviar=!!ultimoReplaySalvoId&&!!C.gravarPartidas;
        btnRep.classList.toggle('hidden',!podeEnviar);
    }
    atualizarUiRevancheOnline();
    painel.classList.remove('hidden');
}

function encerrarConexao(){
    ticketDescontadoNaPartida=false;
    limparTimersMatchmakingERadio();
    cancelarDesafioRankingAtivo();
    limparRevancheEstado();
    pararPartida();
    fecharSocket();
}
function cancelarOnline(){ encerrarConexao(); showScreen('screen-online-lobby'); }

async function prepararRedeOnline(){
    if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()){
        if(telaAtual!=='screen-modes') showScreen('screen-modes');
        return false;
    }
    if(!verificarTicketOnline()){
        if(telaAtual!=='screen-online-lobby') showScreen('screen-online-lobby');
        return false;
    }
    initAudio();
    if(!CLUSTER_ID || !API_KEY){
        await carregarConfigCliente();
    }
    if(!CLUSTER_ID || !API_KEY){
        encerrarConexao();
        showScreen('screen-error');
        return false;
    }
    return true;
}

async function conectarSalaPorCodigo(codigo, hostMode, opcoes){
    const opts=opcoes||{};
    const codigoLimpo=String(codigo||'').trim().toUpperCase();
    if(codigoLimpo.length<3){ toast('Código de sala inválido.'); return; }
    if(!(await prepararRedeOnline())) return;
    isHost=!!hostMode;
    if(!opts.preservarDesafio) cancelarDesafioRankingAtivo();
    limparTimersMatchmakingERadio();
    ticketDescontadoNaPartida=false;
    pararPartida();
    fecharSocket();
    gameMode='online';
    salaID=codigoLimpo;
    if(isHost){
        if(opts.telaEspera==='matchmaking'){
            if($('online-wait-titulo')) $('online-wait-titulo').textContent=opts.esperaTitulo||'SALA PRONTA';
            if($('online-wait-codigo')) $('online-wait-codigo').textContent=salaID;
            if($('online-wait-status')) $('online-wait-status').textContent=opts.esperaStatus||'Conectando com oponente...';
            showScreen('screen-online-matchmaking');
        } else {
            if($('host-wait-titulo')) $('host-wait-titulo').textContent=opts.esperaTitulo||'SALA CRIADA';
            if($('host-wait-sub')) $('host-wait-sub').textContent=opts.esperaSub||'Passe o código abaixo para o rival. A partida começa sozinha quando ele entrar.';
            $('host-room-code').textContent=salaID;
            showScreen('screen-host-wait');
        }
    } else {
        if(opts.mostrarConectando!==false) toast('Conectando...');
    }
    try{
        socket=new WebSocket(`wss://${CLUSTER_ID}.piesocket.com/v3/room_${salaID}?api_key=${API_KEY}&notify_self=0`);
        setupSocketEvents();
    }catch(err){ encerrarConexao(); showScreen('screen-error'); }
}

async function conectarServidorOnline(hostMode, opcoes){
    const opts=opcoes||{};
    if(hostMode){
        const cod=opts.codigoCustom||gerarCodigoSala();
        await conectarSalaPorCodigo(cod, true, opts);
        return;
    }
    const codEntrada=$('room-code-input')?$('room-code-input').value.trim().toUpperCase():'';
    if(codEntrada.length!==4){ toast("O código precisa ter 4 caracteres."); return; }
    await conectarSalaPorCodigo(codEntrada, false, opts);
}

async function conectarSalaRadio(numeroBruto){
    const numero=String(numeroBruto||'').replace(/\D+/g,'').slice(0,6);
    if(numero.length<2){
        toast('Digite um número de sala/frequência com 2 a 6 dígitos (ex: 8472).');
        return;
    }
    if(!(await prepararRedeOnline())) return;
    encerrarConexao();
    gameMode='online';
    isHost=false;
    salaID='RAD_'+numero;
    radioNumeroAtual=numero;
    radioPeerId=Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);

    if($('online-wait-titulo')) $('online-wait-titulo').textContent='FREQUÊNCIA DE RÁDIO';
    if($('online-wait-codigo')) $('online-wait-codigo').textContent='#'+numero;
    if($('online-wait-status')) $('online-wait-status').textContent='Aguardando outro jogador sintonizar #'+numero+'...';
    showScreen('screen-online-matchmaking');

    try{
        socket=new WebSocket(`wss://${CLUSTER_ID}.piesocket.com/v3/radio_${numero}?api_key=${API_KEY}&notify_self=0`);
        setupSocketEvents({ modoRadio:true, numeroRadio:numero });
    }catch(err){ encerrarConexao(); showScreen('screen-error'); }
}

async function iniciarMatchmakingAleatorio(){
    if(!(await prepararRedeOnline())) return;
    if(!window.PvpNuvem||typeof PvpNuvem.entrarFilaMatchmaking!=='function'){
        toast('Serviço de matchmaking indisponível offline.');
        return;
    }
    encerrarConexao();
    matchmakingSeg=0;
    if($('online-wait-titulo')) $('online-wait-titulo').textContent='JOGAR COM ALEATÓRIO';
    if($('online-wait-codigo')) $('online-wait-codigo').textContent='00:00';
    if($('online-wait-status')) $('online-wait-status').textContent='Procurando oponente global disponível...';
    showScreen('screen-online-matchmaking');

    const res=await PvpNuvem.entrarFilaMatchmaking(C.nome||'Jogador', C.skin||'guerreiro');
    if(!res.ok){
        toast(res.erro||'Não foi possível entrar no matchmaking.');
        showScreen('screen-online-lobby');
        return;
    }
    const dados=res.dados||{};
    matchmakingTicketId=dados.ticket_id||null;

    if(dados.pareado&&dados.sala_codigo){
        matchmakingTicketId=null;
        if($('online-wait-status')) $('online-wait-status').textContent='Oponente encontrado! Conectando...';
        await conectarSalaPorCodigo(dados.sala_codigo, !!dados.eh_host, {
            telaEspera:'matchmaking',
            esperaTitulo:'OPONENTE ENCONTRADO!',
            esperaStatus:'Iniciando duelo com '+(dados.oponente_nome||'oponente')+'...'
        });
        return;
    }

    matchmakingCronoInterval=setInterval(()=>{
        matchmakingSeg++;
        const mm=String(Math.floor(matchmakingSeg/60)).padStart(2,'0');
        const ss=String(matchmakingSeg%60).padStart(2,'0');
        if($('online-wait-codigo')) $('online-wait-codigo').textContent=mm+':'+ss;
    },1000);

    matchmakingPollInterval=setInterval(async ()=>{
        if(!matchmakingTicketId||telaAtual!=='screen-online-matchmaking') return;
        const q=await PvpNuvem.consultarFilaMatchmaking(matchmakingTicketId);
        if(!q.ok) return;
        const d=q.dados||{};
        if(d.pareado&&d.sala_codigo){
            const sala=d.sala_codigo, hostFlag=!!d.eh_host, opNome=d.oponente_nome||'oponente';
            matchmakingTicketId=null;
            limparTimersMatchmakingERadio();
            if($('online-wait-status')) $('online-wait-status').textContent='Oponente encontrado: '+opNome+'!';
            await conectarSalaPorCodigo(sala, hostFlag, {
                telaEspera:'matchmaking',
                esperaTitulo:'OPONENTE ENCONTRADO!',
                esperaStatus:'Iniciando duelo com '+opNome+'...'
            });
        } else if(d.status==='expirado'||d.status==='cancelado'){
            matchmakingTicketId=null;
            limparTimersMatchmakingERadio();
            toast('Busca encerrada por inatividade. Tente novamente.');
            showScreen('screen-online-lobby');
        }
    },1500);
}

function setupSocketEvents(opcoes){
    if(!socket) return;
    const opts=opcoes||{};
    equiparJogador();
    socket.onopen=()=>{
        if(opts.modoRadio){
            if($('online-wait-status')) $('online-wait-status').textContent='Frequência #'+opts.numeroRadio+' conectada! Aguardando parceiro...';
            radioPingInterval=setInterval(()=>{
                if(socket&&socket.readyState===WebSocket.OPEN){
                    try{ socket.send(JSON.stringify({tipo:'radio_ping',peerId:radioPeerId,nome:C.nome||'Jogador'})); }catch(_e){}
                }
            },650);
            return;
        }
        if(!isHost){
            handshakeInterval=setInterval(()=>{
                if(socket&&socket.readyState===WebSocket.OPEN)
                    socket.send(JSON.stringify({tipo:"ready",rivalName:C.nome,rivalSkin:C.skin,rivalEspada:jogador.espada,rivalEscudo:jogador.escudo,rivalEmote:obterEmoteEquipadoLocal(),selo:seloEnvio(),temTicket:obterQtdTickets()>=1}));
            },500);
        }
    };
    socket.onmessage=(ev)=>{
        try{
            const p=JSON.parse(ev.data);
            if(p.tipo==="radio_ping"&&radioNumeroAtual&&p.peerId&&p.peerId!==radioPeerId){
                if(emPartida||ticketDescontadoNaPartida) return;
                if(radioPingInterval){ clearInterval(radioPingInterval); radioPingInterval=null; }
                const souHostRadio = String(radioPeerId) < String(p.peerId);
                isHost = souHostRadio;
                if($('online-wait-status')) $('online-wait-status').textContent='Sintonia fechada com '+(p.nome||'oponente')+'! Iniciando...';
                if(!isHost&&!handshakeInterval){
                    handshakeInterval=setInterval(()=>{
                        if(socket&&socket.readyState===WebSocket.OPEN){
                            socket.send(JSON.stringify({tipo:"ready",rivalName:C.nome,rivalSkin:C.skin,rivalEspada:jogador.espada,rivalEscudo:jogador.escudo,rivalEmote:obterEmoteEquipadoLocal(),selo:seloEnvio(),temTicket:obterQtdTickets()>=1}));
                        }
                    },450);
                }
                return;
            }
            if(p.tipo==="ready"&&isHost){
                if(emPartida||ticketDescontadoNaPartida) return;
                if(handshakeInterval){ clearInterval(handshakeInterval); handshakeInterval=null; }
                if(p.temTicket!==true){
                    try{ socket.send(JSON.stringify({tipo:"sem_ticket"})); }catch(_e){}
                    encerrarConexao(); showScreen('screen-online-lobby'); atualizarPainelOnlineTickets();
                    toast('Partida cancelada: o outro jogador não possui Ticket suficiente.');
                    return;
                }
                if(obterQtdTickets()<1||!(window.LaminaCoin&&LaminaCoin.gastarTickets(1))){
                    try{ socket.send(JSON.stringify({tipo:"sem_ticket"})); }catch(_e){}
                    encerrarConexao(); showScreen('screen-online-lobby'); verificarTicketOnline();
                    return;
                }
                ticketDescontadoNaPartida=true;
                cancelarDesafioRankingAtivo();
                atualizarPainelOnlineTickets();
                const rival=aplicarSeloRival(p.rivalName||"Inimigo",p.selo);
                renderizarNomeComSelo($('name-p2'),rival.nome,rival.ativo);
                atualizarNomes();
                oponente.skin=p.rivalSkin||"cyber";
                aplicarItensRival(p);
                ultimoContextoOnline={ modo:'online', sala_id:salaID, denunciado_nick:rival.nome, timestamp_partida:Date.now(), resultado:null };
                if(window.PvpDenuncia&&typeof PvpDenuncia.registrarContextoPartida==='function') PvpDenuncia.registrarContextoPartida(ultimoContextoOnline);
                socket.send(JSON.stringify({tipo:"confirm_host",rivalName:C.nome,rivalSkin:C.skin,rivalEspada:jogador.espada,rivalEscudo:jogador.escudo,rivalEmote:obterEmoteEquipadoLocal(),selo:seloEnvio(),temTicket:true}));
                startGame();
            }
            if(p.tipo==="confirm_host"&&!isHost){
                if(emPartida||ticketDescontadoNaPartida) return;
                if(handshakeInterval){ clearInterval(handshakeInterval); handshakeInterval=null; }
                if(p.temTicket!==true||obterQtdTickets()<1||!(window.LaminaCoin&&LaminaCoin.gastarTickets(1))){
                    try{ socket.send(JSON.stringify({tipo:"sem_ticket"})); }catch(_e){}
                    encerrarConexao(); showScreen('screen-online-lobby');
                    if(obterQtdTickets()<1) verificarTicketOnline();
                    else { atualizarPainelOnlineTickets(); toast('Partida cancelada: o anfitrião não possui Ticket suficiente.'); }
                    return;
                }
                ticketDescontadoNaPartida=true;
                atualizarPainelOnlineTickets();
                const rival=aplicarSeloRival(p.rivalName||"Host",p.selo);
                renderizarNomeComSelo($('name-p2'),rival.nome,rival.ativo);
                atualizarNomes();
                oponente.skin=p.rivalSkin||"cyber";
                aplicarItensRival(p);
                ultimoContextoOnline={ modo:'online', sala_id:salaID, denunciado_nick:rival.nome, timestamp_partida:Date.now(), resultado:null };
                if(window.PvpDenuncia&&typeof PvpDenuncia.registrarContextoPartida==='function') PvpDenuncia.registrarContextoPartida(ultimoContextoOnline);
                startGame();
            }
            if(p.tipo==="revanche_pronto"&&fim){
                revancheEstado.rivalPronto=true;
                if(fimTimerEncerrar){ clearTimeout(fimTimerEncerrar); fimTimerEncerrar=null; }
                atualizarUiRevancheOnline();
                if(isHost&&revancheEstado.localPronto&&!revancheEstado.iniciando){
                    iniciarRevancheOnlineHost();
                }
                return;
            }
            if(p.tipo==="revanche_iniciar"&&!isHost){
                if(!fim||revancheEstado.iniciando) return;
                if(p.temTicket!==true||obterQtdTickets()<1||!(window.LaminaCoin&&LaminaCoin.gastarTickets(1))){
                    try{ socket.send(JSON.stringify({tipo:"sem_ticket"})); }catch(_e){}
                    encerrarConexao(); showScreen('screen-online-lobby'); verificarTicketOnline();
                    return;
                }
                revancheEstado.iniciando=true;
                ticketDescontadoNaPartida=true;
                atualizarPainelOnlineTickets();
                fecharPainelPosPartida();
                startGame({ revanche:true });
                return;
            }
            if(p.tipo==="revanche_sair"&&fim){
                revancheEstado.desconectado=true;
                if(revancheEstado.timerTimeout){ clearTimeout(revancheEstado.timerTimeout); revancheEstado.timerTimeout=null; }
                atualizarUiRevancheOnline();
                return;
            }
            if(p.tipo==="fim_emote"){
                if(!fim||fim.venceu||!window.PvpEmotes) return;
                const val=PvpEmotes.validarPacoteRemoto(p, Date.now());
                if(val.ok){
                    fim.emoteId=val.emoteId;
                    oponente.emote=val.emoteId;
                    fim.emoteDisparado=false;
                    dispararEmoteVitoriaSePronto();
                }
                return;
            }
            if(p.tipo==="sem_ticket"){
                encerrarConexao(); showScreen('screen-online-lobby'); atualizarPainelOnlineTickets();
                toast('Partida cancelada: ambos os jogadores precisam ter pelo menos 1 Ticket.');
                return;
            }
            if(p.tipo==="sync"){
                if(p.atacando&&!oponente.atacando){
                    const opNoAr = !oponente.noChao;
                    const durOp = opNoAr ? 20 : ANIM_ATAQUE_DUR;
                    somAtaque(); oponente.trail=[]; oponente.cooldownAtaque=20; oponente.animAtaque=durOp; oponente.atacando=true;
                    oponente.ataqueEstado={ ativo:true, tick:0, inicioAtivo:4, fimAtivo:opNoAr?14:10, duracao:durOp, tipo:'basico', alcance:155, acertou:true };
                    if(oponente.rigState){
                        oponente.rigState.comboSlashIdx=(oponente.rigState.comboSlashIdx+1)%3;
                        if(opNoAr){
                            oponente.rigState.ataqueModo='air';
                            oponente.rigState.spinAtivo=true;
                            oponente.rigState.spinTick=0;
                            oponente.rigState.spinDuracao=20;
                        } else {
                            oponente.rigState.ataqueModo='ground';
                        }
                    }
                }
                if(p.seuHp<jogador.hp){
                    const d=jogador.hp-p.seuHp;
                    if(emPartida&&!fim) metricasPartida.danoSofrido += d;
                    somDano(); jogador.flash=1; vibrar(d>4?45:18);
                    if(jogador.rigState) jogador.rigState.hitstunTicks=12;
                    const hx=jogador.x+jogador.width/2, hy=jogador.y+jogador.height*.42;
                    const golpeLetal = p.seuHp<=0;
                    if(window.PvpVfxArena){
                        PvpVfxArena.resetarCombo();
                        if(golpeLetal) PvpVfxArena.dispararExplosaoFinal(hx,hy,oponente.direcao,'p2');
                    }
                    if(window.PvpEfeitos){
                        if(golpeLetal){
                            impactoFinalDisparado=true;
                            if(typeof PvpEfeitos.golpeFinalCinematografico==='function'){
                                PvpEfeitos.golpeFinalCinematografico(hx,hy,{congelamentoMs:130,recuperacaoMs:340,quantidade:18,tremor:false});
                            } else {
                                PvpEfeitos.impactoFinal(hx,hy,{quantidade:18});
                                PvpEfeitos.hitstopETremor({forte:true,congelamentoMs:130,tremor:false});
                            }
                        } else {
                            PvpEfeitos.danoRecebido(hx,hy,{critico:d>4&&!oponente.noChao,dir:oponente.direcao});
                        }
                    }
                    if(golpeLetal){
                        flash=Math.max(flash,0.72);
                        if(window.PvpVfxArena && PvpVfxArena.emitirDetritos) PvpVfxArena.emitirDetritos(hx,hy,oponente.direcao,14);
                        if(sanguePermitido() && window.PvpBloodSystem){
                            PvpBloodSystem.emitirErupcaoFinal(hx,hy,oponente.direcao,true);
                        } else if(!sanguePermitido() && window.PvpVfxArena){
                            if(typeof PvpVfxArena.emitirOndaChoque==='function') PvpVfxArena.emitirOndaChoque(hx,hy,'225, 245, 255',1.55);
                            PvpVfxArena.emitirFaiscasMetalicas(hx,hy,oponente.direcao,true);
                        }
                        if(window.PvpCamera){
                            PvpCamera.iniciarGolpeFinal({
                                impactoX:hx,
                                impactoY:hy,
                                vencedorX:oponente.x+oponente.width*0.5,
                                vencedorY:oponente.y+oponente.height*0.45,
                                dirX:oponente.direcao,
                                duracaoFocoTicks:44,
                                tremorAtivo:C.video.tremor!==false
                            });
                        }
                    } else if(C.video.tremor){
                        shake=Math.max(shake,12);
                        if(window.PvpCamera){
                            PvpCamera.tremer({intensidade:d>4?17:8,decaimento:0.84,dirX:oponente.direcao,pesoDirecional:0.7,ativo:true});
                        }
                    }
                    if(emPartida&&!fim&&window.PvpReplays&&PvpReplays.estaGravando()){
                        PvpReplays.registrarEvento(metricasPartida.ticksAtivos,golpeLetal?'final':'hit',{autor:'oponente',x:hx,y:hy,dir:oponente.direcao,dano:d});
                    }
                    faiscas(hx,hy,20,'255,236,190',.9);
                    if(golpeLetal) textoDano(hx,hy-36,999,true,{final:true});
                    else textoDano(hx,hy-30,d,d>4);
                    sangrar(hx,hy,d>4?36:18,oponente.direcao,d>4?1.25:.85);
                    ferir(jogador,d); ultimoGolpe={dir:oponente.direcao,dano:d};
                }
                oponente.alvoX=p.x; oponente.alvoY=p.y;
                if(!C.rede.interpolar){ oponente.x=p.x; oponente.y=p.y; }
                oponente.noChao = p.y >= Y_CHAO-oponente.height-3;
                if(p.atacando) oponente.atacando=true;
                else if(oponente.cooldownAtaque<=0) oponente.atacando=false;
                oponente.direcao=p.direcao;
                oponente.slotAtivo=p.slotAtivo; jogador.hp=p.seuHp;
                if(p.reliquias&&oponente.relicState){
                    oponente.relicState.ativos.orbe_eter=p.reliquias.orbe?8:0;
                    oponente.relicState.ativos.sigilo_ferro=p.reliquias.sigilo?8:0;
                    oponente.relicState.ativos.nucleo_sobrecarga=p.reliquias.sobrecarga?8:0;
                    oponente.relicState.escudoAbsorcao=Number(p.reliquias.abs)||0;
                    oponente.relicState.sigiloReforcado=!!p.reliquias.ref;
                }
                atualizarHUD();
            }
        }catch(e){}
    };
    socket.onerror=()=>{
        if(fim){
            revancheEstado.desconectado=true;
            atualizarUiRevancheOnline();
            return;
        }
        encerrarConexao(); showScreen('screen-error');
    };
    socket.onclose=()=>{
        if(fim){
            revancheEstado.desconectado=true;
            atualizarUiRevancheOnline();
            return;
        }
        encerrarConexao(); showScreen('screen-error');
    };
}

/* ==================================================================
   INÍCIO / FIM DE PARTIDA
   ================================================================== */
const FIM_DURACAO_MS = 10000;
const FIM_BLOQUEIO_MS = 3000;
let fimTimerLiberar = null, fimTimerEncerrar = null, fimIntervalContagem = null;
let ultimoContextoOnline = null, ultimasMensagensChat = [];

function limparTimersFim(){
    if(fimTimerLiberar){ clearTimeout(fimTimerLiberar); fimTimerLiberar=null; }
    if(fimTimerEncerrar){ clearTimeout(fimTimerEncerrar); fimTimerEncerrar=null; }
    if(fimIntervalContagem){ clearInterval(fimIntervalContagem); fimIntervalContagem=null; }
    const btn=$('btn-pular-fim');
    if(btn){
        btn.classList.add('hidden');
        btn.disabled=true;
        btn.textContent='Pular';
    }
    const btnDen=$('btn-fim-denunciar');
    if(btnDen){
        btnDen.classList.add('hidden');
        btnDen.disabled=true;
    }
}

function atualizarBotaoPularFim(){
    if(!fim){ limparTimersFim(); return; }
    const btn=$('btn-pular-fim');
    const btnDen=$('btn-fim-denunciar');
    if(!btn) return;
    const restanteSeg=Math.max(1,Math.ceil((fim.expiraEm-Date.now())/1000));
    if(fim.podePular){
        btn.classList.remove('hidden');
        btn.disabled=false;
        btn.textContent='Pular ('+restanteSeg+'s)';
        if(btnDen){
            const mostrarDen=gameMode==='online';
            btnDen.classList.toggle('hidden',!mostrarDen);
            btnDen.disabled=!mostrarDen;
        }
    } else {
        btn.classList.add('hidden');
        btn.disabled=true;
        btn.textContent='Pular';
        if(btnDen){
            btnDen.classList.add('hidden');
            btnDen.disabled=true;
        }
    }
}

function startGame(opcoes){
    const opts = opcoes || {};
    const ladoLevantar = opts.revanche ? ultimoDerrotadoLado : null;
    initAudio();
    limparTimersFim();
    fecharPainelPosPartida();
    modoReplay=false; replayAtual=null;
    if(typeof ocultarControlesReplay==='function') ocultarControlesReplay();
    if(handshakeInterval){ clearInterval(handshakeInterval); handshakeInterval=null; }
    sortearClima();
    particulas=[]; flutuantes=[]; fim=null; shake=0; introT=0; pausado=false; acumRede=0;
    impactoFinalDisparado=false; ultimoDashFx=0; ultimoReplaySalvoId=null;
    if(window.PvpEfeitos) PvpEfeitos.limpar();
    if(window.PvpVfxArena) PvpVfxArena.limpar();
    if(window.PvpBloodSystem) PvpBloodSystem.limpar();
    sincronizarIntensidadeSangue();
    if(window.PvpCamera) PvpCamera.resetar();

    jogador.hp=100; oponente.hp=100;
    jogador.x = isHost?300:1535;  oponente.x = isHost?1535:300;
    jogador.y = Y_CHAO-jogador.height; oponente.y = Y_CHAO-oponente.height;
    jogador.alvoX=jogador.x; oponente.alvoX=oponente.x;
    jogador.alvoY=jogador.y; oponente.alvoY=oponente.y;
    jogador.vy=0; oponente.vy=0; jogador.noChao=true; oponente.noChao=true;
    jogador.direcao = isHost?1:-1; oponente.direcao = isHost?-1:1;
    jogador.prevX=jogador.x; oponente.prevX=oponente.x;
    jogador.prevY=jogador.y; oponente.prevY=oponente.y;
    jogador.trail=[]; oponente.trail=[]; jogador.flash=0; oponente.flash=0;
    jogador.derrubado=false; oponente.derrubado=false; jogador.derruboAng=0; oponente.derruboAng=0;
    jogador.pousouDerrota=false; oponente.pousouDerrota=false;
    jogador.slotAtivo=1; jogador.atacando=false; jogador.cooldownAtaque=0; jogador.animAtaque=0;
    jogador.kbVx=0; jogador.lungeVx=0; jogador.ataqueEstado=null;
    jogador.cooldownAtaqueForte=0; jogador.cooldownDash=0; jogador.dashTicks=0; jogador.bloqueandoPorTecla=false; jogador.slotAntesBloqueio=1;
    oponente.atacando=false; oponente.cooldownAtaque=0; oponente.animAtaque=0;
    oponente.kbVx=0; oponente.lungeVx=0; oponente.ataqueEstado=null;
    oponente.cooldownAtaqueForte=0; oponente.cooldownDash=0; oponente.dashTicks=0;
    if(window.FighterRigV2){
        jogador.rigState = FighterRigV2.criarEstado(jogador);
        oponente.rigState = FighterRigV2.criarEstado(oponente);
        if(ladoLevantar==='p1') FighterRigV2.iniciarGetUp(jogador);
        else if(ladoLevantar==='p2') FighterRigV2.iniciarGetUp(oponente);
    }
    ultimoDerrotadoLado = null;
    if(window.PvpReliquias){
        jogador.relicState=PvpReliquias.resetarEstadoCombate(jogador.relicState);
        oponente.relicState=PvpReliquias.resetarEstadoCombate(oponente.relicState);
    }
    if(typeof coletorAcoes!=='undefined'&&coletorAcoes) coletorAcoes.limparEstado();
    jogador.skin=C.skin||"guerreiro";
    jogador.espada=jogador.espada||'guerreiro'; jogador.escudo=jogador.escudo||'guerreiro';
    if(typeof verificarExpiracaoEquipamentos==='function') verificarExpiracaoEquipamentos(false);
    equiparJogador();
    jogador.morto=false; oponente.morto=false; rag=null; manchas=[]; limparSangue(); lente=[]; jorros=[]; jogador.feridas=[]; oponente.feridas=[]; ultimoGolpe={dir:1,dano:8};
    if(window.PvpEmotes) PvpEmotes.limpar();
    metricasPartida={ iniciadaEm:Date.now(), ticksAtivos:0, ticksComAcaoJogador:0, danoCausado:0, danoSofrido:0, usouEscudo:false };

    if(CL.chuva>0&&C.video.chuva) ambienteIniciar(CL.chuva);
    if(gameMode==="bot"&&botDifficulty==="humano"&&window.PvpBotHumano&&typeof PvpBotHumano.iniciarPartida==='function'){
        const uidBot=(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.id)
            ||(window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario&&PvpFirebaseAuth.usuario.uid)
            ||(typeof obterSessaoLocalAtiva==='function'&&obterSessaoLocalAtiva()&&obterSessaoLocalAtiva().uid)
            ||null;
        PvpBotHumano.iniciarPartida({
            uid: uidBot,
            menor16: ehMenor16(),
            telemetriaOptIn: !!C.telemetriaBot && !ehMenor16()
        });
    }
    if(!!C.gravarPartidas&&window.PvpReplays&&typeof PvpReplays.iniciarGravacao==='function'){
        const climaIdx=Array.isArray(CLIMAS)?CLIMAS.indexOf(CL):0;
        PvpReplays.iniciarGravacao({
            modo:gameMode==='online'?'online':'bot',
            dificuldade:gameMode==='online'?null:botDifficulty,
            climaIdx:climaIdx>=0?climaIdx:0,
            jogadorNome:C.nome||'Você',
            jogadorSkin:jogador.skin,
            jogadorEspada:jogador.espada,
            jogadorEscudo:jogador.escudo,
            oponenteNome:gameMode==='online'?($('name-p2')?$('name-p2').textContent:'Rival'):('Bot '+botDifficulty),
            oponenteSkin:oponente.skin,
            oponenteEspada:oponente.espada,
            oponenteEscudo:oponente.escudo
        });
    } else if(window.PvpReplays&&typeof PvpReplays.cancelarGravacao==='function'){
        PvpReplays.cancelarGravacao();
    }
    emPartida=true;
    showScreen('game'); atualizarHUD();
}

function encerrarPartida(venceu, opcoes){
    if(fim) return;
    const opts=opcoes||{};
    limparTimersFim();
    limparRevancheEstado();
    const agora=Date.now();
    const atacante = opts.atacante || (venceu ? jogador : oponente);
    const alvo = opts.alvo || (venceu ? oponente : jogador);
    const dirFin = opts.dir || (atacante.x <= alvo.x ? 1 : -1);
    const usarFinisher = !!(window.FighterRigV2 && (opts.usarFinisher || gameMode!=='online'));
    const bloqueioEfetivoMs = window.PvpEmotes ? PvpEmotes.obterJanelaAntiSkipMs(C) : FIM_BLOQUEIO_MS;
    const emoteVencedor = venceu
        ? obterEmoteEquipadoLocal()
        : (gameMode==='online'
            ? ((window.PvpEmotes&&PvpEmotes.validarEmoteId(oponente.emote))||'guerreiro')
            : (window.PvpEmotes?PvpEmotes.resolverEmoteBot(oponente):'guerreiro'));
    ultimoDerrotadoLado = venceu ? 'p2' : 'p1';
    fim={
        venceu,
        t:0,
        moedas:0,
        iniciadoEm:agora,
        expiraEm:agora+FIM_DURACAO_MS,
        bloqueioMs: bloqueioEfetivoMs,
        podePular:false,
        finisherAtivo: usarFinisher,
        finisherTick: 0,
        finisherAtacante: atacante,
        finisherAlvo: alvo,
        finisherDir: dirFin,
        emoteId: emoteVencedor,
        emoteLado: venceu ? 'p1' : 'p2',
        emoteDisparado: false
    };
    sincronizarBadgeCriador();
    if(gameMode==='online'&&venceu&&socket&&socket.readyState===WebSocket.OPEN&&window.PvpEmotes){
        try{ socket.send(JSON.stringify(PvpEmotes.criarPacoteOnline(emoteVencedor, metricasPartida.ticksAtivos))); }catch(_e){}
    }
    if(gameMode==="bot"&&botDifficulty==="humano"&&window.PvpBotHumano&&typeof PvpBotHumano.finalizarPartida==='function'){
        PvpBotHumano.finalizarPartida({
            venceu,
            menor16: ehMenor16(),
            telemetriaOptIn: !!C.telemetriaBot && !ehMenor16()
        });
    }
    if(gameMode==='online'&&ultimoContextoOnline){
        ultimoContextoOnline.resultado=venceu?'vitoria':'derrota';
        if(window.PvpDenuncia&&typeof PvpDenuncia.registrarContextoPartida==='function'){
            PvpDenuncia.registrarContextoPartida(ultimoContextoOnline);
        }
    }
    if(venceu&&window.LaminaCoin){
        const ganho=LaminaCoin.calcularRecompensa(gameMode,botDifficulty,jogador.hp);
        fim.moedas=LaminaCoin.ganhar(ganho);
    }
    const duracaoSegCalc=Number((metricasPartida.ticksAtivos>0?(metricasPartida.ticksAtivos/60):Math.max(0,(agora-(metricasPartida.iniciadoEm||agora))/1000)).toFixed(2));
    if(window.Missoes){
        const diffResumoMap={'fácil':'facil','médio':'medio','difícil':'dificil','impossível':'impossivel','humano':'dificil'};
        const resumoPartida={
            modo: gameMode==='online'?'online':'bot',
            dificuldade: gameMode==='online'?null:(diffResumoMap[botDifficulty]||'facil'),
            venceu: !!venceu,
            duracaoSeg: duracaoSegCalc,
            danoCausado: Math.max(0, Math.round(metricasPartida.danoCausado||0)),
            danoSofrido: Math.max(0, Math.round(metricasPartida.danoSofrido||0)),
            vidaMax: 100,
            usouEscudo: !!metricasPartida.usouEscudo,
            espadaId: jogador.espada||'guerreiro',
            escudoId: jogador.escudo||'guerreiro',
            oponenteId: gameMode==='online'?((ultimoContextoOnline&&ultimoContextoOnline.denunciado_nick)||($('name-p2')?$('name-p2').textContent.trim():null)||salaID||null):null,
            skin: jogador.skin,
            espada: jogador.espada,
            escudo: jogador.escudo
        };
        Missoes.registrarPartida(resumoPartida);
    }
    if(window.PvpMaestriaPatentes&&typeof PvpMaestriaPatentes.registrarPartida==='function'){
        const diffPatMap={'fácil':'facil','médio':'medio','difícil':'dificil','impossível':'impossivel','humano':'dificil'};
        const resPat=PvpMaestriaPatentes.registrarPartida({
            modo: gameMode==='online'?'online':'bot',
            dificuldade: gameMode==='online'?null:(diffPatMap[botDifficulty]||'facil'),
            venceu: !!venceu,
            duracaoSeg: duracaoSegCalc,
            danoCausado: Math.max(0, Math.round(metricasPartida.danoCausado||0)),
            ticksComAcaoJogador: Math.max(0, Math.round(metricasPartida.ticksComAcaoJogador||0)),
            ticksAtivos: Math.max(0, Math.round(metricasPartida.ticksAtivos||0))
        });
        if(resPat&&resPat.subiuNivel&&resPat.novosDesbloqueios.length>0){
            const ultimoDesb=resPat.novosDesbloqueios[resPat.novosDesbloqueios.length-1];
            toast('🛡️ Patente avançada: '+ultimoDesb.nome+' ('+ultimoDesb.codigo+')!');
        }
    }
    if(window.PvpPrivacidade&&typeof PvpPrivacidade.registrarPartidaArena==='function'){
        const diffStatMap={'fácil':'facil','médio':'medio','difícil':'dificil','impossível':'impossivel','humano':'dificil'};
        PvpPrivacidade.registrarPartidaArena({
            modo: gameMode==='online'?'online':'bot',
            dificuldade: gameMode==='online'?null:(diffStatMap[botDifficulty]||'facil'),
            venceu: !!venceu,
            danoCausado: Math.max(0, Math.round(metricasPartida.danoCausado||0)),
            duracaoSeg: duracaoSegCalc
        });
    }
    if(venceu&&gameMode==='bot'&&window.PvpProgressao&&typeof PvpProgressao.registrarVitoriaBot==='function'){
        const tutRes=PvpProgressao.registrarVitoriaBot(botDifficulty);
        if(tutRes&&tutRes.tutorialRecemCompleto) pendenteModalTutorialCompleto=true;
    }
    if(venceu&&window.PvpNuvem&&PvpNuvem.perfil){
        const NIVEL_BOT={'fácil':1,'médio':2,'difícil':3,'impossível':4};
        if(gameMode==='online'){
            PvpNuvem.registrarVitoria('multiplayer');
        } else if(NIVEL_BOT[botDifficulty]){
            PvpNuvem.registrarVitoria(NIVEL_BOT[botDifficulty]);
        }
        if(typeof agendarSyncNuvem==='function') agendarSyncNuvem();
    }
    if(window.PvpReplays&&PvpReplays.estaGravando()){
        PvpReplays.finalizarGravacao({ venceu:!!venceu, duracaoSeg:duracaoSegCalc, moedas:fim.moedas }).then(repId=>{
            ultimoReplaySalvoId=repId||null;
            if(typeof atualizarBotaoReplays==='function') atualizarBotaoReplays();
            const btnRep=$('btn-pos-enviar-replay');
            if(btnRep&&fim&&fim.podePular) btnRep.classList.toggle('hidden',!ultimoReplaySalvoId||!C.gravarPartidas);
        }).catch(()=>{});
    }
    // Em modo Online mantém o socket aberto para confirmação dupla de revanche até sair da tela final
    pararPartida();
    if(gameMode!=='online') fecharSocket();
    if($('btn-pausa')) $('btn-pausa').classList.add('hidden');
    if($('btn-tela-cheia')) $('btn-tela-cheia').classList.add('hidden');
    if($('mobile-controls')) $('mobile-controls').classList.add('hidden');
    if($('reliquias-hud')) $('reliquias-hud').classList.add('hidden');
    const ix=alvo.x+alvo.width/2, iy=alvo.y+alvo.height*.45;
    const dirImpacto = opts.dir || ultimoGolpe.dir || 1;
    const ladoAtacanteFin = atacante===jogador ? 'p1' : 'p2';
    if(!fim.finisherAtivo){
        if(C.video.tremor) shake=Math.max(shake,20);
        faiscas(ix,iy,36,'255,220,170',1.35);
        matar(alvo,dirImpacto,ultimoGolpe.dano,{preservarCorpo:true, vx:dirImpacto*16.5, vy:-12.5});
        if(!impactoFinalDisparado){
            impactoFinalDisparado=true;
            if(window.PvpVfxArena){
                PvpVfxArena.dispararExplosaoFinal(ix,iy,dirImpacto,ladoAtacanteFin);
                if(PvpVfxArena.emitirDetritos) PvpVfxArena.emitirDetritos(ix,iy,dirImpacto,18);
            }
            textoDano(ix,iy-36,999,true,{final:true});
            if(window.PvpEfeitos){
                if(typeof PvpEfeitos.golpeFinalCinematografico==='function'){
                    PvpEfeitos.golpeFinalCinematografico(ix,iy,{congelamentoMs:90,recuperacaoMs:320,escalaMinima:0.03,quantidade:18,tremor:false});
                } else {
                    PvpEfeitos.impactoFinal(ix,iy,{quantidade:18});
                    PvpEfeitos.hitstopETremor({forte:true,congelamentoMs:90,tremor:false});
                }
            }
            if(window.PvpCamera){
                if(!PvpCamera.obterTransformacao().golpeFinalAtivo){
                    PvpCamera.iniciarGolpeFinal({
                        impactoX:ix,
                        impactoY:iy,
                        vencedorX:atacante.x+atacante.width*0.5,
                        vencedorY:atacante.y+atacante.height*0.45,
                        dirX:dirImpacto,
                        duracaoFocoTicks:44,
                        tremorAtivo:C.video.tremor!==false
                    });
                }
            }
        }
        venceu?somVitoria():somDerrota();
    } else if(atacante && atacante.rigState){
        atacante.rigState.finisherPapel='atacante';
        atacante.rigState.finisherFase='apex';
        atacante.rigState.tempoEstado=0;
        atacante.rigState.spinAtivo=false;
        atacante.slotAtivo=1;
        if(alvo.rigState){
            alvo.rigState.finisherPapel='alvo';
            alvo.rigState.finisherFase='hitstun';
            alvo.rigState.tempoEstado=0;
            alvo.rigState.spinAtivo=false;
        }
        if(window.PvpCamera){
            PvpCamera.tremer({intensidade:7,decaimento:0.86,dirX:dirImpacto,ativo:C.video.tremor!==false});
        }
    }
    vibrar(venceu?[30,60,30]:120);
    atualizarBotaoPularFim();
    fimTimerLiberar=setTimeout(()=>{
        if(!fim) return;
        fim.podePular=true;
        atualizarBotaoPularFim();
        mostrarPainelPosPartida();
    },bloqueioEfetivoMs);
    fimIntervalContagem=setInterval(()=>{
        if(!fim){ limparTimersFim(); return; }
        if(fim.podePular) atualizarBotaoPularFim();
    },250);
    fimTimerEncerrar=setTimeout(()=>{
        if(fim&&!revancheEstado.localPronto&&!revancheEstado.rivalPronto) voltarDoFim();
    },FIM_DURACAO_MS);
}

function atualizarFinisherLetal(){
    if(!fim || !fim.finisherAtivo) return;
    fim.finisherTick=(fim.finisherTick||0)+1;
    const t=fim.finisherTick;
    const atk=fim.finisherAtacante, alvo=fim.finisherAlvo, dir=fim.finisherDir||1;
    if(!atk || !alvo) return;
    const ladoAtk = atk===jogador ? 'p1' : 'p2';

    // Fase 1 — Ápice (~233ms = 14 ticks): arqueado para trás, joelhos dobrados, espada acima/atrás + arco semicircular brilhante
    if(t<=14){
        if(atk.rigState){
            atk.rigState.finisherPapel='atacante';
            atk.rigState.finisherFase='apex';
            atk.rigState.finisherProgresso=clamp(t/14,0,1);
        }
        if(alvo.rigState){
            alvo.rigState.finisherPapel='alvo';
            alvo.rigState.finisherFase='hitstun';
        }
        const metaX=clamp(alvo.x-dir*92, MARGEM_DERROTA_X, V_WIDTH-MARGEM_DERROTA_X-atk.width);
        const metaY=clamp(alvo.y-115, TETO_ARENA_Y+24, Y_CHAO-atk.height-85);
        atk.x=lerp(atk.x, metaX, 0.24);
        atk.y=lerp(atk.y, metaY, 0.24);
        atk.vx=0; atk.vy=0; atk.noChao=false;
        atk.direcao=(alvo.x>=atk.x)?1:-1;
        return;
    }

    // Fase 2 — Corte Descendente (~133ms = 8 ticks): rotação brusca para frente + arco gigante em foice de cima para baixo
    if(t<=22){
        if(atk.rigState){
            atk.rigState.finisherFase='slash';
            atk.rigState.finisherProgresso=clamp((t-14)/8,0,1);
        }
        const metaX=clamp(alvo.x-dir*46, MARGEM_DERROTA_X, V_WIDTH-MARGEM_DERROTA_X-atk.width);
        const metaY=Math.max(TETO_ARENA_Y+20, alvo.y-10);
        atk.x=lerp(atk.x, metaX, 0.36);
        atk.y=lerp(atk.y, metaY, 0.36);
        if(t===18 && window.PvpVfxArena && C.video.rastro!==false){
            if(typeof PvpVfxArena.emitirArcoFoice==='function'){
                PvpVfxArena.emitirArcoFoice(alvo.x+alvo.width*0.5, alvo.y+alvo.height*0.42, dir, ladoAtk);
            } else {
                PvpVfxArena.emitirArcoCorte(alvo.x+alvo.width*0.5, alvo.y+alvo.height*0.42, dir, -0.18, { lado:ladoAtk, forte:true, gigante:true });
            }
        }
        return;
    }

    // Impacto -999 (hitstop 130ms + tremor + 360° explosão + sangue/faíscas + detritos + arremesso visível)
    if(t===23){
        const ix=alvo.x+alvo.width*0.5, iy=alvo.y+alvo.height*0.45;
        let dirLonge = (alvo.x>=atk.x)?1:-1;
        if(dirLonge===1 && (V_WIDTH-MARGEM_DERROTA_X-alvo.width)-alvo.x < 220) dirLonge=-1;
        else if(dirLonge===-1 && alvo.x-MARGEM_DERROTA_X < 220) dirLonge=1;

        if(atk.rigState){
            atk.rigState.finisherFase='impact';
            atk.rigState.tempoEstado=0;
        }
        atk.vx=-dirLonge*7.5; atk.vy=-5.5; atk.noChao=false;
        if(alvo.rigState){
            alvo.rigState.finisherFase='knockback';
            alvo.rigState.tempoEstado=0;
        }
        if(C.video.tremor) shake=Math.max(shake,30);
        flash=Math.max(flash,0.72);
        faiscas(ix,iy,34,'255,232,165',1.35);
        if(window.PvpVfxArena){
            PvpVfxArena.dispararExplosaoFinal(ix,iy,dirLonge,ladoAtk);
            if(PvpVfxArena.emitirDetritos) PvpVfxArena.emitirDetritos(ix,iy,dirLonge,14);
        }
        if(sanguePermitido() && window.PvpBloodSystem){
            PvpBloodSystem.emitirErupcaoFinal(ix,iy,dirLonge,true);
        } else if(!sanguePermitido() && window.PvpVfxArena){
            if(typeof PvpVfxArena.emitirOndaChoque==='function') PvpVfxArena.emitirOndaChoque(ix,iy,'225, 245, 255',1.55);
            PvpVfxArena.emitirFaiscasMetalicas(ix,iy,dirLonge,true);
        }
        textoDano(ix,iy-42,999,true,{final:true});
        matar(alvo,dirLonge,ultimoGolpe.dano,{preservarCorpo:true, vx:dirLonge*16.5, vy:-12.5});
        if(window.PvpEfeitos && !impactoFinalDisparado){
            impactoFinalDisparado=true;
            if(typeof PvpEfeitos.golpeFinalCinematografico==='function'){
                PvpEfeitos.golpeFinalCinematografico(ix,iy,{congelamentoMs:130,recuperacaoMs:340,escalaMinima:0.03,quantidade:18,tremor:false});
            } else {
                PvpEfeitos.impactoFinal(ix,iy,{quantidade:18});
                PvpEfeitos.hitstopETremor({forte:true,congelamentoMs:130,tremor:false});
            }
        }
        if(window.PvpCamera){
            PvpCamera.iniciarGolpeFinal({
                impactoX:ix,
                impactoY:iy,
                vencedorX:atk.x+atk.width*0.5,
                vencedorY:atk.y+atk.height*0.45,
                dirX:dirLonge,
                duracaoFocoTicks:44,
                tremorAtivo:C.video.tremor!==false
            });
        }
        somDano();
        fim.venceu ? somVitoria() : somDerrota();
        return;
    }

    // Fase 3 — Vencedor aterrissa firme em VICTORY; derrotado quica e fica estendido na grama DENTRO da tela
    if(!atk.noChao){
        atk.vy=(atk.vy||0)+GRAVIDADE;
        atk.x=clamp(atk.x+(atk.vx||0), MARGEM_DERROTA_X, V_WIDTH-MARGEM_DERROTA_X-atk.width);
        atk.y+=atk.vy;
        atk.vx=(atk.vx||0)*0.88;
        if(atk.y<TETO_ARENA_Y){ atk.y=TETO_ARENA_Y; if(atk.vy<0) atk.vy=0; }
        if(atk.y+atk.height>=Y_CHAO){
            atk.y=Y_CHAO-atk.height;
            atk.vy=0; atk.vx=0; atk.noChao=true;
            poeira(atk.x+atk.width/2,Y_CHAO+4,6,1.1);
            if(atk.rigState){
                atk.rigState.finisherFase='victory';
                atk.rigState.tempoEstado=0;
            }
            dispararEmoteVitoriaSePronto();
        }
    } else if(atk.rigState && atk.rigState.finisherFase!=='victory'){
        atk.rigState.finisherFase='victory';
        dispararEmoteVitoriaSePronto();
    } else if(fim && !fim.emoteDisparado && (fim.finisherTick||0)>=36){
        dispararEmoteVitoriaSePronto();
    }
    if(alvo.noChao && Math.abs(alvo.vx||0)<1.1 && alvo.rigState){
        alvo.rigState.finisherFase='downed';
    }
}

function desenharFim(c){
    if(!fim) return;
    if(fim.finisherAtivo && (fim.finisherTick||0)<23) return;
    const tBanner = fim.finisherAtivo ? Math.max(0,(fim.finisherTick||0)-23) : fim.t;
    const p=clamp(tBanner/26,0,1);
    const cy = V_HEIGHT*0.24;
    c.save();
    c.fillStyle=`rgba(4,6,10,${(.42*p).toFixed(3)})`; c.fillRect(0,0,V_WIDTH,V_HEIGHT);
    if(fim.venceu && window.PvpVfxArena && typeof PvpVfxArena.desenharVitoriaBurst==='function'){
        PvpVfxArena.desenharVitoriaBurst(c,V_WIDTH/2,cy,tBanner,true);
    }
    if(window.PvpEmotes && fim.emoteDisparado){
        PvpEmotes.desenharOverlay(c, V_WIDTH, V_HEIGHT, fim.finisherAtacante);
    }
    c.textAlign='center'; c.lineJoin='round';
    const esc=1+(1-p)*(1-p)*.95;
    c.translate(V_WIDTH/2,cy); c.scale(esc,esc); c.globalAlpha=p;
    c.font="900 126px 'Segoe UI',Impact,sans-serif";
    c.lineWidth=18; c.strokeStyle='rgba(0,0,0,.9)';
    const txt=fim.venceu?"VITÓRIA!":"DERROTA";
    c.strokeText(txt,0,0);
    const g=c.createLinearGradient(0,-85,0,36);
    if(fim.venceu){ g.addColorStop(0,'#ffffff'); g.addColorStop(.42,'#fff0a0'); g.addColorStop(.75,'#ffbf2e'); g.addColorStop(1,'#c67a0e'); }
    else{ g.addColorStop(0,'#ffe1db'); g.addColorStop(.55,'#ff6b5e'); g.addColorStop(1,'#7d1a10'); }
    c.fillStyle=g; c.fillText(txt,0,0);
    if(fim.venceu&&fim.moedas>0){
        c.font="800 38px 'Segoe UI',sans-serif"; c.lineWidth=8; c.strokeStyle='rgba(0,0,0,.8)';
        const txtMoeda='+'+fim.moedas+' LâminaCoins';
        c.strokeText(txtMoeda,0,108); c.fillStyle='#ffd45c'; c.fillText(txtMoeda,0,108);
    }
    const seg=Math.max(1,Math.ceil((fim.expiraEm-Date.now())/1000));
    const subFim=fim.podePular
        ? ((usarToque()?"Toque em Pular ou aguarde ":"Clique em Pular ou aguarde ")+seg+"s")
        : ("Voltando ao menu em "+seg+"s...");
    c.font="600 28px 'Segoe UI',sans-serif"; c.lineWidth=6; c.strokeStyle='rgba(0,0,0,.75)';
    c.strokeText(subFim,0,60);
    c.fillStyle='rgba(235,244,255,.92)';
    c.fillText(subFim,0,60);
    c.restore();
}
function voltarDoFim(){
    if(gameMode==='online'&&socket&&socket.readyState===WebSocket.OPEN){
        try{ socket.send(JSON.stringify({tipo:'revanche_sair'})); }catch(_e){}
    }
    limparTimersFim(); fecharPainelPosPartida(); encerrarConexao(); fim=null; particulas=[]; flutuantes=[];
    if(window.PvpEmotes) PvpEmotes.limpar();
    if(window.PvpEfeitos) PvpEfeitos.limpar();
    if(window.PvpVfxArena) PvpVfxArena.limpar();
    if(window.PvpBloodSystem) PvpBloodSystem.limpar();
    sincronizarIntensidadeSangue();
    if(window.PvpCamera) PvpCamera.resetar();
    showScreen('screen-main');
    if(pendenteModalTutorialCompleto){
        pendenteModalTutorialCompleto=false;
        if($('modal-tutorial-completo')) $('modal-tutorial-completo').classList.remove('hidden');
        if(typeof toast==='function') toast('🏆 Tutorial Completo! Modo PvP Online liberado!');
    }
}

/* ==================================================================
   PÓS-PROCESSAMENTO
   ================================================================== */
function posProcessar(c){
    c.save();
    c.globalCompositeOperation='multiply'; c.globalAlpha=.32;
    c.fillStyle=`rgb(${(CL.ambiente[0]*255)|0},${(CL.ambiente[1]*255)|0},${(CL.ambiente[2]*255)|0})`;
    c.fillRect(0,0,V_WIDTH,V_HEIGHT);
    c.globalCompositeOperation='source-over'; c.globalAlpha=1;
    c.fillStyle=CL.tinta; c.fillRect(0,0,V_WIDTH,V_HEIGHT);
    c.restore();

    if(flash>0){
        c.fillStyle=`rgba(226,238,255,${(flash*.55).toFixed(3)})`; c.fillRect(0,0,V_WIDTH,V_HEIGHT);
    }

    if(C.video.vinheta){
        if(!gradVinheta){
            gradVinheta=c.createRadialGradient(V_WIDTH/2,V_HEIGHT*.48,V_HEIGHT*.34,V_WIDTH/2,V_HEIGHT*.5,V_WIDTH*.72);
            gradVinheta.addColorStop(0,'rgba(0,0,0,0)');
            gradVinheta.addColorStop(.72,'rgba(0,0,0,.28)');
            gradVinheta.addColorStop(1,'rgba(0,0,0,.62)');
        }
        c.fillStyle=gradVinheta; c.fillRect(0,0,V_WIDTH,V_HEIGHT);
    }

    if(C.video.grao){
        c.save(); c.globalCompositeOperation='overlay'; c.globalAlpha=.05;
        const ox=-rnd(0,255), oy=-rnd(0,255);
        for(let x=ox;x<V_WIDTH;x+=256) for(let y=oy;y<V_HEIGHT;y+=256) c.drawImage(cGrao,x,y);
        c.restore();
    }

    if(C.video.bloom){
        const bw=cBloom.width, bh=cBloom.height;
        xBloom.setTransform(1,0,0,1,0,0); xBloom.clearRect(0,0,bw,bh);
        xBloom.filter='blur(5px) brightness(.62) contrast(2.6) saturate(1.2)';
        xBloom.drawImage(buf,0,0,bw,bh);
        xBloom.filter='none';
        c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=.62;
        c.drawImage(cBloom,0,0,V_WIDTH,V_HEIGHT); c.restore();
    }
}

/* ==================================================================
   FÍSICA E PASSO FIXO (60 por segundo em qualquer aparelho)
   ================================================================== */
function fisica(){
    if(jogador.cooldownAtaque>0){ jogador.cooldownAtaque--; if(jogador.cooldownAtaque===0) jogador.atacando=false; }
    if(jogador.cooldownAtaqueForte>0) jogador.cooldownAtaqueForte--;
    if(jogador.cooldownDash>0) jogador.cooldownDash--;
    if(oponente.cooldownAtaqueForte>0) oponente.cooldownAtaqueForte--;
    if(window.PvpReliquias){
        PvpReliquias.atualizarCombateTick(jogador.relicState);
        PvpReliquias.atualizarCombateTick(oponente.relicState);
    }

    // Mapeia teclas + cliques/toques pendentes em flags abstratas determinísticas no início do tick de 60 Hz
    const acoes=(typeof coletorAcoes!=='undefined'&&coletorAcoes)?coletorAcoes.resolverTick(C.teclas):null;
    const emGetUp = !!((jogador.rigState&&jogador.rigState.getupAtivo)||(oponente.rigState&&oponente.rigState.getupAtivo));
    if(acoes){
        inputs.left=emGetUp?false:acoes.left;
        inputs.right=emGetUp?false:acoes.right;
        inputs.jump=emGetUp?false:acoes.jump;

        if(!emGetUp){
            if(acoes.swap){ swapSlot(); jogador.bloqueandoPorTecla=false; }
            if(acoes.blockJustPressed){
                jogador.slotAntesBloqueio=jogador.slotAtivo;
                jogador.bloqueandoPorTecla=true;
                if(jogador.slotAtivo!==2){
                    jogador.slotAtivo=2;
                    if(jogador.relicState) jogador.relicState.parryJanelaTicks=14;
                    atualizarHUD();
                } else if(jogador.relicState){
                    jogador.relicState.parryJanelaTicks=14;
                }
            } else if(jogador.bloqueandoPorTecla && !acoes.blockHeld){
                jogador.bloqueandoPorTecla=false;
                const voltarSlot=jogador.slotAntesBloqueio||1;
                if(jogador.slotAtivo!==voltarSlot){
                    jogador.slotAtivo=voltarSlot;
                    atualizarHUD();
                }
            }
            if(acoes.dash) executarDash(jogador, (acoes.left?-1:(acoes.right?1:0)));
            if(acoes.attackHeavy) executarAtaque(jogador,{tipo:'forte'});
            if(acoes.attackBasic) executarAtaque(jogador,{tipo:'basico'});
            for(let rIdx=0;rIdx<5;rIdx++){
                if(acoes.relics[rIdx]) ativarReliquiaSlot(rIdx);
            }
        }
    }

    // Efeito da aura Orbe de Éter em ambos os lados
    if(window.PvpReliquias&&jogador.relicState&&oponente.relicState){
        const jCx=jogador.x+jogador.width*0.5, jCy=jogador.y+jogador.height*0.5;
        const oCx=oponente.x+oponente.width*0.5, oCy=oponente.y+oponente.height*0.5;
        const distRel=Math.hypot(oCx-jCx, oCy-jCy);
        const raioOrbe=PvpReliquias.CATALOGO.orbe_eter.raioPx;
        if(jogador.relicState.ativos.orbe_eter>0 && distRel<=raioOrbe){
            oponente.relicState.desaceleradoTicks=4;
        }
        if(oponente.relicState.ativos.orbe_eter>0 && distRel<=raioOrbe){
            jogador.relicState.desaceleradoTicks=4;
        }
    }

    let velMult=1;
    if(jogador.relicState){
        if(jogador.relicState.ativos.nucleo_sobrecarga>0) velMult*=1.38;
        if(jogador.relicState.desaceleradoTicks>0) velMult*=0.56;
    }

    const prevVx=jogador.vx;
    if(jogador.dashTicks>0){
        jogador.vx=jogador.dashDir*VEL_ANDAR*2.25*velMult;
        jogador.direcao=jogador.dashDir;
        jogador.dashTicks--;
    } else if(inputs.left){ jogador.vx=-VEL_ANDAR*velMult; jogador.direcao=-1; }
    else if(inputs.right){ jogador.vx=VEL_ANDAR*velMult; jogador.direcao=1; }
    else jogador.vx=0;

    if(jogador.vx!==0 && Math.sign(jogador.vx)!==Math.sign(prevVx) && tempo-ultimoDashFx>=12){
        ultimoDashFx=tempo;
        poeira(jogador.x+jogador.width/2,Y_CHAO+4,3,.75);
    }

    if(inputs.jump&&jogador.noChao){ jogador.vy=FORCA_PULO; jogador.noChao=false; somPulo();
        poeira(jogador.x+jogador.width/2,Y_CHAO+4,4,.9);
        if(jogador.rigState){
            jogador.rigState.takeoffTicks=2;
        }
    }

    // Física com espaçamento real: integra lunge e knockback sem jamais anular gravidade ou vy do atacante
    jogador.vy+=GRAVIDADE;
    jogador.x+=jogador.vx+(jogador.kbVx||0)+(jogador.lungeVx||0);
    jogador.y+=jogador.vy;
    jogador.kbVx=(jogador.kbVx||0)*0.82; if(Math.abs(jogador.kbVx)<0.2) jogador.kbVx=0;
    jogador.lungeVx=(jogador.lungeVx||0)*0.76; if(Math.abs(jogador.lungeVx)<0.2) jogador.lungeVx=0;

    if(gameMode==="bot"){
        if(emGetUp){
            oponente.vx=0;
            oponente.vy+=GRAVIDADE; oponente.y+=oponente.vy;
        } else {
            processarBotIA();
            oponente.vy+=GRAVIDADE;
            oponente.x+=oponente.vx+(oponente.kbVx||0)+(oponente.lungeVx||0);
            oponente.y+=oponente.vy;
            oponente.kbVx=(oponente.kbVx||0)*0.82; if(Math.abs(oponente.kbVx)<0.2) oponente.kbVx=0;
            oponente.lungeVx=(oponente.lungeVx||0)*0.76; if(Math.abs(oponente.lungeVx)<0.2) oponente.lungeVx=0;
        }
    } else if(socket&&socket.readyState===WebSocket.OPEN){
        acumRede++;
        if(acumRede>=Math.max(1,Math.round(60/C.rede.taxa))){
            acumRede=0;
            const rs=jogador.relicState;
            socket.send(JSON.stringify({tipo:"sync",x:jogador.x,y:jogador.y,atacando:jogador.atacando,
                direcao:jogador.direcao,slotAtivo:jogador.slotAtivo,seuHp:oponente.hp,
                reliquias:rs?{
                    orbe:rs.ativos.orbe_eter>0?1:0,
                    sigilo:rs.ativos.sigilo_ferro>0?1:0,
                    sobrecarga:rs.ativos.nucleo_sobrecarga>0?1:0,
                    abs:Math.round(rs.escudoAbsorcao||0),
                    ref:rs.sigiloReforcado?1:0
                }:undefined}));
        }
        if(C.rede.interpolar){
            oponente.x=lerp(oponente.x,oponente.alvoX,.3);
            oponente.y=lerp(oponente.y,oponente.alvoY,.3);
        }
    }

    // Janelas de ataque ativas (antecipação -> golpe ativo -> recuperação)
    atualizarAtaquesAtivos(jogador);
    if(gameMode==="bot") atualizarAtaquesAtivos(oponente);

    // Separação de corpos (pushbox mínimo para ninguém ficar colado no mesmo X)
    aplicarSeparacaoCorpos();

    // Teto da arena (regra anti-voo: ninguém sai por cima) + colisão com o chão
    if(jogador.y<TETO_ARENA_Y){ jogador.y=TETO_ARENA_Y; if(jogador.vy<0) jogador.vy=0; }
    if(oponente.y<TETO_ARENA_Y){ oponente.y=TETO_ARENA_Y; if(oponente.vy<0) oponente.vy=0; }
    if(jogador.y+jogador.height>=Y_CHAO){ jogador.y=Y_CHAO-jogador.height; jogador.vy=0; jogador.noChao=true; }
    if(gameMode==="bot" && oponente.y+oponente.height>=Y_CHAO){
        oponente.y=Y_CHAO-oponente.height; oponente.vy=0; oponente.noChao=true; }

    if(jogador.x<LARG_BARREIRA) jogador.x=LARG_BARREIRA;
    if(jogador.x+jogador.width>V_WIDTH-LARG_BARREIRA) jogador.x=V_WIDTH-LARG_BARREIRA-jogador.width;
    if(oponente.x<LARG_BARREIRA) oponente.x=LARG_BARREIRA;
    if(oponente.x+oponente.width>V_WIDTH-LARG_BARREIRA) oponente.x=V_WIDTH-LARG_BARREIRA-oponente.width;
}

function passoJogo(){
    tempo++;
    ventoFase+=.012;
    if(shake>0){ shake*=.86; if(shake<.4) shake=0; }
    if(flash>0){ flash-=.11; if(flash<0) flash=0; }
    if(raioVida>0) raioVida--;
    if(emPartida&&tempo%8===0) [jogador,oponente].forEach(e=>{
        if(e.hp>0&&e.hp<=55&&sanguePermitido()){
            const pct = obterQuantidadeSanguePct();
            if(pct===0 && tempo%24!==0) return;
            if(window.PvpBloodSystem && typeof PvpBloodSystem.emitirGota==='function'){
                PvpBloodSystem.emitirGota(e.x+e.width/2+rnd(-14,14), e.y+e.height*.52, rnd(-1.4,1.4), rnd(-1.2,1.2), rnd(2.2,4.0), Y_CHAO, true);
                if(pct>=50){
                    PvpBloodSystem.emitirGota(e.x+e.width/2+rnd(-14,14), e.y+e.height*.58, rnd(-1.2,1.2), rnd(-0.6,1.4), rnd(1.8,3.4), Y_CHAO, true);
                }
            } else {
                sangrar(e.x+e.width/2,e.y+e.height*.55,1,0,.25);
            }
        }
    });
    if(emPartida&&tempo%9===0) [jogador,oponente].forEach(e=>{ if(e.hp>0&&e.feridas) for(const f of e.feridas) if(f.t<500&&Math.random()<.1) gotejar(e,f); });
    if(CL.raios && C.video.chuva && Math.random()<.0035) dispararRaio();

    moverNuvens(); moverChuva(); moverPocas(); moverAmbientes(); atualizarParticulas(); passoRagdoll(); passoJorros();
    if(window.PvpBloodSystem) PvpBloodSystem.atualizar(Y_CHAO, sanguePermitido());
    if(window.PvpVfxArena) PvpVfxArena.atualizar(1);

    if(modoReplay){
        if(typeof atualizarReplayPlaybackTick==='function') atualizarReplayPlaybackTick();
        atualizarAnim(jogador); atualizarAnim(oponente);
    } else if(emPartida && !pausado){
        if(!fim){
            metricasPartida.ticksAtivos++;
            if(inputs.left||inputs.right||inputs.jump||jogador.atacando||jogador.bloqueandoPorTecla||jogador.slotAtivo===2||(jogador.cooldownAtaque>0)){
                metricasPartida.ticksComAcaoJogador++;
            }
        }
        fisica();
        if(!fim&&window.PvpReplays&&PvpReplays.estaGravando()){
            PvpReplays.capturarTick(metricasPartida.ticksAtivos,jogador,oponente);
        }
        if(gameMode!=="bot" && oponente.cooldownAtaque>0){
            oponente.cooldownAtaque--;
            if(oponente.cooldownAtaque===0) oponente.atacando=false;
        }
        atualizarAnim(jogador); atualizarAnim(oponente);
        if(typeof atualizarHudReliquias==='function') atualizarHudReliquias(false);
        if(introT<90) introT++;
        if(jogador.hp<=0||oponente.hp<=0) encerrarPartida(oponente.hp<=0);
    } else if(fim){
        fim.t=(fim.t||0)+1;
        atualizarFinisherLetal();
        if(!fim.finisherAtivo && !fim.emoteDisparado && fim.t>=18){
            dispararEmoteVitoriaSePronto();
        }
        if(window.PvpEmotes) PvpEmotes.atualizar(1);
        atualizarAnim(jogador); atualizarAnim(oponente);
    }
    if(window.PvpCamera){
        PvpCamera.atualizar(jogador, oponente, {
            ativo: !!(emPartida || fim || modoReplay),
            pausado: modoReplay ? replayPausado : pausado
        });
    }
    if(fim){ fim.t++; }
}

/* ==================================================================
   DESENHO DO QUADRO
   ================================================================== */
function desenharIntro(c){
    if(introT>=90||!emPartida) return;
    const p=introT/90, a=introT<20?introT/20:(1-(p-.22)/.78);
    if(a<=0) return;
    c.save(); c.globalAlpha=clamp(a,0,1); c.textAlign='center';
    c.font="700 46px 'Segoe UI',sans-serif";
    c.lineWidth=9; c.strokeStyle='rgba(0,0,0,.7)';
    c.strokeText(CL.nome,V_WIDTH/2,V_HEIGHT*.2);
    c.fillStyle='rgba(246,227,176,.95)'; c.fillText(CL.nome,V_WIDTH/2,V_HEIGHT*.2);
    c.restore();
}

function render(){
    const c=bctx;
    c.setTransform(ESC,0,0,ESC,0,0);
    c.clearRect(0,0,V_WIDTH,V_HEIGHT);

    const cam=window.PvpCamera?PvpCamera.obterTransformacao():null;
    c.save();
    if(cam&&(cam.zoom!==1||cam.tx!==0||cam.ty!==0)){
        c.translate(cam.tx,cam.ty);
        c.scale(cam.zoom,cam.zoom);
    }

    c.drawImage(cSky,0,0,V_WIDTH,V_HEIGHT);
    desenharRaiosDeLuz(c);
    desenharNuvens(c);
    c.drawImage(cMont,0,0,V_WIDTH,V_HEIGHT);
    desenharNevoa(c);

    const sh=Math.sin(ventoFase)*.02*CL.vento+Math.sin(ventoFase*2.7)*.008*CL.vento;

    c.save(); c.transform(1,0,sh*.55,1,-sh*.55*Y_CHAO,0); c.drawImage(cArv,0,0,V_WIDTH,V_HEIGHT); c.restore();
    c.drawImage(cChao,0,0,V_WIDTH,V_HEIGHT);
    if(CL.chuva>0&&C.video.chuva) desenharPocas(c);
    c.save(); c.transform(1,0,sh,1,-sh*Y_CHAO,0); c.drawImage(cGram,0,0,V_WIDTH,V_HEIGHT); c.restore();

    desenharAmbientes(c);

    if(emPartida||fim||modoReplay){
        desenharManchas(c);
        if(window.PvpBloodSystem) PvpBloodSystem.desenharManchas(c, sanguePermitido());
        if(window.PvpReliquias){
            PvpReliquias.desenharAuraArena(c, jogador, jogador.relicState, tempo);
            PvpReliquias.desenharAuraArena(c, oponente, oponente.relicState, tempo);
        }
        if(window.PvpVfxArena && typeof PvpVfxArena.desenharFundoMundo==='function') PvpVfxArena.desenharFundoMundo(c);
        renderPersonagem(jogador); renderPersonagem(oponente);
        const ordem = jogador.y<=oponente.y ? [jogador,oponente] : [oponente,jogador];
        ordem.forEach(e=>blitPersonagem(c,e));
        desenharRagdoll(c);
    }

    desenharParticulas(c);
    if(window.PvpBloodSystem) PvpBloodSystem.desenharParticulas(c, sanguePermitido());
    if(window.PvpVfxArena) PvpVfxArena.desenharMundo(c);
    if(CL.chuva>0) desenharChuva(c);
    desenharRaio(c);

    c.save(); c.transform(1,0,sh*1.8,1,-sh*1.8*V_HEIGHT,0);
    c.globalAlpha=.92; c.drawImage(cFore,0,0,V_WIDTH,V_HEIGHT); c.restore();

    c.restore();

    if(window.PvpEfeitos&&typeof PvpEfeitos.sincronizarCamera==='function'&&cam){
        PvpEfeitos.sincronizarCamera(cam.tx,cam.ty,cam.zoom);
    }

    desenharIntro(c);
    desenharFim(c);
    posProcessar(c);

    /* imagem final centralizada com limites estritos da arena */
    const fit=Math.min(canvas.width/V_WIDTH, canvas.height/V_HEIGHT);
    const w=V_WIDTH*fit, h=V_HEIGHT*fit;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#05070a'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(buf,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
}

function renderPreviews(){
    if(telaAtual!=='screen-loja'||abaLoja!=='personagem') return;
    previews.forEach(e=>{
        if(!e.cx) return;
        e.espada=jogador.espada; e.escudo=jogador.escudo;
        e.fase+=.03; e.mov=0;
        e.espera--;
        if(e.espera<=0){ e.espera=rnd(110,260); e.atacando=true; e.cooldownAtaque=22; e.animAtaque=ANIM_ATAQUE_DUR; e.trail=[]; }
        if(e.animAtaque>0) e.animAtaque--;
        if(e.cooldownAtaque>0){ e.cooldownAtaque--; if(e.cooldownAtaque===0) e.atacando=false; }
        e.x=0; e.y=0; e.prevX=0; e.velVis=0; e.squash=1;
        if(window.FighterRigV2) FighterRigV2.atualizar(e, { tempo, vel:0, dx:0, dy:0, animAtaqueDur:ANIM_ATAQUE_DUR });
        renderPersonagem(e);
        e.cx.setTransform(1,0,0,1,0,0);
        e.cx.clearRect(0,0,380,320);
        e.cx.drawImage(e.spr,10,-30,380,340);
    });
}

/* ==================================================================
   LOOP PRINCIPAL
   ================================================================== */
let ultimoT=0, ultimoDesenho=0, acumulador=0, custoMs=8, ajusteT=0;
let quadros=0, marcaFps=0, fpsAtual=60, nivelAuto='alta';

function autoQualidade(){
    if(C.video.preset!=='auto') return;
    const alvo = C.video.fps>0 ? 1000/C.video.fps : 1000/60;
    ajusteT++;
    if(ajusteT<180) return;
    const ordem=['baixa','media','alta','ultra'];
    const i=ordem.indexOf(nivelAuto);
    if(custoMs>alvo*.92 && i>0){ nivelAuto=ordem[i-1]; ajusteT=0; aplicarPreset(nivelAuto); }
    else if(custoMs<alvo*.42 && i<ordem.length-1){ nivelAuto=ordem[i+1]; ajusteT=0; aplicarPreset(nivelAuto); }
}

function loopPrincipal(t){
    rafId=requestAnimationFrame(loopPrincipal);
    if(!ultimoT) ultimoT=t;
    let dt=t-ultimoT; ultimoT=t;
    if(dt>250) dt=250;
    if(window.PvpEfeitos && (gameMode!=='online'||!!fim)) dt*=PvpEfeitos.obterFatorTempo();

    acumulador+=dt;
    let passos=0;
    while(acumulador>=PASSO && passos<6){ passoJogo(); acumulador-=PASSO; passos++; }
    if(acumulador>PASSO*6) acumulador=0;

    const limite = C.video.fps>0 ? 1000/C.video.fps-1.2 : 0;
    if(limite && t-ultimoDesenho<limite) return;
    ultimoDesenho=t;

    const t0=performance.now();
    render();
    renderPreviews();
    custoMs=lerp(custoMs,performance.now()-t0,.08);
    autoQualidade();

    quadros++;
    if(t-marcaFps>=500){
        fpsAtual=Math.round(quadros*1000/(t-marcaFps));
        quadros=0; marcaFps=t;
        if(C.video.mostrarFps) $('fps').textContent=fpsAtual+' fps · '+Math.round(custoMs)+' ms';
    }
}

/* ==================================================================
   CONTROLES DE TOQUE
   ================================================================== */
const bLeft=$('btn-left'), bRight=$('btn-right'), bJump=$('btn-jump'),
      bSwap=$('btn-swap'), bAtk=$('btn-atacar');
const botoesToque=[bLeft,bRight,bJump,bSwap,bAtk];
const CHAVE_BOTAO={ 'btn-left':'left','btn-right':'right','btn-jump':'jump','btn-swap':'swap','btn-atacar':'atacar' };

function obterTamanhoBotaoEfetivo(){
    const ch=container.clientHeight||window.innerHeight||620;
    const cw=container.clientWidth||window.innerWidth||1000;
    const fator=clamp(Math.min(ch/620, cw/980), 0.52, 1.05);
    return Math.round(clamp(C.toque.tamanho*fator, 54, 156));
}

function aplicarEstiloBotoes(){
    const baseTam=obterTamanhoBotaoEfetivo();
    botoesToque.forEach(b=>{
        const ehAtaque=b.id==='btn-atacar';
        const ehPulo=b.id==='btn-jump';
        const ehTroca=b.id==='btn-swap';
        const tamNum=ehAtaque?Math.round(baseTam*1.12):(ehTroca?Math.round(baseTam*0.88):baseTam);
        const tam=tamNum+'px';
        b.style.width=tam; b.style.height=tam;
        b.style.opacity=modoEdicao?1:C.toque.opacidade;
        b.style.fontSize=Math.round(tamNum*.3)+'px';
        b.classList.toggle('mobile-btn-acao',ehAtaque);
        b.classList.toggle('mobile-btn-pulo',ehPulo);
        b.classList.toggle('mobile-btn-troca',ehTroca);
        const p=C.toque.pos[CHAVE_BOTAO[b.id]]||{};
        b.style.left  = p.left   || 'auto';
        b.style.right = p.right  || 'auto';
        b.style.top   = p.top    || 'auto';
        b.style.bottom= p.bottom || 'auto';
    });
    bAtk.classList.toggle('hidden',!C.toque.botaoAtaque);
}
function restaurarPosicoes(){
    C.toque.pos=JSON.parse(JSON.stringify(CFG_PADRAO.toque.pos));
    aplicarEstiloBotoes(); salvar(); toast('Posições restauradas.');
}

let dpadPointerId=null;
function atualizarDpadPorPonto(clientX,clientY){
    const rL=bLeft.getBoundingClientRect(), rR=bRight.getBoundingClientRect();
    const girado=container.dataset.girado==='1';
    const cL=girado?(rL.top+rL.height/2):(rL.left+rL.width/2);
    const cR=girado?(rR.top+rR.height/2):(rR.left+rR.width/2);
    const meio=(cL+cR)/2;
    const coord=girado?clientY:clientX;
    const irEsq=cL<=cR ? coord<meio : coord>meio;
    inputs.left=irEsq; inputs.right=!irEsq;
    if(coletorAcoes){ coletorAcoes.definirToque('left',irEsq); coletorAcoes.definirToque('right',!irEsq); }
    bLeft.classList.toggle('press',irEsq);
    bRight.classList.toggle('press',!irEsq);
}
function encerrarDpad(){
    dpadPointerId=null;
    inputs.left=false; inputs.right=false;
    if(coletorAcoes){ coletorAcoes.definirToque('left',false); coletorAcoes.definirToque('right',false); }
    bLeft.classList.remove('press');
    bRight.classList.remove('press');
}
function ligarDpad(el,direcao){
    el.addEventListener('pointerdown',e=>{
        e.preventDefault();
        if(e.pointerType==='touch') trocarEntrada('toque');
        if(modoEdicao){ arrastando=el; try{el.setPointerCapture(e.pointerId);}catch(err){} return; }
        dpadPointerId=e.pointerId;
        initAudio();
        try{ el.setPointerCapture(e.pointerId); }catch(err){}
        if(direcao==='left'){ inputs.left=true; inputs.right=false; if(coletorAcoes){ coletorAcoes.definirToque('left',true); coletorAcoes.definirToque('right',false); } bLeft.classList.add('press'); bRight.classList.remove('press'); }
        else                { inputs.right=true; inputs.left=false; if(coletorAcoes){ coletorAcoes.definirToque('right',true); coletorAcoes.definirToque('left',false); } bRight.classList.add('press'); bLeft.classList.remove('press'); }
    });
    const moverDpad=e=>{
        if(modoEdicao||dpadPointerId===null||e.pointerId!==dpadPointerId) return;
        e.preventDefault();
        atualizarDpadPorPonto(e.clientX,e.clientY);
    };
    const soltarDpad=e=>{
        if(modoEdicao){ arrastando=null; return; }
        if(dpadPointerId===null||e.pointerId===dpadPointerId) encerrarDpad();
    };
    el.addEventListener('pointermove',moverDpad);
    el.addEventListener('pointerup',soltarDpad);
    el.addEventListener('pointercancel',soltarDpad);
    el.addEventListener('lostpointercapture',soltarDpad);
}

function ligarBotao(el,aoPressionar,aoSoltar){
    el.addEventListener('pointerdown',e=>{
        e.preventDefault();
        if(e.pointerType==='touch') trocarEntrada('toque');
        if(modoEdicao){ arrastando=el; el.setPointerCapture(e.pointerId); return; }
        try{ el.setPointerCapture(e.pointerId); }catch(err){}
        el.classList.add('press');
        initAudio();
        if(aoPressionar) aoPressionar();
    });
    const soltar=e=>{
        if(modoEdicao){ arrastando=null; return; }
        el.classList.remove('press');
        if(aoSoltar) aoSoltar();
    };
    el.addEventListener('pointerup',soltar);
    el.addEventListener('pointercancel',soltar);
    el.addEventListener('lostpointercapture',soltar);
}
ligarDpad(bLeft,'left');
ligarDpad(bRight,'right');
ligarBotao(bJump ,()=>{ inputs.jump=true; if(coletorAcoes) coletorAcoes.definirToque('jump',true); },()=>{ inputs.jump=false; if(coletorAcoes) coletorAcoes.definirToque('jump',false); });
ligarBotao(bSwap ,()=>{ if(emPartida&&!pausado){ if(coletorAcoes) coletorAcoes.enfileirarAcao('swap'); else swapSlot(); } });
ligarBotao(bAtk  ,()=>{ if(emPartida&&!pausado){ if(coletorAcoes) coletorAcoes.enfileirarAcao('attackBasic'); else executarAtaque(jogador); } });

for(let _rHud=0;_rHud<5;_rHud++){
    const _btnRelic=$('relic-hud-'+_rHud);
    if(_btnRelic){
        _btnRelic.addEventListener('pointerdown',e=>{
            e.preventDefault();
            e.stopPropagation();
            if(e.pointerType==='touch') trocarEntrada('toque');
            initAudio();
            if(emPartida&&!pausado&&!fim&&!modoReplay){
                if(coletorAcoes) coletorAcoes.enfileirarAcao('relic', _rHud);
                else ativarReliquiaSlot(_rHud);
            }
        });
    }
}

if($('p1-s1')) $('p1-s1').addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(emPartida&&!pausado&&jogador.slotAtivo!==1){ initAudio(); swapSlot(); }
});
if($('p1-s2')) $('p1-s2').addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(emPartida&&!pausado&&jogador.slotAtivo!==2){ initAudio(); swapSlot(); }
});
if($('btn-tela-cheia')) $('btn-tela-cheia').addEventListener('click',async()=>{
    initAudio(); somClique();
    try{
        if(!estaEmTelaCheia()){
            if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
            else if(document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen();
            if(telaAtual==='game'&&screen.orientation&&screen.orientation.lock){
                screen.orientation.lock('landscape').catch(()=>{});
            }
        } else {
            if(document.exitFullscreen) await document.exitFullscreen();
            else if(document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
    }catch(err){}
    setTimeout(aplicarLayout,80);
});

/* arrastar botões no modo de edição */
let arrastando=null;
botoesToque.forEach(el=>{
    el.addEventListener('pointermove',e=>{
        if(!modoEdicao||arrastando!==el) return;
        e.preventDefault();
        const rect=container.getBoundingClientRect();
        const girado=container.dataset.girado==='1';
        let x,y;
        if(girado){ x=e.clientY-rect.top; y=rect.right-e.clientX; }
        else      { x=e.clientX-rect.left; y=e.clientY-rect.top; }
        const larg=girado?rect.height:rect.width, alt=girado?rect.width:rect.height;
        x-=el.offsetWidth/2; y-=el.offsetHeight/2;
        const pctX=clamp(x/larg*100,0,Math.max(0,(larg-el.offsetWidth)/larg*100));
        const pctY=clamp(y/alt*100 ,0,Math.max(0,(alt-el.offsetHeight)/alt*100));
        el.style.left=pctX+'%'; el.style.top=pctY+'%'; el.style.right='auto'; el.style.bottom='auto';
        C.toque.pos[CHAVE_BOTAO[el.id]]={left:pctX+'%',top:pctY+'%'};
    });
});
function entrarEdicao(){
    modoEdicao=true; arrastando=null;
    inputs.left=inputs.right=inputs.jump=false;
    $('screen-config').classList.add('hidden');
    aplicarLayout();
    $('mobile-controls').classList.remove('hidden');
    $('btn-edit-done').classList.remove('hidden');
    bAtk.classList.toggle('hidden',!C.toque.botaoAtaque);
    botoesToque.forEach(b=>{ b.classList.add('editando'); b.style.opacity=1; });
    toast('Arraste cada botão para onde quiser.');
}
$('btn-edit-done').addEventListener('click',()=>{
    modoEdicao=false; arrastando=null;
    $('btn-edit-done').classList.add('hidden');
    $('mobile-controls').classList.add('hidden');
    botoesToque.forEach(b=>b.classList.remove('editando'));
    salvar(); aplicarLayout(); aplicarEstiloBotoes();
    showScreen('screen-config');
    toast('Layout salvo.');
});

/* ==================================================================
   TECLADO E MOUSE
   ================================================================== */
let ligandoTecla=null;
let conflitoCaptura=null;
const NOMES_TECLA={Space:'ESPAÇO',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
    ShiftLeft:'SHIFT ESQ',ShiftRight:'SHIFT DIR',ControlLeft:'CTRL ESQ',ControlRight:'CTRL DIR',
    Enter:'ENTER',Tab:'TAB',AltLeft:'ALT ESQ',AltRight:'ALT DIR'};
function nomeTecla(code){
    if(!code) return '—';
    if(typeof code==='object'){
        if(code.p&&code.s) return nomeTecla(code.p)+' / '+nomeTecla(code.s);
        if(code.p||code.s) return nomeTecla(code.p||code.s);
        return '—';
    }
    if(NOMES_TECLA[code]) return NOMES_TECLA[code];
    return String(code).replace('Key','').replace('Digit','').replace('Numpad','NUM ').toUpperCase();
}

function teclaConfigurada(acao, code){
    if(!code||!acao) return false;
    if(window.PvpControles&&typeof PvpControles.teclaCorresponde==='function'){
        return PvpControles.teclaCorresponde(C.teclas, acao, code);
    }
    const entrada=C.teclas&&C.teclas[acao];
    return typeof entrada==='string'?entrada===code:(!!entrada&&(entrada.p===code||entrada.s===code));
}

function mostrarConflitoControle(conflito){
    const modal=$('cfg-conflito-modal');
    if(!modal||!conflito) return;
    $('cfg-conflito-texto').textContent=`"${conflito.rotuloAcao}" quer usar "${PvpControles.nomeTecla(conflito.code)}", já usada por "${conflito.rotuloConflito}".`;
    $('cfg-conflito-aviso').classList.add('hidden');
    modal.classList.remove('hidden');
}

function resolverConflitoControle(modo){
    if(!conflitoCaptura||!window.PvpControles) return;
    const resultado=PvpControles.resolverConflito(C.teclas,conflitoCaptura,modo);
    if(!resultado.ok){
        if(resultado.motivo==='essencial_sem_tecla'){
            const aviso=$('cfg-conflito-aviso');
            if(aviso){ aviso.textContent=resultado.mensagem; aviso.classList.remove('hidden'); }
        }else{
            toast(resultado.mensagem||'Não foi possível resolver o conflito.');
        }
        return;
    }
    C.teclas=PvpControles.normalizarMapa(resultado.mapa);
    conflitoCaptura=null;
    if($('cfg-conflito-modal')) $('cfg-conflito-modal').classList.add('hidden');
    salvar();
    sincronizarUI();
    atualizarAjuda();
    if(typeof atualizarHudReliquias==='function') atualizarHudReliquias(true);
    toast(modo==='trocar'?'Teclas trocadas.':'Tecla substituída.');
}

function restaurarControlesPadrao(){
    if(!window.PvpControles) return;
    ligandoTecla=null;
    conflitoCaptura=null;
    C.teclas=PvpControles.padraoMapa();
    salvar();
    sincronizarUI();
    atualizarAjuda();
    if(typeof atualizarHudReliquias==='function') atualizarHudReliquias(true);
    toast('Controles restaurados para os padrões.');
}

if($('btn-conflito-trocar')) $('btn-conflito-trocar').addEventListener('click',()=>resolverConflitoControle('trocar'));
if($('btn-conflito-substituir')) $('btn-conflito-substituir').addEventListener('click',()=>resolverConflitoControle('substituir'));
if($('btn-conflito-cancelar')) $('btn-conflito-cancelar').addEventListener('click',()=>{
    conflitoCaptura=null;
    if($('cfg-conflito-modal')) $('cfg-conflito-modal').classList.add('hidden');
});

window.addEventListener('keydown',e=>{
    if(ligandoTecla){
        e.preventDefault();
        if(!ligandoTecla.acao||!ligandoTecla.slot){
            ligandoTecla=null;
            sincronizarUI();
            return;
        }
        if(window.PvpControles&&typeof PvpControles.processarCaptura==='function'){
            const resultado=PvpControles.processarCaptura(C.teclas,ligandoTecla.acao,ligandoTecla.slot,e.code);
            if(resultado.status==='cancelado'){
                ligandoTecla=null;
                sincronizarUI();
                return;
            }
            if(resultado.status==='conflito'){
                ligandoTecla=null;
                conflitoCaptura=resultado.conflito;
                mostrarConflitoControle(resultado.conflito);
                sincronizarUI();
                return;
            }
            if(resultado.status==='ok'){
                ligandoTecla=null;
                C.teclas=PvpControles.normalizarMapa(resultado.mapa);
                salvar();
                sincronizarUI();
                atualizarAjuda();
                return;
            }
            if(resultado.status==='bloqueado_essencial'){
                toast(resultado.mensagem||'Essa ação essencial não pode ficar sem tecla.');
                ligandoTecla=null;
                sincronizarUI();
                return;
            }
        }
        ligandoTecla=null;
        sincronizarUI();
        return;
    }
    if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA')){
        if(e.code==='Enter'&&telaAtual==='screen-name') $('btn-save-name').click();
        if(e.code==='Enter'&&telaAtual==='screen-client-input') $('btn-connect-now').click();
        return;
    }
    trocarEntrada('teclado');
    if(window.PvpDenuncia&&PvpDenuncia.estaAberto()){
        if(e.code==='Escape') PvpDenuncia.fechar();
        return;
    }
    if(fim) return;
    if(e.code==='Escape'){
        if($('painel-suporte-ia')&&!$('painel-suporte-ia').classList.contains('hidden')){
            if(iaAcaoEmExecucao){ toast('Aguarde a IA concluir ou clique em Cancelar dentro do chat.'); return; }
            if(typeof fecharSuporteIA==='function') fecharSuporteIA();
            return;
        }
        if($('painel-chat')&&!$('painel-chat').classList.contains('hidden')){ if(typeof fecharChat==='function') fecharChat(); return; }
        if(telaAtual==='screen-punicao') return;
        if(telaAtual==='screen-idade'&&idadeObrigatoria) return;
        if(telaAtual==='game') alternarPausa();
        else if(telaAtual==='screen-pause') retomar();
        else if(telaAtual!=='screen-main'&&telaAtual!=='screen-name'){ encerrarConexao(); showScreen('screen-main'); }
        return;
    }
    if(!emPartida||pausado) return;
    if(coletorAcoes){
        if(coletorAcoes.registrarKeyDown(e.code, C.teclas, !!e.repeat)){
            if(e.code==='Space'||String(e.code).startsWith('Arrow')) e.preventDefault();
        }
    } else {
        if(teclaConfigurada('left',e.code))  inputs.left=true;
        if(teclaConfigurada('right',e.code)) inputs.right=true;
        if(teclaConfigurada('jump',e.code)){ inputs.jump=true; e.preventDefault(); }
        if(teclaConfigurada('swap',e.code))  swapSlot();
        if(teclaConfigurada('atacar',e.code)){ executarAtaque(jogador); e.preventDefault(); }
    }
});
window.addEventListener('keyup',e=>{
    if(coletorAcoes) coletorAcoes.registrarKeyUp(e.code);
    if(teclaConfigurada('left',e.code))  inputs.left=false;
    if(teclaConfigurada('right',e.code)) inputs.right=false;
    if(teclaConfigurada('jump',e.code))  inputs.jump=false;
});
window.addEventListener('blur',()=>{
    if(coletorAcoes) coletorAcoes.limparEstado();
});

/* toque/clique na arena = ataque */
window.addEventListener('pointerdown',e=>{
    if(modoEdicao) return;
    if(e.pointerType==='touch') trocarEntrada('toque');
    const alvo=e.target;
    if(alvo&&alvo.closest&&(alvo.closest('.mobile-btn')||alvo.closest('button')||alvo.closest('.slot')||
       alvo.closest('.reliquias-hud')||alvo.tagName==='INPUT'||alvo.tagName==='SELECT')) return;
    if(telaAtual!=='game') return;
    initAudio();
    if(fim) return;
    if(!emPartida||pausado) return;
    if(e.pointerType==='touch'){ if(C.toque.toqueAtaca){ if(coletorAcoes) coletorAcoes.enfileirarAcao('attackBasic'); else executarAtaque(jogador); } }
    else if(C.mouseAtaque){ if(coletorAcoes) coletorAcoes.enfileirarAcao('attackBasic'); else executarAtaque(jogador); }
},{passive:true});

/* ==================================================================
   PAUSA
   ================================================================== */
function alternarPausa(){
    if(!emPartida||fim) return;
    if(gameMode==='bot'){ pausado=true; }
    else toast('Na partida online o tempo continua correndo.');
    if($('btn-pause-denunciar')) $('btn-pause-denunciar').classList.toggle('hidden', gameMode!=='online');
    showScreen('screen-pause');
}
function retomar(){ if(!emPartida){ showScreen('screen-main'); return; } pausado=false; showScreen('game'); }
$('btn-pausa').addEventListener('click',alternarPausa);
if($('btn-pular-fim')) $('btn-pular-fim').addEventListener('click',e=>{
    e.stopPropagation();
    const minBloq=(fim&&fim.bloqueioMs)||FIM_BLOQUEIO_MS;
    if(!fim||!fim.podePular||(Date.now()-fim.iniciadoEm)<minBloq) return;
    somClique();
    voltarDoFim();
});
if($('btn-fim-denunciar')) $('btn-fim-denunciar').addEventListener('click',e=>{
    e.stopPropagation();
    const minBloq=(fim&&fim.bloqueioMs)||FIM_BLOQUEIO_MS;
    if(!fim||!fim.podePular||(Date.now()-fim.iniciadoEm)<minBloq) return;
    if(!window.PvpDenuncia) return;
    somClique();
    limparTimersFim();
    PvpDenuncia.abrir({
        origem:'fim_partida',
        modo:'online',
        sala_id:(ultimoContextoOnline&&ultimoContextoOnline.sala_id)||salaID||null,
        denunciado_nick:(ultimoContextoOnline&&ultimoContextoOnline.denunciado_nick)||($('name-p2')?$('name-p2').textContent:null),
        resultado:fim.venceu?'vitoria':'derrota',
        timestamp_partida:(ultimoContextoOnline&&ultimoContextoOnline.timestamp_partida)||fim.iniciadoEm,
        onFechar:()=>{ if(fim) voltarDoFim(); }
    });
});
if($('btn-pause-denunciar')) $('btn-pause-denunciar').addEventListener('click',()=>{
    if(!window.PvpDenuncia) return;
    somClique();
    PvpDenuncia.abrir({
        origem:'pausa',
        modo:gameMode,
        sala_id:(ultimoContextoOnline&&ultimoContextoOnline.sala_id)||salaID||null,
        denunciado_nick:(ultimoContextoOnline&&ultimoContextoOnline.denunciado_nick)||($('name-p2')?$('name-p2').textContent:null),
        timestamp_partida:(ultimoContextoOnline&&ultimoContextoOnline.timestamp_partida)||Date.now()
    });
});
$('btn-continuar').addEventListener('click',retomar);
$('btn-pause-config').addEventListener('click',()=>{ voltandoParaPausa=true; showScreen('screen-config'); });
if($('btn-pos-revanche')) $('btn-pos-revanche').addEventListener('click',e=>{ e.stopPropagation(); solicitarRevanche(); });
if($('btn-pos-menu')) $('btn-pos-menu').addEventListener('click',e=>{
    e.stopPropagation();
    if(!fim||!fim.podePular) return;
    somClique();
    voltarDoFim();
});
if($('btn-pos-enviar-replay')) $('btn-pos-enviar-replay').addEventListener('click',e=>{
    e.stopPropagation();
    if(!ultimoReplaySalvoId) return;
    somClique();
    limparTimersFim();
    abrirConsentimentoReplay(ultimoReplaySalvoId, ()=>{
        const btn=$('btn-pos-enviar-replay');
        if(btn){ btn.textContent='✔️ REPLAY ENVIADO PARA ANÁLISE'; btn.disabled=true; }
    });
});

if($('btn-sair-partida')) $('btn-sair-partida').addEventListener('click',()=>{ limparTimersFim(); fecharPainelPosPartida(); encerrarConexao(); fim=null; showScreen('screen-main'); });
let voltandoParaPausa=false;

/* ==================================================================
   PAINEL DE CONFIGURAÇÕES
   ================================================================== */
const ABAS=[['video','Gráficos'],['controles','Controles'],['audio','Áudio'],['privacidade','Privacidade'],['jogo','Jogo']];
const sincronizadores=[];

const OPC=[
 /* ---------- gráficos ---------- */
 {a:'video',t:'sec',r:'Desempenho'},
 {a:'video',t:'sel',r:'Predefinição',g:()=>C.video.preset,
   o:[['auto','Automática'],['ultra','Ultra'],['alta','Alta'],['media','Média'],['baixa','Baixa'],['custom','Personalizada']],
   s:v=>{ C.video.preset=v;
          if(v==='auto'){ nivelAuto='alta'; aplicarPreset('alta'); ajusteT=0; }
          else if(PRESETS[v]) aplicarPreset(v);
          sincronizarUI(); }},
 {a:'video',t:'txt',r:'Na predefinição automática o jogo mede o desempenho e ajusta os efeitos sozinho.'},
 {a:'video',t:'range',r:'Resolução da imagem',min:40,max:100,p:5,f:v=>v+'%',
   g:()=>Math.round(C.video.resolucao*100),
   s:v=>{ C.video.resolucao=v/100; marcarPersonalizado(); redimensionar(); }},
 {a:'video',t:'sel',r:'Limite de FPS',g:()=>String(C.video.fps),
   o:[['30','30 fps'],['45','45 fps'],['60','60 fps'],['90','90 fps'],['120','120 fps'],['0','Sem limite']],
   s:v=>{ C.video.fps=parseInt(v); }},
 {a:'video',t:'liga',r:'Mostrar contador de FPS',g:()=>C.video.mostrarFps,
   s:v=>{ C.video.mostrarFps=v; $('fps').classList.toggle('hidden',!v); }},

 {a:'video',t:'sec',r:'Cenário'},
 {a:'video',t:'sel',r:'Clima',g:()=>String(C.video.clima),
   o:[['auto','Sorteado'],['0','Manhã clara'],['1','Pôr do sol'],['2','Céu nublado'],['3','Tempestade'],
      ['4','Noite estrelada'],['5','Névoa da manhã'],['6','Chuva fina']],
   s:v=>{ C.video.clima=v; sortearClima(); }},
 {a:'video',t:'liga',r:'Chuva e tempestade',g:()=>C.video.chuva,
   s:v=>{ C.video.chuva=v; marcarPersonalizado(); gerarGotas(); if(!v) ambienteParar(); }},
 {a:'video',t:'liga',r:'Névoa',g:()=>C.video.nevoa,s:v=>{C.video.nevoa=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Nuvens',g:()=>C.video.nuvens,s:v=>{C.video.nuvens=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Raios de luz',g:()=>C.video.raiosLuz,s:v=>{C.video.raiosLuz=v;marcarPersonalizado();}},

 {a:'video',t:'sec',r:'Efeitos'},
 {a:'video',t:'sel',r:'Sombras',g:()=>C.video.sombras,
   o:[['nenhuma','Nenhuma'],['simples','Simples'],['suave','Suaves']],
   s:v=>{C.video.sombras=v;marcarPersonalizado();}},
 {a:'video',t:'sel',r:'Partículas',g:()=>String(C.video.particulas),
   o:[['0','Desligadas'],['0.5','Poucas'],['1','Normais'],['1.5','Muitas']],
   s:v=>{ C.video.particulas=parseFloat(v); marcarPersonalizado(); gerarGotas(); gerarAmbientes(); }},
 {a:'video',t:'liga',r:'Brilho (bloom)',g:()=>C.video.bloom,s:v=>{C.video.bloom=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Granulação de filme',g:()=>C.video.grao,s:v=>{C.video.grao=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Vinheta',g:()=>C.video.vinheta,s:v=>{C.video.vinheta=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Rastro da lâmina',g:()=>C.video.rastro,s:v=>{C.video.rastro=v;marcarPersonalizado();}},
 {a:'video',t:'liga',r:'Tremor de tela',g:()=>C.video.tremor,s:v=>{C.video.tremor=v; if(!v) shake=0;}},
 {a:'video',t:'liga',r:'Números de dano',g:()=>C.video.numerosDano,s:v=>{C.video.numerosDano=v;}},
 {a:'video',t:'liga',r:'Sangue e ragdoll',trava16:true,g:()=>C.video.sangue!==false,
   s:v=>{ if(ehMenor16()){ aplicarTravaIdade(); toast('Bloqueado para menores de 16 anos.'); return; } C.video.sangue=v; }},
 {a:'video',t:'range',r:'Quantidade de sangue',trava16:true,min:0,max:100,p:5,
   desativado:()=>!sanguePermitido(),
   f:v=>v===0?'0% (Mín.)':(v+'%'),
   g:()=>obterQuantidadeSanguePct(),
   s:v=>{
     if(!sanguePermitido()){ aplicarTravaIdade(); toast(ehMenor16()?'Bloqueado para menores de 16 anos.':'Ative "Sangue e ragdoll" para ajustar a quantidade de sangue.'); return; }
     C.video.quantidadeSangue=clamp(Math.round(v),0,100);
     sincronizarIntensidadeSangue();
   }},
 {a:'video',t:'txt',r:'5% é o recomendado para aparelhos mais fracos (0% exibe o mínimo possível; 100% ativa o máximo de sangue).'},
 {a:'video',t:'liga',r:'Gore (membros decepados)',trava16:true,g:()=>C.video.gore!==false,
   s:v=>{ if(ehMenor16()){ aplicarTravaIdade(); toast('Bloqueado para menores de 16 anos.'); return; } C.video.gore=v; }},
 {a:'video',t:'liga',r:'Suavizar imagem',g:()=>C.video.suavizar,
   s:v=>{C.video.suavizar=v;marcarPersonalizado();aplicarSuavizacao();}},

 /* ---------- controles ---------- */
 {a:'controles',t:'sec',r:'Entrada'},
 {a:'controles',t:'sel',r:'Tipo de controle',g:()=>C.modoControle,
   o:[['auto','Detectar sozinho'],['toque','Toque na tela'],['teclado','Teclado e mouse']],
   s:v=>{ C.modoControle=v; aplicarLayout(); atualizarAjuda();
          if(telaAtual==='game') $('mobile-controls').classList.toggle('hidden',!usarToque()); }},

 {a:'controles',t:'sec',r:'Teclado'},
 {a:'controles',t:'tecla',r:'Andar para a esquerda',k:'left'},
 {a:'controles',t:'tecla',r:'Andar para a direita',k:'right'},
 {a:'controles',t:'tecla',r:'Pular',k:'jump'},
 {a:'controles',t:'tecla',r:'Trocar espada / escudo',k:'swap'},
 {a:'controles',t:'tecla',r:'Atacar',k:'atacar'},
 {a:'controles',t:'tecla',r:'Ataque forte',k:'ataqueForte'},
 {a:'controles',t:'tecla',r:'Bloqueio / Parry',k:'bloquear'},
 {a:'controles',t:'tecla',r:'Dash',k:'dash'},
 {a:'controles',t:'tecla',r:'Relíquia Slot 1',k:'relic_1'},
 {a:'controles',t:'tecla',r:'Relíquia Slot 2',k:'relic_2'},
 {a:'controles',t:'tecla',r:'Relíquia Slot 3',k:'relic_3'},
 {a:'controles',t:'tecla',r:'Relíquia Slot 4',k:'relic_4'},
 {a:'controles',t:'tecla',r:'Relíquia Slot 5',k:'relic_5'},
 {a:'controles',t:'liga',r:'Atacar com clique do mouse',g:()=>C.mouseAtaque,s:v=>{C.mouseAtaque=v;}},
 {a:'controles',t:'acao',r:'Mapeamento do teclado',b:'RESTAURAR PADRÕES',s:()=>{ restaurarControlesPadrao(); }},

 {a:'controles',m:1,t:'sec',r:'Botões na tela'},
 {a:'controles',m:1,t:'range',r:'Tamanho dos botões',min:90,max:220,p:10,f:v=>v+'px',
   g:()=>C.toque.tamanho,s:v=>{C.toque.tamanho=v;aplicarEstiloBotoes();}},
 {a:'controles',m:1,t:'range',r:'Opacidade dos botões',min:10,max:100,p:5,f:v=>v+'%',
   g:()=>Math.round(C.toque.opacidade*100),s:v=>{C.toque.opacidade=v/100;aplicarEstiloBotoes();}},
 {a:'controles',m:1,t:'liga',r:'Botão de ataque na tela',g:()=>C.toque.botaoAtaque,
   s:v=>{C.toque.botaoAtaque=v;aplicarEstiloBotoes();}},
 {a:'controles',m:1,t:'liga',r:'Tocar na arena para atacar',g:()=>C.toque.toqueAtaca,s:v=>{C.toque.toqueAtaca=v;}},
 {a:'controles',m:1,t:'liga',r:'Vibrar ao acertar',g:()=>C.toque.vibrar,s:v=>{C.toque.vibrar=v; if(v) vibrar(25);}},
 {a:'controles',m:1,t:'acao',r:'Arrastar e soltar os botões',b:'ARRASTAR',s:entrarEdicao},
 {a:'controles',m:1,t:'acao',r:'Voltar ao layout padrão',b:'RESTAURAR',s:restaurarPosicoes},

 /* ---------- áudio ---------- */
 {a:'audio',t:'sec',r:'Volume'},
 {a:'audio',t:'liga',r:'Mudo',g:()=>C.audio.mudo,s:v=>{C.audio.mudo=v;aplicarVolumes();}},
 {a:'audio',t:'range',r:'Volume geral',min:0,max:100,p:5,f:v=>v+'%',
   g:()=>Math.round(C.audio.master*100),s:v=>{C.audio.master=v/100;aplicarVolumes();}},
 {a:'audio',t:'range',r:'Efeitos',min:0,max:100,p:5,f:v=>v+'%',
   g:()=>Math.round(C.audio.sfx*100),s:v=>{C.audio.sfx=v/100;aplicarVolumes();}},
 {a:'audio',t:'range',r:'Som ambiente',min:0,max:100,p:5,f:v=>v+'%',
   g:()=>Math.round(C.audio.ambiente*100),s:v=>{C.audio.ambiente=v/100;aplicarVolumes();}},
 {a:'audio',t:'acao',r:'Testar som',b:'TOCAR',s:()=>{initAudio();somAtaque();setTimeout(somDano,180);}},

 /* ---------- jogo ---------- */
 {a:'jogo',t:'sec',r:'Perfil'},
 {a:'jogo',t:'acao',r:'Conta e nuvem',b:'GERENCIAR',s:()=>{ if(typeof abrirConta==='function') abrirConta(); }},
 {a:'jogo',t:'acao',r:'Verificação de idade',b:'DEFINIR',
   dyn:b=>{
       const idade=(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.idade!=null)?PvpNuvem.perfil.idade:C.idade;
       if(idade!=null){ b.textContent=ehMenor16()?'🔒 TRAVADA (<16)':(idade+' ANOS'); }
       else b.textContent='DEFINIR';
   },
   s:()=>{
       const idade=(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.idade!=null)?PvpNuvem.perfil.idade:C.idade;
       if(idade!=null){ toast(ehMenor16()?'Idade definida ('+idade+' anos). Sangue e gore travados.':'Idade já definida ('+idade+' anos).'); }
       else if(typeof abrirIdade==='function') abrirIdade(false);
   }},
 {a:'jogo',t:'acao',r:'Mudar o nick',b:'ALTERAR',s:()=>{
     $('username-input').value=(C.nome||'').replace(/✔️/g,'').trim(); showScreen('screen-name'); }},
 {a:'jogo',t:'acao',r:'Loja (personagem, espada, escudo e emotes)',b:'ABRIR',s:()=>abrirLoja()},
 {a:'jogo',t:'sel',r:'Emote de vitória (farpa)',g:()=>obterEmoteEquipadoLocal(),
   o:[['guerreiro','Guerreiro — "FÁCIL DEMAIS!"'],['mago','Mago — "PREVISÍVEL..."'],['cyber','Robô / Cyber — "GG EZ // 01"']],
   s:v=>{
       if(!itemLiberado('emote',v)){ toast('Compre este emote na Loja → EMOTES primeiro.'); return; }
       equiparLoja('emote',v);
       toast('Emote de vitória atualizado!');
   }},
 {a:'jogo',op:1,t:'liga',r:'Selo de operador ✔️ no nome',g:()=>C.seloAtivo,s:v=>{C.seloAtivo=v;atualizarNomes();}},
 {a:'jogo',t:'sel',r:'Dificuldade do robô',g:()=>C.dificuldade,
   o:[['fácil','Fácil'],['médio','Médio'],['difícil','Difícil'],['impossível','Impossível'],['humano','Humano']],
   s:v=>{C.dificuldade=v; botDifficulty=v;}},
 {a:'jogo',t:'liga',trava16:1,r:'Telemetria anônima do Bot Humano',g:()=>!!C.telemetriaBot,
   s:v=>{ if(ehMenor16()){ C.telemetriaBot=false; return; } C.telemetriaBot=!!v; }},
 {a:'jogo',t:'txt',r:'Opcional: envia apenas vetores anônimos da luta contra o Bot Humano (bloqueado para menores de 16 anos).'},

 {a:'jogo',t:'sec',r:'Partida online'},
 {a:'jogo',t:'sel',r:'Envios por segundo',g:()=>String(C.rede.taxa),
   o:[['15','15 (conexão fraca)'],['20','20'],['30','30 (recomendado)'],['60','60 (conexão ótima)']],
   s:v=>{C.rede.taxa=parseInt(v);}},
 {a:'jogo',t:'liga',r:'Suavizar movimento do rival',g:()=>C.rede.interpolar,s:v=>{C.rede.interpolar=v;}},
 {a:'jogo',t:'txt',r:'Menos envios por segundo gastam menos internet, mas o rival pode ficar menos preciso.'},

 {a:'jogo',t:'sec',r:'Assistente IA'},
 {a:'jogo',t:'liga',r:'Permitir que a IA interaja com minha conta',
   g:()=>!!(C.iaInteracao&&C.iaInteracao.habilitada),
   s:v=>{ definirChaveMestreIa(!!v); }},
 {a:'jogo',t:'txt',r:'Desativada por padrão. Quando ativa, a IA pede permissão granular antes de abrir cada menu ou subaba e trava você no chat durante a execução.'},

 {a:'jogo',t:'sec',r:'Gravação Local de Replays'},
 {a:'jogo',t:'liga',r:'Gravação de Partidas Locais',
   g:()=>!!C.gravarPartidas,
   s:v=>{
       C.gravarPartidas=!!v;
       if(typeof atualizarBotaoReplays==='function') atualizarBotaoReplays();
       toast(C.gravarPartidas?'Gravação local ativada! Botão Replays visível no menu.':'Gravação local desativada.');
   }},
 {a:'jogo',t:'txt',r:'Privacidade: quando ativa, salva seus duelos 100% localmente no dispositivo (IndexedDB), sem nenhum envio automático externo. Você pode enviar manualmente um replay como tutorial para o Suporte caso autorize explicitamente.'},
 {a:'jogo',t:'acao',r:'Gerenciar ou assistir replays gravados',b:'ABRIR REPLAYS',s:()=>{ if(typeof abrirGerenciadorReplays==='function') abrirGerenciadorReplays(); }},
 {a:'jogo',t:'acao',r:'Remover todas as gravações locais',b:'APAGAR TUDO',s:async()=>{
     if(!window.PvpReplays) return;
     await PvpReplays.apagarTodos();
     ultimoReplaySalvoId=null;
     if(typeof atualizarBotaoReplays==='function') atualizarBotaoReplays();
     toast('Todas as gravações locais foram apagadas.');
 }},

 {a:'jogo',t:'sec',r:'Dados'},
 {a:'jogo',t:'acao',r:'Apagar tudo e recomeçar',b:'RESTAURAR',s:()=>{
     const uidAntes=(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.id)||(window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario&&PvpFirebaseAuth.usuario.uid)||(obterSessaoLocalAtiva()&&obterSessaoLocalAtiva().uid)||null;
     try{ localStorage.removeItem(CHAVE_SALVA); localStorage.removeItem(CHAVE_LOGS_IA); }catch(e){}
     limparSessaoLocal();
     if(window.PvpBotHumano&&PvpBotHumano.resetarPerfilLocal) PvpBotHumano.resetarPerfilLocal(uidAntes);
     if(window.LaminaCoin) LaminaCoin.resetar();
     if(window.PvpProgressao&&PvpProgressao.resetar) PvpProgressao.resetar();
     if(window.PvpReliquias&&PvpReliquias.resetar) PvpReliquias.resetar();
     if(window.Missoes) Missoes.resetar();
     toast('Tudo restaurado. Recarregando...');
     setTimeout(()=>location.reload(),900); }}
];

function linhaCfg(painel,rotulo){
    const d=document.createElement('div'); d.className='linha';
    const r=document.createElement('div'); r.className='rot'; r.textContent=rotulo;
    const c=document.createElement('div'); c.className='ctl';
    d.appendChild(r); d.appendChild(c); painel.appendChild(d); return c;
}
function trocarAba(id){
    document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.aba===id));
    document.querySelectorAll('.painel').forEach(p=>p.classList.toggle('hidden',p.id!=='painel-'+id));
    $('cfg-corpo').scrollTop=0;
}
function sincronizarUI(){ sincronizadores.forEach(f=>f()); }

/* Opções dos botões na tela movidas para cima em celular dentro de construirConfig() */
function atualizarOperador(){
    const on=C.operador===true && operadorPacoteAtivo;
    document.querySelectorAll('[data-operador-injetado="1"]').forEach(card=>card.classList.toggle('hidden',!on));
    if(!on) desequiparItensOperador();
    elsSoOperador.forEach(el=>el.classList.toggle('hidden',!on));
}

function removerPacoteOperador(){
    C.operador=false;
    C.seloToken='';
    seloTokenOperador='';
    operadorPacoteAtivo=false;
    const estilo=$('operador-css');
    if(estilo) estilo.remove();
    document.querySelectorAll('[data-operador-injetado="1"]').forEach(el=>el.remove());
    IDS_OPERADOR.personagem.forEach(id=>{
        delete LOJA_PERSONAGENS[id];
        delete SKINS[id];
        delete RENDERIZADORES_SKIN[id];
        const idx=previews.findIndex(p=>p.skin===id);
        if(idx>=0) previews.splice(idx,1);
        if(C.skin===id){ C.skin='guerreiro'; jogador.skin='guerreiro'; }
    });
    IDS_OPERADOR.espada.forEach(id=>{
        if(typeof ESPADAS!=='undefined') delete ESPADAS[id];
        delete RENDERIZADORES_ESPADA[id];
    });
    IDS_OPERADOR.escudo.forEach(id=>{
        if(typeof ESCUDOS!=='undefined') delete ESCUDOS[id];
    });
    IDS_OPERADOR.personagem=[];
    IDS_OPERADOR.espada=[];
    IDS_OPERADOR.escudo=[];
    desequiparItensOperador();
    atualizarOperador();
    atualizarNomes();
    atualizarLoja();
    sincronizarUI();
}

function aplicarPacoteOperador(pacote){
    removerPacoteOperador();
    if(!pacote||!pacote.js) return;

    if(pacote.css){
        const st=document.createElement('style');
        st.id='operador-css';
        st.textContent=pacote.css;
        document.head.appendChild(st);
    }

    const injetarCard=(painelId,html)=>{
        if(!html) return;
        const grid=document.querySelector('#'+painelId+' .skin-grid');
        if(!grid) return;
        grid.insertAdjacentHTML('beforeend',html);
        const card=grid.lastElementChild;
        if(card&&card.classList.contains('loja-item')){
            card.setAttribute('data-operador-injetado','1');
            card.addEventListener('click',()=>clicarItemLoja(card.dataset.lojaCat,card.dataset.lojaId));
        }
    };
    injetarCard('loja-painel-personagem',pacote.html_personagem);
    injetarCard('loja-painel-espada',pacote.html_espada);
    injetarCard('loja-painel-escudo',pacote.html_escudo);

    const host={
        registrarPersonagem(id,lojaItem,paleta,renderFn){
            LOJA_PERSONAGENS[id]=lojaItem;
            SKINS[id]=paleta;
            if(typeof renderFn==='function') RENDERIZADORES_SKIN[id]=renderFn;
            IDS_OPERADOR.personagem.push(id);
            const cv=$('prev-'+id);
            if(cv&&!previews.some(p=>p.skin===id)){
                const e=initEntidade({x:0,y:0,width:85,height:130,hp:100,noChao:true,slotAtivo:1,
                    atacando:false,cooldownAtaque:0,direcao:1,skin:id,mov:0});
                e.cv=cv; e.cx=cv.getContext('2d'); e.espera=rnd(60,200);
                previews.push(e);
            }
        },
        registrarEspada(id,espadaItem,renderFn){
            if(typeof ESPADAS!=='undefined') ESPADAS[id]=espadaItem;
            if(typeof renderFn==='function') RENDERIZADORES_ESPADA[id]=renderFn;
            IDS_OPERADOR.espada.push(id);
        },
        registrarEscudo(id,escudoItem){
            if(typeof ESCUDOS!=='undefined') ESCUDOS[id]=escudoItem;
            IDS_OPERADOR.escudo.push(id);
        },
        getTempo:()=>tempo,
        rastroAtivo:()=>!!C.video.rastro,
        clamp,
        anguloBraco,
        desenharEspadaDe,
        desenharEscudoDe
    };

    try{
        const fn=new Function('host',pacote.js);
        fn(host);
    }catch(err){
        console.error('[Operador] Falha ao inicializar pacote:',err);
        removerPacoteOperador();
        return;
    }

    C.operador=true;
    C.seloToken=pacote.selo_token||'';
    seloTokenOperador=C.seloToken;
    operadorPacoteAtivo=true;
    criarSprites();
    atualizarOperador();
    atualizarNomes();
    atualizarLoja();
    sincronizarUI();
}

function construirConfig(){
    const abas=$('cfg-abas'), corpo=$('cfg-corpo');
    ABAS.forEach(([id,nome],i)=>{
        const b=document.createElement('button');
        b.className='tab'+(i?'':' on'); b.textContent=nome; b.dataset.aba=id;
        b.addEventListener('click',()=>trocarAba(id));
        abas.appendChild(b);
        const p=document.createElement('div');
        p.className='painel'+(i?' hidden':''); p.id='painel-'+id;
        corpo.appendChild(p);
    });
    const opcoesOrdenadas=ehCelular?(()=>{
        const moveis=OPC.filter(o=>o.a==='controles'&&o.m);
        const resto=OPC.filter(o=>!(o.a==='controles'&&o.m));
        const idxTeclado=resto.findIndex(o=>o.a==='controles'&&o.t==='sec'&&o.r==='Teclado');
        if(idxTeclado>=0) resto.splice(idxTeclado,0,...moveis);
        return resto;
    })():OPC;
    opcoesOrdenadas.forEach(o=>{
        const p=$('painel-'+o.a); if(!p) return;
        if(o.t==='sec'){ const h=document.createElement('div'); h.className='sec'; h.textContent=o.r; p.appendChild(h); if(o.m) elsSoCelular.push(h); return; }
        if(o.t==='txt'){ const h=document.createElement('div'); h.className='dica'; h.textContent=o.r; p.appendChild(h); return; }
        const c=linhaCfg(p,o.r);
        if(o.t==='sel'){
            const s=document.createElement('select');
            o.o.forEach(([v,n])=>{ const op=document.createElement('option'); op.value=v; op.textContent=n; s.appendChild(op); });
            s.addEventListener('change',()=>{ o.s(s.value); salvar(); sincronizarUI(); });
            c.appendChild(s);
            sincronizadores.push(()=>{ s.value=String(o.g()); });
        } else if(o.t==='liga'){
            const b=document.createElement('button'); b.className='on-off';
            b.addEventListener('click',()=>{
                if(o.trava16&&ehMenor16()){ aplicarTravaIdade(); sincronizarUI(); toast('Bloqueado para menores de 16 anos.'); return; }
                o.s(!o.g()); salvar(); sincronizarUI();
            });
            c.appendChild(b);
            sincronizadores.push(()=>{
                if(o.trava16&&ehMenor16()){
                    b.disabled=true;
                    b.textContent='🔒 TRAVADO (<16)';
                    b.className='on-off travado';
                } else {
                    b.disabled=false;
                    const v=o.g();
                    b.textContent=v?'LIGADO':'DESLIGADO';
                    b.className='on-off '+(v?'sim':'nao');
                }
            });
        } else if(o.t==='range'){
            const i=document.createElement('input'); i.type='range';
            i.min=o.min; i.max=o.max; i.step=o.p||1;
            const sp=document.createElement('span'); sp.className='val';
            const estaInativo=()=>!!(o.trava16&&ehMenor16()) || !!(typeof o.desativado==='function'&&o.desativado());
            i.addEventListener('input',()=>{
                if(estaInativo()){ i.value=o.g(); sincronizarUI(); return; }
                const v=parseFloat(i.value);
                o.s(v);
                sp.textContent=o.f?o.f(v):String(v);
            });
            i.addEventListener('change',()=>{
                if(estaInativo()){ i.value=o.g(); sincronizarUI(); return; }
                salvar(); sincronizarUI();
            });
            c.appendChild(i); c.appendChild(sp);
            sincronizadores.push(()=>{
                const bloqueado16=!!(o.trava16&&ehMenor16());
                const inativo=bloqueado16 || !!(typeof o.desativado==='function'&&o.desativado());
                i.disabled=inativo;
                if(c.parentNode) c.parentNode.classList.toggle('linha-desativada',inativo);
                const val=o.g();
                i.value=val;
                if(bloqueado16) sp.textContent='🔒 <16';
                else if(inativo) sp.textContent='DESATIVADO';
                else sp.textContent=o.f?o.f(val):String(val);
            });
        } else if(o.t==='tecla'){
            c.parentNode.classList.add('linha-tecla-dupla');
            c.classList.add('ctl-teclas-dupla');
            const criarSlot=(slot,rotulo)=>{
                const button=document.createElement('button');
                button.type='button';
                button.className='btn-tecla-slot'+(slot==='s'?' secundaria':' primaria');
                const spSub=document.createElement('span');
                spSub.className='tecla-slot-sub';
                spSub.textContent=rotulo;
                const spVal=document.createElement('span');
                spVal.className='tecla-slot-val';
                button.appendChild(spSub);
                button.appendChild(spVal);
                button.addEventListener('click',()=>{ ligandoTecla={acao:o.k,slot:slot}; sincronizarUI(); });
                c.appendChild(button);
                sincronizadores.push(()=>{
                    const entry=C.teclas&&C.teclas[o.k];
                    const code=typeof entry==='object'?entry[slot]:(slot==='p'?entry:'');
                    const capturando=!!(ligandoTecla&&ligandoTecla.acao===o.k&&ligandoTecla.slot===slot);
                    button.classList.toggle('capturando', capturando);
                    spVal.textContent=capturando?'Pressione uma tecla...':nomeTecla(code||'');
                });
            };
            criarSlot('p','Primária');
            criarSlot('s','Secundária');
        } else if(o.t==='acao'){
            const b=document.createElement('button'); b.textContent=o.b;
            b.addEventListener('click',o.s);
            c.appendChild(b);
            if(typeof o.dyn==='function') sincronizadores.push(()=>o.dyn(b));
        }
        if(o.m) elsSoCelular.push(c.parentNode);
        if(o.op) elsSoOperador.push(c.parentNode);
    });
    elsSoCelular.forEach(el=>el.classList.toggle('hidden',!ehCelular));
    const painelJogo=$('painel-jogo');
    if(painelJogo&&!$('cfg-ia-permissoes-box')){
        const box=document.createElement('div');
        box.id='cfg-ia-permissoes-box';
        box.className='ia-permissoes-box';
        const secDados=Array.prototype.find.call(painelJogo.querySelectorAll('.sec'),s=>s.textContent.trim()==='Dados');
        if(secDados) painelJogo.insertBefore(box, secDados);
        else painelJogo.appendChild(box);
        sincronizadores.push(renderizarGerenciadorPermissoesIa);
    }
    const painelPriv=$('painel-privacidade');
    if(painelPriv&&!$('cfg-privacidade-box')){
        const boxPriv=document.createElement('div');
        boxPriv.id='cfg-privacidade-box';
        boxPriv.className='privacidade-box';
        painelPriv.appendChild(boxPriv);
        sincronizadores.push(renderizarConfigPrivacidade);
    }
    atualizarOperador();
    sincronizarUI();
}

function renderizarConfigPrivacidade(){
    const box=$('cfg-privacidade-box');
    if(!box||!window.PvpPrivacidade) return;
    const cfg=PvpPrivacidade.obterConfig();
    box.innerHTML='';

    const secTop=document.createElement('div');
    secTop.className='sec';
    secTop.textContent='Privacidade da Conta';
    box.appendChild(secTop);

    const cardTudo=document.createElement('div');
    cardTudo.className='priv-destaque-card';
    const infoTudo=document.createElement('div');
    infoTudo.className='priv-info';
    infoTudo.innerHTML='<strong>Tudo privado</strong><span>Oculta todos os seus dados de terceiros, mantendo apenas o mínimo necessário na linha do Ranking Global.</span>';
    const btnTudo=document.createElement('button');
    btnTudo.type='button';
    btnTudo.id='btn-priv-tudo-privado';
    btnTudo.className='on-off '+(cfg.tudo_privado?'sim':'nao');
    btnTudo.textContent=cfg.tudo_privado?'ATIVADO':'DESATIVADO';
    btnTudo.addEventListener('click',()=>{
        PvpPrivacidade.definirTudoPrivado(!PvpPrivacidade.obterConfig().tudo_privado);
        renderizarConfigPrivacidade();
    });
    cardTudo.appendChild(infoTudo);
    cardTudo.appendChild(btnTudo);
    box.appendChild(cardTudo);

    const secInd=document.createElement('div');
    secInd.className='sec';
    secInd.textContent='Controles individuais (Público / Oculto)';
    box.appendChild(secInd);

    if(cfg.tudo_privado){
        const av=document.createElement('p');
        av.className='priv-status-aviso';
        av.textContent='⚠️ "Tudo privado" está ativo: todos os itens abaixo permanecem ocultos para outros jogadores até você desativar o interruptor rápido.';
        box.appendChild(av);
    }

    PvpPrivacidade.OPCOES_PRIVACIDADE.forEach(op=>{
        const linha=linhaCfg(box, op.rotulo);
        if(cfg.tudo_privado && linha.parentNode) linha.parentNode.classList.add('priv-linha-sobreposta');
        const b=document.createElement('button');
        b.type='button';
        b.dataset.privChave=op.chave;
        const visivel=!!cfg[op.chave];
        b.className='on-off '+(visivel&&!cfg.tudo_privado?'sim':'nao');
        b.textContent=cfg.tudo_privado?'OCULTO (TUDO)':(visivel?'PÚBLICO':'OCULTO');
        b.disabled=!!cfg.tudo_privado;
        b.title=op.desc;
        b.addEventListener('click',()=>{
            if(PvpPrivacidade.obterConfig().tudo_privado) return;
            PvpPrivacidade.definirCampo(op.chave, !PvpPrivacidade.obterConfig()[op.chave]);
            renderizarConfigPrivacidade();
        });
        linha.appendChild(b);
    });

    const secAnti=document.createElement('div');
    secAnti.className='sec';
    secAnti.textContent='Proteção anti-exposição';
    box.appendChild(secAnti);

    const cardAnti=document.createElement('div');
    cardAnti.className='priv-destaque-card anti-exposicao';
    const infoAnti=document.createElement('div');
    infoAnti.className='priv-info';
    infoAnti.innerHTML='<strong>Ocultar para amigos dos amigos</strong><span>Impede que sua conta apareça na lista de amigos visível para terceiros através de um amigo em comum sem privacidade. Aplicado também na RPC do Supabase.</span>';
    const btnAnti=document.createElement('button');
    btnAnti.type='button';
    btnAnti.id='btn-priv-ocultar-amigos-dos-amigos';
    btnAnti.className='on-off '+(cfg.ocultar_amigos_dos_amigos?'sim':'nao');
    btnAnti.textContent=cfg.ocultar_amigos_dos_amigos?'ATIVADO':'DESATIVADO';
    btnAnti.addEventListener('click',()=>{
        PvpPrivacidade.definirCampo('ocultar_amigos_dos_amigos', !PvpPrivacidade.obterConfig().ocultar_amigos_dos_amigos);
        renderizarConfigPrivacidade();
    });
    cardAnti.appendChild(infoAnti);
    cardAnti.appendChild(btnAnti);
    box.appendChild(cardAnti);
}

function atualizarAjuda(){
    const el=$('ajuda-texto'); if(!el) return;
    const toque = usarToque();
    const rTecla=(acao)=>window.PvpControles?PvpControles.rotuloAcao(C.teclas,acao):nomeTecla(C.teclas[acao]);
    const linhas = toque ? [
        ['Andar','Botões ◀ e ▶ na parte de baixo da tela'],
        ['Pular','Botão ▲'],
        ['Atacar','Toque em qualquer parte da arena'+(C.toque.botaoAtaque?' ou no botão ⚔️':'')],
        ['Trocar arma','Botão 🔄 alterna entre espada e escudo'],
        ['Relíquias','Toque nos medalhões na barra inferior durante a partida'],
        ['Ajustar','Em Configurações → Controles você muda tamanho, posição e opacidade dos botões']
    ] : [
        ['Andar',rTecla('left')+' e '+rTecla('right')],
        ['Pular',rTecla('jump')],
        ['Ataque Básico',(C.mouseAtaque?'Clique do mouse ou ':'')+rTecla('atacar')],
        ['Ataque Forte',rTecla('ataqueForte')],
        ['Bloqueio / Parry',rTecla('bloquear')],
        ['Dash',rTecla('dash')],
        ['Trocar arma',rTecla('swap')],
        ['Relíquias',rTecla('relic_1')+' · '+rTecla('relic_2')+' · '+rTecla('relic_3')],
        ['Pausar','ESC']
    ];
    el.innerHTML = linhas.map(l=>'<p><strong>'+l[0]+':</strong> '+l[1]+'</p>').join('');
}

/* ==================================================================
   NAVEGAÇÃO
   ================================================================== */
function voltarDoConfig(){
    if(voltandoParaPausa && emPartida){ voltandoParaPausa=false; showScreen('screen-pause'); }
    else { voltandoParaPausa=false; showScreen('screen-main'); }
}

$('btn-save-name').addEventListener('click',()=>{
    const nick=$('username-input').value.trim().replace(/\u2714\uFE0F?/g,'').trim();
    C.nome = nick;
    if(nick){ salvar(); atualizarNomes(); showScreen('screen-main'); }
    else toast("Escolha um nick para continuar.");
});

let tentativasCod=0, bloqueioCod=0;
function msgCodigo(m){ $('codigo-msg').textContent=m; }
function resgatarCodigo(){
    const agora=Date.now();
    if(agora<bloqueioCod){ msgCodigo('Aguarde '+Math.ceil((bloqueioCod-agora)/1000)+'s para tentar de novo.'); return; }
    let cod=normalizarCodigo($('codigo-input').value);
    const remover=/<OFF$/.test(cod);          /* CODIGO<off  =  tirar o benefício do código */
    if(remover) cod=cod.replace(/<OFF$/,'');
    if(!cod){ msgCodigo('Digite um código.'); return; }
    const h=sha256('pvp|'+cod);
    const item=CODIGOS_RESGATE.find(x=>x.hash===h);
    if(!item){
        tentativasCod++;
        if(tentativasCod>=5){ tentativasCod=0; bloqueioCod=agora+15000; msgCodigo('Muitas tentativas. Aguarde 15 segundos.'); }
        else msgCodigo('Código inválido.');
        return;
    }
    tentativasCod=0;
    let usados=(C.usados||'').split(',').filter(Boolean);
    if(remover){
        if(!item.remover){ msgCodigo('Esse código não pode ser removido.'); return; }
        const ativo=item.ativo?item.ativo():usados.includes(item.id);
        if(!ativo){ msgCodigo('Esse código não está ativo.'); return; }
        item.remover(cod);
        usados=usados.filter(x=>x!==item.id); C.usados=usados.join(',');
        salvar(); atualizarOperador(); atualizarNomes(); marcarSkin(); sincronizarUI();
        msgCodigo(item.msgOff||'Código removido.'); $('codigo-input').value='';
        return;
    }
    if(usados.includes(item.id)){ msgCodigo('Você já resgatou esse código.'); return; }
    item.aplicar(cod);
    if(!usados.includes(item.id)) usados.push(item.id);
    C.usados=usados.join(',');
    salvar(); atualizarOperador(); atualizarNomes(); sincronizarUI();
    msgCodigo(item.msg); $('codigo-input').value='';
}
$('btn-goto-codigo').addEventListener('click',()=>{ $('codigo-input').value=''; msgCodigo(''); showScreen('screen-codigo'); });
$('btn-resgatar').addEventListener('click',resgatarCodigo);
$('codigo-input').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); resgatarCodigo(); } });
$('btn-codigo-voltar').addEventListener('click',()=>showScreen('screen-main'));

$('btn-goto-modes').addEventListener('click',()=>{ initAudio(); if(typeof atualizarModoOnline==='function') atualizarModoOnline(); showScreen('screen-modes'); });
$('btn-goto-loja').addEventListener('click',()=>abrirLoja());
$('btn-goto-config').addEventListener('click',()=>{ voltandoParaPausa=false; sincronizarUI(); showScreen('screen-config'); });
$('btn-goto-ajuda').addEventListener('click',()=>{ atualizarAjuda(); showScreen('screen-ajuda'); });
$('btn-mode-bot').addEventListener('click',()=> showScreen('screen-bot-difficulty'));
$('btn-mode-online').addEventListener('click',()=>{
    if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()) return;
    showScreen('screen-online-lobby');
});

if($('btn-comprar-ticket')){
    $('btn-comprar-ticket').addEventListener('click',()=>{
        if(!window.LaminaCoin) return;
        const r=LaminaCoin.comprarTicket(1);
        if(r.ok){
            somClique();
            atualizarPainelOnlineTickets();
            toast('🎟️ +1 Ticket comprado! Total: '+r.tickets+(r.tickets===1?' Ticket.':' Tickets.'));
        } else {
            atualizarPainelOnlineTickets();
            const falta=r.falta||LaminaCoin.PRECO_TICKET||10;
            const msg='Saldo insuficiente: faltam '+falta+' LâminaCoins para comprar 1 Ticket (custa 10).';
            const aviso=$('online-ticket-aviso');
            if(aviso){ aviso.textContent=msg; aviso.classList.remove('hidden'); }
            toast(msg);
        }
    });
}
$('btn-server-create').addEventListener('click',()=>{ if(verificarTicketOnline()) conectarServidorOnline(true); });
$('btn-server-join').addEventListener('click',()=>{ if(verificarTicketOnline()) showScreen('screen-client-input'); });
if($('btn-server-random')) $('btn-server-random').addEventListener('click',()=>{ somClique(); iniciarMatchmakingAleatorio(); });
if($('btn-server-radio')) $('btn-server-radio').addEventListener('click',()=>{
    somClique();
    const num=$('radio-numero-input')?$('radio-numero-input').value:'';
    conectarSalaRadio(num);
});
if($('radio-numero-input')) $('radio-numero-input').addEventListener('keydown',e=>{
    if(e.key==='Enter'){ e.preventDefault(); conectarSalaRadio($('radio-numero-input').value); }
});
$('btn-connect-now').addEventListener('click',()=>{ if(verificarTicketOnline()) conectarServidorOnline(false); });
$('btn-copiar-codigo').addEventListener('click',()=>{
    const cod=$('host-room-code').textContent;
    if(navigator.clipboard) navigator.clipboard.writeText(cod).then(()=>toast('Código copiado: '+cod),()=>toast('Código: '+cod));
    else toast('Código: '+cod);
});
$('btn-error-bot').addEventListener('click',()=> showScreen('screen-bot-difficulty'));
$('btn-error-online').addEventListener('click',()=> showScreen('screen-online-lobby'));

document.querySelectorAll('.btn-back').forEach(b=>b.addEventListener('click',()=>{
    if(telaAtual==='screen-config') voltarDoConfig();
    else showScreen('screen-main');
}));
document.querySelectorAll('.btn-cancel-online').forEach(b=>b.addEventListener('click',cancelarOnline));

/* ==================================================================
   LOJA (personagem, espada e escudo combinam livremente)
   ================================================================== */
let abaLoja='personagem', compraPendente=null, compraT=null;

function equipadoLoja(cat){
    if(cat==='personagem') return C.skin||'guerreiro';
    return (window.LaminaCoin&&LaminaCoin.equipado(cat))||'guerreiro';
}
function equiparJogador(){
    jogador.skin=C.skin||'guerreiro';
    const esp=equipadoLoja('espada'), esc=equipadoLoja('escudo'), emo=equipadoLoja('emote');
    jogador.espada=itemLiberado('espada',esp)?esp:'guerreiro';
    jogador.escudo=itemLiberado('escudo',esc)?esc:'guerreiro';
    jogador.emote=itemLiberado('emote',emo)?emo:'guerreiro';
}
function equiparLoja(cat,id){
    if(cat==='personagem'){
        if(!skinLiberada(id)) return;
        C.skin=id; salvar();
    } else if(window.LaminaCoin){
        LaminaCoin.equipar(cat,id);
    }
    equiparJogador();
}
function desequiparItensOperador(){
    if(!skinLiberada(C.skin)){ C.skin='guerreiro'; jogador.skin='guerreiro'; }
    ['espada','escudo'].forEach(cat=>{
        const eq=equipadoLoja(cat);
        if(!itemLiberado(cat,eq)&&window.LaminaCoin) LaminaCoin.equipar(cat,'guerreiro');
    });
    equiparJogador();
}
function aplicarItensRival(p){
    oponente.espada=(typeof espadaExiste==='function'&&espadaExiste(p.rivalEspada))?p.rivalEspada:oponente.skin;
    oponente.escudo=(typeof escudoExiste==='function'&&escudoExiste(p.rivalEscudo))?p.rivalEscudo:oponente.skin;
    oponente.emote=(window.PvpEmotes&&PvpEmotes.validarEmoteId(p.rivalEmote))||(window.PvpEmotes?PvpEmotes.resolverEmoteBot(oponente):'guerreiro');
}

let pendenteModalTutorialCompleto=false;

function verificarExpiracaoEquipamentos(mostrarAviso){
    if(!window.PvpProgressao||typeof PvpProgressao.limparExpirados!=='function') return;
    const res=PvpProgressao.limparExpirados();
    let reverteu=false;
    if(!skinLiberada(C.skin)){
        C.skin='guerreiro';
        salvarLocal();
        reverteu=true;
    }
    ['espada','escudo'].forEach(cat=>{
        const atual=equipadoLoja(cat);
        if(atual&&!itemLiberado(cat,atual)){
            if(window.LaminaCoin) LaminaCoin.equipar(cat,'guerreiro');
            reverteu=true;
        }
    });
    if(reverteu){
        equiparJogador();
        atualizarLoja();
        if(mostrarAviso) toast('Um aluguel de 24h expirou; equipamento revertido para Guerreiro.');
    } else if(res&&res.alterou){
        atualizarLoja();
        atualizarEscadaBots();
    }
}

function onlineLiberadoOuAvisar(){
    if(!window.PvpProgressao||typeof PvpProgressao.podeJogarOnline!=='function') return true;
    if(PvpProgressao.podeJogarOnline()) return true;
    const r=PvpProgressao.resumoTutorial();
    const listaFalta=r.faltando.map(d=>d.toUpperCase()).join(', ');
    toast('PvP Online bloqueado! Vença todos os bots primeiro (faltam: '+(listaFalta||'Impossível')+').');
    atualizarModoOnline();
    return false;
}

function atualizarModoOnline(){
    const btn=$('btn-mode-online'), dica=$('online-bloqueio-dica');
    if(!btn) return;
    if(!window.PvpProgressao||typeof PvpProgressao.resumoTutorial!=='function'){
        btn.classList.remove('online-travado');
        btn.textContent='JOGAR ONLINE';
        if(dica) dica.classList.add('hidden');
        return;
    }
    const r=PvpProgressao.resumoTutorial();
    if(r.completo){
        btn.classList.remove('online-travado');
        btn.textContent='JOGAR ONLINE';
        if(dica){ dica.textContent=''; dica.classList.add('hidden'); }
    } else {
        btn.classList.add('online-travado');
        btn.textContent='🔒 JOGAR ONLINE ('+r.totalDerrotados+'/'+r.totalNecessario+' bots)';
        if(dica){
            const nomes=r.faltando.map(d=>d.toUpperCase()).join(', ');
            dica.textContent='Complete o tutorial para liberar o PvP Online: desbloqueie os 4 bots na escada e derrote '+nomes+'.';
            dica.classList.remove('hidden');
        }
    }
}

function atualizarEscadaBots(){
    if(!window.PvpProgressao||typeof PvpProgressao.obterEstadoBot!=='function') return;
    PvpProgressao.limparExpirados();
    const rotulos={ 'fácil':'FÁCIL', 'médio':'MÉDIO', 'difícil':'DIFÍCIL', 'impossível':'IMPOSSÍVEL', 'humano':'HUMANO' };

    document.querySelectorAll('.bot-degrau[data-bot-degrau]').forEach(degrau=>{
        const diff=degrau.dataset.botDegrau;
        const est=PvpProgressao.obterEstadoBot(diff);
        if(!est) return;
        const btn=degrau.querySelector('.btn-bot-choose');
        const meta=degrau.querySelector('.bot-degrau-meta');
        degrau.classList.remove('comprado','alugado','proximo','bloqueado-cego','extra');
        degrau.classList.add(est.status);

        if(btn){
            btn.disabled=!est.jogavel;
            const rot=rotulos[diff]||diff.toUpperCase();
            if(est.status==='comprado'||est.status==='extra') btn.textContent=rot;
            else if(est.status==='alugado') btn.textContent=rot+' (ALUGADO · '+est.restanteTexto+')';
            else if(est.status==='proximo') btn.textContent='🔒 '+rot+' (PRÓXIMO DESBLOQUEIO)';
            else btn.textContent='🔒 '+rot;
        }

        if(!meta) return;
        meta.textContent='';

        if(est.status==='comprado'){
            const b=document.createElement('span');
            b.className='bot-badge-estado comprado';
            b.textContent=diff==='fácil'?'✔️ Gratuito'+(est.derrotado?' · Derrotado':''):'✔️ Comprado'+(est.derrotado?' · Derrotado':'');
            meta.appendChild(b);
        } else if(est.status==='alugado'){
            const b=document.createElement('span');
            b.className='bot-badge-estado alugado';
            b.textContent='⏳ Restam '+est.restanteTexto;
            meta.appendChild(b);
            const btnComp=document.createElement('button');
            btnComp.type='button';
            btnComp.className='bot-degrau-btn-acao comprar';
            btnComp.textContent='Comprar ('+est.precoCompra+' 🪙)';
            btnComp.addEventListener('click',()=>{
                const r=PvpProgressao.comprarBot(diff);
                if(r.ok){ somClique(); toast('Bot '+diff+' comprado permanentemente!'); atualizarEscadaBots(); atualizarLoja(); }
                else toast('Faltam '+(r.falta||est.precoCompra)+' LâminaCoins.');
            });
            meta.appendChild(btnComp);
        } else if(est.status==='proximo'){
            const btnComp=document.createElement('button');
            btnComp.type='button';
            btnComp.className='bot-degrau-btn-acao comprar';
            btnComp.textContent='Comprar ('+est.precoCompra+' 🪙)';
            btnComp.addEventListener('click',()=>{
                const r=PvpProgressao.comprarBot(diff);
                if(r.ok){ somClique(); toast('Bot '+diff+' comprado permanentemente!'); atualizarEscadaBots(); atualizarLoja(); }
                else toast('Faltam '+(r.falta||est.precoCompra)+' LâminaCoins.');
            });
            const btnAlug=document.createElement('button');
            btnAlug.type='button';
            btnAlug.className='bot-degrau-btn-acao alugar';
            btnAlug.textContent='Alugar 24h ('+est.precoAluguel+' 🪙)';
            btnAlug.addEventListener('click',()=>{
                const r=PvpProgressao.alugarBot(diff);
                if(r.ok){ somClique(); toast('Bot '+diff+' alugado por 24h!'); atualizarEscadaBots(); atualizarLoja(); }
                else toast('Faltam '+(r.falta||est.precoAluguel)+' LâminaCoins.');
            });
            meta.appendChild(btnComp);
            meta.appendChild(btnAlug);
        } else if(est.status==='bloqueado_cego'){
            const b=document.createElement('span');
            b.className='bot-badge-estado bloqueado';
            b.textContent='🔒 Bloqueado — compre o degrau anterior';
            meta.appendChild(b);
        } else if(est.status==='extra'){
            const b=document.createElement('span');
            b.className='bot-badge-estado';
            b.textContent='🤖 Desafio Adaptativo';
            meta.appendChild(b);
        }
    });
}

if($('btn-fechar-tutorial-completo')){
    $('btn-fechar-tutorial-completo').addEventListener('click',()=>{
        somClique();
        if($('modal-tutorial-completo')) $('modal-tutorial-completo').classList.add('hidden');
    });
}
if($('modal-tutorial-completo')){
    $('modal-tutorial-completo').addEventListener('click',e=>{
        if(e.target===$('modal-tutorial-completo')) $('modal-tutorial-completo').classList.add('hidden');
    });
}

function textoEstadoLoja(el,cat,id,it){
    el.textContent='';
    const card=el.parentElement;
    card.classList.remove('sel','a-venda','sem-saldo','confirmar','bloqueado','alugado');
    const prevExtra=card.querySelector('.loja-acoes-extra');
    if(prevExtra) prevExtra.remove();

    if(it.soOperador&&!C.operador){ card.classList.add('bloqueado'); el.textContent='🔒 OPERADOR'; return; }

    const possuiDefinitivo = it.preco===0 || (window.LaminaCoin&&LaminaCoin.possui(cat,id));
    const alugadoRestMs = (!possuiDefinitivo && window.PvpProgressao && PvpProgressao.tempoRestanteEquipamento)
        ? PvpProgressao.tempoRestanteEquipamento(cat, id)
        : 0;
    const alugadoAtivo = alugadoRestMs > 0;

    if(possuiDefinitivo){
        if(equipadoLoja(cat)===id){ card.classList.add('sel'); el.textContent='✔️ EQUIPADO'; }
        else el.textContent='EQUIPAR';
        return;
    }

    if(alugadoAtivo){
        card.classList.add('alugado');
        const tempoTxt=PvpProgressao.formatarTempoRestante(alugadoRestMs);
        if(equipadoLoja(cat)===id){ card.classList.add('sel'); el.textContent='✔️ EQUIPADO (⏳ '+tempoTxt+')'; }
        else el.textContent='EQUIPAR (⏳ '+tempoTxt+')';

        const extra=document.createElement('div');
        extra.className='loja-acoes-extra';
        const btnComp=document.createElement('button');
        btnComp.type='button';
        btnComp.className='loja-btn-alugar';
        btnComp.textContent='Comprar ('+it.preco+' 🪙)';
        btnComp.addEventListener('click',ev=>{
            ev.stopPropagation();
            const r=window.LaminaCoin?LaminaCoin.comprar(cat,id,it.preco):{ok:false,falta:it.preco};
            if(!r.ok){ toast('Faltam '+(r.falta||it.preco)+' LâminaCoins.'); atualizarLoja(); return; }
            equiparLoja(cat,id); somClique(); toast('Você comprou '+it.nome+' em definitivo!'); atualizarLoja();
        });
        extra.appendChild(btnComp);
        card.appendChild(extra);
        return;
    }

    card.classList.add('bloqueado');
    if(compraPendente===cat+':'+id){ card.classList.add('confirmar'); el.textContent='CONFIRMAR COMPRA'; return; }
    const saldo=window.LaminaCoin?LaminaCoin.saldo():0;
    card.classList.add(saldo>=it.preco?'a-venda':'sem-saldo');
    const moeda=document.createElement('span'); moeda.className='lamina-coin pequena'; moeda.setAttribute('aria-hidden','true');
    el.appendChild(moeda);
    el.appendChild(document.createTextNode(' '+it.preco));

    const precoCfg=(window.PvpProgressao&&PvpProgressao.obterPrecoEquipamento)?PvpProgressao.obterPrecoEquipamento(cat,id):null;
    if(precoCfg&&precoCfg.aluguel24h>0){
        const extra=document.createElement('div');
        extra.className='loja-acoes-extra';
        const btnAlugar=document.createElement('button');
        btnAlugar.type='button';
        btnAlugar.className='loja-btn-alugar';
        btnAlugar.textContent='⏳ Alugar 24h · '+precoCfg.aluguel24h+' 🪙';
        btnAlugar.addEventListener('click',ev=>{
            ev.stopPropagation();
            const r=PvpProgressao.alugarEquipamento(cat,id);
            if(!r.ok){
                toast('Faltam '+(r.falta||precoCfg.aluguel24h)+' LâminaCoins para alugar.');
                atualizarLoja();
                return;
            }
            equiparLoja(cat,id);
            somClique();
            toast(it.nome+' alugado por 24h!');
            atualizarLoja();
        });
        extra.appendChild(btnAlugar);
        card.appendChild(extra);
    }
}

let slotReliquiaSelecionado=0;
let compraReliquiaPendente=null;
let compraReliquiaTimer=null;

function atualizarPainelReliquias(){
    if(!window.PvpReliquias)return;
    const dados=PvpReliquias.exportar();
    const slotsEl=$('reliquias-loadout-slots');
    const contEl=$('reliquias-slots-cont');
    const botaoSlot=$('btn-desbloquear-slot-reliquia');
    if(contEl)contEl.textContent=String(dados.slotsDesbloqueados);
    if(slotReliquiaSelecionado>=dados.slotsDesbloqueados)slotReliquiaSelecionado=0;

    if(slotsEl){
        slotsEl.innerHTML='';
        for(let i=0;i<PvpReliquias.MAX_SLOTS;i++){
            const slot=document.createElement('button');
            const desbloqueado=i<dados.slotsDesbloqueados;
            const id=desbloqueado?dados.equipadas[i]:null;
            const info=id?PvpReliquias.obterInfo(id):null;
            slot.type='button';
            slot.className='relic-loadout-slot'+(desbloqueado?'':' bloqueado')+(i===slotReliquiaSelecionado?' selecionado':'');
            slot.setAttribute('role','listitem');
            const cv=document.createElement('canvas');
            cv.width=160;cv.height=160;
            const cx=cv.getContext('2d');
            PvpReliquias.desenharMedalhao(cx,id,cv.width/2,cv.height/2,cv.width*0.46,{bloqueado:!desbloqueado});
            const num=document.createElement('span');
            num.className='relic-slot-num';
            num.textContent=desbloqueado?'ESPAÇO '+(i+1):( 'ESPAÇO '+(i+1)+' BLOQUEADO');
            const nome=document.createElement('span');
            nome.className='relic-slot-nome';
            nome.textContent=info?info.nome:'Vazio';
            slot.appendChild(cv);slot.appendChild(num);slot.appendChild(nome);
            slot.addEventListener('click',()=>{
                if(!desbloqueado){
                    toast('Desbloqueie este espaço na loja ou pela opção acima.');
                    return;
                }
                slotReliquiaSelecionado=i;
                atualizarPainelReliquias();
            });
            slotsEl.appendChild(slot);
        }
    }

    if(botaoSlot){
        if(dados.slotsDesbloqueados>=PvpReliquias.MAX_SLOTS){
            botaoSlot.disabled=true;
            botaoSlot.textContent='🔒 TODOS OS ESPAÇOS DESBLOQUEADOS';
        }else{
            const proximo=dados.slotsDesbloqueados+1;
            const preco=PvpReliquias.precoSlot(proximo);
            botaoSlot.disabled=false;
            botaoSlot.textContent=`🔓 Desbloquear Espaço ${proximo} · ${preco} 🪙`;
        }
    }

    const grid=$('reliquias-loja-grid');
    if(!grid)return;
    grid.innerHTML='';
    const saldoRel=window.LaminaCoin?LaminaCoin.saldo():0;
    PvpReliquias.obterListaCatalogo().forEach(info=>{
        const poss=PvpReliquias.possui(info.id);
        const slotIdx=PvpReliquias.slotDeReliquia(info.id);
        const equipadaNeste=slotIdx===slotReliquiaSelecionado;
        const equipadaOutro=slotIdx>=0 && !equipadaNeste;
        const card=document.createElement('button');
        card.type='button';
        card.className='loja-item item-reliquia';
        if(equipadaNeste) card.classList.add('sel');
        else if(!poss){
            card.classList.add('bloqueado');
            if(compraReliquiaPendente===info.id) card.classList.add('confirmar');
            else card.classList.add(saldoRel>=info.preco?'a-venda':'sem-saldo');
        }
        card.dataset.relicId=info.id;
        const cv=document.createElement('canvas');
        cv.className='relic-medalhao-canvas';cv.width=200;cv.height=200;
        PvpReliquias.desenharMedalhao(cv.getContext('2d'),info.id,100,100,92,{});
        const titulo=document.createElement('span');titulo.className='skin-nome';titulo.textContent=info.nome;
        const tema=document.createElement('span');tema.className='skin-tag';tema.textContent=info.personagemTema;
        const meta=document.createElement('span');meta.className='relic-meta-info';meta.textContent=`Recarga ${Math.round(info.cooldownTicks/60)}s · ${info.tag}`;
        const desc=document.createElement('span');desc.className='relic-desc-loja';desc.textContent=info.descricao;
        const estadoEl=document.createElement('span');estadoEl.className='loja-estado';
        if(equipadaNeste) estadoEl.textContent='✔️ EQUIPADA (SL '+(slotIdx+1)+')';
        else if(equipadaOutro) estadoEl.textContent='EQUIPADA SL '+(slotIdx+1)+' · MOVER';
        else if(poss) estadoEl.textContent='EQUIPAR NO SL '+(slotReliquiaSelecionado+1);
        else if(compraReliquiaPendente===info.id) estadoEl.textContent='CONFIRMAR COMPRA';
        else {
            const moedaEl=document.createElement('span');moedaEl.className='lamina-coin pequena';moedaEl.setAttribute('aria-hidden','true');
            estadoEl.appendChild(moedaEl);
            estadoEl.appendChild(document.createTextNode(' '+info.preco));
        }
        card.appendChild(cv);card.appendChild(titulo);card.appendChild(tema);card.appendChild(meta);card.appendChild(desc);card.appendChild(estadoEl);
        card.addEventListener('click',()=>{
            if(!PvpReliquias.possui(info.id)){
                if(compraReliquiaPendente!==info.id){
                    compraReliquiaPendente=info.id;
                    clearTimeout(compraReliquiaTimer);
                    compraReliquiaTimer=setTimeout(()=>{compraReliquiaPendente=null;atualizarPainelReliquias();},3500);
                    toast('Toque de novo para comprar por '+info.preco+' LâminaCoins.');
                    atualizarPainelReliquias();
                    return;
                }
                compraReliquiaPendente=null;
                clearTimeout(compraReliquiaTimer);
                const r=PvpReliquias.comprar(info.id,window.LaminaCoin);
                if(!r.ok){
                    toast('Faltam '+(r.falta||info.preco)+' LâminaCoins.');
                    atualizarPainelReliquias();
                    return;
                }
                somClique();
                toast(info.nome+' comprada!');
            }else if(dados.slotsDesbloqueados>0){
                if(equipadaNeste){
                    PvpReliquias.equipar(slotReliquiaSelecionado,null);
                    somClique();
                    toast(info.nome+' desequipada do espaço '+(slotReliquiaSelecionado+1)+'.');
                }else{
                    const r=PvpReliquias.equipar(slotReliquiaSelecionado,info.id);
                    if(r.ok){
                        somClique();
                        toast(info.nome+' equipada no espaço '+(slotReliquiaSelecionado+1)+'.');
                    }
                }
            }
            atualizarPainelReliquias();
            if(window.LaminaCoin) LaminaCoin.atualizarVisores();
        });
        grid.appendChild(card);
    });
}

function atualizarLoja(){
    document.querySelectorAll('.loja-item').forEach(card=>{
        if(card.classList.contains('item-reliquia'))return;
        const cat=card.dataset.lojaCat, id=card.dataset.lojaId, it=itemLoja(cat,id);
        const el=card.querySelector('.loja-estado');
        if(!it||!el) return;
        textoEstadoLoja(el,cat,id,it);
        card.setAttribute('aria-label',it.nome+' — '+el.textContent.trim());
    });
    atualizarPainelReliquias();
    if(window.LaminaCoin) LaminaCoin.atualizarVisores();
}
/* mantém o nome antigo usado pelo resgate de código */
function marcarSkin(){ atualizarLoja(); }

/* miniaturas de espada/escudo: desenhadas só ao abrir a aba (fora do loop de render) */
function desenharMiniaturasLoja(cat){
    document.querySelectorAll('.loja-item[data-loja-cat="'+cat+'"]').forEach(card=>{
        const cv=card.querySelector('canvas'); if(!cv) return;
        const c=cv.getContext('2d'), id=card.dataset.lojaId, falso={skin:'guerreiro',espada:id,escudo:id};
        c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,cv.width,cv.height);
        c.save(); c.translate(cv.width/2,cv.height/2);
        if(cat==='espada'){ c.translate(0,18); c.rotate(.62); desenharEspadaDe(c,falso,SKINS.guerreiro,1.2,true); }
        else if(cat==='emote'&&window.PvpEmotes){ c.translate(-cv.width/2,-cv.height/2); PvpEmotes.desenharMiniatura(c,id,cv.width,cv.height); }
        else desenharEscudoDe(c,falso,SKINS.guerreiro,2.2);
        c.restore();
    });
}
function trocarAbaLoja(id){
    abaLoja=id; compraPendente=null; clearTimeout(compraT);
    document.querySelectorAll('.loja-aba').forEach(b=>{
        const on=b.dataset.lojaAba===id;
        b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false');
    });
    document.querySelectorAll('.loja-painel').forEach(p=>p.classList.toggle('hidden',p.id!=='loja-painel-'+id));
    if(id==='espada'||id==='escudo'||id==='emote') desenharMiniaturasLoja(id);
    atualizarLoja();
}
function abrirLoja(){
    atualizarOperador();
    showScreen('screen-loja');
    trocarAbaLoja(abaLoja);
}
function clicarItemLoja(cat,id){
    const it=itemLoja(cat,id); if(!it) return;
    if(it.soOperador&&!C.operador){ toast('🔒 Resgate o código de operador para usar esse item.'); return; }
    if(itemLiberado(cat,id)){
        compraPendente=null; clearTimeout(compraT);
        equiparLoja(cat,id); somClique(); toast(it.nome+' equipado.'); atualizarLoja();
        return;
    }
    const chave=cat+':'+id;
    if(compraPendente!==chave){
        compraPendente=chave; clearTimeout(compraT);
        compraT=setTimeout(()=>{ compraPendente=null; atualizarLoja(); },3500);
        toast('Toque de novo para comprar por '+it.preco+' LâminaCoins.');
        atualizarLoja();
        return;
    }
    compraPendente=null; clearTimeout(compraT);
    const r=window.LaminaCoin?LaminaCoin.comprar(cat,id,it.preco):{ok:false,falta:it.preco};
    if(!r.ok){
        toast('Faltam '+(r.falta||it.preco)+' LâminaCoins. Vença partidas para ganhar mais!');
        atualizarLoja();
        return;
    }
    equiparLoja(cat,id); somClique(); toast('Você comprou '+it.nome+'!'); atualizarLoja();
}
document.querySelectorAll('.loja-aba').forEach(b=>b.addEventListener('click',()=>{ somClique(); trocarAbaLoja(b.dataset.lojaAba); }));
document.querySelectorAll('.loja-item').forEach(card=>{
    if(card.classList.contains('item-reliquia'))return;
    card.addEventListener('click',()=>clicarItemLoja(card.dataset.lojaCat,card.dataset.lojaId));
});
if($('btn-desbloquear-slot-reliquia')){
    $('btn-desbloquear-slot-reliquia').addEventListener('click',()=>{
        if(!window.PvpReliquias||!window.LaminaCoin)return;
        const r=PvpReliquias.desbloquearProximoSlot(LaminaCoin);
        if(!r.ok){
            if(r.motivo==='limite_maximo')toast('Todos os 5 espaços já estão desbloqueados.');
            else toast('Faltam '+(r.falta||r.preco||0)+' LâminaCoins.');
            atualizarPainelReliquias();
            return;
        }
        somClique();
        slotReliquiaSelecionado=r.slotDesbloqueado-1;
        toast('Espaço '+r.slotDesbloqueado+' desbloqueado!');
        atualizarPainelReliquias();
    });
}
document.querySelectorAll('[data-relic-slot]').forEach(el=>{
    el.addEventListener('click',()=>{
        const idx=parseInt(el.dataset.relicSlot,10);
        if(Number.isFinite(idx))ativarReliquiaSlot(idx);
    });
});
document.querySelectorAll('.btn-bot-choose').forEach(btn=>{
    btn.addEventListener('click',()=>{
        const diffEscolhida=btn.dataset.diff;
        if(window.PvpProgressao&&typeof PvpProgressao.botJogavel==='function'&&!PvpProgressao.botJogavel(diffEscolhida)){
            const est=PvpProgressao.obterEstadoBot(diffEscolhida);
            if(est&&est.status==='proximo'){
                toast('Compre ('+est.precoCompra+' 🪙) ou alugue por 24h ('+est.precoAluguel+' 🪙) o Bot '+diffEscolhida+' primeiro.');
            } else {
                const prox=PvpProgressao.proximoBotDaFila();
                toast('Bloqueado! Compre primeiro o Bot '+(prox?prox.toUpperCase():'anterior')+' na escada.');
            }
            return;
        }
        botDifficulty=diffEscolhida; C.dificuldade=botDifficulty; salvar();
        gameMode="bot"; isHost=true; encerrarConexao();
        equiparJogador();
        const skinsHumanas=['guerreiro','cyber','mago'];
        oponente.skin = botDifficulty==="fácil"?"cyber":(botDifficulty==="médio"?"mago":(botDifficulty==="humano"?skinsHumanas[rint(0,skinsHumanas.length-1)]:"guerreiro"));
        oponente.espada=oponente.skin; oponente.escudo=oponente.skin;
        atualizarNomes();
        $('name-p2').textContent='ROBÔ ('+botDifficulty.toUpperCase()+')';
        startGame();
    });
});

/* ==================================================================
   CONTA, NUVEM (SUPABASE + FIREBASE), IDADE, RANKING, AMIGOS E CHAT
   ================================================================== */
const CHAVE_USUARIO_LOCAL='pvp_livre_usuario_v1';
let abaConta='login', abaAmigos='amigos';
let dadosAmigosCache={ amigos:[], recebidos:[], enviados:[] };
let naoLidasChat={}, chatAmigoAtual=null, timerCheckId=null;

function lerSessaoLocal(){
    try{
        const bruto=localStorage.getItem(CHAVE_USUARIO_LOCAL);
        if(!bruto) return null;
        const dados=JSON.parse(bruto);
        return (dados&&typeof dados==='object') ? dados : null;
    }catch(e){ return null; }
}
function salvarSessaoLocal(parcial){
    if(!parcial||typeof parcial!=='object') return null;
    const atual=lerSessaoLocal()||{};
    const novo={
        uid: String(parcial.uid!==undefined?parcial.uid:(atual.uid||'')),
        supabaseId: String(parcial.supabaseId!==undefined?parcial.supabaseId:(atual.supabaseId||'')),
        email: String(parcial.email!==undefined?parcial.email:(atual.email||'')),
        nome: String(parcial.nome!==undefined?parcial.nome:(atual.nome||'')).replace(/\u2714\uFE0F?/g,'').trim().slice(0,24),
        identificador: String(parcial.identificador!==undefined?parcial.identificador:(atual.identificador||'')),
        fotoUrl: String(parcial.fotoUrl!==undefined?parcial.fotoUrl:(atual.fotoUrl||'')),
        provedor: String(parcial.provedor!==undefined?parcial.provedor:(atual.provedor||'')),
        atualizadoEm: new Date().toISOString()
    };
    try{ localStorage.setItem(CHAVE_USUARIO_LOCAL, JSON.stringify(novo)); }catch(e){}
    return novo;
}
function limparSessaoLocal(){
    try{ localStorage.removeItem(CHAVE_USUARIO_LOCAL); }catch(e){}
    if(window.PvpFirebaseAuth&&typeof PvpFirebaseAuth.limparUsuarioLocal==='function'){
        PvpFirebaseAuth.limparUsuarioLocal();
    }
}
function obterSessaoLocalAtiva(){
    const s=lerSessaoLocal();
    if(!s) return null;
    return (s.uid||s.supabaseId||s.email) ? s : null;
}
function rotuloProvedorFirebase(provedor){
    if(provedor==='google.com') return 'Google';
    if(provedor==='github.com') return 'GitHub';
    if(provedor==='password') return 'E-mail e senha';
    return 'Conectado';
}

function msgBox(id, texto, ehErro){
    const el=$(id); if(!el) return;
    if(!texto){ el.textContent=''; el.classList.add('hidden'); el.classList.remove('erro'); return; }
    el.textContent=texto;
    el.classList.remove('hidden');
    el.classList.toggle('erro', !!ehErro);
}

function iniciaisNome(nome){
    const s=String(nome||'').trim();
    if(!s) return '?';
    const partes=s.split(/\s+/).filter(Boolean);
    if(partes.length>=2) return (partes[0][0]+partes[1][0]).toUpperCase();
    return s.slice(0,2).toUpperCase();
}

function criarAvatarEl(url, nome){
    const wrap=document.createElement('span');
    wrap.className='item-avatar';
    if(url){
        const img=document.createElement('img');
        img.src=url;
        img.alt=nome||'Avatar';
        wrap.appendChild(img);
    } else {
        wrap.textContent=iniciaisNome(nome);
    }
    return wrap;
}

function montarSnapshotNuvem(){
    const loja=window.LaminaCoin?LaminaCoin.exportar():{ saldo:0, tickets:0, personagens:['guerreiro'], espadas:['guerreiro'], escudos:['guerreiro'], espada:'guerreiro', escudo:'guerreiro' };
    const mis=window.Missoes?Missoes.exportar():{};
    const misConcluidas=(window.Missoes&&Missoes.contarResgatadas)?Missoes.contarResgatadas():0;
    return {
        nome: (C.nome||'Jogador').slice(0,24),
        moedas: loja.saldo,
        missoes_concluidas: misConcluidas,
        itens: { skins: loja.personagens, armas: loja.espadas, escudos: loja.escudos, emotes: loja.emotes||['guerreiro'], tickets: loja.tickets||0 },
        equipados: { personagem: C.skin||'guerreiro', arma: loja.espada, escudo: loja.escudo, emote: loja.emote||'guerreiro' },
        missoes: mis,
        configuracoes: Object.assign({}, JSON.parse(JSON.stringify(C)), { operador:false, seloToken:'' })
    };
}

function agendarSyncNuvem(){
    if(hidratandoNuvem) return;
    if(!window.PvpNuvem||!PvpNuvem.perfil) return;
    clearTimeout(syncNuvemTimer);
    syncNuvemTimer=setTimeout(()=>{
        if(window.PvpNuvem&&PvpNuvem.perfil&&!hidratandoNuvem){
            PvpNuvem.salvarProgresso(montarSnapshotNuvem());
            sincronizarReliquiasControlesNuvem();
        }
    },400);
}

async function sincronizarReliquiasControlesNuvem(){
    if(hidratandoNuvem)return null;
    if(!window.PvpNuvem||!PvpNuvem.perfil||!window.PvpReliquias)return null;
    const reliquias=PvpReliquias.exportar();
    return PvpNuvem.salvarReliquiasControles({
        relicSlots: reliquias.slotsDesbloqueados,
        reliquiasCompradas: reliquias.compradas,
        reliquiasEquipadas: reliquias.equipadas,
        controles: C.teclas
    });
}

async function sincronizarMaestriaPatentesNuvem(){
    if(hidratandoNuvem)return null;
    if(!window.PvpNuvem||!PvpNuvem.perfil||!window.PvpMaestriaPatentes)return null;
    return PvpNuvem.salvarMaestriaPatentes(PvpMaestriaPatentes.exportar());
}

async function sincronizarPrivacidadeNuvem(){
    if(hidratandoNuvem)return null;
    if(!window.PvpNuvem||!PvpNuvem.perfil||!window.PvpPrivacidade)return null;
    return PvpNuvem.salvarPrivacidadePerfil(PvpPrivacidade.exportarPrivacidade());
}

async function sincronizarEstatisticasArenaNuvem(){
    if(hidratandoNuvem)return null;
    if(!window.PvpNuvem||!PvpNuvem.perfil||!window.PvpPrivacidade)return null;
    return PvpNuvem.salvarEstatisticasArena(PvpPrivacidade.exportarEstatisticas());
}

if(window.PvpPrivacidade){
    let syncPrivTimer=null;
    let syncStatsTimer=null;
    if(typeof PvpPrivacidade.aoAlterarPrivacidade==='function'){
        PvpPrivacidade.aoAlterarPrivacidade(()=>{
            if(hidratandoNuvem)return;
            clearTimeout(syncPrivTimer);
            syncPrivTimer=setTimeout(sincronizarPrivacidadeNuvem,350);
        });
    }
    if(typeof PvpPrivacidade.aoAlterarEstatisticas==='function'){
        PvpPrivacidade.aoAlterarEstatisticas(()=>{
            if(hidratandoNuvem)return;
            clearTimeout(syncStatsTimer);
            syncStatsTimer=setTimeout(sincronizarEstatisticasArenaNuvem,450);
        });
    }
}

if(window.PvpMaestriaPatentes&&typeof PvpMaestriaPatentes.aoAlterar==='function'){
    let syncPatentesTimer=null;
    PvpMaestriaPatentes.aoAlterar(()=>{
        if(hidratandoNuvem)return;
        clearTimeout(syncPatentesTimer);
        syncPatentesTimer=setTimeout(sincronizarMaestriaPatentesNuvem,350);
    });
}

if(window.PvpReliquias&&typeof PvpReliquias.aoAlterar==='function'){
    PvpReliquias.aoAlterar(()=>{
        if(hidratandoNuvem)return;
        clearTimeout(syncNuvemTimer);
        syncNuvemTimer=setTimeout(sincronizarReliquiasControlesNuvem,300);
    });
}

async function hidratarDaNuvem(perfil){
    if(!perfil) return;
    if(perfil.operador===true&&window.PvpNuvem&&PvpNuvem.carregarPacoteOperador){
        const rOp=await PvpNuvem.carregarPacoteOperador();
        if(rOp.ok&&rOp.dados) aplicarPacoteOperador(rOp.dados);
        else removerPacoteOperador();
    } else {
        removerPacoteOperador();
    }
    const eraOp=operadorPacoteAtivo;
    const tokenOp=seloTokenOperador;
    const temProgressoNuvem = (perfil.moedas||0)>0
        || (perfil.itens&&Number(perfil.itens.tickets)>0)
        || (perfil.vitorias_multiplayer||0)>0 || (perfil.vitorias_bot_1||0)>0
        || (perfil.vitorias_bot_2||0)>0 || (perfil.vitorias_bot_3||0)>0
        || (perfil.vitorias_bot_4||0)>0 || (perfil.missoes_concluidas||0)>0
        || (perfil.configuracoes&&Object.keys(perfil.configuracoes).length>0)
        || (perfil.missoes&&Object.keys(perfil.missoes).length>0);

    hidratandoNuvem=true;
    try{
        if(temProgressoNuvem){
            if(perfil.configuracoes&&typeof perfil.configuracoes==='object'){
                fundir(C, perfil.configuracoes);
            }
            C.operador=eraOp;
            C.seloToken=tokenOp;
            if(window.LaminaCoin){
                const it=perfil.itens||{};
                const eq=perfil.equipados||{};
                const espadasVal=Array.isArray(it.armas)?it.armas.filter(id=>typeof espadaExiste!=='function'||espadaExiste(id)):['guerreiro'];
                const escudosVal=Array.isArray(it.escudos)?it.escudos.filter(id=>typeof escudoExiste!=='function'||escudoExiste(id)):['guerreiro'];
                const emotesVal=Array.isArray(it.emotes)?it.emotes.filter(id=>!window.PvpEmotes||PvpEmotes.emoteExiste(id)):['guerreiro'];
                const skinsVal=Array.isArray(it.skins)?it.skins.filter(id=>!!LOJA_PERSONAGENS[id]):['guerreiro'];
                const ticketsVal=Number.isFinite(Number(it.tickets))?Math.max(0,Math.floor(Number(it.tickets))):0;
                LaminaCoin.hidratar({
                    saldo: perfil.moedas||0,
                    tickets: ticketsVal,
                    personagens: skinsVal,
                    espadas: espadasVal,
                    escudos: escudosVal,
                    emotes: emotesVal,
                    espada: (typeof espadaExiste==='function'&&espadaExiste(eq.arma))?eq.arma:'guerreiro',
                    escudo: (typeof escudoExiste==='function'&&escudoExiste(eq.escudo))?eq.escudo:'guerreiro',
                    emote: (window.PvpEmotes&&PvpEmotes.validarEmoteId(eq.emote))||'guerreiro'
                });
            }
            if(window.Missoes&&perfil.missoes&&Object.keys(perfil.missoes).length>0){
                Missoes.hidratar(perfil.missoes);
            }
        }
        C.operador=eraOp;
        C.seloToken=tokenOp;
        if(perfil.nome) C.nome=String(perfil.nome).replace(/\u2714\uFE0F?/g,'').trim();
        if(perfil.idade!=null) C.idade=perfil.idade;
        if(perfil.menor_16) C.menor16=true;
        if(!skinLiberada(C.skin)) C.skin='guerreiro';
        aplicarTravaIdade();
        salvarLocal();
    } finally {
        hidratandoNuvem=false;
    }

    if(window.PvpNuvem&&typeof PvpNuvem.carregarPermissoesIA==='function'){
        try{
            const rpIa=await PvpNuvem.carregarPermissoesIA();
            if(rpIa&&rpIa.ok&&rpIa.dados){
                if(rpIa.dados.registro){
                    hidratandoNuvem=true;
                    try{
                        garantirEstruturaIaConfig();
                        C.iaInteracao.habilitada=!!rpIa.dados.registro.ia_interacao_habilitada;
                        if(rpIa.dados.registro.permissoes&&typeof rpIa.dados.registro.permissoes==='object'){
                            Object.keys(ESCOPOS_IA_INFO).forEach(k=>{
                                C.iaInteracao.permissoes[k]=!!rpIa.dados.registro.permissoes[k];
                            });
                        }
                        salvarLocal();
                    } finally { hidratandoNuvem=false; }
                } else if(C.iaInteracao&&(C.iaInteracao.habilitada||Object.values(C.iaInteracao.permissoes||{}).some(Boolean))){
                    PvpNuvem.salvarPermissoesIA(!!C.iaInteracao.habilitada, C.iaInteracao.permissoes);
                }
                if(Array.isArray(rpIa.dados.logs)){
                    iaLogsCache=rpIa.dados.logs.slice(0,30);
                    salvarLogsIaLocais();
                }
            }
        }catch(_e){}
    }

    if(window.PvpNuvem&&typeof PvpNuvem.carregarProgressaoEconomia==='function'){
        try{
            const rpProg=await PvpNuvem.carregarProgressaoEconomia();
            if(rpProg&&rpProg.ok&&window.PvpProgressao){
                if(rpProg.dados){
                    PvpProgressao.hidratar(rpProg.dados);
                } else {
                    PvpNuvem.salvarProgressaoEconomia(PvpProgressao.exportar());
                }
            }
        }catch(_e){}
    }

    if(window.PvpNuvem&&typeof PvpNuvem.carregarReliquiasControles==='function'){
        try{
            const rpRel=await PvpNuvem.carregarReliquiasControles();
            if(rpRel&&rpRel.ok&&rpRel.dados&&window.PvpReliquias){
                hidratandoNuvem=true;
                try{
                    PvpReliquias.hidratar(rpRel.dados);
                    if(rpRel.dados.controles&&typeof PvpControles!=='undefined'){
                        C.teclas=PvpControles.normalizarMapa(rpRel.dados.controles);
                    }
                    salvarLocal();
                }finally{
                    hidratandoNuvem=false;
                }
            }else if(rpRel&&rpRel.ok&&!rpRel.dados){
                await sincronizarReliquiasControlesNuvem();
            }
        }catch(_e){}
    }

    if(window.PvpNuvem&&typeof PvpNuvem.carregarMaestriaPatentes==='function'){
        try{
            const rpPat=await PvpNuvem.carregarMaestriaPatentes();
            if(rpPat&&rpPat.ok&&window.PvpMaestriaPatentes){
                if(rpPat.dados){
                    hidratandoNuvem=true;
                    try{
                        PvpMaestriaPatentes.hidratar(rpPat.dados);
                    }finally{
                        hidratandoNuvem=false;
                    }
                    const apos=PvpMaestriaPatentes.exportar();
                    if(apos.patente_atual!==rpPat.dados.patente_atual||apos.subnivel_atual!==rpPat.dados.subnivel_atual||apos.pontos_patente!==rpPat.dados.pontos_patente){
                        await sincronizarMaestriaPatentesNuvem();
                    }
                }else{
                    await sincronizarMaestriaPatentesNuvem();
                }
            }
        }catch(_e){}
    }

    if(window.PvpNuvem&&window.PvpPrivacidade){
        try{
            if(typeof PvpNuvem.carregarPrivacidadePerfil==='function'){
                const rpPriv=await PvpNuvem.carregarPrivacidadePerfil();
                if(rpPriv&&rpPriv.ok){
                    if(rpPriv.dados){
                        hidratandoNuvem=true;
                        try{ PvpPrivacidade.hidratarPrivacidade(rpPriv.dados); }finally{ hidratandoNuvem=false; }
                    }else{
                        await sincronizarPrivacidadeNuvem();
                    }
                }
            }
            if(typeof PvpNuvem.carregarEstatisticasArena==='function'){
                const rpStats=await PvpNuvem.carregarEstatisticasArena();
                if(rpStats&&rpStats.ok){
                    if(rpStats.dados){
                        hidratandoNuvem=true;
                        try{ PvpPrivacidade.hidratarEstatisticas(rpStats.dados); }finally{ hidratandoNuvem=false; }
                    }else{
                        await sincronizarEstatisticasArenaNuvem();
                    }
                }
            }
        }catch(_e){}
    }

    if(!temProgressoNuvem && window.PvpNuvem && PvpNuvem.perfil){
        PvpNuvem.salvarProgresso(montarSnapshotNuvem());
    }
    if(C.nome&&$('username-input')) $('username-input').value=C.nome;
    const nuvemUser=window.PvpNuvem&&PvpNuvem.usuario;
    const fbUser=window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario;
    salvarSessaoLocal({
        uid: (fbUser&&fbUser.uid)||perfil.firebase_uid||'',
        supabaseId: perfil.id||'',
        email: (nuvemUser&&nuvemUser.email)||(fbUser&&fbUser.email)||'',
        nome: perfil.nome||C.nome||'',
        identificador: perfil.identificador||'',
        fotoUrl: perfil.avatar_url||(fbUser&&fbUser.fotoUrl)||'',
        provedor: (fbUser&&fbUser.provedor)||'supabase'
    });
    atualizarNomes();
    equiparJogador();
    atualizarLoja();
    atualizarPainelOnlineTickets();
    atualizarOperador();
    sincronizarUI();
    aplicarLayout();
    aplicarVolumes();
    aplicarEstiloBotoes();
    atualizarContaUI();
}

function atualizarContaBarra(){
    const av=$('conta-barra-avatar'), txt=$('conta-barra-texto'), st=$('conta-barra-status');
    if(!av||!txt||!st) return;
    const nuvemUser=window.PvpNuvem&&PvpNuvem.usuario;
    const perfil=window.PvpNuvem&&PvpNuvem.perfil;
    const fbUser=window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario;
    const sessLocal=obterSessaoLocalAtiva();

    av.textContent='';
    if(perfil){
        if(perfil.avatar_url){
            const img=document.createElement('img');
            img.src=perfil.avatar_url; img.alt=perfil.nome||'Avatar';
            av.appendChild(img);
        } else {
            av.textContent=iniciaisNome(perfil.nome||C.nome);
        }
        txt.textContent=perfil.nome||(C.nome||'Jogador');
        st.textContent='@'+perfil.identificador+(ehMenor16()?' • <16':'');
    } else if(nuvemUser||fbUser||sessLocal){
        const nomeExib=(fbUser&&fbUser.nome)||(sessLocal&&sessLocal.nome)||C.nome||'Conta conectada';
        const fotoExib=(fbUser&&fbUser.fotoUrl)||(sessLocal&&sessLocal.fotoUrl)||'';
        const provExib=(fbUser&&fbUser.provedor)||(sessLocal&&sessLocal.provedor)||'';
        if(fotoExib){
            const img=document.createElement('img');
            img.src=fotoExib; img.alt=nomeExib;
            av.appendChild(img);
        } else av.textContent=iniciaisNome(nomeExib);
        txt.textContent=nomeExib;
        if(nuvemUser) st.textContent='• Completar perfil';
        else if(sessLocal&&sessLocal.identificador) st.textContent='@'+sessLocal.identificador;
        else st.textContent='• Firebase ('+rotuloProvedorFirebase(provExib)+')';
    } else {
        av.textContent=iniciaisNome(C.nome||'?');
        txt.textContent=C.nome||'Modo Convidado';
        st.textContent=(window.PvpNuvem||window.PvpFirebaseAuth)?'• Entrar':'• Offline';
    }
}

function atualizarBadgeAmigos(){
    const totalPedidos=(dadosAmigosCache.recebidos||[]).length;
    let totalMsg=0;
    Object.keys(naoLidasChat).forEach(k=>{ totalMsg+=(naoLidasChat[k]||0); });
    const total=totalPedidos+totalMsg;
    const b=$('amigos-badge');
    if(b){ b.textContent=String(total); b.classList.toggle('hidden', total<=0); }
    const rc=$('amigos-rec-cont');
    if(rc){ rc.textContent=String(totalPedidos); rc.classList.toggle('hidden', totalPedidos<=0); }
}

function trocarAbaConta(id){
    abaConta=id;
    document.querySelectorAll('.conta-aba').forEach(b=>{
        const on=b.dataset.contaAba===id;
        b.classList.toggle('on', on); b.setAttribute('aria-selected', on?'true':'false');
    });
    ['login','cadastro','recuperar'].forEach(p=>{
        const el=$('conta-painel-'+p);
        if(el) el.classList.toggle('hidden', p!==id);
    });
}

function atualizarContaUI(){
    atualizarContaBarra();
    const nuvemUser=window.PvpNuvem&&PvpNuvem.usuario;
    const perfil=window.PvpNuvem&&PvpNuvem.perfil;
    const fbUser=window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario;
    const sessLocal=obterSessaoLocalAtiva();
    const logado=!!(nuvemUser||fbUser||sessLocal);

    if($('conta-bloco-auth')) $('conta-bloco-auth').classList.toggle('hidden', logado);
    if($('conta-bloco-perfil')) $('conta-bloco-perfil').classList.toggle('hidden', !logado);
    if(!logado) return;

    const nome=(perfil&&perfil.nome)||(fbUser&&fbUser.nome)||(sessLocal&&sessLocal.nome)||C.nome||'Jogador';
    const foto=(perfil&&perfil.avatar_url)||(fbUser&&fbUser.fotoUrl)||(sessLocal&&sessLocal.fotoUrl)||'';
    const email=(nuvemUser&&nuvemUser.email)||(fbUser&&fbUser.email)||(sessLocal&&sessLocal.email)||'';
    const ident=(perfil&&perfil.identificador)||(sessLocal&&sessLocal.identificador)||'';

    if($('conta-perfil-nome')) $('conta-perfil-nome').textContent=nome;
    if($('conta-perfil-id')) $('conta-perfil-id').textContent=ident?('@'+ident):'Sem @identificador na nuvem';
    if($('conta-perfil-email')) $('conta-perfil-email').textContent=email;

    const img=$('conta-avatar-img'), ini=$('conta-avatar-iniciais');
    if(img&&ini){
        if(foto){ img.src=foto; img.classList.remove('hidden'); ini.classList.add('hidden'); }
        else { img.classList.add('hidden'); ini.classList.remove('hidden'); ini.textContent=iniciaisNome(nome); }
    }
    if($('btn-conta-avatar')) $('btn-conta-avatar').classList.toggle('hidden', !perfil);

    const stFb=$('conta-status-firebase'), stNv=$('conta-status-nuvem'), stId=$('conta-status-idade');
    const temFb=!!(fbUser||(sessLocal&&sessLocal.uid));
    const provFb=(fbUser&&fbUser.provedor)||(sessLocal&&sessLocal.provedor)||'';
    if(stFb){
        stFb.classList.toggle('hidden', !temFb);
        if(temFb){
            stFb.textContent='Firebase: '+rotuloProvedorFirebase(provFb);
            stFb.className='nuvem-badge ativo';
        }
    }
    if(stNv){
        stNv.textContent='Nuvem: '+(perfil?'Ativa':(nuvemUser?'Perfil pendente':'Não vinculada'));
        stNv.className='nuvem-badge'+(perfil?' ativo':' aviso');
    }
    const idade=(perfil&&perfil.idade!=null)?perfil.idade:C.idade;
    if(stId){
        stId.textContent=idade!=null?('Idade: '+idade+(ehMenor16()?' (trava <16)':'')):'Idade: Não definida';
        stId.className='nuvem-badge'+(ehMenor16()?' aviso':(idade!=null?' ativo':''));
    }

    if($('stat-pontuacao')) $('stat-pontuacao').textContent=String(perfil&&window.PvpNuvem?PvpNuvem.calcularPontuacao(perfil):0);
    if($('stat-moedas')) $('stat-moedas').textContent=String(window.LaminaCoin?LaminaCoin.saldo():(perfil?perfil.moedas:0));
    if($('stat-online')) $('stat-online').textContent=String(perfil?(perfil.vitorias_multiplayer||0):0);
    if($('stat-missoes')) $('stat-missoes').textContent=String(perfil?(perfil.missoes_concluidas||0):((window.Missoes&&Missoes.contarResgatadas)?Missoes.contarResgatadas():0));

    if($('conta-bloco-completar')) $('conta-bloco-completar').classList.toggle('hidden', !(nuvemUser&&!perfil));
    if($('conta-bloco-vincular-nuvem')) $('conta-bloco-vincular-nuvem').classList.toggle('hidden', !(temFb&&!nuvemUser));
    if($('btn-conta-definir-idade')) $('btn-conta-definir-idade').classList.toggle('hidden', idade!=null);
    if($('btn-conta-sincronizar')) $('btn-conta-sincronizar').classList.toggle('hidden', !perfil);
    if($('conta-comp-nome')&&!$('conta-comp-nome').value) $('conta-comp-nome').value=nome;
}

function abrirConta(){
    msgBox('conta-msg','');
    atualizarContaUI();
    showScreen('screen-conta');
}

function abrirIdade(obrigatorio){
    idadeObrigatoria=!!obrigatorio;
    msgBox('idade-msg','');
    if($('btn-idade-depois')) $('btn-idade-depois').classList.toggle('hidden', !!obrigatorio);
    showScreen('screen-idade');
}

function aplicarPunicao(p){
    contaBloqueada=true;
    if($('punicao-tipo')) $('punicao-tipo').textContent=String(p.tipo||'BLOQUEADO').toUpperCase();
    if($('punicao-motivo')) $('punicao-motivo').textContent=p.motivo||'Violação das regras do jogo.';
    if($('punicao-restante')) $('punicao-restante').textContent='Duração: '+(p.restante||'Permanente');
    showScreen('screen-punicao');
}

async function iniciarEscutaSocial(){
    if(!window.PvpNuvem||!PvpNuvem.usuario||!PvpNuvem.perfil) return;
    await PvpNuvem.entrarNoChat(msg=>{
        if(chatAmigoAtual && msg.de===chatAmigoAtual.id){
            anexarMensagemChat(msg);
        } else {
            naoLidasChat[msg.de]=(naoLidasChat[msg.de]||0)+1;
            atualizarBadgeAmigos();
            if(telaAtual==='screen-amigos') renderizarListaAmigos();
            toast(msg.tipo==='convite'?'⚔️ Você recebeu um convite de partida!':'💬 Nova mensagem de amigo!');
        }
    });
    await PvpNuvem.entrarEmAmizades(()=>{
        carregarAmigosSilencioso();
    });
    carregarAmigosSilencioso();
}

async function carregarAmigosSilencioso(){
    if(!window.PvpNuvem||!PvpNuvem.usuario) return;
    const r=await PvpNuvem.listarAmigos();
    if(r.ok){
        dadosAmigosCache=r.dados;
        atualizarBadgeAmigos();
        if(telaAtual==='screen-amigos') renderizarListaAmigos();
    }
}

let ultimoSyncBackupFirebaseChave='';
function obterApiBaseUrl(){
    const env=(window.__PVP_ENV__&&window.__PVP_ENV__.API_BASE_URL)||'';
    if(env) return String(env).replace(/\/+$/,'');
    if(typeof location!=='undefined'&&/^https?:/i.test(location.protocol)&&location.port!=='5173'&&location.port!=='5500'){
        return location.origin+'/api';
    }
    return 'http://localhost:3000/api';
}

async function sincronizarBackupFirebaseSupabase(fbUser, extras){
    const u=fbUser||(window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario)||obterSessaoLocalAtiva();
    if(!u||!u.uid) return { ok:false };
    if(typeof navigator!=='undefined'&&navigator.onLine===false) return { ok:false };

    const ex=extras||{};
    const idToken=String(ex.idToken||(window.PvpFirebaseAuth&&typeof PvpFirebaseAuth.obterToken==='function'?await PvpFirebaseAuth.obterToken():'')||'').trim();
    if(!idToken) return { ok:false };

    const sessAtual=obterSessaoLocalAtiva()||{};
    const email=String(ex.email||u.email||sessAtual.email||'').trim();
    const nome=String(ex.nome||u.nome||C.nome||sessAtual.nome||'').replace(/\u2714\uFE0F?/g,'').trim().slice(0,24);
    const identificador=String(ex.identificador||u.identificador||sessAtual.identificador||'').trim().replace(/^@/,'').toLowerCase();
    const supabaseId=String(ex.supabaseId||(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.id)||sessAtual.supabaseId||'').trim();
    const chave=[u.uid,identificador,email].join('|');
    if(ultimoSyncBackupFirebaseChave===chave&&supabaseId) return { ok:true, cache:true };

    const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    const timer=ctrl?setTimeout(()=>ctrl.abort(),6000):null;
    try{
        const resp=await fetch(obterApiBaseUrl()+'/auth/firebase-sync',{
            method:'POST',
            headers:{
                'Content-Type':'application/json',
                'Authorization':'Bearer '+idToken
            },
            signal:ctrl?ctrl.signal:undefined,
            body:JSON.stringify({
                uid: u.uid,
                email,
                nome,
                fotoUrl: u.fotoUrl||sessAtual.fotoUrl||'',
                provedor: u.provedor||sessAtual.provedor||'password',
                identificador,
                supabaseId,
                skin: C.skin||'guerreiro'
            })
        });
        if(timer) clearTimeout(timer);
        if(!resp.ok) return { ok:false };
        const dados=await resp.json().catch(()=>null);
        if(dados&&dados.perfil){
            ultimoSyncBackupFirebaseChave=[u.uid,dados.perfil.identificador||identificador,email].join('|');
            salvarSessaoLocal({
                uid: u.uid,
                supabaseId: dados.perfil.id||supabaseId,
                email,
                nome: dados.perfil.nome||nome,
                identificador: dados.perfil.identificador||identificador,
                fotoUrl: dados.perfil.avatar_url||u.fotoUrl||'',
                provedor: u.provedor||sessAtual.provedor||'password'
            });
            atualizarContaUI();
        }
        return { ok:true, dados };
    }catch(e){
        if(timer) clearTimeout(timer);
        return { ok:false };
    }
}

async function sincronizarFirebaseComNuvem(){
    if(!window.PvpFirebaseAuth||!PvpFirebaseAuth.usuario) return;
    if(window.PvpNuvem&&PvpNuvem.perfil){
        await PvpNuvem.vincularFirebaseUid(PvpFirebaseAuth.usuario.uid);
    }
}

async function inicializarServicosNuvem(){
    await carregarConfigCliente();
    if(window.PvpBotHumano&&typeof PvpBotHumano.inicializarBaselineNuvem==='function'){
        PvpBotHumano.inicializarBaselineNuvem();
    }
    if(window.LaminaCoin&&LaminaCoin.aoAlterar){
        LaminaCoin.aoAlterar(()=>{
            atualizarPainelOnlineTickets();
            agendarSyncNuvem();
        });
    }
    if(window.Missoes&&Missoes.aoAlterar) Missoes.aoAlterar(agendarSyncNuvem);
    if(window.MissoesDinamicas&&MissoesDinamicas.aoAlterar) MissoesDinamicas.aoAlterar(agendarSyncNuvem);
    if(window.PvpProgressao&&PvpProgressao.aoAlterar){
        PvpProgressao.aoAlterar(snap=>{
            if(window.PvpNuvem&&PvpNuvem.perfil&&typeof PvpNuvem.salvarProgressaoEconomia==='function'){
                PvpNuvem.salvarProgressaoEconomia(snap);
            }
            if(window.Missoes&&Missoes.renderizar) Missoes.renderizar();
            atualizarEscadaBots();
            atualizarModoOnline();
            atualizarLoja();
            atualizarCabecalhoSuporte();
        });
    }

    if(window.PvpFirebaseAuth&&PvpFirebaseAuth.aoMudarEstado){
        PvpFirebaseAuth.aoMudarEstado(async (user)=>{
            if(user){
                salvarSessaoLocal({
                    uid: user.uid||'',
                    email: user.email||'',
                    nome: user.nome||C.nome||'',
                    fotoUrl: user.fotoUrl||'',
                    provedor: user.provedor||'password'
                });
                if(user.nome&&!C.nome){
                    C.nome=String(user.nome).replace(/\u2714\uFE0F?/g,'').trim().slice(0,24);
                    salvar(); atualizarNomes();
                }
                await sincronizarBackupFirebaseSupabase(user);
            }
            await sincronizarFirebaseComNuvem();
            atualizarContaUI();
        });
    }

    if(!window.PvpNuvem){
        atualizarContaUI();
        return;
    }

    PvpNuvem.on('recuperacao',()=>{
        msgBox('conta-msg','Link de recuperação confirmado. Defina sua nova senha abaixo.',false);
        if($('conta-bloco-nova-senha')) $('conta-bloco-nova-senha').classList.remove('hidden');
        showScreen('screen-conta');
    });

    PvpNuvem.on('perfil',()=>{
        atualizarContaUI();
    });

    try{
        const pun=await PvpNuvem.verificarPunicao();
        if(pun&&pun.bloqueado){ aplicarPunicao(pun); return; }
    }catch(e){}

    try{
        const sess=await PvpNuvem.iniciarSessao();
        if(sess&&sess.perfil){
            await hidratarDaNuvem(sess.perfil);
            await sincronizarFirebaseComNuvem();
            await iniciarEscutaSocial();
            if(sess.precisaIdade){
                abrirIdade(true);
            } else if(telaAtual==='screen-name'&&C.nome){
                showScreen('screen-main');
            }
        } else if(sess&&sess.precisaPerfil){
            atualizarContaUI();
        }
    }catch(e){}
    atualizarContaUI();
}

/* ---------- eventos de Conta ---------- */
document.querySelectorAll('.conta-aba').forEach(b=>{
    b.addEventListener('click',()=>{ somClique(); trocarAbaConta(b.dataset.contaAba); msgBox('conta-msg',''); });
});

if($('conta-cad-id')){
    $('conta-cad-id').addEventListener('input',()=>{
        clearTimeout(timerCheckId);
        const st=$('conta-id-status'), val=$('conta-cad-id').value;
        if(!st) return;
        const limpo=String(val||'').trim().replace(/^@/,'').toLowerCase();
        if(!/^[a-z0-9_]{3,20}$/.test(limpo)){
            st.textContent='3 a 20 letras minúsculas, números ou _';
            st.className='nuvem-ajuda erro';
            return;
        }
        if(!window.PvpNuvem){ st.textContent='Formato válido (offline)'; st.className='nuvem-ajuda'; return; }
        st.textContent='Verificando disponibilidade...'; st.className='nuvem-ajuda';
        timerCheckId=setTimeout(async ()=>{
            const r=await PvpNuvem.verificarIdentificador(limpo);
            if(!r.ok){
                st.textContent='Formato válido (nuvem Supabase indisponível no momento)';
                st.className='nuvem-ajuda';
            } else if(r.disponivel){
                st.textContent='✔️ @'+limpo+' disponível';
                st.className='nuvem-ajuda ok';
            } else {
                st.textContent='✖️ @'+limpo+' já está em uso';
                st.className='nuvem-ajuda erro';
            }
        },350);
    });
}

async function finalizarPosLoginNuvem(res){
    if(res&&res.dados&&res.dados.perfil) await hidratarDaNuvem(res.dados.perfil);
    else if(window.PvpNuvem&&PvpNuvem.perfil) await hidratarDaNuvem(PvpNuvem.perfil);
    else if(window.PvpNuvem&&PvpNuvem.usuario){
        salvarSessaoLocal({
            supabaseId: PvpNuvem.usuario.id||'',
            email: PvpNuvem.usuario.email||'',
            nome: C.nome||'',
            provedor: 'supabase'
        });
    }
    await sincronizarFirebaseComNuvem();
    await iniciarEscutaSocial();
    atualizarContaUI();
    const precisaIdade=(res&&res.dados&&res.dados.precisaIdade)||(window.PvpNuvem&&PvpNuvem.perfil&&PvpNuvem.perfil.idade==null);
    if(precisaIdade) abrirIdade(true);
}

function aplicarPosLoginSocial(r, label){
    if(!r||!r.ok){ msgBox('conta-msg',(r&&r.erro)||'Não foi possível entrar.',true); return false; }
    if(r.dados&&r.dados.redirecionando){
        msgBox('conta-msg','Redirecionando para login com '+label+'...',false);
        return true;
    }
    const u=r.dados||{};
    salvarSessaoLocal({
        uid: u.uid||'',
        email: u.email||'',
        nome: u.nome||C.nome||'',
        fotoUrl: u.fotoUrl||'',
        provedor: u.provedor||(label==='Google'?'google.com':'github.com')
    });
    if(u.nome&&!C.nome){
        C.nome=String(u.nome).replace(/\u2714\uFE0F?/g,'').trim();
        salvar(); atualizarNomes();
    }
    return true;
}

if($('btn-conta-entrar')){
    $('btn-conta-entrar').addEventListener('click', async ()=>{
        if(!window.PvpFirebaseAuth&&!window.PvpNuvem){
            msgBox('conta-msg','Serviços de autenticação indisponíveis no modo offline.',true);
            return;
        }
        const email=($('conta-login-email')&&$('conta-login-email').value||'').trim();
        const senha=$('conta-login-senha')?$('conta-login-senha').value:'';
        if(!email||!senha){ msgBox('conta-msg','Preencha e-mail e senha.',true); return; }
        msgBox('conta-msg','Entrando...',false);

        const [rFb, rNv] = await Promise.all([
            window.PvpFirebaseAuth ? PvpFirebaseAuth.entrarComEmail(email, senha) : Promise.resolve(null),
            window.PvpNuvem ? PvpNuvem.entrar(email, senha) : Promise.resolve(null)
        ]);

        let fbOk=!!(rFb&&rFb.ok&&rFb.dados);
        let fbDados=fbOk?rFb.dados:null;
        const nvOk=!!(rNv&&rNv.ok);

        if(nvOk&&!fbOk&&window.PvpFirebaseAuth){
            const nomePerfil=(PvpNuvem.perfil&&PvpNuvem.perfil.nome)||C.nome||'';
            const rFbCad=await PvpFirebaseAuth.cadastrarComEmail(email, senha, nomePerfil);
            if(rFbCad&&rFbCad.ok&&rFbCad.dados){ fbOk=true; fbDados=rFbCad.dados; }
        }

        if(fbOk&&fbDados){
            salvarSessaoLocal({
                uid: fbDados.uid||'',
                email: fbDados.email||email,
                nome: fbDados.nome||C.nome||'',
                fotoUrl: fbDados.fotoUrl||'',
                provedor: fbDados.provedor||'password'
            });
            if(fbDados.nome&&!C.nome){
                C.nome=String(fbDados.nome).replace(/\u2714\uFE0F?/g,'').trim();
                salvar(); atualizarNomes();
            }
        }

        if(nvOk){
            await finalizarPosLoginNuvem(rNv);
            if(fbOk&&fbDados) await sincronizarBackupFirebaseSupabase(fbDados);
            msgBox('conta-msg','Login efetuado com sucesso!',false);
            return;
        }
        if(fbOk){
            await sincronizarBackupFirebaseSupabase(fbDados);
            atualizarContaUI();
            msgBox('conta-msg','Login efetuado e salvo no Firebase e no backup Supabase!',false);
            return;
        }
        msgBox('conta-msg',(rFb&&rFb.erro)||(rNv&&rNv.erro)||'E-mail ou senha incorretos.',true);
    });
}

if($('btn-conta-google')){
    $('btn-conta-google').addEventListener('click', async ()=>{
        if(!window.PvpFirebaseAuth){ msgBox('conta-msg','Firebase indisponível no modo offline.',true); return; }
        msgBox('conta-msg','Abrindo login com Google...',false);
        const r=await PvpFirebaseAuth.entrarComGoogle();
        if(!aplicarPosLoginSocial(r,'Google')) return;
        if(r.dados&&r.dados.redirecionando) return;
        const backup=await sincronizarBackupFirebaseSupabase(r.dados);
        await sincronizarFirebaseComNuvem();
        atualizarContaUI();
        msgBox('conta-msg',(window.PvpNuvem&&PvpNuvem.perfil)||backup.ok
            ?'Conectado com Google e salvo no backup Supabase!'
            :'Conectado com Google! Conclua a ativação da nuvem Supabase abaixo para salvar progresso, ranking e amigos.',false);
    });
}

if($('btn-conta-github')){
    $('btn-conta-github').addEventListener('click', async ()=>{
        if(!window.PvpFirebaseAuth){ msgBox('conta-msg','Firebase indisponível no modo offline.',true); return; }
        msgBox('conta-msg','Abrindo login com GitHub...',false);
        const r=await PvpFirebaseAuth.entrarComGithub();
        if(!aplicarPosLoginSocial(r,'GitHub')) return;
        if(r.dados&&r.dados.redirecionando) return;
        const backup=await sincronizarBackupFirebaseSupabase(r.dados);
        await sincronizarFirebaseComNuvem();
        atualizarContaUI();
        msgBox('conta-msg',(window.PvpNuvem&&PvpNuvem.perfil)||backup.ok
            ?'Conectado com GitHub e salvo no backup Supabase!'
            :'Conectado com GitHub! Conclua a ativação da nuvem Supabase abaixo para salvar progresso, ranking e amigos.',false);
    });
}

if($('btn-conta-cadastrar')){
    $('btn-conta-cadastrar').addEventListener('click', async ()=>{
        if(!window.PvpFirebaseAuth&&!window.PvpNuvem){
            msgBox('conta-msg','Serviços indisponíveis no modo offline.',true);
            return;
        }
        const nome=($('conta-cad-nome')&&$('conta-cad-nome').value||'').trim();
        const identificador=($('conta-cad-id')&&$('conta-cad-id').value||'').trim();
        const idLimpo=identificador.replace(/^@/,'').toLowerCase();
        const email=($('conta-cad-email')&&$('conta-cad-email').value||'').trim();
        const senha=$('conta-cad-senha')?$('conta-cad-senha').value:'';
        if(!nome||!identificador||!email||senha.length<6){
            msgBox('conta-msg','Preencha nome, @identificador, e-mail e senha (mín. 6 caracteres).',true);
            return;
        }
        if(!/^[a-z0-9_]{3,20}$/.test(idLimpo)){
            msgBox('conta-msg','@identificador inválido (3–20 letras minúsculas, números ou _).',true);
            return;
        }
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
            msgBox('conta-msg','Informe um e-mail válido.',true);
            return;
        }
        msgBox('conta-msg','Criando conta...',false);

        let firebaseUid=null;
        let fbOk=false;
        let rFb=null;
        if(window.PvpFirebaseAuth){
            rFb=await PvpFirebaseAuth.cadastrarComEmail(email, senha, nome);
            if(!rFb.ok && /já está cadastrado/i.test(rFb.erro||'')){
                rFb=await PvpFirebaseAuth.entrarComEmail(email, senha);
            }
            if(rFb.ok&&rFb.dados){
                fbOk=true;
                firebaseUid=rFb.dados.uid||null;
                salvarSessaoLocal({
                    uid: firebaseUid||'',
                    email: rFb.dados.email||email,
                    nome: rFb.dados.nome||nome,
                    identificador: idLimpo,
                    fotoUrl: rFb.dados.fotoUrl||'',
                    provedor: rFb.dados.provedor||'password'
                });
                if(!C.nome){
                    C.nome=nome.replace(/\u2714\uFE0F?/g,'').trim();
                    salvar(); atualizarNomes();
                }
            }
        }

        let rNv=null;
        if(window.PvpNuvem){
            rNv=await PvpNuvem.cadastrarDireto({ nome, identificador: idLimpo, email, senha, firebaseUid });
        }

        if(rNv&&rNv.ok){
            await finalizarPosLoginNuvem(rNv);
            if(fbOk&&rFb&&rFb.dados){
                await sincronizarBackupFirebaseSupabase(rFb.dados,{ nome, email, identificador: idLimpo });
            }
            msgBox('conta-msg',fbOk?'Conta criada e salva no Firebase e no backup Supabase!':'Conta criada com sucesso!',false);
            return;
        }
        if(fbOk){
            const backup=await sincronizarBackupFirebaseSupabase(rFb&&rFb.dados,{ nome, email, identificador: idLimpo });
            atualizarContaUI();
            if(backup.ok){
                msgBox('conta-msg','Conta criada no Firebase e salva no backup Supabase!',false);
            } else {
                const avisoNv=rNv&&rNv.erro?(' (Nuvem: '+rNv.erro+')'):'';
                msgBox('conta-msg','Conta salva no Firebase!'+avisoNv,false);
            }
            return;
        }
        msgBox('conta-msg',(rNv&&rNv.erro)||(rFb&&rFb.erro)||'Não foi possível criar a conta.',true);
    });
}

if($('btn-conta-cad-codigo')){
    $('btn-conta-cad-codigo').addEventListener('click', async ()=>{
        if(!window.PvpNuvem){ msgBox('conta-msg','Supabase indisponível no modo offline.',true); return; }
        const nome=($('conta-cad-nome')&&$('conta-cad-nome').value||'').trim();
        const identificador=($('conta-cad-id')&&$('conta-cad-id').value||'').trim();
        const email=($('conta-cad-email')&&$('conta-cad-email').value||'').trim();
        const senha=$('conta-cad-senha')?$('conta-cad-senha').value:'';
        msgBox('conta-msg','Enviando código de 6 dígitos...',false);
        const r=await PvpNuvem.iniciarCadastro({ nome, identificador, email, senha });
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        if($('conta-bloco-codigo')) $('conta-bloco-codigo').classList.remove('hidden');
        msgBox('conta-msg','Código enviado para '+r.dados.email+'.',false);
    });
}

if($('btn-conta-confirmar-codigo')){
    $('btn-conta-confirmar-codigo').addEventListener('click', async ()=>{
        if(!window.PvpNuvem) return;
        const cod=($('conta-codigo-input')&&$('conta-codigo-input').value||'').trim();
        const nome=($('conta-cad-nome')&&$('conta-cad-nome').value||'').trim();
        const email=($('conta-cad-email')&&$('conta-cad-email').value||'').trim();
        const senha=$('conta-cad-senha')?$('conta-cad-senha').value:'';
        msgBox('conta-msg','Validando código...',false);
        const r=await PvpNuvem.confirmarCodigo(cod);
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        if(window.PvpFirebaseAuth&&email&&senha.length>=6){
            let rFb=await PvpFirebaseAuth.cadastrarComEmail(email, senha, nome);
            if(!rFb.ok && /já está cadastrado/i.test(rFb.erro||'')){
                rFb=await PvpFirebaseAuth.entrarComEmail(email, senha);
            }
            if(rFb.ok&&rFb.dados){
                salvarSessaoLocal({
                    uid: rFb.dados.uid||'',
                    email: rFb.dados.email||email,
                    nome: rFb.dados.nome||nome,
                    provedor: rFb.dados.provedor||'password'
                });
                await sincronizarBackupFirebaseSupabase(rFb.dados,{ nome, email });
            }
        }
        if($('conta-bloco-codigo')) $('conta-bloco-codigo').classList.add('hidden');
        msgBox('conta-msg','Conta verificada e criada!',false);
        await finalizarPosLoginNuvem(r);
    });
}

if($('btn-conta-reenviar-codigo')){
    $('btn-conta-reenviar-codigo').addEventListener('click', async ()=>{
        if(!window.PvpNuvem) return;
        const r=await PvpNuvem.reenviarCodigo();
        msgBox('conta-msg',r.ok?'Novo código enviado!':r.erro,!r.ok);
    });
}

if($('btn-conta-cancelar-codigo')){
    $('btn-conta-cancelar-codigo').addEventListener('click',()=>{
        if($('conta-bloco-codigo')) $('conta-bloco-codigo').classList.add('hidden');
        msgBox('conta-msg','');
    });
}

if($('btn-conta-esqueci-link')){
    $('btn-conta-esqueci-link').addEventListener('click',()=>{
        somClique();
        trocarAbaConta('recuperar');
        msgBox('conta-msg','');
        const loginEmail=($('conta-login-email')&&$('conta-login-email').value||'').trim();
        if(loginEmail&&$('conta-rec-email')&&!$('conta-rec-email').value){
            $('conta-rec-email').value=loginEmail;
        }
        if($('conta-rec-email')) $('conta-rec-email').focus();
    });
}

if($('btn-conta-voltar-login')){
    $('btn-conta-voltar-login').addEventListener('click',()=>{
        somClique();
        trocarAbaConta('login');
        msgBox('conta-msg','');
    });
}

if($('btn-conta-recuperar')){
    $('btn-conta-recuperar').addEventListener('click', async ()=>{
        if(!window.PvpFirebaseAuth&&!window.PvpNuvem){
            msgBox('conta-msg','Serviços indisponíveis no modo offline.',true);
            return;
        }
        const email=($('conta-rec-email')&&$('conta-rec-email').value||'').trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
            msgBox('conta-msg','Informe um e-mail válido.',true);
            return;
        }
        msgBox('conta-msg','Enviando e-mail de redefinição...',false);
        const [rFb, rNv] = await Promise.all([
            window.PvpFirebaseAuth ? PvpFirebaseAuth.redefinirSenha(email) : Promise.resolve(null),
            window.PvpNuvem ? PvpNuvem.esqueciSenha(email) : Promise.resolve(null)
        ]);
        if((rFb&&rFb.ok)||(rNv&&rNv.ok)){
            msgBox('conta-msg','E-mail de redefinição enviado para '+email+'! Verifique sua caixa de entrada e spam.',false);
        } else {
            msgBox('conta-msg',(rFb&&rFb.erro)||(rNv&&rNv.erro)||'Não foi possível enviar a redefinição.',true);
        }
    });
}

if($('btn-conta-salvar-nova-senha')){
    $('btn-conta-salvar-nova-senha').addEventListener('click', async ()=>{
        if(!window.PvpNuvem) return;
        const nova=$('conta-nova-senha-input')?$('conta-nova-senha-input').value:'';
        if(nova.length<6){ msgBox('conta-msg','A nova senha precisa ter pelo menos 6 caracteres.',true); return; }
        const r=await PvpNuvem.definirNovaSenha(nova);
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        if($('conta-bloco-nova-senha')) $('conta-bloco-nova-senha').classList.add('hidden');
        msgBox('conta-msg','Senha atualizada com sucesso!',false);
    });
}

if($('btn-conta-completar')){
    $('btn-conta-completar').addEventListener('click', async ()=>{
        if(!window.PvpNuvem) return;
        const nome=($('conta-comp-nome')&&$('conta-comp-nome').value||'').trim();
        const id=($('conta-comp-id')&&$('conta-comp-id').value||'').trim();
        const fbUid=window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario?PvpFirebaseAuth.usuario.uid:null;
        const r=await PvpNuvem.completarPerfil(nome,id,fbUid);
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        msgBox('conta-msg','Perfil criado na nuvem!',false);
        await finalizarPosLoginNuvem({ dados: { perfil: r.dados, precisaIdade: true } });
    });
}

if($('btn-conta-vincular-nuvem')){
    $('btn-conta-vincular-nuvem').addEventListener('click', async ()=>{
        if(!window.PvpNuvem||!window.PvpFirebaseAuth||!PvpFirebaseAuth.usuario) return;
        const fb=PvpFirebaseAuth.usuario;
        const id=($('conta-vinc-id')&&$('conta-vinc-id').value||'').trim().replace(/^@/,'').toLowerCase();
        const senha=$('conta-vinc-senha')?$('conta-vinc-senha').value:'';
        if(!fb.email){ msgBox('conta-msg','Sua conta social não forneceu e-mail.',true); return; }
        if(!/^[a-z0-9_]{3,20}$/.test(id)||senha.length<6){ msgBox('conta-msg','Informe @identificador válido e senha (mín. 6 caracteres).',true); return; }
        msgBox('conta-msg','Conectando nuvem...',false);
        let r=await PvpNuvem.entrar(fb.email, senha);
        if(!r.ok && /E-mail ou senha incorretos/i.test(r.erro||'')){
            r=await PvpNuvem.cadastrarDireto({
                email: fb.email,
                identificador: id,
                nome: fb.nome||C.nome||'Jogador',
                senha,
                firebaseUid: fb.uid
            });
        }
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        msgBox('conta-msg','Nuvem ativada e vinculada!',false);
        await finalizarPosLoginNuvem(r);
    });
}

if($('btn-conta-avatar')&&$('conta-avatar-input')){
    $('btn-conta-avatar').addEventListener('click',()=>$('conta-avatar-input').click());
    $('conta-avatar-input').addEventListener('change', async e=>{
        const arq=e.target.files&&e.target.files[0];
        if(!arq||!window.PvpNuvem) return;
        msgBox('conta-msg','Enviando foto...',false);
        const r=await PvpNuvem.enviarAvatar(arq);
        e.target.value='';
        if(!r.ok){ msgBox('conta-msg',r.erro,true); return; }
        msgBox('conta-msg','Foto atualizada!',false);
        atualizarContaUI();
    });
}

if($('btn-conta-definir-idade')){
    $('btn-conta-definir-idade').addEventListener('click',()=>abrirIdade(false));
}

if($('btn-conta-sincronizar')){
    $('btn-conta-sincronizar').addEventListener('click', async ()=>{
        if(!window.PvpNuvem||!PvpNuvem.perfil) return;
        PvpNuvem.salvarProgresso(montarSnapshotNuvem());
        const r=await PvpNuvem.descarregarProgresso();
        msgBox('conta-msg',r.ok?'Progresso salvo na nuvem!':(r.erro||'Falha ao salvar.'),!r.ok);
    });
}

if($('btn-conta-sair')){
    $('btn-conta-sair').addEventListener('click', async ()=>{
        removerPacoteOperador();
        ultimoSyncBackupFirebaseChave='';
        limparSessaoLocal();
        if(window.PvpNuvem) await PvpNuvem.sair();
        if(window.PvpFirebaseAuth) await PvpFirebaseAuth.sair();
        dadosAmigosCache={ amigos:[], recebidos:[], enviados:[] };
        naoLidasChat={};
        atualizarBadgeAmigos();
        msgBox('conta-msg','Você saiu da conta.',false);
        atualizarContaUI();
    });
}

/* ---------- eventos de Idade ---------- */
if($('btn-idade-confirmar')){
    $('btn-idade-confirmar').addEventListener('click', async ()=>{
        const idade=parseInt($('idade-input')?$('idade-input').value:'',10);
        if(!(idade>=5&&idade<=120)){
            msgBox('idade-msg','Informe uma idade válida entre 5 e 120.',true);
            return;
        }
        if(window.PvpNuvem&&PvpNuvem.perfil){
            msgBox('idade-msg','Salvando idade...',false);
            const r=await PvpNuvem.definirIdade(idade);
            if(!r.ok){ msgBox('idade-msg',r.erro,true); return; }
        }
        C.idade=idade;
        C.menor16=(idade<16);
        aplicarTravaIdade();
        idadeObrigatoria=false;
        salvar();
        sincronizarUI();
        atualizarContaUI();
        toast(C.menor16?'Idade salva. Sangue e gore desativados (<16 anos).':'Idade verificada!');
        showScreen('screen-main');
    });
}

if($('btn-idade-depois')){
    $('btn-idade-depois').addEventListener('click',()=>{
        idadeObrigatoria=false;
        showScreen('screen-main');
    });
}

/* ---------- Ranking Global ---------- */
function renderizarPilaresRanking(p){
    const cont=$('ranking-pilares'); if(!cont) return;
    cont.textContent='';
    const itens=[
        ['Moedas', p.moedas||0],
        ['Online', p.vitorias_multiplayer||0],
        ['Bot 1', p.vitorias_bot_1||0],
        ['Bot 2', p.vitorias_bot_2||0],
        ['Bot 3', p.vitorias_bot_3||0],
        ['Bot 4', p.vitorias_bot_4||0],
        ['Missões', p.missoes_concluidas||0]
    ];
    itens.forEach(([rot,val])=>{
        const sp=document.createElement('span');
        sp.className='pilar-chip';
        sp.textContent=rot+': '+val;
        cont.appendChild(sp);
    });
}

function criarBotaoAceitarDesafio(desafio, extraClasse){
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='btn-aceitar-desafio'+(extraClasse?' '+extraClasse:'');
    btn.textContent='⚔️ ACEITAR DESAFIO';
    btn.addEventListener('click', async e=>{
        e.stopPropagation();
        if(!desafio||!desafio.sala_codigo) return;
        if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()){ showScreen('screen-modes'); return; }
        if(!verificarTicketOnline()){ showScreen('screen-online-lobby'); return; }
        somClique();
        toast('Entrando no desafio de '+(desafio.nome||'jogador')+'...');
        await conectarSalaPorCodigo(desafio.sala_codigo, false, { mostrarConectando:false });
    });
    return btn;
}

async function abrirRanking(){
    showScreen('screen-ranking');
    const podium=$('ranking-podio'), lista=$('ranking-lista'), ativosBox=$('ranking-desafios-ativos');
    if(podium) podium.textContent='';
    if(lista) lista.textContent='';
    if(ativosBox){ ativosBox.textContent=''; ativosBox.classList.add('hidden'); }
    rankingDesafiosCache=new Map();

    const perfil=(window.PvpNuvem&&PvpNuvem.perfil)||null;
    if($('ranking-minha-pontuacao')){
        $('ranking-minha-pontuacao').textContent=String(perfil&&window.PvpNuvem?PvpNuvem.calcularPontuacao(perfil):0);
    }
    renderizarPilaresRanking(perfil||{});

    if(!window.PvpNuvem||!PvpNuvem.usuario){
        msgBox('ranking-msg','Entre na sua conta em nuvem para visualizar o ranking global.',true);
        return;
    }
    msgBox('ranking-msg','Carregando ranking...',false);
    const [r, rDesafios]=await Promise.all([
        PvpNuvem.carregarRanking(50),
        typeof PvpNuvem.listarDesafiosRanking==='function'?PvpNuvem.listarDesafiosRanking():Promise.resolve({ok:true,dados:[]})
    ]);
    if(!r.ok){ msgBox('ranking-msg',r.erro||'Falha ao carregar ranking.',true); return; }
    msgBox('ranking-msg','');

    const meuId=PvpNuvem.usuario?PvpNuvem.usuario.id:null;
    const listaDesafios=(rDesafios&&rDesafios.ok&&Array.isArray(rDesafios.dados))?rDesafios.dados:[];
    listaDesafios.forEach(d=>{ if(d&&d.user_id) rankingDesafiosCache.set(d.user_id, d); });

    if(ativosBox&&listaDesafios.length){
        const outrosDesafios=listaDesafios.filter(d=>d.user_id!==meuId);
        if(outrosDesafios.length){
            ativosBox.classList.remove('hidden');
            outrosDesafios.forEach(d=>{
                const chip=document.createElement('div');
                chip.className='ranking-desafio-chip';
                const txt=document.createElement('span');
                txt.textContent='⚔️ '+d.nome+' (@'+d.identificador+') está desafiando!';
                chip.appendChild(txt);
                chip.appendChild(criarBotaoAceitarDesafio(d));
                ativosBox.appendChild(chip);
            });
        }
    }

    const { top3, lista: jogadores, recompensas }=r.dados;
    const tamparEstado=window.PvpPrivacidade?PvpPrivacidade.obterTamparRanking():{tampar_tudo:false,jogadores_tampados:[]};
    const btnTamparTudo=$('btn-ranking-tampar-tudo');
    if(btnTamparTudo){
        btnTamparTudo.classList.toggle('ativo',!!tamparEstado.tampar_tudo);
        btnTamparTudo.setAttribute('aria-pressed',tamparEstado.tampar_tudo?'true':'false');
        btnTamparTudo.textContent=tamparEstado.tampar_tudo?'👁️ MOSTRAR TODOS':'🙈 TAMPAR TUDO';
    }
    const statusTampar=$('ranking-tampar-status');
    if(statusTampar){
        statusTampar.textContent=tamparEstado.tampar_tudo
            ? 'Todos os emotes e dados expositivos estão tampados.'
            : (tamparEstado.jogadores_tampados.length
                ? ('Jogadores ocultados manualmente: '+tamparEstado.jogadores_tampados.length)
                : 'Privacidade local no Ranking:');
    }
    if(podium){
        const medalhas={ 1:'🥇 1º', 2:'🥈 2º', 3:'🥉 3º' };
        top3.forEach(j=>{
            const tampado=j.id!==meuId && window.PvpPrivacidade && PvpPrivacidade.jogadorEstaTampado(j.id);
            const card=document.createElement('div');
            card.className='podio-card pos-'+j.posicao+(tampado?' tampado':'');
            const pos=document.createElement('div'); pos.className='podio-pos'; pos.textContent=medalhas[j.posicao]||('#'+j.posicao);
            const av=criarAvatarEl(j.avatar_url, j.nome);
            const nm=document.createElement('div'); nm.className='podio-nome'; nm.textContent=j.nome;
            const id=document.createElement('div'); id.className='podio-id'; id.textContent='@'+j.identificador;
            const pt=document.createElement('div'); pt.className='podio-pts'; pt.textContent=tampado?'🔒 Tampado':(j.pontuacao+' pts');
            card.appendChild(pos); card.appendChild(av); card.appendChild(nm); card.appendChild(id); card.appendChild(pt);
            if(recompensas&&recompensas[j.posicao]){
                const pr=document.createElement('div'); pr.className='podio-premio'; pr.textContent='Prêmio: '+recompensas[j.posicao]+' moedas';
                card.appendChild(pr);
            }
            const desafioPodio=rankingDesafiosCache.get(j.id);
            if(desafioPodio&&j.id!==meuId){
                card.appendChild(criarBotaoAceitarDesafio(desafioPodio,'podio-desafio-btn'));
            }
            if(meuId){
                card.classList.add('inspecionavel');
                card.title='Clique para ver detalhes sobre '+j.nome;
                card.addEventListener('click',ev=>{
                    if(ev.target&&ev.target.closest&&ev.target.closest('.btn-aceitar-desafio')) return;
                    somClique();
                    abrirDetalhesJogador(j.id);
                });
            }
            podium.appendChild(card);
        });
    }

    if(lista){
        if(!jogadores.length){
            msgBox('ranking-msg','Nenhum jogador pontuou ainda.',false);
            return;
        }
        jogadores.forEach(j=>{
            const tampado=j.id!==meuId && window.PvpPrivacidade && PvpPrivacidade.jogadorEstaTampado(j.id);
            const row=document.createElement('div');
            row.className='ranking-linha'+(j.id===meuId?' eu':'')+(meuId?' inspecionavel':'')+(tampado?' tampado':'');
            const esq=document.createElement('div'); esq.className='ranking-esq';
            const pos=document.createElement('span'); pos.className='ranking-pos'; pos.textContent='#'+j.posicao;
            const av=criarAvatarEl(j.avatar_url, j.nome);
            const tit=document.createElement('div'); tit.className='item-titulos';
            const nm=document.createElement('span'); nm.className='item-nome'; nm.textContent=j.nome;
            const sub=document.createElement('span'); sub.className='item-sub'; sub.textContent='@'+j.identificador;
            tit.appendChild(nm); tit.appendChild(sub);
            esq.appendChild(pos); esq.appendChild(av); esq.appendChild(tit);

            const dir=document.createElement('div'); dir.className='ranking-dir';
            const pts=document.createElement('div'); pts.className='ranking-pts'; pts.textContent=j.pontuacao+' pts';
            const meta=document.createElement('div'); meta.className='ranking-meta';
            if(tampado){
                meta.textContent='🙈 Tampado';
            } else {
                const txtMoedas=j.moedas==null?'🔒':(j.moedas+'🪙');
                const txtOnline=j.vitorias_multiplayer==null?'🔒':(j.vitorias_multiplayer+'⚔️');
                meta.textContent=txtMoedas+' · '+txtOnline;
            }
            dir.appendChild(pts); dir.appendChild(meta);
            if(meuId){
                const dica=document.createElement('span');
                dica.className='ranking-ver-dica';
                dica.textContent='Ver detalhes';
                dir.appendChild(dica);
                row.addEventListener('click',ev=>{
                    if(ev.target&&ev.target.closest&&ev.target.closest('.btn-aceitar-desafio')) return;
                    somClique();
                    abrirDetalhesJogador(j.id);
                });
            }
            const desafioLinha=rankingDesafiosCache.get(j.id);
            if(desafioLinha&&j.id!==meuId){
                dir.appendChild(criarBotaoAceitarDesafio(desafioLinha));
            }

            row.appendChild(esq); row.appendChild(dir);
            lista.appendChild(row);
        });
    }
}

function fecharDetalhesJogador(){
    const modal=$('modal-detalhes-jogador');
    if(modal) modal.classList.add('hidden');
}

function criarBlocoPrivado(titulo, cheio){
    const div=document.createElement('div');
    div.className='detalhes-bloco'+(cheio?' cheio':'');
    const h3=document.createElement('h3'); h3.textContent=titulo;
    const sp=document.createElement('span'); sp.className='detalhes-privado'; sp.textContent='🔒 Privado';
    div.appendChild(h3); div.appendChild(sp);
    return div;
}

async function abrirDetalhesJogador(alvoId){
    if(!window.PvpNuvem||!PvpNuvem.usuario){
        toast('Entre na sua conta em nuvem para ver detalhes de outros jogadores.');
        return;
    }
    const modal=$('modal-detalhes-jogador');
    const corpo=$('detalhes-jogador-corpo');
    if(!modal||!corpo) return;
    modal.classList.remove('hidden');
    corpo.innerHTML='';
    msgBox('detalhes-jogador-msg','Carregando perfil público...',false);
    if($('detalhes-jogador-nick')) $('detalhes-jogador-nick').textContent='...';
    if($('detalhes-jogador-id')) $('detalhes-jogador-id').textContent='@...';
    if($('detalhes-jogador-relacao')) $('detalhes-jogador-relacao').classList.add('hidden');

    const r=await PvpNuvem.obterDetalhesJogadorPublico(alvoId);
    if(!r||!r.ok||!r.dados){
        msgBox('detalhes-jogador-msg',(r&&r.erro)||'Não foi possível carregar os detalhes.',true);
        return;
    }
    msgBox('detalhes-jogador-msg','');
    const info=r.dados.jogador||{};
    const b=r.dados.blocos||{};

    if($('detalhes-jogador-nick')) $('detalhes-jogador-nick').textContent=info.nome||'Jogador';
    if($('detalhes-jogador-id')) $('detalhes-jogador-id').textContent='@'+(info.identificador||'—');
    const av=$('detalhes-jogador-avatar');
    if(av){
        av.innerHTML='';
        if(info.avatar_url){
            const img=document.createElement('img'); img.src=info.avatar_url; img.alt=info.nome||'Avatar';
            av.appendChild(img);
        } else {
            av.textContent=(info.nome||'?').trim().charAt(0).toUpperCase();
        }
    }
    const rel=$('detalhes-jogador-relacao');
    if(rel){
        if(info.eh_proprio){ rel.textContent='Você'; rel.classList.remove('hidden'); }
        else if(info.eh_amigo){ rel.textContent='Amigo'; rel.classList.remove('hidden'); }
        else { rel.classList.add('hidden'); }
    }

    const btnTamparEsp=$('btn-detalhes-tampar-jogador');
    const tampadoLocal=!info.eh_proprio && window.PvpPrivacidade && PvpPrivacidade.jogadorEstaTampado(info.id);
    const tampadoTudo=!info.eh_proprio && window.PvpPrivacidade && PvpPrivacidade.obterTamparRanking().tampar_tudo;
    if(btnTamparEsp){
        if(info.eh_proprio || !window.PvpPrivacidade){
            btnTamparEsp.classList.add('hidden');
            btnTamparEsp.onclick=null;
        } else {
            const espAtivo=PvpPrivacidade.jogadorTampadoEspecifico(info.id);
            btnTamparEsp.classList.remove('hidden');
            btnTamparEsp.classList.toggle('ativo', espAtivo);
            btnTamparEsp.setAttribute('aria-pressed', espAtivo?'true':'false');
            btnTamparEsp.textContent=espAtivo?'👁️ Mostrar este jogador':'🙈 Ocultar deste jogador';
            btnTamparEsp.onclick=()=>{
                somClique();
                PvpPrivacidade.alternarTamparJogadorRanking(info.id);
                abrirDetalhesJogador(info.id);
                abrirRanking();
            };
        }
    }

    if(tampadoLocal){
        const divT=document.createElement('div');
        divT.className='detalhes-bloco cheio';
        divT.innerHTML='<h3>Emote &amp; Dados Expositivos</h3>'+
            '<span class="detalhes-privado">🙈 Ocultado por você'+(tampadoTudo?' (modo "Tampar tudo" ativo)':' (ocultação específica ativa)')+'</span>'+
            '<p>O emote de provocação e os dados expositivos deste jogador estão ocultos localmente neste dispositivo.</p>';
        corpo.appendChild(divT);
        return;
    }

    // Emote de vitória equipado (farpa)
    if(!b.emote_equipado||b.emote_equipado.privado||!b.emote_equipado.visivel){
        corpo.appendChild(criarBlocoPrivado('Emote de Vitória (Farpa)', true));
    } else if(window.PvpEmotes){
        const de=(b.emote_equipado.dados&&b.emote_equipado.dados.emote_id)||'guerreiro';
        const emInfo=PvpEmotes.emoteInfo(de);
        const divE=document.createElement('div');
        divE.className='detalhes-bloco cheio';
        divE.innerHTML='<h3>Emote de Vitória (Farpa)</h3>';
        const wrapE=document.createElement('div');
        wrapE.className='detalhes-emote-card';
        const cvE=document.createElement('canvas');
        cvE.width=128; cvE.height=128; cvE.className='detalhes-emote-canvas';
        PvpEmotes.desenharMiniatura(cvE.getContext('2d'), emInfo.id, 128, 128);
        const txtE=document.createElement('div');
        txtE.innerHTML='<p><strong>'+emInfo.nome+'</strong></p><span class="detalhes-emote-frase">"'+emInfo.frase+'"</span>';
        wrapE.appendChild(cvE);
        wrapE.appendChild(txtE);
        divE.appendChild(wrapE);
        corpo.appendChild(divE);
    }

    const buscarDegrau=(pat,sub)=>{
        if(!window.PvpMaestriaPatentes||!Array.isArray(PvpMaestriaPatentes.ESCADA_PATENTES)) return null;
        return PvpMaestriaPatentes.ESCADA_PATENTES.find(d=>d.patente===pat&&d.subnivel===sub)||PvpMaestriaPatentes.ESCADA_PATENTES[0];
    };

    // Patente atual
    if(!b.patente_atual||b.patente_atual.privado||!b.patente_atual.visivel){
        corpo.appendChild(criarBlocoPrivado('Patente de Maestria'));
    } else {
        const dp=b.patente_atual.dados||{};
        const dObj=buscarDegrau(dp.patente_atual, Number(dp.subnivel_atual)||1);
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>Patente de Maestria</h3>';
        const row=document.createElement('div'); row.className='detalhes-patente-row';
        if(dObj&&window.PvpMaestriaPatentes){
            const wrap=document.createElement('div');
            wrap.innerHTML=PvpMaestriaPatentes.renderizarEscudoSvg(dObj, 54);
            row.appendChild(wrap);
        }
        const txt=document.createElement('div');
        txt.innerHTML='<p><strong>'+(dObj?dObj.nome:(dp.patente_atual||'Recruta'))+'</strong></p><p>Temporada '+(dp.temporada_atual||'—')+' · '+(dp.pontos_patente||0)+' pts</p>';
        row.appendChild(txt);
        div.appendChild(row);
        corpo.appendChild(div);
    }

    // Ranking Global
    if(!b.ranking_global||b.ranking_global.privado||!b.ranking_global.visivel){
        corpo.appendChild(criarBlocoPrivado('Ranking Global'));
    } else {
        const dr=b.ranking_global.dados||{};
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>Ranking Global</h3><p>Posição: <strong>#'+(dr.posicao||'—')+'</strong></p><p>Pontuação justa: <strong>'+(dr.pontuacao||0)+' pts</strong></p>';
        corpo.appendChild(div);
    }

    // LâminaCoins
    if(!b.laminacoins||b.laminacoins.privado||!b.laminacoins.visivel){
        corpo.appendChild(criarBlocoPrivado('LâminaCoins'));
    } else {
        const dm=b.laminacoins.dados||{};
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>LâminaCoins</h3><p><strong>'+(dm.moedas||0)+' 🪙</strong></p>';
        corpo.appendChild(div);
    }

    // Partidas totais
    if(!b.partidas_totais||b.partidas_totais.privado||!b.partidas_totais.visivel){
        corpo.appendChild(criarBlocoPrivado('Partidas Totais'));
    } else {
        const dp=b.partidas_totais.dados||{};
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>Partidas Totais</h3><p>Total: <strong>'+(dp.partidas_totais||0)+'</strong></p><p>Vitórias: <strong>'+(dp.vitorias_totais||0)+'</strong> · Derrotas: <strong>'+(dp.derrotas_totais||0)+'</strong></p>';
        corpo.appendChild(div);
    }

    // Partidas online
    if(!b.partidas_online||b.partidas_online.privado||!b.partidas_online.visivel){
        corpo.appendChild(criarBlocoPrivado('Partidas Online'));
    } else {
        const do_=b.partidas_online.dados||{};
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>Partidas Online</h3><p>Vitórias: <strong>'+(do_.vitorias_online||0)+'</strong> · Derrotas: <strong>'+(do_.derrotas_online||0)+'</strong></p>';
        corpo.appendChild(div);
    }

    // Métricas extras de arena
    if(!b.metricas_extras||b.metricas_extras.privado||!b.metricas_extras.visivel){
        corpo.appendChild(criarBlocoPrivado('Métricas Extras de Arena'));
    } else {
        const de=b.metricas_extras.dados||{};
        const tempoTxt=window.PvpPrivacidade?PvpPrivacidade.formatarTempoDuelo(de.tempo_total_duelo_seg||0):(Math.round(de.tempo_total_duelo_seg||0)+'s');
        const div=document.createElement('div'); div.className='detalhes-bloco';
        div.innerHTML='<h3>Métricas Extras de Arena</h3><p>Taxa de vitória: <strong>'+(de.taxa_vitoria_pct||0)+'%</strong> · Máx. sequência: <strong>'+(de.sequencia_max_vitorias||0)+'</strong></p><p>Dano total: <strong>'+(de.dano_total_causado||0)+'</strong> · Tempo em duelo: <strong>'+tempoTxt+'</strong></p>';
        corpo.appendChild(div);
    }

    // Bots detalhado
    if(!b.bots_detalhado||b.bots_detalhado.privado||!b.bots_detalhado.visivel){
        corpo.appendChild(criarBlocoPrivado('Desempenho contra Bots', true));
    } else {
        const db=b.bots_detalhado.dados||{};
        const div=document.createElement('div'); div.className='detalhes-bloco cheio';
        div.innerHTML='<h3>Desempenho contra Bots</h3><div class="detalhes-bots-grid">'+
            '<div class="detalhes-bot-pill">Fácil: <strong>'+((db.facil&&db.facil.vitorias)||0)+'V / '+((db.facil&&db.facil.derrotas)||0)+'D</strong></div>'+
            '<div class="detalhes-bot-pill">Médio: <strong>'+((db.medio&&db.medio.vitorias)||0)+'V / '+((db.medio&&db.medio.derrotas)||0)+'D</strong></div>'+
            '<div class="detalhes-bot-pill">Difícil: <strong>'+((db.dificil&&db.dificil.vitorias)||0)+'V / '+((db.dificil&&db.dificil.derrotas)||0)+'D</strong></div>'+
            '<div class="detalhes-bot-pill">Impossível: <strong>'+((db.impossivel&&db.impossivel.vitorias)||0)+'V / '+((db.impossivel&&db.impossivel.derrotas)||0)+'D</strong></div>'+
        '</div>';
        corpo.appendChild(div);
    }

    // Histórico mensal de patentes
    if(!b.historico_patentes||b.historico_patentes.privado||!b.historico_patentes.visivel){
        corpo.appendChild(criarBlocoPrivado('Histórico Mensal de Patentes', true));
    } else {
        const hist=Array.isArray(b.historico_patentes.dados)?b.historico_patentes.dados:[];
        const div=document.createElement('div'); div.className='detalhes-bloco cheio';
        div.innerHTML='<h3>Histórico Mensal de Patentes</h3>';
        if(!hist.length){
            const p=document.createElement('p'); p.textContent='Nenhuma temporada encerrada ainda.';
            div.appendChild(p);
        } else {
            const strip=document.createElement('div'); strip.className='detalhes-hist-strip';
            hist.forEach(item=>{
                const dObj=buscarDegrau(item.patente_alcancada, Number(item.subnivel_alcancado)||1);
                const card=document.createElement('div'); card.className='detalhes-hist-item';
                card.innerHTML=(dObj&&window.PvpMaestriaPatentes?PvpMaestriaPatentes.renderizarEscudoSvg(dObj,38):'')+
                    '<strong>'+item.temporada_id+'</strong>'+
                    '<span>'+item.codigo_alcancado+' · Pico '+item.pico_codigo+'</span>';
                strip.appendChild(card);
            });
            div.appendChild(strip);
        }
        corpo.appendChild(div);
    }

    // Amigos (com camada adicional anti-exposição no frontend)
    if(!b.amigos||b.amigos.privado||!b.amigos.visivel){
        corpo.appendChild(criarBlocoPrivado('Amigos', true));
    } else {
        const da=b.amigos.dados||{};
        const meuId=PvpNuvem.usuario?PvpNuvem.usuario.id:null;
        const visiveis=window.PvpPrivacidade
            ? PvpPrivacidade.filtrarAmigosVisiveis(da.amigos_visiveis||[], meuId)
            : (Array.isArray(da.amigos_visiveis)?da.amigos_visiveis:[]);
        const div=document.createElement('div'); div.className='detalhes-bloco cheio';
        div.innerHTML='<h3>Amigos ('+(da.total_amigos||0)+')</h3>';
        if(!visiveis.length){
            const p=document.createElement('p');
            p.textContent=(da.total_amigos||0)>0?'Nenhum amigo visível (privacidade anti-exposição ativa).':'Nenhum amigo adicionado ainda.';
            div.appendChild(p);
        } else {
            const wrap=document.createElement('div'); wrap.className='detalhes-amigos-lista';
            visiveis.forEach(a=>{
                const chip=document.createElement('span'); chip.className='detalhes-amigo-chip';
                chip.textContent=a.nome+' (@'+a.identificador+')';
                wrap.appendChild(chip);
            });
            div.appendChild(wrap);
        }
        corpo.appendChild(div);
    }
}

if($('btn-fechar-detalhes-jogador')) $('btn-fechar-detalhes-jogador').addEventListener('click', fecharDetalhesJogador);
if($('modal-detalhes-jogador')) $('modal-detalhes-jogador').addEventListener('click', ev=>{
    if(ev.target===$('modal-detalhes-jogador')) fecharDetalhesJogador();
});

if($('btn-ranking-atualizar')) $('btn-ranking-atualizar').addEventListener('click', abrirRanking);
if($('btn-ranking-tampar-tudo')) $('btn-ranking-tampar-tudo').addEventListener('click', ()=>{
    if(!window.PvpPrivacidade) return;
    somClique();
    const atual=PvpPrivacidade.obterTamparRanking().tampar_tudo;
    PvpPrivacidade.definirTamparTudoRanking(!atual);
    toast(!atual?'Todos os emotes e dados expositivos foram tampados.':'Exibição do Ranking restaurada.');
    abrirRanking();
});
if($('btn-ranking-desafiar')){
    $('btn-ranking-desafiar').addEventListener('click', async ()=>{
        if(!window.PvpNuvem||!PvpNuvem.usuario||!PvpNuvem.perfil){
            toast('Entre na sua conta em nuvem para lançar um desafio no Ranking.');
            return;
        }
        if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()){ showScreen('screen-modes'); return; }
        if(!verificarTicketOnline()){ showScreen('screen-online-lobby'); return; }
        somClique();
        const cod=gerarCodigoSala();
        const pub=await PvpNuvem.publicarDesafioRanking(cod);
        if(!pub.ok){
            toast(pub.erro||'Não foi possível publicar desafio no Ranking.');
            return;
        }
        desafioRankingAtivo=true;
        await conectarServidorOnline(true, {
            codigoCustom:cod,
            preservarDesafio:true,
            esperaTitulo:'DESAFIO ABERTO NO RANKING',
            esperaSub:'Seu desafio está visível para todos no Ranking Global! A partida começa assim que alguém aceitar (ou informe o código '+cod+').'
        });
    });
}

/* ---------- Amigos & Chat Realtime ---------- */
function trocarAbaAmigos(aba){
    abaAmigos=aba;
    document.querySelectorAll('.amigos-aba').forEach(b=>{
        const on=b.dataset.amigosAba===aba;
        b.classList.toggle('on', on); b.setAttribute('aria-selected', on?'true':'false');
    });
    renderizarListaAmigos();
}

function renderizarListaAmigos(){
    const lista=$('amigos-lista'); if(!lista) return;
    lista.textContent='';
    const itens=dadosAmigosCache[abaAmigos]||[];
    if(!itens.length){
        const p=document.createElement('p');
        p.className='nuvem-ajuda';
        p.style.textAlign='center';
        p.textContent=abaAmigos==='amigos'?'Você ainda não adicionou amigos.'
            :(abaAmigos==='recebidos'?'Nenhum pedido recebido no momento.':'Nenhum pedido enviado pendente.');
        lista.appendChild(p);
        return;
    }

    itens.forEach(item=>{
        const card=document.createElement('div'); card.className='amigo-card';
        const esq=document.createElement('div'); esq.className='amigo-esq';
        esq.appendChild(criarAvatarEl(item.avatar_url, item.nome));
        const tit=document.createElement('div'); tit.className='item-titulos';
        const nm=document.createElement('span'); nm.className='item-nome'; nm.textContent=item.nome;
        const sub=document.createElement('span'); sub.className='item-sub'; sub.textContent='@'+item.identificador+' · '+(item.pontuacao||0)+' pts';
        tit.appendChild(nm); tit.appendChild(sub);
        esq.appendChild(tit);

        const ac=document.createElement('div'); ac.className='amigo-acoes';
        if(abaAmigos==='amigos'){
            const btnChat=document.createElement('button'); btnChat.type='button'; btnChat.className='btn-destaque';
            const nl=naoLidasChat[item.id]||0;
            btnChat.textContent=nl?('CHAT ('+nl+')'):'CHAT';
            btnChat.addEventListener('click',()=>abrirChat(item));

            const btnRem=document.createElement('button'); btnRem.type='button'; btnRem.className='btn-perigo';
            btnRem.textContent='REMOVER';
            btnRem.addEventListener('click', async ()=>{
                const r=await PvpNuvem.removerAmigo(item.amizadeId);
                if(!r.ok){ msgBox('amigo-msg',r.erro,true); return; }
                await abrirAmigos();
            });
            ac.appendChild(btnChat); ac.appendChild(btnRem);
        } else if(abaAmigos==='recebidos'){
            const btnAc=document.createElement('button'); btnAc.type='button'; btnAc.className='btn-destaque';
            btnAc.textContent='ACEITAR';
            btnAc.addEventListener('click', async ()=>{
                const r=await PvpNuvem.responderPedido(item.amizadeId, true);
                if(!r.ok){ msgBox('amigo-msg',r.erro,true); return; }
                await abrirAmigos();
            });
            const btnRec=document.createElement('button'); btnRec.type='button'; btnRec.className='btn-perigo';
            btnRec.textContent='RECUSAR';
            btnRec.addEventListener('click', async ()=>{
                const r=await PvpNuvem.responderPedido(item.amizadeId, false);
                if(!r.ok){ msgBox('amigo-msg',r.erro,true); return; }
                await abrirAmigos();
            });
            ac.appendChild(btnAc); ac.appendChild(btnRec);
        } else {
            const btnCan=document.createElement('button'); btnCan.type='button'; btnCan.className='btn-perigo';
            btnCan.textContent='CANCELAR';
            btnCan.addEventListener('click', async ()=>{
                const r=await PvpNuvem.removerAmigo(item.amizadeId);
                if(!r.ok){ msgBox('amigo-msg',r.erro,true); return; }
                await abrirAmigos();
            });
            ac.appendChild(btnCan);
        }
        card.appendChild(esq); card.appendChild(ac);
        lista.appendChild(card);
    });
}

async function abrirAmigos(){
    showScreen('screen-amigos');
    msgBox('amigo-msg','');
    const semConta=!(window.PvpNuvem&&PvpNuvem.usuario&&PvpNuvem.perfil);
    if($('amigos-sem-conta')) $('amigos-sem-conta').classList.toggle('hidden', !semConta);
    if($('amigos-lista')) $('amigos-lista').classList.toggle('hidden', semConta);
    if(semConta) return;

    const r=await PvpNuvem.listarAmigos();
    if(!r.ok){ msgBox('amigo-msg',r.erro||'Erro ao carregar amigos.',true); return; }
    dadosAmigosCache=r.dados;
    atualizarBadgeAmigos();
    renderizarListaAmigos();
}

document.querySelectorAll('.amigos-aba').forEach(b=>{
    b.addEventListener('click',()=>{ somClique(); trocarAbaAmigos(b.dataset.amigosAba); });
});

if($('btn-amigos-ir-conta')) $('btn-amigos-ir-conta').addEventListener('click', abrirConta);
if($('btn-amigos-atualizar')) $('btn-amigos-atualizar').addEventListener('click', abrirAmigos);

if($('btn-amigo-adicionar')){
    $('btn-amigo-adicionar').addEventListener('click', async ()=>{
        if(!window.PvpNuvem||!PvpNuvem.usuario){ msgBox('amigo-msg','Entre na conta em nuvem primeiro.',true); return; }
        const id=($('amigo-busca-input')&&$('amigo-busca-input').value||'').trim();
        if(!id){ msgBox('amigo-msg','Digite o @identificador do jogador.',true); return; }
        const r=await PvpNuvem.adicionarAmigo(id);
        if(!r.ok){ msgBox('amigo-msg',r.erro,true); return; }
        if($('amigo-busca-input')) $('amigo-busca-input').value='';
        msgBox('amigo-msg','Pedido enviado para @'+r.dados.identificador+'!',false);
        await abrirAmigos();
    });
}

/* ---------- Modal de Chat ---------- */
function anexarMensagemChat(msg){
    const box=$('chat-mensagens'); if(!box) return;
    const vazio=box.querySelector('.chat-vazio');
    if(vazio) vazio.remove();

    const meuId=window.PvpNuvem&&PvpNuvem.usuario?PvpNuvem.usuario.id:null;
    const ehMinha=msg.de===meuId;
    const bolha=document.createElement('div');
    bolha.className='chat-bolha'+(ehMinha?' eu':'')+(msg.tipo==='convite'?' convite':'');

    const txt=document.createElement('div');
    if(msg.tipo==='convite'){
        const codMatch=String(msg.conteudo||'').toUpperCase().match(/\b[A-Z0-9]{4}\b/);
        txt.textContent=ehMinha?('⚔️ Convite enviado (Sala '+(codMatch?codMatch[0]:msg.conteudo)+')')
                                :('⚔️ Convite para duelo! Sala: '+(codMatch?codMatch[0]:msg.conteudo));
        bolha.appendChild(txt);
        if(!ehMinha&&codMatch){
            const ac=document.createElement('div'); ac.className='chat-convite-acoes';
            const btn=document.createElement('button'); btn.type='button'; btn.className='btn-destaque';
            btn.textContent='ENTRAR NA SALA '+codMatch[0];
            btn.addEventListener('click',()=>{
                fecharChat();
                if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()){ showScreen('screen-modes'); return; }
                if(!verificarTicketOnline()){ showScreen('screen-online-lobby'); return; }
                if($('room-code-input')) $('room-code-input').value=codMatch[0];
                conectarServidorOnline(false);
            });
            ac.appendChild(btn);
            bolha.appendChild(ac);
        }
    } else {
        txt.textContent=msg.conteudo||'';
        bolha.appendChild(txt);
    }

    const hr=document.createElement('span'); hr.className='chat-hora';
    try{ hr.textContent=new Date(msg.criada_em).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }catch(e){ hr.textContent=''; }
    bolha.appendChild(hr);

    ultimasMensagensChat.push({
        autor: ehMinha ? 'eu' : ((chatAmigoAtual && chatAmigoAtual.nome) || 'amigo'),
        tipo: msg.tipo || 'texto',
        conteudo: msg.conteudo || '',
        criada_em: msg.criada_em || null
    });
    if(ultimasMensagensChat.length>8) ultimasMensagensChat.shift();
    if(window.PvpDenuncia&&typeof PvpDenuncia.registrarMensagensRecentes==='function'){
        PvpDenuncia.registrarMensagensRecentes(ultimasMensagensChat);
    }

    box.appendChild(bolha);
    box.scrollTop=box.scrollHeight;
}

async function abrirChat(amigo){
    if(!window.PvpNuvem||!PvpNuvem.usuario) return;
    chatAmigoAtual=amigo;
    ultimasMensagensChat=[];
    if(window.PvpDenuncia&&typeof PvpDenuncia.registrarMensagensRecentes==='function') PvpDenuncia.registrarMensagensRecentes([]);
    delete naoLidasChat[amigo.id];
    atualizarBadgeAmigos();
    renderizarListaAmigos();

    if($('chat-amigo-nome')) $('chat-amigo-nome').textContent=amigo.nome;
    if($('chat-amigo-id')) $('chat-amigo-id').textContent='@'+amigo.identificador;
    msgBox('chat-erro','');

    const box=$('chat-mensagens');
    if(box){ box.textContent=''; const p=document.createElement('p'); p.className='chat-vazio'; p.textContent='Carregando mensagens...'; box.appendChild(p); }
    if($('painel-chat')) $('painel-chat').classList.remove('hidden');

    const r=await PvpNuvem.historicoChat(amigo.id, 50);
    if(!r.ok){ msgBox('chat-erro',r.erro,true); return; }
    if(box){
        box.textContent='';
        if(!r.dados.length){
            const p=document.createElement('p'); p.className='chat-vazio'; p.textContent='Nenhuma mensagem ainda. Diga olá!'; box.appendChild(p);
        } else {
            r.dados.forEach(anexarMensagemChat);
        }
    }
    if($('chat-input')) $('chat-input').focus();
}

function fecharChat(){
    chatAmigoAtual=null;
    ultimasMensagensChat=[];
    if(window.PvpDenuncia&&typeof PvpDenuncia.registrarMensagensRecentes==='function') PvpDenuncia.registrarMensagensRecentes([]);
    if($('painel-chat')) $('painel-chat').classList.add('hidden');
}

if($('btn-fechar-chat')) $('btn-fechar-chat').addEventListener('click', fecharChat);
if($('painel-chat')){
    $('painel-chat').addEventListener('click',e=>{ if(e.target===$('painel-chat')) fecharChat(); });
}

const CHAVE_LOGS_IA = 'pvp_livre_ia_permissoes_logs_v1';
const ESCOPOS_IA_INFO = {
    rankings: 'Menu: Rankings',
    conta: 'Menu: Conta',
    amigos: 'Menu: Amigos',
    loja: 'Menu: Loja',
    loja_personagem: 'Loja > Personagem',
    loja_espada: 'Loja > Espada',
    loja_escudo: 'Loja > Escudo',
    modos_bot: 'Menu: Jogar > Dificuldade do Robô',
    missoes: 'Menu: Missões da Arena',
    online_lobby: 'Menu: Jogar Online (Tickets)',
    replays: 'Menu: Replays Locais',
    config_menu: 'Menu: Configurações',
    config_video: 'Configurações > Gráficos',
    config_controles: 'Configurações > Controles',
    config_audio: 'Configurações > Áudio',
    config_jogo: 'Configurações > Jogo (Geral)'
};
let iaAcaoEmExecucao = false;
let iaLogsCache = [];
try{
    const logsBrutos = localStorage.getItem(CHAVE_LOGS_IA);
    if(logsBrutos){ const parsed=JSON.parse(logsBrutos); if(Array.isArray(parsed)) iaLogsCache=parsed.slice(0,30); }
}catch(_e){}

function garantirEstruturaIaConfig(){
    if(!C.iaInteracao||typeof C.iaInteracao!=='object') C.iaInteracao={ habilitada:false, permissoes:{} };
    C.iaInteracao.habilitada=!!C.iaInteracao.habilitada;
    if(!C.iaInteracao.permissoes||typeof C.iaInteracao.permissoes!=='object') C.iaInteracao.permissoes={};
    Object.keys(ESCOPOS_IA_INFO).forEach(k=>{ C.iaInteracao.permissoes[k]=!!C.iaInteracao.permissoes[k]; });
    return C.iaInteracao;
}

function salvarLogsIaLocais(){
    try{ localStorage.setItem(CHAVE_LOGS_IA, JSON.stringify(iaLogsCache.slice(0,30))); }catch(_e){}
}

function sincronizarPermissoesIaComNuvem(){
    const cfg=garantirEstruturaIaConfig();
    if(window.PvpNuvem&&PvpNuvem.perfil&&typeof PvpNuvem.salvarPermissoesIA==='function'){
        PvpNuvem.salvarPermissoesIA(cfg.habilitada, cfg.permissoes).catch(()=>{});
    }
}

function registrarLogIa(escopo, acao, decisao, detalhes){
    const esc=String(escopo||'geral');
    const rotulo=ESCOPOS_IA_INFO[esc]||(esc==='chave_mestre'?'Chave Mestre da IA':esc);
    const entrada={
        escopo:esc,
        escopo_rotulo:rotulo,
        acao:String(acao||'Interação na interface'),
        decisao:String(decisao||'negado'),
        detalhes:(detalhes&&typeof detalhes==='object')?detalhes:{},
        criado_em:new Date().toISOString()
    };
    iaLogsCache.unshift(entrada);
    if(iaLogsCache.length>30) iaLogsCache.length=30;
    salvarLogsIaLocais();
    if(window.PvpNuvem&&PvpNuvem.perfil&&typeof PvpNuvem.registrarLogPermissaoIA==='function'){
        PvpNuvem.registrarLogPermissaoIA(entrada).catch(()=>{});
    }
    renderizarGerenciadorPermissoesIa();
}

function definirChaveMestreIa(habilitada){
    const cfg=garantirEstruturaIaConfig();
    cfg.habilitada=!!habilitada;
    sincronizarPermissoesIaComNuvem();
    registrarLogIa(
        'chave_mestre',
        cfg.habilitada?'Ativou interação da IA com a conta':'Desativou interação da IA com a conta',
        cfg.habilitada?'chave_mestre_on':'chave_mestre_off',
        {}
    );
    renderizarGerenciadorPermissoesIa();
}

function revogarPermissaoIa(escopo){
    const cfg=garantirEstruturaIaConfig();
    if(!(escopo in cfg.permissoes)||!cfg.permissoes[escopo]) return;
    cfg.permissoes[escopo]=false;
    salvar();
    sincronizarPermissoesIaComNuvem();
    registrarLogIa(escopo, 'Permissão revogada manualmente nas Configurações', 'revogado', {});
    sincronizarUI();
    toast('Permissão revogada para '+(ESCOPOS_IA_INFO[escopo]||escopo)+'.');
}

function revogarTodasPermissoesIa(){
    const cfg=garantirEstruturaIaConfig();
    const ativas=Object.keys(cfg.permissoes).filter(k=>cfg.permissoes[k]);
    if(!ativas.length) return;
    ativas.forEach(k=>{ cfg.permissoes[k]=false; });
    salvar();
    sincronizarPermissoesIaComNuvem();
    registrarLogIa('geral', 'Revogou todas as permissões salvas ('+ativas.length+')', 'revogado', { escopos:ativas });
    sincronizarUI();
    toast('Todas as permissões da IA foram revogadas.');
}

function rotuloDecisaoIa(decisao){
    switch(decisao){
        case 'permitido_sempre': return 'Permitido sempre';
        case 'permitido_unico': return 'Permitido (1x)';
        case 'negado': return 'Negado';
        case 'revogado': return 'Revogado';
        case 'chave_mestre_on': return 'Chave ativada';
        case 'chave_mestre_off': return 'Chave desativada';
        default: return decisao||'—';
    }
}

function renderizarGerenciadorPermissoesIa(){
    const box=$('cfg-ia-permissoes-box');
    if(!box) return;
    const cfg=garantirEstruturaIaConfig();
    const liberadas=Object.keys(ESCOPOS_IA_INFO).filter(k=>!!cfg.permissoes[k]);

    box.textContent='';
    const cab=document.createElement('div');
    cab.className='ia-perm-cabecalho';
    const tit=document.createElement('span');
    tit.className='ia-perm-titulo';
    tit.textContent='Permissões granulares salvas ('+liberadas.length+')';
    cab.appendChild(tit);

    if(liberadas.length){
        const btnTudo=document.createElement('button');
        btnTudo.type='button';
        btnTudo.className='ia-perm-btn-limpar';
        btnTudo.textContent='Revogar todas';
        btnTudo.addEventListener('click', revogarTodasPermissoesIa);
        cab.appendChild(btnTudo);
    }
    box.appendChild(cab);

    const lista=document.createElement('div');
    lista.className='ia-perm-lista';
    if(!liberadas.length){
        const vazio=document.createElement('p');
        vazio.className='ia-perm-vazio';
        vazio.textContent='Nenhuma permissão permanente salva. A IA sempre perguntará antes de abrir cada menu ou subaba.';
        lista.appendChild(vazio);
    } else {
        liberadas.forEach(esc=>{
            const item=document.createElement('div');
            item.className='ia-perm-item';
            const nm=document.createElement('span');
            nm.className='ia-perm-item-nome';
            nm.textContent=ESCOPOS_IA_INFO[esc]||esc;
            const btnRev=document.createElement('button');
            btnRev.type='button';
            btnRev.className='ia-perm-btn-revogar';
            btnRev.dataset.escopo=esc;
            btnRev.textContent='Revogar';
            btnRev.addEventListener('click',()=>revogarPermissaoIa(esc));
            item.appendChild(nm);
            item.appendChild(btnRev);
            lista.appendChild(item);
        });
    }
    box.appendChild(lista);

    const subLog=document.createElement('div');
    subLog.className='ia-log-subtitulo';
    subLog.textContent='Registro recente de autorizações';
    box.appendChild(subLog);

    const logLista=document.createElement('div');
    logLista.className='ia-log-lista';
    const recentes=iaLogsCache.slice(0,8);
    if(!recentes.length){
        const semLog=document.createElement('p');
        semLog.className='ia-perm-vazio';
        semLog.textContent='Nenhuma decisão registrada ainda.';
        logLista.appendChild(semLog);
    } else {
        recentes.forEach(lg=>{
            const row=document.createElement('div');
            row.className='ia-log-item';
            let dataStr='';
            try{ dataStr=new Date(lg.criado_em).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(_e){}
            const principal=document.createElement('div');
            principal.textContent=(lg.escopo_rotulo||lg.escopo)+' — '+rotuloDecisaoIa(lg.decisao);
            const meta=document.createElement('div');
            meta.className='ia-log-meta';
            meta.textContent=(dataStr?dataStr+' · ':'')+(lg.acao||'');
            row.appendChild(principal);
            row.appendChild(meta);
            logLista.appendChild(row);
        });
    }
    box.appendChild(logLista);
}

function definirTravaSuporteIA(ativo, statusTexto){
    iaAcaoEmExecucao=!!ativo;
    const painel=$('painel-suporte-ia');
    const cont=$('game-container');
    const badge=$('suporte-ia-status-trava');
    const btnFechar=$('btn-fechar-suporte');
    const btnDen=$('btn-suporte-denunciar');

    if(painel) painel.classList.toggle('ia-executando', iaAcaoEmExecucao);
    if(cont) cont.classList.toggle('ia-travado', iaAcaoEmExecucao);
    if(btnFechar) btnFechar.disabled=iaAcaoEmExecucao;
    if(btnDen) btnDen.disabled=iaAcaoEmExecucao;
    if(badge){
        if(iaAcaoEmExecucao){
            badge.textContent=statusTexto||'Executando na tela...';
            badge.classList.remove('hidden');
        } else {
            badge.textContent='Executando na tela...';
            badge.classList.add('hidden');
        }
    }
}

function atualizarCabecalhoSuporte(){
    const badge=$('badge-suporte-modo');
    const btnUp=$('btn-desbloquear-suporte-completo');
    const precoSpan=$('suporte-upgrade-preco');
    const preco=(window.CONFIG_ECONOMIA&&CONFIG_ECONOMIA.recursos&&CONFIG_ECONOMIA.recursos.suporteCompleto)?CONFIG_ECONOMIA.recursos.suporteCompleto.compra:90;
    const completo=!!(window.PvpProgressao&&typeof PvpProgressao.suporteCompletoDesbloqueado==='function'&&PvpProgressao.suporteCompletoDesbloqueado());
    if(precoSpan) precoSpan.textContent=String(preco);
    if(badge){
        badge.textContent=completo?'⭐ Completo':'Básico';
        badge.classList.toggle('completo',completo);
    }
    if(btnUp) btnUp.classList.toggle('hidden',completo);
}

function notificarModoSuporteIframe(){
    const iframe=$('iframe-suporte-ia');
    if(!iframe||!iframe.contentWindow) return;
    const completo=!!(window.PvpProgressao&&typeof PvpProgressao.suporteCompletoDesbloqueado==='function'&&PvpProgressao.suporteCompletoDesbloqueado());
    const preco=(window.CONFIG_ECONOMIA&&CONFIG_ECONOMIA.recursos&&CONFIG_ECONOMIA.recursos.suporteCompleto)?CONFIG_ECONOMIA.recursos.suporteCompleto.compra:90;
    const origem=(window.location.origin&&window.location.origin!=='null')?window.location.origin:'*';
    try{ iframe.contentWindow.postMessage({ tipo:'pvp_suporte_modo', completo, preco }, origem); }catch(_e){}
}

function abrirSuporteIA(){
    const painel=$('painel-suporte-ia'), iframe=$('iframe-suporte-ia');
    if(!painel) return;
    atualizarCabecalhoSuporte();
    if(iframe&&(!iframe.getAttribute('src')||iframe.getAttribute('src')==='about:blank')){
        iframe.setAttribute('src','../chat/suporte.html');
    }
    painel.classList.remove('hidden');
    sincronizarBadgeCriador();
    notificarModoSuporteIframe();
}

if($('btn-desbloquear-suporte-completo')){
    $('btn-desbloquear-suporte-completo').addEventListener('click', async ()=>{
        if(iaAcaoEmExecucao||!window.PvpProgressao) return;
        const r=PvpProgressao.comprarSuporteCompleto();
        if(r.ok){
            somClique();
            atualizarCabecalhoSuporte();
            if(window.PvpNuvem&&PvpNuvem.perfil&&typeof PvpNuvem.salvarProgressaoEconomia==='function'){
                try{ await PvpNuvem.salvarProgressaoEconomia(PvpProgressao.exportar()); }catch(_e){}
            }
            notificarModoSuporteIframe();
            toast('⭐ Suporte 24h Completo desbloqueado permanentemente!');
        } else {
            toast('Faltam '+(r.falta||90)+' LâminaCoins para desbloquear o Suporte Completo.');
        }
    });
}

function fecharSuporteIA(){
    if(iaAcaoEmExecucao){
        toast('Aguarde a IA concluir ou clique em Cancelar dentro do chat.');
        return;
    }
    const painel=$('painel-suporte-ia');
    if(painel) painel.classList.add('hidden');
    sincronizarBadgeCriador();
}

if($('btn-suporte-ia')) $('btn-suporte-ia').addEventListener('click',()=>{ somClique(); abrirSuporteIA(); });
if($('btn-suporte-denunciar')) $('btn-suporte-denunciar').addEventListener('click',()=>{
    if(iaAcaoEmExecucao||!window.PvpDenuncia) return;
    somClique();
    PvpDenuncia.abrir({
        origem:'suporte',
        modo:emPartida?gameMode:(ultimoContextoOnline?'online':'menu'),
        sala_id:ultimoContextoOnline?ultimoContextoOnline.sala_id:null,
        denunciado_nick:ultimoContextoOnline?ultimoContextoOnline.denunciado_nick:null,
        timestamp_partida:ultimoContextoOnline?ultimoContextoOnline.timestamp_partida:null
    });
});
if($('btn-chat-denunciar')) $('btn-chat-denunciar').addEventListener('click',()=>{
    if(!window.PvpDenuncia) return;
    somClique();
    const alvo=chatAmigoAtual;
    PvpDenuncia.abrir({
        origem:'chat',
        modo:'chat',
        usarContextoPartida:false,
        denunciado_uid:alvo?alvo.id:null,
        denunciado_nick:alvo?(alvo.nome+' (@'+alvo.identificador+')'):null,
        incluirMensagensChat:true,
        mensagens_recentes:ultimasMensagensChat.slice()
    });
});
if($('btn-fechar-suporte')) $('btn-fechar-suporte').addEventListener('click',()=>{ somClique(); fecharSuporteIA(); });
if($('painel-suporte-ia')){
    $('painel-suporte-ia').addEventListener('click',e=>{
        if(e.target===$('painel-suporte-ia')&&!iaAcaoEmExecucao) fecharSuporteIA();
    });
}
window.addEventListener('message', async e=>{
    const d=e&&e.data;
    if(!d||typeof d!=='object'||!d.tipo) return;
    if(window.location.origin&&window.location.origin!=='null'&&e.origin&&e.origin!=='null'&&e.origin!==window.location.origin) return;

    if(d.tipo==='pvp_fechar_suporte'){ fecharSuporteIA(); return; }
    if(d.tipo==='pvp_suporte_consultar_modo'){ notificarModoSuporteIframe(); return; }
    if(!d.tipo.startsWith('pvp_ia_')) return;

    const responderBridge=(resultado)=>{
        if(!e.source||typeof e.source.postMessage!=='function') return;
        const destino=(e.origin&&e.origin!=='null')?e.origin:'*';
        e.source.postMessage({ tipo:'pvp_ia_resposta', reqId:d.reqId, resultado }, destino);
    };

    try{
        if(d.tipo==='pvp_ia_obter_estado'){
            const cfg=garantirEstruturaIaConfig();
            responderBridge({
                ok:true,
                habilitada:!!cfg.habilitada,
                permissoes:Object.assign({}, cfg.permissoes),
                autenticado:!!(window.PvpNuvem&&PvpNuvem.usuario&&PvpNuvem.perfil),
                emPartida:!!(emPartida&&!fim)
            });
            return;
        }
        if(d.tipo==='pvp_ia_travar'){
            definirTravaSuporteIA(!!d.ativo, d.texto);
            responderBridge({ ok:true });
            return;
        }
        if(d.tipo==='pvp_ia_salvar_permissao'){
            const cfg=garantirEstruturaIaConfig();
            const esc=String(d.escopo||'');
            const sempre=!!d.sempre;
            if(sempre&&(esc in cfg.permissoes)){
                cfg.permissoes[esc]=true;
                salvar();
                sincronizarPermissoesIaComNuvem();
                sincronizarUI();
            }
            registrarLogIa(esc, d.acao||'Ação autorizada', sempre?'permitido_sempre':'permitido_unico', d.detalhes||{});
            responderBridge({ ok:true, permissoes:Object.assign({}, cfg.permissoes) });
            return;
        }
        if(d.tipo==='pvp_ia_registrar_log'){
            registrarLogIa(d.escopo, d.acao, d.decisao||'negado', d.detalhes||{});
            responderBridge({ ok:true });
            return;
        }
        if(d.tipo==='pvp_ia_executar_passo'){
            const cfg=garantirEstruturaIaConfig();
            if(!cfg.habilitada){
                responderBridge({ ok:false, erro:'Chave mestre desativada nas Configurações.' });
                return;
            }
            if(!window.PvpIaAcoesUi||typeof PvpIaAcoesUi.executarPasso!=='function'){
                responderBridge({ ok:false, erro:'Driver de interface PvpIaAcoesUi não carregado.' });
                return;
            }
            const resPasso=await PvpIaAcoesUi.executarPasso(d.passo, {
                onProgresso:(msg)=>{
                    definirTravaSuporteIA(true, msg);
                    if(e.source&&typeof e.source.postMessage==='function'){
                        const destino=(e.origin&&e.origin!=='null')?e.origin:'*';
                        e.source.postMessage({ tipo:'pvp_ia_progresso', reqId:d.reqId, texto:msg }, destino);
                    }
                }
            });
            responderBridge(resPasso);
        }
    }catch(err){
        responderBridge({ ok:false, erro:(err&&err.message)||'Falha ao executar ação na interface.' });
    }
});

if($('chat-form')){
    $('chat-form').addEventListener('submit', async e=>{
        e.preventDefault();
        if(!chatAmigoAtual||!window.PvpNuvem) return;
        const inp=$('chat-input');
        const texto=inp?inp.value:'';
        const val=PvpNuvem.validarTextoChat(texto);
        if(val.erro){ msgBox('chat-erro',val.erro,true); return; }
        msgBox('chat-erro','');
        const r=await PvpNuvem.enviarMensagem(chatAmigoAtual.id, val.texto);
        if(!r.ok){ msgBox('chat-erro',r.erro,true); return; }
        if(inp) inp.value='';
        anexarMensagemChat(r.dados);
    });
}

if($('btn-chat-convidar')){
    $('btn-chat-convidar').addEventListener('click', async ()=>{
        if(!chatAmigoAtual||!window.PvpNuvem) return;
        const destino=chatAmigoAtual;
        fecharChat();
        if(typeof onlineLiberadoOuAvisar==='function'&&!onlineLiberadoOuAvisar()){ showScreen('screen-modes'); return; }
        if(!verificarTicketOnline()){ showScreen('screen-online-lobby'); return; }
        await conectarServidorOnline(true);
        if(salaID){
            const r=await PvpNuvem.enviarConvitePartida(destino.id, 'Sala '+salaID);
            if(r.ok) toast('Convite da sala '+salaID+' enviado para @'+destino.identificador+'!');
            else toast(r.erro||'Sala criada, mas falhou ao enviar convite.');
        }
    });
}

/* ---------- Replays Locais, Player & Envio Voluntário ---------- */
async function atualizarBotaoReplays(telaAlvo){
    const btn=$('btn-replays'), badge=$('replays-badge');
    if(!btn) return;
    const tela=telaAlvo||telaAtual;
    const telaPermitida=(tela==='screen-main'||tela==='screen-loja'||tela==='screen-online-lobby');
    const visivel=!!C.gravarPartidas && telaPermitida;
    btn.classList.toggle('hidden',!visivel);
    if(visivel&&window.PvpReplays&&typeof PvpReplays.listarReplays==='function'){
        try{
            const res=await PvpReplays.listarReplays();
            const qtd=(res&&res.itens)?res.itens.length:0;
            if(badge){
                badge.textContent=String(qtd);
                badge.classList.toggle('hidden',qtd<=0);
            }
        }catch(_e){}
    }
}
function formatarSegMmSs(seg){
    const s=Math.max(0,Math.floor(Number(seg)||0));
    return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function ocultarControlesReplay(){
    const bar=$('replay-controles-barra');
    if(bar) bar.classList.add('hidden');
}
function fecharGerenciadorReplays(){
    if($('painel-replays')) $('painel-replays').classList.add('hidden');
}
async function abrirGerenciadorReplays(){
    const painel=$('painel-replays'), lista=$('replays-lista'), pill=$('replays-espaco-pill');
    if(!painel||!lista||!window.PvpReplays) return;
    lista.textContent='';
    painel.classList.remove('hidden');
    const res=await PvpReplays.listarReplays();
    const itens=(res&&res.itens)||[];
    if(pill) pill.textContent='💾 '+PvpReplays.formatarBytes(res?res.bytesTotais:0);
    if(!itens.length){
        const vazio=document.createElement('p');
        vazio.className='nuvem-ajuda';
        vazio.textContent=C.gravarPartidas
            ? 'Nenhuma partida gravada localmente ainda. Jogue um duelo para salvar seu primeiro replay!'
            : 'Nenhuma partida gravada localmente. Ative "Gravação de Partidas Locais" em Configurações → Jogo.';
        lista.appendChild(vazio);
        return;
    }
    itens.forEach(rep=>{
        const card=document.createElement('div');
        card.className='replay-card';
        const info=document.createElement('div'); info.className='replay-card-info';
        const tit=document.createElement('div'); tit.className='replay-card-titulo';
        const resTxt=rep.venceu?'🏆 Vitória':'💀 Derrota';
        const modoTxt=rep.modo==='online'?'Online':('Bot '+(rep.dificuldade||'fácil'));
        tit.textContent=resTxt+' · '+((rep.jogador&&rep.jogador.nome)||'Você')+' vs '+((rep.oponente&&rep.oponente.nome)||'Oponente');
        const meta=document.createElement('div'); meta.className='replay-card-meta';
        let dataStr='';
        try{ dataStr=new Date(rep.criadoEm).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(_e){}
        meta.textContent=(dataStr?dataStr+' · ':'')+modoTxt+' · '+formatarSegMmSs(rep.duracaoSeg)+' · '+PvpReplays.formatarBytes(rep.tamanhoBytes)+(rep.enviadoTutorialEm?' · 📤 Enviado':'');
        info.appendChild(tit); info.appendChild(meta);

        const acoes=document.createElement('div'); acoes.className='replay-card-acoes';
        const btnWatch=document.createElement('button'); btnWatch.type='button'; btnWatch.className='btn-destaque'; btnWatch.textContent='▶ Assistir';
        btnWatch.addEventListener('click', async ()=>{
            const completo=await PvpReplays.obterReplay(rep.id);
            if(!completo){ toast('Não foi possível abrir este replay.'); return; }
            fecharGerenciadorReplays();
            iniciarPlaybackReplay(completo);
        });
        const btnEnv=document.createElement('button'); btnEnv.type='button'; btnEnv.textContent='📤 Enviar para Tutorial';
        btnEnv.addEventListener('click',()=>{
            abrirConsentimentoReplay(rep.id, ()=>abrirGerenciadorReplays());
        });
        const btnDel=document.createElement('button'); btnDel.type='button'; btnDel.textContent='🗑️ Apagar';
        btnDel.addEventListener('click', async ()=>{
            await PvpReplays.apagarReplay(rep.id);
            atualizarBotaoReplays();
            abrirGerenciadorReplays();
            toast('Replay removido deste dispositivo.');
        });
        acoes.appendChild(btnWatch); acoes.appendChild(btnEnv); acoes.appendChild(btnDel);
        card.appendChild(info); card.appendChild(acoes);
        lista.appendChild(card);
    });
}
function fecharConsentimentoReplay(){
    consentimentoReplayId=null;
    consentimentoCallback=null;
    if($('modal-consentimento-replay')) $('modal-consentimento-replay').classList.add('hidden');
}
function abrirConsentimentoReplay(replayId, onEnviado){
    const modal=$('modal-consentimento-replay');
    if(!modal||!replayId) return;
    consentimentoReplayId=replayId;
    consentimentoCallback=typeof onEnviado==='function'?onEnviado:null;
    if($('replay-consent-obs')) $('replay-consent-obs').value='';
    if($('replay-consent-check')) $('replay-consent-check').checked=false;
    if($('btn-replay-consent-confirmar')) $('btn-replay-consent-confirmar').disabled=true;
    msgBox('replay-consent-msg','');
    modal.classList.remove('hidden');
}
function resetarEntidadeReplay(ent, px, py){
    ent.morto=false; ent.derrubado=false; ent.derruboAng=0; ent.derruboDir=1; ent.pousouDerrota=false;
    ent.vx=0; ent.vy=0; ent.kbVx=0; ent.lungeVx=0; ent.ataqueEstado=null;
    ent.feridas=[]; ent.flash=0; ent.trail=[];
    ent.animAtaque=0; ent.cooldownAtaque=0; ent.atacando=false; ent.squash=1;
    if(window.FighterRigV2) ent.rigState=FighterRigV2.criarEstado(ent);
    if(Number.isFinite(px)){ ent.x=px; ent.prevX=px; ent.alvoX=px; }
    if(Number.isFinite(py)){ ent.y=py; ent.prevY=py; ent.alvoY=py; }
}
function aplicarQuadroReplay(idxFloat){
    if(!replayAtual||!Array.isArray(replayAtual.frames)||!replayAtual.frames.length) return;
    const frames=replayAtual.frames;
    const i0=clamp(Math.floor(idxFloat),0,frames.length-1);
    const i1=clamp(i0+1,0,frames.length-1);
    const frac=clamp(idxFloat-i0,0,1);
    const f0=frames[i0], f1=frames[i1];
    jogador.morto=false; oponente.morto=false;
    if(f0[4]>0){ jogador.derrubado=false; jogador.derruboAng=0; }
    if(f0[10]>0){ oponente.derrubado=false; oponente.derruboAng=0; }

    jogador.x=lerp(f0[1],f1[1],frac); jogador.y=lerp(f0[2],f1[2],frac);
    jogador.direcao=f0[3]<0?-1:1; jogador.hp=f0[4]; jogador.slotAtivo=f0[5]===2?2:1;
    jogador.atacando=!!f0[6]; if(jogador.atacando&&jogador.animAtaque<=0) jogador.animAtaque=ANIM_ATAQUE_DUR;
    jogador.noChao=jogador.y>=Y_CHAO-jogador.height-3;

    oponente.x=lerp(f0[7],f1[7],frac); oponente.y=lerp(f0[8],f1[8],frac);
    oponente.direcao=f0[9]<0?-1:1; oponente.hp=f0[10]; oponente.slotAtivo=f0[11]===2?2:1;
    oponente.atacando=!!f0[12]; if(oponente.atacando&&oponente.animAtaque<=0) oponente.animAtaque=ANIM_ATAQUE_DUR;
    oponente.noChao=oponente.y>=Y_CHAO-oponente.height-3;
    atualizarHUD();

    const tickAtual=f0[0];
    if(Array.isArray(replayAtual.eventos)){
        for(let eIdx=replayUltimoEventoIdx+1;eIdx<replayAtual.eventos.length;eIdx++){
            const ev=replayAtual.eventos[eIdx];
            if(ev.t>tickAtual) break;
            replayUltimoEventoIdx=eIdx;
            if(ev.tipo==='block'){
                faiscas(ev.x,ev.y,14,'150,225,255',.75);
                anel(ev.x,ev.y,'150,225,255');
                if(window.PvpCamera&&C.video.tremor) PvpCamera.tremer({intensidade:6,decaimento:0.8,dirX:ev.dir,ativo:true});
            } else if(ev.tipo==='final'){
                const ladoReplay=ev.autor==='oponente'?'p2':'p1';
                const dirReplay=ev.dir||1;
                faiscas(ev.x,ev.y,34,'255,232,165',1.35);
                if(window.PvpVfxArena){
                    PvpVfxArena.dispararExplosaoFinal(ev.x,ev.y,dirReplay,ladoReplay);
                    if(PvpVfxArena.emitirDetritos) PvpVfxArena.emitirDetritos(ev.x,ev.y,dirReplay,14);
                }
                if(sanguePermitido() && window.PvpBloodSystem){
                    PvpBloodSystem.emitirErupcaoFinal(ev.x,ev.y,dirReplay,true);
                } else if(!sanguePermitido() && window.PvpVfxArena){
                    if(typeof PvpVfxArena.emitirOndaChoque==='function') PvpVfxArena.emitirOndaChoque(ev.x,ev.y,'225, 245, 255',1.55);
                    PvpVfxArena.emitirFaiscasMetalicas(ev.x,ev.y,dirReplay,true);
                }
                textoDano(ev.x,ev.y-42,999,true,{final:true});
                if(window.PvpCamera&&C.video.tremor) PvpCamera.tremer({intensidade:28,decaimento:0.85,dirX:dirReplay,ativo:true});
            } else {
                faiscas(ev.x,ev.y,18,'255,236,190',0.9);
                anel(ev.x,ev.y,'255,240,210');
                sangrar(ev.x,ev.y,(ev.dano||8)>4?34:18,ev.dir||1,(ev.dano||8)>4?1.25:0.85);
                if(window.PvpCamera&&C.video.tremor) PvpCamera.tremer({intensidade:14,decaimento:0.85,dirX:ev.dir,ativo:true});
            }
        }
    }

    const totalFrames=Math.max(1,frames.length-1);
    const prog=$('replay-progresso'), tempoTxt=$('replay-tempo-txt');
    if(prog) prog.value=String(Math.round((i0/totalFrames)*100));
    if(tempoTxt){
        const dur=replayAtual.duracaoSeg||Math.round((totalFrames*(replayAtual.taxaTicks||3))/60);
        const cur=Math.round((i0/totalFrames)*dur);
        tempoTxt.textContent=formatarSegMmSs(cur)+' / '+formatarSegMmSs(dur);
    }
}
function skinReplaySegura(skinId, padrao){
    if(skinId && (SKINS[skinId] || typeof RENDERIZADORES_SKIN[skinId]==='function')) return skinId;
    return padrao||'guerreiro';
}
function iniciarPlaybackReplay(replay){
    if(!replay||!Array.isArray(replay.frames)||!replay.frames.length){
        toast('Replay vazio ou inválido.');
        return;
    }
    limparTimersFim(); fecharPainelPosPartida(); encerrarConexao();
    if(window.PvpEfeitos) PvpEfeitos.limpar();
    if(window.PvpVfxArena) PvpVfxArena.limpar();
    if(window.PvpCamera) PvpCamera.resetar();
    particulas=[]; flutuantes=[]; manchas=[]; limparSangue(); rag=null; fim=null;
    CL=escolherClima(Number.isFinite(replay.climaIdx)?replay.climaIdx:1);
    luzDir=CL.luz.x>V_WIDTH/2?-1:1;
    gerarGotas(); gerarNuvens(); gerarPocas(); gerarCamadas(); gerarAmbientes();

    replayAtual=replay;
    modoReplay=true;
    replayPausado=false;
    replayFrameFloat=0;
    replayVel=1;
    replayUltimoEventoIdx=-1;

    const fInit=replay.frames[0];
    resetarEntidadeReplay(jogador,fInit[1],fInit[2]);
    resetarEntidadeReplay(oponente,fInit[7],fInit[8]);

    jogador.skin=skinReplaySegura(replay.jogador&&replay.jogador.skin,'guerreiro');
    jogador.espada=(replay.jogador&&replay.jogador.espada)||'guerreiro';
    jogador.escudo=(replay.jogador&&replay.jogador.escudo)||'guerreiro';
    oponente.skin=skinReplaySegura(replay.oponente&&replay.oponente.skin,'cyber');
    oponente.espada=(replay.oponente&&replay.oponente.espada)||'cyber';
    oponente.escudo=(replay.oponente&&replay.oponente.escudo)||'cyber';
    renderizarNomeComSelo($('name-p1'),(replay.jogador&&replay.jogador.nome)||'Você',false);
    renderizarNomeComSelo($('name-p2'),(replay.oponente&&replay.oponente.nome)||'Oponente',false);

    if($('btn-replay-playpause')) $('btn-replay-playpause').textContent='❚❚';
    if($('btn-replay-vel')) $('btn-replay-vel').textContent='1x';
    showScreen('game');
    if($('replay-controles-barra')) $('replay-controles-barra').classList.remove('hidden');
    aplicarQuadroReplay(0);
}
function atualizarReplayPlaybackTick(){
    if(!modoReplay||!replayAtual||replayPausado) return;
    const frames=replayAtual.frames||[];
    if(!frames.length) return;
    const avanco=(1/(replayAtual.taxaTicks||3))*replayVel;
    replayFrameFloat+=avanco;
    if(replayFrameFloat>=frames.length-1){
        replayFrameFloat=frames.length-1;
        replayPausado=true;
        if($('btn-replay-playpause')) $('btn-replay-playpause').textContent='▶';
    }
    aplicarQuadroReplay(replayFrameFloat);
}
function encerrarPlaybackReplay(){
    modoReplay=false; replayAtual=null; replayPausado=false; replayFrameFloat=0;
    ocultarControlesReplay();
    particulas=[]; flutuantes=[];
    resetarEntidadeReplay(jogador);
    resetarEntidadeReplay(oponente);
    if(window.PvpEfeitos) PvpEfeitos.limpar();
    if(window.PvpVfxArena) PvpVfxArena.limpar();
    if(window.PvpBloodSystem) PvpBloodSystem.limpar();
    sincronizarIntensidadeSangue();
    if(window.PvpCamera) PvpCamera.resetar();
    equiparJogador(); atualizarNomes();
    showScreen('screen-main');
}

if($('btn-replays')) $('btn-replays').addEventListener('click',()=>{ somClique(); abrirGerenciadorReplays(); });
if($('btn-fechar-replays')) $('btn-fechar-replays').addEventListener('click',()=>{ somClique(); fecharGerenciadorReplays(); });
if($('painel-replays')) $('painel-replays').addEventListener('click',e=>{ if(e.target===$('painel-replays')) fecharGerenciadorReplays(); });
if($('btn-replays-apagar-todos')) $('btn-replays-apagar-todos').addEventListener('click',async()=>{
    if(!window.PvpReplays) return;
    await PvpReplays.apagarTodos();
    ultimoReplaySalvoId=null;
    atualizarBotaoReplays();
    abrirGerenciadorReplays();
    toast('Todas as gravações locais foram apagadas.');
});
if($('btn-fechar-consent-replay')) $('btn-fechar-consent-replay').addEventListener('click',fecharConsentimentoReplay);
if($('btn-replay-consent-cancelar')) $('btn-replay-consent-cancelar').addEventListener('click',fecharConsentimentoReplay);
if($('replay-consent-check')) $('replay-consent-check').addEventListener('change',e=>{
    if($('btn-replay-consent-confirmar')) $('btn-replay-consent-confirmar').disabled=!e.target.checked;
});
if($('btn-replay-consent-confirmar')) $('btn-replay-consent-confirmar').addEventListener('click',async()=>{
    if(!window.PvpReplays||!consentimentoReplayId) return;
    const chk=$('replay-consent-check');
    if(!chk||!chk.checked) return;
    const btn=$('btn-replay-consent-confirmar');
    btn.disabled=true;
    msgBox('replay-consent-msg','Enviando replay voluntário ao Supabase...',false);
    const uid=(window.PvpNuvem&&PvpNuvem.usuario&&PvpNuvem.usuario.id)||(window.PvpFirebaseAuth&&PvpFirebaseAuth.usuario&&PvpFirebaseAuth.usuario.uid)||null;
    const obs=$('replay-consent-obs')?$('replay-consent-obs').value:'';
    const r=await PvpReplays.enviarParaTutorialSuporte(consentimentoReplayId,{
        consentimentoConfirmado:true,
        observacao:obs,
        enviadoPorUid:uid,
        autorNick:C.nome||'Jogador',
        apiBaseUrl:obterApiBaseUrl()
    });
    if(r&&r.ok){
        const cb=consentimentoCallback;
        fecharConsentimentoReplay();
        toast('✔️ Replay enviado voluntariamente para Tutoriais do Suporte!');
        if(cb) cb();
    } else {
        btn.disabled=false;
        msgBox('replay-consent-msg',(r&&r.erro)||'Falha ao enviar replay.',true);
    }
});
if($('btn-replay-playpause')) $('btn-replay-playpause').addEventListener('click',()=>{
    if(!modoReplay||!replayAtual) return;
    replayPausado=!replayPausado;
    if(!replayPausado&&replayFrameFloat>=(replayAtual.frames.length-1)){
        replayFrameFloat=0; replayUltimoEventoIdx=-1;
    }
    $('btn-replay-playpause').textContent=replayPausado?'▶':'❚❚';
});
if($('replay-progresso')) $('replay-progresso').addEventListener('input',e=>{
    if(!modoReplay||!replayAtual) return;
    const pct=clamp(Number(e.target.value)||0,0,100)/100;
    replayFrameFloat=pct*Math.max(0,replayAtual.frames.length-1);
    replayUltimoEventoIdx=-1;
    aplicarQuadroReplay(replayFrameFloat);
});
if($('btn-replay-vel')) $('btn-replay-vel').addEventListener('click',()=>{
    const vels=[0.5,1,2];
    const i=(vels.indexOf(replayVel)+1)%vels.length;
    replayVel=vels[i];
    $('btn-replay-vel').textContent=replayVel+'x';
});
if($('btn-replay-sair')) $('btn-replay-sair').addEventListener('click',()=>{ somClique(); encerrarPlaybackReplay(); });

/* ---------- botões do menu principal ---------- */
if($('conta-barra')) $('conta-barra').addEventListener('click',()=>{ somClique(); abrirConta(); });
if($('btn-goto-conta')) $('btn-goto-conta').addEventListener('click',()=>{ somClique(); abrirConta(); });
if($('btn-goto-ranking')) $('btn-goto-ranking').addEventListener('click',()=>{ somClique(); abrirRanking(); });
if($('btn-goto-amigos')) $('btn-goto-amigos').addEventListener('click',()=>{ somClique(); abrirAmigos(); });

/* ==================================================================
   BOOT
   ================================================================== */
function iniciar(){
    CL = escolherClima(C.video.clima==='auto'?undefined:parseInt(C.video.clima));
    luzDir = CL.luz.x > V_WIDTH/2 ? -1 : 1;
    botDifficulty = C.dificuldade||'fácil';

    aplicarTravaIdade();
    aplicarLayout();
    gerarGotas(); gerarNuvens(); gerarPocas(); gerarAmbientes();
    aplicarEstiloBotoes();
    construirConfig();
    atualizarAjuda();
    atualizarOperador();
    equiparJogador();
    marcarSkin();
    atualizarPainelOnlineTickets();
    atualizarEscadaBots();
    atualizarModoOnline();
    atualizarCabecalhoSuporte();
    if(typeof atualizarBotaoReplays==='function') atualizarBotaoReplays();
    verificarExpiracaoEquipamentos(false);
    if(window.PvpDenuncia&&typeof PvpDenuncia.inicializar==='function') PvpDenuncia.inicializar({ toast });

    const sessLocal=obterSessaoLocalAtiva();
    if(!C.nome&&sessLocal&&sessLocal.nome){
        C.nome=String(sessLocal.nome).replace(/\u2714\uFE0F?/g,'').trim();
        salvarLocal();
    }
    if(C.nome){
        $('username-input').value=C.nome.replace(/✔️/g,"").trim();
        atualizarNomes();
        showScreen('screen-main');
    } else showScreen('screen-name');

    ultimoT=0; marcaFps=performance.now();
    rafId=requestAnimationFrame(loopPrincipal);
    inicializarServicosNuvem();
}

document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'){ ultimoT=0; acumulador=0; }
    else { inputs.left=inputs.right=inputs.jump=false;
        if(emPartida&&gameMode==='bot'&&!fim){ pausado=true; showScreen('screen-pause'); } }
});
window.addEventListener('pagehide',()=>{ encerrarConexao(); });
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>{ if(telaAtual==='game') e.preventDefault(); });

if(document.readyState==='complete'||document.readyState==='interactive') iniciar();
else window.addEventListener('DOMContentLoaded',iniciar);

