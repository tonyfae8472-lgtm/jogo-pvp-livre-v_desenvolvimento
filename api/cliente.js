/**
 * @file api/cliente.js
 * @description Ponte cliente (ES Module) entre o navegador e a camada api/ + database/.
 * Mantém uma cópia local em localStorage (pvp_livre_db_v1) para funcionar offline,
 * e sincroniza automaticamente com a API REST (/api/*) quando o jogo estiver sendo
 * servido pelo servidor Node (node api/server.js).
 */

const CHAVE_DB_LOCAL = 'pvp_livre_db_v1';

/** Catálogo padrão espelhado para funcionamento offline sem servidor HTTP. */
const CATALOGO_PADRAO = {
    versao: 1,
    armas: [
        { id: 'espada_ferro', nome: 'Espada de Ferro', dano: 8, alcance: 155, preco: 0, raridade: 'comum', inicial: true },
        { id: 'espada_aco_real', nome: 'Espada de Aço Real', dano: 10, alcance: 162, preco: 100, raridade: 'raro', inicial: false },
        { id: 'lamina_cibernetica', nome: 'Lâmina Cibernética', dano: 12, alcance: 170, preco: 250, raridade: 'epico', inicial: false },
        { id: 'lamina_arcana', nome: 'Lâmina Arcana', dano: 11, alcance: 168, preco: 200, raridade: 'epico', inicial: false }
    ],
    escudos: [
        { id: 'escudo_madeira', nome: 'Escudo de Carvalho', danoAtaque: 2, reducaoDano: 1.0, preco: 0, raridade: 'comum', inicial: true },
        { id: 'escudo_aco', nome: 'Escudo de Aço Reforçado', danoAtaque: 3, reducaoDano: 1.0, preco: 120, raridade: 'raro', inicial: false },
        { id: 'egide_cibernetica', nome: 'Égide Cibernética', danoAtaque: 4, reducaoDano: 1.0, preco: 280, raridade: 'epico', inicial: false }
    ]
};

let catalogoCache = CATALOGO_PADRAO;
let usuarioAtual = null;

function podeUsarHttp() {
    return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
}

function limparNome(nome) {
    return String(nome || '').replace(/\u2714\uFE0F?/g, '').trim().slice(0, 16);
}

function lerCacheLocal() {
    try {
        const bruto = localStorage.getItem(CHAVE_DB_LOCAL);
        const dados = bruto ? JSON.parse(bruto) : null;
        if (dados && Array.isArray(dados.usuarios)) return dados;
    } catch {}
    return { versao: 1, usuarios: [] };
}

function salvarCacheLocal(dados) {
    try {
        localStorage.setItem(CHAVE_DB_LOCAL, JSON.stringify(dados));
    } catch {}
}

function criarUsuarioLocal(nome, skin) {
    const agora = new Date().toISOString();
    return {
        id: 'local_' + Math.random().toString(36).slice(2, 10),
        nome,
        skin: skin || 'guerreiro',
        moedas: 0,
        inventario: {
            armas: ['espada_ferro'],
            escudos: ['escudo_madeira'],
            equipado: { arma: 'espada_ferro', escudo: 'escudo_madeira' }
        },
        estatisticas: { partidas: 0, vitorias: 0, derrotas: 0 },
        criadoEm: agora,
        atualizadoEm: agora
    };
}

function upsertLocal(usuario) {
    const db = lerCacheLocal();
    const idx = db.usuarios.findIndex(u => u.nome.toLowerCase() === usuario.nome.toLowerCase());
    if (idx >= 0) db.usuarios[idx] = usuario;
    else db.usuarios.push(usuario);
    salvarCacheLocal(db);
    usuarioAtual = usuario;
    return usuario;
}

async function reqApi(caminho, opcoes) {
    if (!podeUsarHttp() || typeof fetch !== 'function') return null;
    try {
        const resp = await fetch(caminho, Object.assign({
            headers: { 'Content-Type': 'application/json' }
        }, opcoes));
        if (!resp.ok) return null;
        return await resp.json();
    } catch {
        return null;
    }
}

/** Carrega catálogo remoto caso o servidor api/server.js esteja ativo. */
async function carregarCatalogo() {
    const remoto = await reqApi('/api/catalogo', { method: 'GET' });
    if (remoto && Array.isArray(remoto.armas) && Array.isArray(remoto.escudos)) {
        catalogoCache = remoto;
    }
    return catalogoCache;
}

/**
 * Registra ou atualiza o jogador pelo nome e garante inventário inicial.
 * @param {{nome: string, skin?: string}} dados
 */
async function registrarUsuario({ nome, skin }) {
    const nomeLimpo = limparNome(nome);
    if (!nomeLimpo) return null;

    const db = lerCacheLocal();
    let local = db.usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
    if (!local) {
        local = criarUsuarioLocal(nomeLimpo, skin);
    } else {
        local.nome = nomeLimpo;
        if (skin) local.skin = skin;
        local.atualizadoEm = new Date().toISOString();
    }
    upsertLocal(local);

    const remoto = await reqApi('/api/usuarios', {
        method: 'POST',
        body: JSON.stringify({ nome: nomeLimpo, skin: skin || 'guerreiro' })
    });
    if (remoto && remoto.usuario) {
        return upsertLocal(remoto.usuario);
    }
    return local;
}

/**
 * Adiciona uma arma ou escudo ao inventário do usuário atual.
 * @param {{nome: string, tipo: 'armas'|'escudos', itemId: string, equipar?: boolean, cobrarMoedas?: boolean}} params
 */
async function adquirirItem({ nome, tipo, itemId, equipar = false, cobrarMoedas = false }) {
    const nomeLimpo = limparNome(nome);
    if (!nomeLimpo) return null;

    const item = (catalogoCache[tipo] || []).find(i => i.id === itemId);
    if (!item) return null;

    let local = lerCacheLocal().usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
    if (!local) local = await registrarUsuario({ nome: nomeLimpo });

    if (!local.inventario[tipo].includes(itemId)) {
        if (cobrarMoedas && (local.moedas || 0) < (item.preco || 0)) return local;
        if (cobrarMoedas) local.moedas -= item.preco || 0;
        local.inventario[tipo].push(itemId);
    }
    if (equipar) {
        local.inventario.equipado[tipo === 'armas' ? 'arma' : 'escudo'] = itemId;
    }
    local.atualizadoEm = new Date().toISOString();
    upsertLocal(local);

    const remoto = await reqApi(`/api/usuarios/${encodeURIComponent(nomeLimpo)}/inventario`, {
        method: 'POST',
        body: JSON.stringify({ tipo, itemId, equipar, cobrarMoedas })
    });
    if (remoto && remoto.usuario) {
        return upsertLocal(remoto.usuario);
    }
    return local;
}

/**
 * Equipa uma arma ou escudo já existente no inventário do usuário.
 * @param {{nome: string, tipo: 'armas'|'escudos', itemId: string}} params
 */
async function equiparItem({ nome, tipo, itemId }) {
    const nomeLimpo = limparNome(nome);
    if (!nomeLimpo) return null;

    const local = lerCacheLocal().usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
    if (local && local.inventario[tipo].includes(itemId)) {
        local.inventario.equipado[tipo === 'armas' ? 'arma' : 'escudo'] = itemId;
        local.atualizadoEm = new Date().toISOString();
        upsertLocal(local);
    }

    const remoto = await reqApi(`/api/usuarios/${encodeURIComponent(nomeLimpo)}/equipar`, {
        method: 'PATCH',
        body: JSON.stringify({ tipo, itemId })
    });
    if (remoto && remoto.usuario) {
        return upsertLocal(remoto.usuario);
    }
    return local || null;
}

/**
 * Registra o resultado de uma partida para estatísticas e moedas.
 * @param {string} nome
 * @param {{venceu: boolean}} dados
 */
async function registrarPartida(nome, { venceu }) {
    const nomeLimpo = limparNome(nome);
    if (!nomeLimpo) return null;

    let local = lerCacheLocal().usuarios.find(u => u.nome.toLowerCase() === nomeLimpo.toLowerCase());
    if (!local) local = await registrarUsuario({ nome: nomeLimpo });
    local.estatisticas.partidas += 1;
    if (venceu) {
        local.estatisticas.vitorias += 1;
        local.moedas = (local.moedas || 0) + 25;
    } else {
        local.estatisticas.derrotas += 1;
        local.moedas = (local.moedas || 0) + 10;
    }
    local.atualizadoEm = new Date().toISOString();
    upsertLocal(local);

    const remoto = await reqApi(`/api/usuarios/${encodeURIComponent(nomeLimpo)}/partida`, {
        method: 'POST',
        body: JSON.stringify({ venceu: Boolean(venceu) })
    });
    if (remoto && remoto.usuario) {
        return upsertLocal(remoto.usuario);
    }
    return local;
}

/**
 * Retorna os objetos completos da arma e do escudo atualmente equipados.
 * Mantém os valores padrão do jogo (dano 8, alcance 155; escudo dano 2, bloqueio 100%).
 */
function obterEquipado() {
    const eq = usuarioAtual && usuarioAtual.inventario && usuarioAtual.inventario.equipado;
    const armaId = (eq && eq.arma) || 'espada_ferro';
    const escudoId = (eq && eq.escudo) || 'escudo_madeira';
    const arma = catalogoCache.armas.find(a => a.id === armaId) || CATALOGO_PADRAO.armas[0];
    const escudo = catalogoCache.escudos.find(e => e.id === escudoId) || CATALOGO_PADRAO.escudos[0];
    return { arma, escudo };
}

export const PvpAPI = {
    carregarCatalogo,
    obterCatalogo: () => catalogoCache,
    obterUsuarioAtual: () => usuarioAtual,
    obterEquipado,
    registrarUsuario,
    adquirirItem,
    equiparItem,
    registrarPartida
};

if (typeof window !== 'undefined') {
    window.PvpAPI = PvpAPI;
}
