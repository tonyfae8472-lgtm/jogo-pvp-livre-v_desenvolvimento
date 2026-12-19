"use strict";

// =========================================================================
// 9. MOTOR DE DECISÃO E ORQUESTRADOR MULTI-PERGUNTA (HIERARQUIA EM 3 NÍVEIS)
// Nível 1: Base Primária (Oficial local + Supabase)
// Nível 2: Base Secundária (Comunitária anônima aprovada + aviso obrigatório)
// Nível 3: Sem resposta (fallback limpo sem inventar informações)
// =========================================================================
const AVISO_CONHECIMENTO_COMUNITARIO =
  "Esta informação foi feita pela comunidade e não tem nada oficial nem verificado por pessoas ou operadores.";

const STOPWORDS_COMUNITARIO = new Set([
  "a", "o", "e", "ao", "aos", "as", "os", "um", "uma", "uns", "umas",
  "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas",
  "por", "para", "pra", "pro", "com", "sem", "sobre", "que", "se", "ja",
  "mas", "mais", "muito", "tambem", "tbm", "so", "ou", "nem", "nao", "sim",
  "eu", "tu", "ele", "ela", "nos", "eles", "elas", "me", "te", "meu", "minha",
  "seu", "sua", "isso", "isto", "esse", "essa", "este", "esta", "aqui", "ali",
  "como", "qual", "quais", "onde", "quando", "quem", "porque", "fala", "falar",
  "sobre", "funciona", "funcionar", "fazer", "faz", "dica", "dicas", "algo",
  "alguma", "algum", "jogo", "pvp", "livre", "voce", "vc", "pode", "me", "tem",
  "sabe", "explica", "explicar", "existe", "serve", "usa", "usar"
]);

function buscarNaBaseComunitaria(norm, palavras, opcoes = {}) {
  const fonteLista = Array.isArray(opcoes && opcoes.baseComunitaria)
    ? opcoes.baseComunitaria
    : (typeof window !== "undefined" &&
       window.PvpBaseConhecimentoSupabase &&
       typeof window.PvpBaseConhecimentoSupabase.obterConhecimentoComunitario === "function"
        ? window.PvpBaseConhecimentoSupabase.obterConhecimentoComunitario()
        : []);

  if (!Array.isArray(fonteLista) || !fonteLista.length) return null;

  const tokensPergunta = Array.from(
    new Set(
      (Array.isArray(palavras) ? palavras : String(norm || "").split(" "))
        .map((t) => String(t || "").trim().toLowerCase())
        .filter((t) => t.length >= 3 && !STOPWORDS_COMUNITARIO.has(t))
    )
  );
  if (!tokensPergunta.length) return null;

  let melhorItem = null;
  let melhorScore = 0;

  for (let i = 0; i < fonteLista.length; i++) {
    const item = fonteLista[i];
    if (!item || typeof item !== "object") continue;
    // Bloqueio estrito: nunca usa registros pendentes ou rejeitados
    if (item.status !== "aprovado") continue;
    const textoRefinado = String(item.texto_refinado ?? item.textoRefinado ?? "").trim();
    if (!textoRefinado) continue;

    const normItem = normalizar(`${textoRefinado} ${item.topico || ""}`);
    const tokensItem = new Set(normItem.split(" ").filter((t) => t.length >= 3 && !STOPWORDS_COMUNITARIO.has(t)));
    if (!tokensItem.size) continue;

    let acertos = 0;
    let acertouEspecifico = false;
    for (const tk of tokensPergunta) {
      if (tokensItem.has(tk)) {
        acertos++;
        if (tk.length >= 6) acertouEspecifico = true;
      }
    }
    if (!acertos) continue;

    const cobertura = acertos / tokensPergunta.length;
    const confiante = acertos >= 2 || (acertos === 1 && acertouEspecifico && cobertura >= 0.45);
    if (!confiante) continue;

    const bonusConfirmacoes = Math.min(0.15, Math.max(0, (Number(item.confirmacoes) || 1) - 1) * 0.03);
    const score = cobertura + acertos * 0.12 + bonusConfirmacoes;
    if (score > melhorScore) {
      melhorScore = score;
      melhorItem = {
        id: item.id || null,
        textoRefinado,
        topico: item.topico || null,
        confirmacoes: Math.max(1, Number(item.confirmacoes) || 1)
      };
    }
  }

  return melhorItem;
}

const TOPICOS_BASICOS_SUPORTE = new Set([
  "combate_controles",
  "controles_mobile",
  "config_controles",
  "reliquias_combate",
  "arena_partida",
  "guia_iniciantes",
  "golpes_finais_vfx",
  "dicas_combate_estrategia",
  "modo_bots",
  "bot_facil",
  "bot_medio",
  "bot_dificil",
  "bot_impossivel",
  "bots_comportamento",
  "bot_humano",
  "config_sangue_gore",
  "precisa_login",
  "jogo_gratuito",
  "saudacao",
  "agradecimento",
  "quem_e_voce",
  "reacao_positiva",
  "desculpa_usuario",
  "limite_execucao",
  "limite_conta_pessoal",
  "limite_codigo_secreto",
  "limite_fora_jogo",
  "limite_trava_idade"
]);

function respostaRestritaModoBasico() {
  return {
    intentId: "suporte_basico_restrito",
    tag: "Suporte Básico",
    tipoTag: "limit",
    texto:
      "🔒 Esse assunto faz parte do **Suporte Completo**.\n\n" +
      "No modo **Básico (grátis — 1.000 tokens/dia e 10.000/semana)** eu respondo apenas **dúvidas iniciais de como jogar, controles, mecânicas de combate/relíquias e dicas de PvP**."
  };
}

function responderUnicaPergunta(perguntaParte, modoMultiplo = false, opcoes = {}) {
  const modoBasico = Boolean(opcoes && opcoes.modoBasico);
  const norm = normalizar(perguntaParte);
  const palavras = norm.split(" ").filter(Boolean);

  if (!modoMultiplo) {
    const resNome = verificarCapturaNome(perguntaParte, norm);
    if (resNome) return modoBasico ? respostaRestritaModoBasico() : resNome;
  }

  const resCalc = resolverMatematica(perguntaParte, norm);
  if (resCalc) return modoBasico ? respostaRestritaModoBasico() : resCalc;

  const resSaud = responderSaudacaoComRelogio(norm);
  if (resSaud) return resSaud;

  const resResumoChat = verificarPedidoResumoConversa(norm);
  if (resResumoChat) return modoBasico ? respostaRestritaModoBasico() : resResumoChat;

  const respHist = verificarPedidoSobreHistorico(norm);
  if (respHist) return modoBasico ? respostaRestritaModoBasico() : respHist;

  const limite = checarSegurancaLimites(norm);
  if (limite) return { intentId: limite, tag: "Limite do Assistente", tipoTag: "limit", texto: escolherVariacao(limite) };

  if (verificarPerguntaIdentidade(norm)) {
    return {
      intentId: "quem_e_voce",
      tag: "Sobre Mim",
      tipoTag: "friendly",
      texto: modoBasico
        ? "Sou o assistente **Básico** do **PVP Livre**! Posso te ensinar **táticas de combate, controles e dúvidas essenciais da arena**."
        : escolherVariacao("quem_e_voce")
    };
  }

  if (!modoMultiplo && verificarReacaoCurta(norm, palavras, perguntaParte)) return responderReacaoPositiva();

  const cont = verificarContinuacaoContextual(norm, palavras);
  if (cont) {
    if (modoBasico && !TOPICOS_BASICOS_SUPORTE.has(cont.topicoUsado)) {
      return respostaRestritaModoBasico();
    }
    ultimoTopicoBase = cont.topicoUsado;
    return cont;
  }

  // Desambiguação determinística para intenções específicas que sofrem competição lexical
  let desambigIntent = null;
  if (/\b(bot\s+humano|dificuldade\s+humano|robo\s+humano|quinta\s+dificuldade)\b/.test(norm)) {
    desambigIntent = "bot_humano";
  } else if (/\b(patente|patentes|maestria|subnivel|subniveis|recruta|soldado|veterano|campeao|soberano|onde\s+estou|historico\s+mensal|historico\s+de\s+temporadas|reset\s+parcial)\b/.test(norm) && !/\b(privac|ocultar|privado|ranking\s+global\s+pontos)\b/.test(norm)) {
    desambigIntent = "maestria_patentes";
  } else if (/\b(privacidade|tudo\s+privado|conta\s+inteira\s+privada|amigos\s+dos\s+amigos|tampar\s+(?:tudo|todos|todas|um|alguem)|ver\s+detalhes\s+(?:sobre|de\s+alguem|do\s+jogador|no\s+ranking)|(?:ocultar|esconder)\s+(?:meu|minha|meus|minhas|o|a|os|as)?\s*(?:perfil|saldo|moedas|laminacoins|vitorias|derrotas|patente|amigos|emote|emotes|conta))\b/.test(norm)) {
    desambigIntent = "privacidade_inspecao";
  } else if (/\b(emote|emotes|farpa|provocacao)\b/.test(norm) && !/\b(privac|tampar|ocultar|esconder|tudo\s+privado)\b/.test(norm)) {
    desambigIntent = "emotes_pos_luta";
  } else if (/\b(golpe\s+final|golpes\s+finais|camera\s+dinamica|tremor\s+de\s+camera|camera\s+shake|freeze\s+frame|hitstop|travadinha\s+rapida|camera\s+lenta|slow\s*motion|-?999|combo\s+brutal|finalizador|arco\s+de\s+corte|rastro\s+de\s+movimento)\b/.test(norm) || (/\b(combo|combos)\b/.test(norm) && !/\b(loja|preco|precos|custa|itens|combinacao)\b/.test(norm))) {
    desambigIntent = "golpes_finais_vfx";
  } else if (/\b(revanche|confirmacao\s+dupla|menu\s+pos\s*partida|pos\s+partida)\b/.test(norm) && !/\b(10\s*s|10\s*segundos|3\s*s|pular)\b/.test(norm)) {
    desambigIntent = "revanche_pos_partida";
  } else if (/\b(replay|replays|gravacao\s+(?:de\s+partidas\s+)?loca[il]s?|gravar\s+partidas?|envi(?:o|ar)\s+(?:de\s+)?replay|tutorial\s+do\s+suporte)\b/.test(norm)) {
    desambigIntent = "replays_locais";
  } else if (/\b(deslig[ao]r?|abaixar?|mutar?|silenciar?)\s+(?:o\s+|a\s+|os\s+)?(?:som|musica|audio|efeitos\s+sonoros)\b/.test(norm)) {
    desambigIntent = "config_audio";
  } else if (/\b(quais|que|todos\s+os)\s+climas?\b/.test(norm)) {
    desambigIntent = "config_clima";
  } else if (/\b(otimiz(?:o|a|ar|e)?|rodar\s+(?:mais\s+)?liso|fps\s+baixo|travando\s+como|jogo\s+(?:esta|ta)\s+travando)\b/.test(norm)) {
    desambigIntent = "otimizacao_desempenho";
  } else if (/\b(todos\s+os\s+jeitos\s+de\s+jogar\s+online|formas\s+de\s+jogar\s+online|modos\s+online|matchmaking|aleatorio\s+online|sala\s+por\s+numero|estilo\s+radio|frequencia|desafio\s+aberto)\b/.test(norm)) {
    desambigIntent = "modos_online_novos";
  } else if (/\b(economia)\b/.test(norm) && /\b(jogo|pvp|desse|funciona|como)\b/.test(norm)) {
    desambigIntent = "economia_jogo";
  } else if (/\b(reliquia|reliquias|orbe\s+de\s+eter|sigilo\s+de\s+ferro|nucleo\s+de\s+sobrecarga|slot\s+de\s+reliquia|slots\s+de\s+reliquias?)\b/.test(norm) && /\b(preco|precos|custa|custam|valor|quanto\s+custa|loja\s+completa|comprar|alugar)\b/.test(norm)) {
    desambigIntent = "loja_precos";
  } else if (/\b(reliquia|reliquias|orbe\s+de\s+eter|sigilo\s+de\s+ferro|nucleo\s+de\s+sobrecarga|slot\s+de\s+reliquia|slots\s+de\s+reliquias?)\b/.test(norm) && !/\b(preco|precos|custa|custam|valor|quanto\s+custa|loja\s+completa)\b/.test(norm)) {
    desambigIntent = "reliquias_combate";
  } else if (/\b(muda|mudar|troca|trocar|altera|alterar|configura|configurar|remapear|edita|editar|restaura|restaurar)\b.*\b(controle|controles|tecla|teclas|botao|botoes|primaria|secundaria|atalho|atalhos)\b|\btecla\s+(primaria|secundaria)\b/.test(norm)) {
    desambigIntent = "config_controles";
  } else if (/\b(celular|mobile|touch)\b/.test(norm) && /\b(joga|jogar|controle|controles|botao|botoes|ataca|atacar|pula|pular|anda|andar|move|mover|funciona)\b/.test(norm) && !/\b(resumo|online|replay|replays|conta|login|loja|preco|tela\s+final)\b/.test(norm)) {
    desambigIntent = "controles_mobile";
  } else if (
    !/\b(preco|precos|custa|custam|valor|moeda|moedas|loja|comprar|alugar|aluguel|lamina\s*coin|online|ranking|replay|replays)\b/.test(norm) &&
    (
      /(?:como|pra\s+que\s+serve|o\s+que\s+faz|onde|qual)\b.*\b(ataca|atacar|bater|golpear|golpe\s+forte|ataque\s+forte|bloquei[ao]|bloquear|defende|defender|defesa|parry|aparar|dash|esquiva|esquivar|pula|pular|saltar|anda|andar|mover|troca(?:r)?\s+(?:de\s+)?(?:arma|espada|escudo)|pausa|pausar|usar\s+(?:o\s+)?(?:escudo|espada)|funciona\s+(?:a\s+espada|o\s+escudo|o\s+bloqueio|o\s+parry|o\s+dash|o\s+ataque|a\s+vida|o\s+hp|o\s+combate|a\s+luta))\b/.test(norm) ||
      /\b(?:escudo\s+bloqueia|ataque(?:s)?\s+(?:nas|por)\s+(?:costas|tras)|bater\s+nas\s+(?:minhas\s+)?costas|quais\s+(?:sao\s+)?(?:os|as)\s+(?:teclas|botoes|comandos|controles)|quanto(?:s)?\s+(?:de\s+)?(?:vida|hp|dano)|o\s+que\s+(?:o\s+)?(?:escudo|espada|dash|parry)\s+faz)\b/.test(norm)
    )
  ) {
    desambigIntent = "combate_controles";
  } else if (
    (/\b(estrategia|estrategias|tatica|taticas|dica|dicas)\b/.test(norm) && !/\b(moeda|moedas|laminacoins|ticket|tickets|farmar|farm|loja|preco|online|ranking|replay)\b/.test(norm)) ||
    (/\b(nao\s+consigo|como\s+(?:vence|vencer|ganha|ganhar|derrota|derrotar|passa|passar|melhora|melhorar|jogar\s+melhor))\b/.test(norm) && !/\b(online|ranking|ticket|tickets|moeda|moedas|loja|comprar|login|conta)\b/.test(norm)) ||
    (/\b(?:como\s+jogar|dicas\s+(?:de|para)|aprender\s+a\s+jogar)\s+(?:o\s+)?pvp\b/.test(norm) && !/\b(online|ticket|tickets|sala|codigo|radio|ranking|aleatorio|matchmaking|liberar|desbloquear)\b/.test(norm))
  ) {
    desambigIntent = "dicas_combate_estrategia";
  } else if (
    /\b(como\s+(?:joga|jogar|enfrentar|funciona)|quais\s+(?:sao\s+)?(?:os)?)\b.*\b(?:bots?|robo)\b/.test(norm) &&
    !/\b(humano|facil|medio|dificil|impossivel|comportamento|moeda|moedas|alugar|aluguel|preco|recompensa)\b/.test(norm)
  ) {
    desambigIntent = "modo_bots";
  } else if (
    /\b(confuso|confusa|perdido|perdida|iniciante|comecando\s+agora|explica\s+do\s+zero|por\s+onde\s+comecar|explicacao\s+para\s+ficar\s+mais\s+claro|nao\s+sei\s+jogar|me\s+ensina\s+a\s+jogar|aprender\s+a\s+jogar|como\s+comecar|qual\s+(?:e\s+)?o\s+objetivo)\b/.test(norm) ||
    (/\bcomo\s+(?:se\s+|faz\s+pr?a\s+|eu\s+)?joga(?:r)?(?:\s+(?:esse|este|o)\s+jogo)?\b/.test(norm) && !/\b(online|celular|mobile|touch|amigo|amigos|ranking|radio|sala|ticket|bot|bots|robo|replay|replays|loja|moeda|economia|resumo|pvp)\b/.test(norm)) ||
    (/\bcomo\s+funciona\s+(?:esse|este|o)\s+jogo\b/.test(norm) && !/\b(resumo|economia|loja|preco|precos|online|ranking|amigos|missoes|replay|replays|conta|login|ticket|suporte|operador|criador|historia)\b/.test(norm))
  ) {
    desambigIntent = "guia_iniciantes";
  } else if (/\b(tudo\s+(?:que\s+tem\s+|da\s+)?(?:na\s+)?minha\s+conta|eu\s+sou\s+operador|ja\s+liberei\s+(?:o\s+)?(?:modo\s+online|menu\s+de\s+missoes))\b/.test(norm)) {
    if (modoBasico) return respostaRestritaModoBasico();
    return {
      intentId: "ia_acoes_interface",
      tag: "Ações na Interface",
      tipoTag: "limit",
      texto:
        "Para eu consultar esses dados diretamente na sua conta pela tela real, confira se o **Suporte Completo** está liberado e ative a chave **\"Permitir que a IA interaja com minha conta\"** em **Configurações → Jogo → Assistente IA**!\n\n" +
        "Assim que ativar, repita sua pergunta que eu abro os menus com sua permissão e leio tudo ao vivo para você."
    };
  }

  let pred = redeNeural.prever(perguntaParte);
  let usouContexto = false;

  if (desambigIntent && BASE[desambigIntent]) {
    pred = { intent: desambigIntent, confianca: Math.max(pred.confianca || 0, 0.92), ranking: pred.ranking || [] };
  }

  if (pred.intent && pred.intent.startsWith("limite_") && ehPerguntaTutorialOuDuvida(norm)) {
    const alt = pred.ranking.find((r) => !r.intent.startsWith("limite_"));
    if (alt && alt.confianca >= 0.14) pred = { intent: alt.intent, confianca: Math.max(alt.confianca, 0.35), ranking: pred.ranking };
  }

  if (!modoMultiplo && palavras.length <= 5 && ultimoTopicoBase && BASE[ultimoTopicoBase] && /^(e |mas |mais |tambem |tbm |sobre |dele|dela|disso|nisso|la|nele|qual|quais|como)/.test(norm) && pred.confianca < 0.56) {
    const predCtx = redeNeural.prever(`${BASE[ultimoTopicoBase].titulo} ${perguntaParte}`);
    if (predCtx.confianca > pred.confianca + 0.08) { pred = predCtx; usouContexto = true; }
  }

  const limiar = palavras.length <= 2 ? 0.34 : 0.30;
  if (!pred.intent || pred.confianca < limiar) {
    // NÍVEL 2 — Base Secundária (Comunitária anônima aprovada)
    const achadoComunitario = buscarNaBaseComunitaria(norm, palavras, opcoes);
    if (achadoComunitario) {
      const topicoCom = String(achadoComunitario.topico || "").toLowerCase();
      if (modoBasico && topicoCom && !["combate", "reliquias", "bots"].includes(topicoCom)) {
        return respostaRestritaModoBasico();
      }
      return {
        intentId: "conhecimento_comunitario",
        nivelFonte: 2,
        comunitario: true,
        tag: "Comunidade (Não Oficial)",
        tipoTag: "context",
        texto: `${achadoComunitario.textoRefinado}\n\n${AVISO_CONHECIMENTO_COMUNITARIO}`
      };
    }

    // NÍVEL 3 — Sem Resposta (fallback limpo, sem inventar informações)
    if (modoBasico) return respostaRestritaModoBasico();
    const termo = extrairTermoDesconhecido(perguntaParte);
    const textoFallback = termo
      ? escolherVariacao("fallback_natural_com_termo", { termo })
      : escolherVariacao("fallback_natural_geral");
    const sugestoes = (Array.isArray(pred.ranking) ? pred.ranking : [])
      .filter((r) => r && r.intent && r.confianca >= 0.12 && BASE[r.intent] && (!modoBasico || TOPICOS_BASICOS_SUPORTE.has(r.intent)))
      .slice(0, 2)
      .map((r) => `**${BASE[r.intent].titulo}**`);
    const blocoSugestoes = sugestoes.length
      ? `\n\nTalvez você esteja procurando sobre: ${sugestoes.join(" ou ")}.`
      : "";
    const dica = !modoMultiplo && ultimoTopicoBase && BASE[ultimoTopicoBase]
      ? `\n\nSe ainda estiver falando sobre **${BASE[ultimoTopicoBase].titulo}**, você pode pedir *"detalha mais"* ou *"resume isso"*.`
      : "";
    return {
      intentId: "fora_mapeamento",
      nivelFonte: 3,
      tag: "Não mapeado",
      tipoTag: "undefined-topic",
      texto: textoFallback + blocoSugestoes + dica
    };
  }

  const intent = pred.intent;
  if (modoBasico && !TOPICOS_BASICOS_SUPORTE.has(intent)) {
    return respostaRestritaModoBasico();
  }
  if (intent === "quem_e_voce") {
    return {
      intentId: intent,
      tag: "Sobre Mim",
      tipoTag: "friendly",
      texto: modoBasico
        ? "Sou o assistente **Básico** do **PVP Livre**! Posso te ensinar **táticas de combate, controles e dúvidas essenciais da arena**."
        : escolherVariacao("quem_e_voce")
    };
  }
  if (intent === "reacao_positiva") return responderReacaoPositiva();
  if (intent === "saudacao") return { intentId: intent, tag: "Suporte Oficial", tipoTag: "friendly", texto: escolherVariacao("saudacao_certa") };
  if (intent === "agradecimento") return { intentId: intent, tag: "Suporte Oficial", tipoTag: "friendly", texto: escolherVariacao("agradecimento") };
  if (intent === "desculpa_usuario") return { intentId: intent, tag: "Conversa Saudável", tipoTag: "friendly", texto: escolherVariacao("desculpa_usuario") };
  if (intent.startsWith("limite_") && RESPOSTAS_VARIAVEIS[intent]) return { intentId: intent, tag: "Limite do Assistente", tipoTag: "limit", texto: escolherVariacao(intent) };
  if (INDEFINIDOS[intent]) return { intentId: intent, tag: INDEFINIDOS[intent].titulo, tipoTag: "undefined-topic", texto: escolherDeLista(intent, INDEFINIDOS[intent].respostas) };

  if (BASE[intent]) {
    ultimoTopicoBase = intent;
    const entrada = BASE[intent];
    const pediuCurto = modoMultiplo || /\b(resumo|resume|resumir|rapido|curto)\b/.test(norm);
    const textoFinal =
      intent === "resumo_jogo" ? escolherDeLista("resumo_jogo_res", entrada.resumos)
      : intent === "detalhado_jogo" ? escolherDeLista("detalhado_jogo_det", entrada.detalhados)
      : pediuCurto ? escolherDeLista(intent + "_res", entrada.resumos)
      : escolherDeLista(intent + "_det", entrada.detalhados);

    const tipoBadge = (intent === "calculadora_info" || intent === "loja_precos") ? "calc" : (usouContexto ? "context" : "");
    return { intentId: intent, nivelFonte: 1, tag: usouContexto ? `${entrada.titulo} • Contexto` : entrada.titulo, tipoTag: tipoBadge, texto: textoFinal };
  }

  return {
    intentId: "fora_mapeamento",
    nivelFonte: 3,
    tag: "Não mapeado",
    tipoTag: "undefined-topic",
    texto: escolherVariacao("fallback_natural_geral")
  };
}

function finalizarRespostaComModeracao(resultado) {
  if (!resultado || typeof resultado !== "object") return resultado;
  if (typeof moderarSaida === "function") {
    const analiseSaida = moderarSaida(resultado.texto, { origem: "chat_frontend_saida" });
    if (!analiseSaida.permitido) {
      return {
        ...resultado,
        tags: [{ texto: "Respeito e Segurança", tipo: "danger" }],
        isWarning: true,
        bloquearMemoria: true,
        moderacaoSaida: {
          categoria: analiseSaida.categoria,
          codigoRegra: analiseSaida.codigoRegra,
          severidade: analiseSaida.severidade
        },
        texto: analiseSaida.textoSeguro
      };
    }
  }
  return resultado;
}

function responderMensagem(perguntaOriginal, opcoes = {}) {
  if (typeof moderarEntrada === "function") {
    const analiseEntrada = moderarEntrada(perguntaOriginal, { origem: "chat_frontend_entrada", direcao: "entrada" });
    if (!analiseEntrada.permitido) {
      return {
        tags: [{ texto: "Respeito e Segurança", tipo: "danger" }],
        isWarning: true,
        bloquearMemoria: true,
        bloqueadoPorModeracao: true,
        moderacao: {
          categoria: analiseEntrada.categoria,
          codigoRegra: analiseEntrada.codigoRegra,
          severidade: analiseEntrada.severidade
        },
        texto: analiseEntrada.respostaPadrao
      };
    }
  } else if (verificarDesrespeito(perguntaOriginal)) {
    return { tags: [{ texto: "Conversa Saudável", tipo: "danger" }], isWarning: true, bloquearMemoria: true, bloqueadoPorModeracao: true, texto: escolherVariacao("filtro_desrespeito") };
  }

  const partes = dividirPerguntas(perguntaOriginal);
  if (partes.length <= 1) {
    const res = responderUnicaPergunta(partes[0], false, opcoes);
    const textoComToque = aplicarToqueDinamicoFinal(res.texto, res.intentId, opcoes);
    return finalizarRespostaComModeracao({
      intentId: res.intentId,
      ...(res.nivelFonte ? { nivelFonte: res.nivelFonte } : {}),
      ...(res.comunitario ? { comunitario: true } : {}),
      tags: res.tag ? [{ texto: res.tag, tipo: res.tipoTag }] : [],
      isWarning: false,
      texto: textoComToque
    });
  }

  const resultados = [], vistos = new Set();
  let temSaudacao = false;
  for (const parte of partes) {
    const res = responderUnicaPergunta(parte, true, opcoes);
    if (res.intentId === "saudacao") { temSaudacao = true; continue; }
    if (res.intentId !== "fora_mapeamento" && res.intentId !== "calculo_matematica" && res.intentId !== "suporte_basico_restrito" && vistos.has(res.intentId)) continue;
    vistos.add(res.intentId);
    resultados.push(res);
  }

  if (!resultados.length) {
    const res = responderUnicaPergunta(partes[0], false, opcoes);
    return finalizarRespostaComModeracao({ intentId: res.intentId, tags: res.tag ? [{ texto: res.tag, tipo: res.tipoTag }] : [], isWarning: false, texto: aplicarToqueDinamicoFinal(res.texto, res.intentId, opcoes) });
  }
  if (resultados.length === 1) {
    const u = resultados[0];
    const rel = obterInfoRelogio();
    const prefixo = temSaudacao ? `${rel.saudacao}${nomeUsuario ? `, ${nomeUsuario}` : ""}! ` : "";
    return finalizarRespostaComModeracao({ intentId: u.intentId, tags: u.tag ? [{ texto: u.tag, tipo: u.tipoTag }] : [], isWarning: false, texto: aplicarToqueDinamicoFinal(prefixo + u.texto, u.intentId, opcoes) });
  }

  const rel = obterInfoRelogio();
  const tags = [{ texto: `${resultados.length} Perguntas`, tipo: "multi" }];
  const blocos = temSaudacao ? [`${rel.saudacao}${nomeUsuario ? `, ${nomeUsuario}` : ""}! Respondendo a todas as suas perguntas:`] : [];
  resultados.forEach((res, idx) => {
    tags.push({ texto: res.tag, tipo: res.tipoTag });
    blocos.push(`**${idx + 1}. ${res.tag}**\n${res.texto}`);
  });
  return finalizarRespostaComModeracao({ tags, isWarning: false, texto: aplicarToqueDinamicoFinal(blocos.join("\n---DIV---\n"), "multi", opcoes) });
}
