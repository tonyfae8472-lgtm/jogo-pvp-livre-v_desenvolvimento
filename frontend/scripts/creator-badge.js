/* =====================================================================
   PvP Livre — Assinatura do Criador (@tony_game8472)
   Componente único e centralizado vinculado à máquina de estados.

   Regras absolutas:
   - Visível em TODOS os menus, submenus, loja, relíquias, emotes,
     missões, patentes, ranking, detalhes, replays, configurações,
     privacidade, modais, overlays, pausa e tela final pós-partida.
   - 100% OCULTO e DESMONTADO do DOM durante a partida ativa
     (combate em andamento a 60 Hz, hitstop, arena e reprodução de
     replay na arena).
   - Zero duplicação de nós no DOM mesmo após dezenas de transições.
   - Clique/toque apenas fora de combate abre a página oficial do
     criador em nova aba (target="_blank" rel="noopener noreferrer").
   ===================================================================== */
(function (root) {
    'use strict';

    const CREATOR_HANDLE = '@tony_game8472';
    const CREATOR_URL = 'https://tonyfae8472-lgtm.github.io/-tony_game8472/';
    /* Logo das redes sociais do criador (opcional). Arquivo esperado: frontend/icons/creator-logo.png.
       Caminho relativo a frontend/pages/jogo.html. Se o arquivo não existir, o selo ✦ é mantido. */
    const CREATOR_LOGO_SRC = '../icons/creator-logo.png';
    const BADGE_ID = 'creator-badge-tony';
    const BADGE_ATTR = 'data-creator-badge';
    const BADGE_ATTR_VAL = 'tony';

    let ultimoEstado = {
        state: 'menu',
        fase: 'menu',
        visivel: false,
        montado: false
    };

    /**
     * Resolve de forma pura se o badge deve ser exibido ou desmontado
     * com base no estado atual da máquina de estados da partida.
     */
    function resolverEstadoVisibilidade(estado) {
        const s = estado || {};
        const tela = typeof s.tela === 'string' ? s.tela : '';
        const pausado = !!s.pausado;
        const fim = !!s.fim;
        const suporteAberto = !!s.suporteAberto;

        /* Quando o painel do Suporte 24h está aberto, o rodapé de suporte.html
           já renderiza a assinatura integrada sem duplicar nem cobrir o input. */
        if (suporteAberto) {
            return { state: 'support_delegated', fase: 'suporte', visivel: false };
        }

        /* Exceção absoluta: partida ativa ou replay rodando na arena. */
        if (tela === 'game' && !pausado && !fim) {
            return { state: 'in_match', fase: 'combate', visivel: false };
        }

        if (tela === 'game' && fim) {
            return { state: 'post_match', fase: 'fim', visivel: true };
        }

        if (tela === 'screen-pause' || pausado) {
            return { state: 'paused', fase: 'pausa', visivel: true };
        }

        return { state: 'menu', fase: 'menu', visivel: true };
    }

    function obterDocumento(raiz) {
        if (raiz && raiz.ownerDocument) return raiz.ownerDocument;
        if (typeof document !== 'undefined') return document;
        return null;
    }

    function coletarNosBadge(doc, raiz) {
        const encontrados = [];
        const vistos = new Set();

        function adicionar(el) {
            if (!el || vistos.has(el)) return;
            vistos.add(el);
            encontrados.push(el);
        }

        const fontes = [];
        if (doc) fontes.push(doc);
        if (raiz && raiz !== doc) fontes.push(raiz);

        for (let i = 0; i < fontes.length; i++) {
            const fonte = fontes[i];
            if (typeof fonte.getElementById === 'function') {
                adicionar(fonte.getElementById(BADGE_ID));
            }
            if (typeof fonte.querySelectorAll === 'function') {
                const lista = fonte.querySelectorAll('[' + BADGE_ATTR + '="' + BADGE_ATTR_VAL + '"], #' + BADGE_ID);
                for (let j = 0; j < lista.length; j++) {
                    adicionar(lista[j]);
                }
            }
        }
        return encontrados;
    }

    /**
     * Remove TODOS os nós do badge existentes para garantir ausência total
     * em combate ativo e impedir qualquer duplicação ou nó órfão.
     */
    function desmontar(raiz) {
        const doc = obterDocumento(raiz);
        const nos = coletarNosBadge(doc, raiz);
        for (let i = 0; i < nos.length; i++) {
            const no = nos[i];
            if (no && no.parentNode && typeof no.parentNode.removeChild === 'function') {
                no.parentNode.removeChild(no);
            } else if (no && typeof no.remove === 'function') {
                no.remove();
            }
        }
        ultimoEstado = {
            state: ultimoEstado.state,
            fase: ultimoEstado.fase,
            visivel: false,
            montado: false
        };
        return true;
    }

    /**
     * Abre a página oficial do criador em uma nova aba segura.
     */
    function abrirSiteCriador() {
        if (root && typeof root.open === 'function') {
            root.open(CREATOR_URL, '_blank', 'noopener,noreferrer');
            return true;
        }
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(CREATOR_URL, '_blank', 'noopener,noreferrer');
            return true;
        }
        return false;
    }

    function criarElementoBadge(doc, fase, opcoes) {
        const opts = opcoes || {};
        const link = doc.createElement('a');
        link.id = BADGE_ID;
        link.className = 'creator-badge';
        link.href = CREATOR_URL;
        link.setAttribute('href', CREATOR_URL);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        link.setAttribute(BADGE_ATTR, BADGE_ATTR_VAL);
        link.setAttribute('data-fase', fase || 'menu');
        link.setAttribute('title', 'Criado por ' + CREATOR_HANDLE + ' — abrir página do criador');
        link.setAttribute('aria-label', 'Criado por ' + CREATOR_HANDLE + ', abrir página do criador');

        const sigil = doc.createElement('span');
        sigil.className = 'creator-badge-sigil';
        sigil.setAttribute('aria-hidden', 'true');

        const glifo = doc.createElement('span');
        glifo.className = 'creator-badge-glifo';
        glifo.textContent = '✦';

        /* Logo opcional: só aparece se o arquivo carregar; senão permanece o ✦ */
        const logo = doc.createElement('img');
        logo.className = 'creator-badge-logo';
        logo.setAttribute('alt', '');
        logo.setAttribute('decoding', 'async');
        logo.addEventListener('load', function () {
            link.setAttribute('data-logo', '1');
        });
        logo.addEventListener('error', function () {
            link.removeAttribute('data-logo');
            if (logo.parentNode) logo.parentNode.removeChild(logo);
        });
        logo.setAttribute('src', opts.logoSrc || CREATOR_LOGO_SRC);

        sigil.appendChild(glifo);
        sigil.appendChild(logo);

        const prefix = doc.createElement('span');
        prefix.className = 'creator-badge-prefix';
        prefix.textContent = 'por';

        const handle = doc.createElement('span');
        handle.className = 'creator-badge-handle';
        handle.textContent = CREATOR_HANDLE;

        link.appendChild(sigil);
        link.appendChild(prefix);
        link.appendChild(handle);

        link.addEventListener('click', function (ev) {
            if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
            if (typeof opts.onAbrir === 'function') opts.onAbrir(CREATOR_URL);
        });

        return link;
    }

    /**
     * Monta o badge como singleton dentro do container indicado.
     * Remove automaticamente quaisquer nós duplicados caso existam.
     */
    function montar(container, fase, opcoes) {
        const doc = obterDocumento(container);
        if (!doc) return null;
        const alvo = container || (typeof doc.getElementById === 'function' ? doc.getElementById('game-container') : null) || doc.body;
        if (!alvo) return null;

        const faseEfetiva = fase || 'menu';
        const existentes = coletarNosBadge(doc, alvo);
        let principal = null;

        for (let i = 0; i < existentes.length; i++) {
            const el = existentes[i];
            if (!principal && el.parentNode === alvo) {
                principal = el;
            } else if (el.parentNode && typeof el.parentNode.removeChild === 'function') {
                el.parentNode.removeChild(el);
            } else if (typeof el.remove === 'function') {
                el.remove();
            }
        }

        if (principal) {
            principal.setAttribute('data-fase', faseEfetiva);
            if (principal.dataset) principal.dataset.fase = faseEfetiva;
            ultimoEstado = {
                state: ultimoEstado.state,
                fase: faseEfetiva,
                visivel: true,
                montado: true
            };
            return principal;
        }

        const novo = criarElementoBadge(doc, faseEfetiva, opcoes);
        alvo.appendChild(novo);
        ultimoEstado = {
            state: ultimoEstado.state,
            fase: faseEfetiva,
            visivel: true,
            montado: true
        };
        return novo;
    }

    /**
     * Sincroniza o DOM do badge diretamente com o estado atual da partida.
     * Fora de combate monta uma única instância; em combate desmonta totalmente.
     */
    function sincronizarEstado(estado, container, opcoes) {
        const resolvido = resolverEstadoVisibilidade(estado);
        ultimoEstado = {
            state: resolvido.state,
            fase: resolvido.fase,
            visivel: resolvido.visivel,
            montado: false
        };

        if (!resolvido.visivel) {
            desmontar(container);
            return Object.assign({}, resolvido, { montado: false });
        }

        const el = montar(container, resolvido.fase, opcoes);
        const montado = !!el;
        ultimoEstado.montado = montado;
        return Object.assign({}, resolvido, { montado: montado });
    }

    function estaMontado(raiz) {
        const doc = obterDocumento(raiz);
        return coletarNosBadge(doc, raiz).length > 0;
    }

    function obterEstadoAtual() {
        return Object.assign({}, ultimoEstado);
    }

    const api = {
        CREATOR_HANDLE: CREATOR_HANDLE,
        CREATOR_URL: CREATOR_URL,
        CREATOR_LOGO_SRC: CREATOR_LOGO_SRC,
        BADGE_ID: BADGE_ID,
        resolverEstadoVisibilidade: resolverEstadoVisibilidade,
        montar: montar,
        desmontar: desmontar,
        abrirSiteCriador: abrirSiteCriador,
        sincronizarEstado: sincronizarEstado,
        renderCreatorCredit: sincronizarEstado,
        estaMontado: estaMontado,
        obterEstadoAtual: obterEstadoAtual
    };

    if (root) {
        root.PvpCreatorBadge = api;
        root.CreatorBadge = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
