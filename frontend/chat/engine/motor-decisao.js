"use strict";

// =========================================================================
// 9. MOTOR DE DECISÃO E ORQUESTRADOR MULTI-PERGUNTA
// =========================================================================
const TOPICOS_BASICOS_SUPORTE = new Set([
  "combate_controles",
  "controles_mobile",
  "arena_partida",
  "visao_geral",
  "resumo_jogo",
  "loja_espadas",
  "loja_escudos",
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
    texto: "Esse assunto faz parte do **Suporte Completo**. Na versão **Básica (grátis)** respondo apenas dúvidas essenciais sobre controles, regras de combate, funcionamento básico de armas/escudo e objetivo da partida."
  };
}

function responderUnicaPergunta(perguntaParte, modoMultiplo = false, opcoes = {}) {
  const modoBasico = Boolean(opcoes && opcoes.modoBasico);
  const norm = normalizar(perguntaParte);
  const palavras = norm.split(" ").filter(Boolean);

  if (!modoMultiplo) {
    const resNome = verificarCapturaNome(perguntaParte, norm);
    if (resNome) return resNome;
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

  if (verificarPerguntaIdentidade(norm)) return { intentId: "quem_e_voce", tag: "Sobre Mim", tipoTag: "friendly", texto: escolherVariacao("quem_e_voce") };

  if (!modoMultiplo && verificarReacaoCurta(norm, palavras, perguntaParte)) return responderReacaoPositiva();

  const cont = verificarContinuacaoContextual(norm, palavras);
  if (cont) {
    if (modoBasico && !TOPICOS_BASICOS_SUPORTE.has(cont.topicoUsado)) {
      return respostaRestritaModoBasico();
    }
    ultimoTopicoBase = cont.topicoUsado;
    return cont;
  }

  let pred = redeNeural.prever(perguntaParte);
  let usouContexto = false;

  if (pred.intent && pred.intent.startsWith("limite_") && ehPerguntaTutorialOuDuvida(norm)) {
    const alt = pred.ranking.find((r) => !r.intent.startsWith("limite_"));
    if (alt && alt.confianca >= 0.14) pred = { intent: alt.intent, confianca: Math.max(alt.confianca, 0.35), ranking: pred.ranking };
  }

  if (!modoMultiplo && palavras.length <= 5 && ultimoTopicoBase && BASE[ultimoTopicoBase] && /^(e |mas |mais |tambem |tbm |sobre |dele|dela|disso|nisso|la|nele|qual|quais|como)/.test(norm) && pred.confianca < 0.56) {
    const predCtx = redeNeural.prever(`${BASE[ultimoTopicoBase].titulo} ${perguntaParte}`);
    if (predCtx.confianca > pred.confianca + 0.08) { pred = predCtx; usouContexto = true; }
  }

  const limiar = palavras.length <= 2 ? 0.33 : 0.27;
  if (!pred.intent || pred.confianca < limiar) {
    if (modoBasico) return respostaRestritaModoBasico();
    const termo = extrairTermoDesconhecido(perguntaParte);
    const textoFallback = termo
      ? escolherVariacao("fallback_natural_com_termo", { termo })
      : escolherVariacao("fallback_natural_geral");
    const dica = !modoMultiplo && ultimoTopicoBase && BASE[ultimoTopicoBase]
      ? `\n\nSe ainda estiver falando sobre **${BASE[ultimoTopicoBase].titulo}**, você pode pedir *"detalha mais"* ou *"resume isso"*.`
      : "";
    return {
      intentId: "fora_mapeamento",
      tag: "Não mapeado",
      tipoTag: "undefined-topic",
      texto: textoFallback + dica
    };
  }

  const intent = pred.intent;
  if (modoBasico && !TOPICOS_BASICOS_SUPORTE.has(intent)) {
    return respostaRestritaModoBasico();
  }
  if (intent === "quem_e_voce") return { intentId: intent, tag: "Sobre Mim", tipoTag: "friendly", texto: escolherVariacao("quem_e_voce") };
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
    return { intentId: intent, tag: usouContexto ? `${entrada.titulo} • Contexto` : entrada.titulo, tipoTag: tipoBadge, texto: textoFinal };
  }

  return {
    intentId: "fora_mapeamento",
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
    const textoComToque = aplicarToqueDinamicoFinal(res.texto, res.intentId);
    return finalizarRespostaComModeracao({ intentId: res.intentId, tags: res.tag ? [{ texto: res.tag, tipo: res.tipoTag }] : [], isWarning: false, texto: textoComToque });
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
    return finalizarRespostaComModeracao({ intentId: res.intentId, tags: res.tag ? [{ texto: res.tag, tipo: res.tipoTag }] : [], isWarning: false, texto: aplicarToqueDinamicoFinal(res.texto, res.intentId) });
  }
  if (resultados.length === 1) {
    const u = resultados[0];
    const rel = obterInfoRelogio();
    const prefixo = temSaudacao ? `${rel.saudacao}${nomeUsuario ? `, ${nomeUsuario}` : ""}! ` : "";
    return finalizarRespostaComModeracao({ intentId: u.intentId, tags: u.tag ? [{ texto: u.tag, tipo: u.tipoTag }] : [], isWarning: false, texto: aplicarToqueDinamicoFinal(prefixo + u.texto, u.intentId) });
  }

  const rel = obterInfoRelogio();
  const tags = [{ texto: `${resultados.length} Perguntas`, tipo: "multi" }];
  const blocos = temSaudacao ? [`${rel.saudacao}${nomeUsuario ? `, ${nomeUsuario}` : ""}! Respondendo a todas as suas perguntas:`] : [];
  resultados.forEach((res, idx) => {
    tags.push({ texto: res.tag, tipo: res.tipoTag });
    blocos.push(`**${idx + 1}. ${res.tag}**\n${res.texto}`);
  });
  return finalizarRespostaComModeracao({ tags, isWarning: false, texto: aplicarToqueDinamicoFinal(blocos.join("\n---DIV---\n"), "multi") });
}
