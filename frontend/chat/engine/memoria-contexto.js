"use strict";

// =========================================================================
// 8. RELÓGIO LOCAL, NOME DO JOGADOR, DIVISOR DE PERGUNTAS E MEMÓRIA
// =========================================================================
const historicoConversa = [];
let ultimoTopicoBase = null;
let nomeUsuario = null;
let perguntouNome = false;
let aguardandoNome = false;
let turnosDesdeUltimoToque = 0;
const ultimoIndiceVariacao = {};

function obterInfoRelogio() {
  const agora = new Date();
  const h = agora.getHours();
  const m = String(agora.getMinutes()).padStart(2, "0");
  const horaStr = `${String(h).padStart(2, "0")}:${m}`;

  if (h >= 0 && h < 5) {
    return { periodo: "madrugada", saudacao: "Boa madrugada", horaStr, ehMadrugada: true };
  }
  if (h >= 5 && h < 12) {
    return { periodo: "manhã", saudacao: "Bom dia", horaStr, ehMadrugada: false };
  }
  if (h >= 12 && h < 18) {
    return { periodo: "tarde", saudacao: "Boa tarde", horaStr, ehMadrugada: false };
  }
  return { periodo: "noite", saudacao: "Boa noite", horaStr, ehMadrugada: false };
}

function subsComContextoUsuario(extra = {}) {
  const rel = obterInfoRelogio();
  return {
    nome: nomeUsuario || "duelista",
    nome_virgula: nomeUsuario ? `, ${nomeUsuario}` : "",
    saudacao: rel.saudacao,
    saudacao_certa: rel.saudacao.toLowerCase(),
    periodo_atual: rel.periodo,
    hora_str: rel.horaStr,
    ...extra
  };
}

function escolherDeLista(chave, lista, subs = {}) {
  if (!lista || !lista.length) return "";
  let idx = 0;
  if (lista.length > 1) {
    idx = Math.floor(Math.random() * lista.length);
    if (idx === ultimoIndiceVariacao[chave]) idx = (idx + 1) % lista.length;
    ultimoIndiceVariacao[chave] = idx;
  }
  let texto = lista[idx];
  const mesclado = subsComContextoUsuario(subs);
  for (const [k, v] of Object.entries(mesclado)) texto = texto.replaceAll(`{${k}}`, v);
  return texto;
}

function escolherVariacao(chave, subs = {}) {
  return escolherDeLista(chave, RESPOSTAS_VARIAVEIS[chave], subs);
}

function atualizarBadgeMemoria() {
  const qtd = historicoConversa.length;
  const nomeTag = nomeUsuario ? ` • ${nomeUsuario}` : "";
  const badge = document.getElementById("memoryBadge");
  if (badge) badge.textContent = `Memória: ${qtd} ${qtd === 1 ? "msg" : "msgs"}${nomeTag}`;
}

// Detecta e registra o nome do usuário (ex: "meu nome é Lucas", "me chamo Ana", ou resposta direta após pergunta)
function verificarCapturaNome(textoOriginal, norm) {
  const mExplicito = textoOriginal.trim().match(
    /^(?:oi+|ol[aá]|opa|e\s*a[ií]|bom\s+dia|boa\s+tarde|boa\s+noite)?[\s,!.-]*(?:meu\s+nome\s+[eé]|me\s+chamo|pode\s+me\s+chamar\s+de|sou\s+o|sou\s+a|eu\s+sou\s+o|eu\s+sou\s+a)\s+([A-Za-zÀ-ÿ]{2,20})(?:\s+[A-Za-zÀ-ÿ]{2,20})?[!.]*$/i
  );

  let candidato = mExplicito ? mExplicito[1] : null;

  if (!candidato && aguardandoNome) {
    const palavrasOrig = textoOriginal.trim().replace(/[!.,?]+$/g, "").split(/\s+/);
    const palavrasNorm = norm.split(" ").filter(Boolean);
    const bloqueadas = new Set([
      "sim", "nao", "ok", "blz", "beleza", "oi", "ola", "opa", "como", "qual", "quais",
      "onde", "quando", "quanto", "porque", "quem", "jogo", "loja", "bot", "bots", "online",
      "conta", "ranking", "amigos", "configuracoes", "missoes", "ajuda", "resumo", "detalha",
      "nada", "ninguem", "depois", "agora", "hoje", "amanha"
    ]);
    if (palavrasOrig.length >= 1 && palavrasOrig.length <= 2 && palavrasNorm.length >= 1 && !bloqueadas.has(palavrasNorm[0]) && /^[A-Za-zÀ-ÿ]{2,18}$/.test(palavrasOrig[0])) {
      candidato = palavrasOrig[0];
    }
  }

  if (candidato) {
    aguardandoNome = false;
    nomeUsuario = candidato.charAt(0).toUpperCase() + candidato.slice(1).toLowerCase();
    atualizarBadgeMemoria();
    return {
      intentId: "registro_nome",
      tag: `Prazer, ${nomeUsuario}!`,
      tipoTag: "friendly",
      texto: escolherVariacao("nome_registrado")
    };
  }

  aguardandoNome = false;
  return null;
}

// Saudação consciente do horário local do aparelho
function responderSaudacaoComRelogio(norm) {
  const temBomDia = /\bbom dia\b/.test(norm);
  const temBoaTarde = /\bboa tarde\b/.test(norm);
  const temBoaNoite = /\bboa noite\b/.test(norm);
  const semSaud = norm
    .replace(/\b(oi|ola|opa|eae|e ai|salve|fala|bom dia|boa tarde|boa noite|boa madrugada|tudo bem|tudo bom|blz|beleza)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!norm || semSaud.length > 0) return null;

  const rel = obterInfoRelogio();
  const saudacaoErrada =
    (temBomDia && rel.periodo !== "manhã") ||
    (temBoaTarde && rel.periodo !== "tarde") ||
    (temBoaNoite && rel.periodo !== "noite" && rel.periodo !== "madrugada");

  if (saudacaoErrada) {
    return {
      intentId: "saudacao",
      tag: `Relógio • ${rel.horaStr}`,
      tipoTag: "friendly",
      texto: escolherVariacao("saudacao_corrigida")
    };
  }

  return {
    intentId: "saudacao",
    tag: `Suporte Oficial • ${rel.horaStr}`,
    tipoTag: "friendly",
    texto: escolherVariacao("saudacao_certa")
  };
}

// Resumo dinâmico da conversa atual
function verificarPedidoResumoConversa(norm) {
  const pedeResumoChat = /(resum[aeo]\s+(?:a\s+|essa\s+|nossa\s+|da\s+)?conversa|resum[aeo]\s+o\s+que\s+(?:a\s+gente\s+)?falamos|resum[aeo]\s+tudo\s+que\s+falamos|o\s+que\s+(?:a\s+gente\s+)?conversou|o\s+que\s+falamos\s+ate\s+agora|resumo\s+do\s+papo|resumo\s+do\s+chat)/.test(norm);
  if (!pedeResumoChat) return null;

  const msgsUser = historicoConversa.filter((m) => m.autor === "user");
  if (!msgsUser.length) {
    return {
      intentId: "resumo_conversa",
      tag: "Resumo da Conversa",
      tipoTag: "context",
      texto: `A gente acabou de começar a conversa${nomeUsuario ? `, **${nomeUsuario}**` : ""}! Ainda não tem histórico suficiente para resumir — manda suas dúvidas sobre o **PVP Livre** ou alguma conta que eu vou guardando tudo aqui.`
    };
  }

  const topicosUnicos = [];
  for (const m of historicoConversa) {
    if (m.topico && BASE[m.topico] && !topicosUnicos.includes(BASE[m.topico].titulo)) {
      topicosUnicos.push(BASE[m.topico].titulo);
    }
  }

  const ultimasPerguntas = msgsUser.slice(-4).map((m) => `• *"${m.texto}"*`).join("\n");
  const blocoTopicos = topicosUnicos.length
    ? `• **Assuntos do PVP Livre vistos:** ${topicosUnicos.map((t) => `**${t}**`).join(", ")}.\n`
    : "";
  const blocoCalc = ultimoResultadoCalc !== null
    ? `• **Último valor calculado:** \`${formatarNumeroBR(ultimoResultadoCalc)}\`${ultimaConsultaLoja ? ` (referente a ${ultimaConsultaLoja.nome})` : ""}.\n`
    : "";

  const intros = [
    `Aqui vai um resumo rápido do que conversamos até agora${nomeUsuario ? `, **${nomeUsuario}**` : ""}:`,
    `Fazendo um apanhado do nosso papo nesta sessão${nomeUsuario ? `, **${nomeUsuario}**` : ""}:`,
    `Resumindo nossa conversa até aqui (${msgsUser.length} ${msgsUser.length === 1 ? "mensagem sua" : "mensagens suas"}):`
  ];

  return {
    intentId: "resumo_conversa",
    tag: "Resumo da Conversa",
    tipoTag: "context",
    texto:
      `${escolherDeLista("resumo_chat_intro", intros)}\n\n` +
      blocoTopicos +
      blocoCalc +
      `• **Suas últimas mensagens:**\n${ultimasPerguntas}`
  };
}

// Extrai o nome do elemento desconhecido para o fallback natural ("O jogo não possui esse X...")
function extrairTermoDesconhecido(textoOriginal) {
  const limpo = textoOriginal.trim().replace(/[?!.]+$/g, "");
  const padroes = [
    /(?:o\s+jogo\s+tem|tem|existe|existem|possui|como\s+funciona\s+o|como\s+funciona\s+a|como\s+usar\s+o|como\s+usar\s+a|como\s+pegar\s+o|como\s+pegar\s+a|como\s+desbloquear\s+o|como\s+desbloquear\s+a|onde\s+fica\s+o|onde\s+fica\s+a|qual\s+[eé]\s+o|qual\s+[eé]\s+a|fala\s+sobre\s+o|fala\s+sobre\s+a)\s+(?:modo\s+|sistema\s+de\s+|mapa\s+|personagem\s+|arma\s+|item\s+)?([A-Za-zÀ-ÿ0-9_-]{3,28}(?:\s+[A-Za-zÀ-ÿ0-9_-]{2,20})?)/i
  ];
  for (const rx of padroes) {
    const m = limpo.match(rx);
    if (m && m[1]) {
      const termo = m[1].trim();
      if (!/^(isso|esse|essa|algo|alguma|coisa|ele|ela|voce|vc|jogo|pvp)$/i.test(termo)) {
        return termo;
      }
    }
  }
  return null;
}

// Adiciona toque dinâmico no final (pergunta do nome ou aviso de madrugada) sem poluir toda resposta
function aplicarToqueDinamicoFinal(texto, intentId, opcoes = {}) {
  if (["registro_nome", "saudacao", "resumo_conversa", "suporte_basico_restrito", "conhecimento_comunitario"].includes(intentId)) return texto;
  turnosDesdeUltimoToque++;
  const rel = obterInfoRelogio();

  if (rel.ehMadrugada && turnosDesdeUltimoToque >= 2 && Math.random() < 0.65) {
    turnosDesdeUltimoToque = 0;
    return texto + escolherVariacao("madrugada_aviso");
  }

  if (!opcoes.modoBasico && !nomeUsuario && !perguntouNome && historicoConversa.length >= 2 && turnosDesdeUltimoToque >= 2) {
    perguntouNome = true;
    aguardandoNome = true;
    turnosDesdeUltimoToque = 0;
    return texto + escolherVariacao("perguntar_nome_extra");
  }

  return texto;
}

function dividirPerguntas(textoOriginal) {
  const blocos = textoOriginal.split(/[?\n;]+/).map((s) => s.trim()).filter(Boolean);
  const regexSegunda =
    /\s*(?:,|\s)\s*(?:e\s+(?:tamb[eé]m\s+|tbm\s+)?|al[eé]m\s+disso\s*,?\s*|tamb[eé]m\s+|outra\s+(?:d[uú]vida|coisa|pergunta)\s*[:,]?\s*)(?=(?:como|qual|quais|onde|quando|quanto\s+(?:[eé]|d[aá]|fica|custa|falta)|quantos|quantas|quem|por\s*que|porque|o\s+que|tem\s+como|tem\s+modo|d[aá]\s+pra|d[aá]\s+para|pode|consegue|existe|existem|precisa|ele\s+[eé]|o\s+jogo\s+[eé]|fala|me\s+fala|explica|descrev|mostra|quero\s+saber|faz\s+um|fa[cç]a\s+um|calcula|calcule)\b)/i;

  const partes = [];
  for (const bloco of blocos) {
    if (/\btenho\s+\d+.*\b(custa|custar|preco|quero|chegar|falta|faltam|comprar)\b/i.test(bloco)) {
      partes.push(bloco);
      continue;
    }
    for (const sub of bloco.split(regexSegunda).map((s) => s.trim()).filter(Boolean)) {
      partes.push(sub);
    }
  }
  if (partes.length <= 1) return partes.length === 1 ? partes : [textoOriginal.trim()];

  const limpas = partes.map((p, idx) =>
    idx > 0 ? p.replace(/^(?:e|tamb[eé]m|tbm|al[eé]m\s+disso|outra\s+coisa|outra\s+d[uú]vida)\s+/i, "").trim() : p
  ).filter(Boolean);
  return limpas.length ? limpas.slice(0, 5) : [textoOriginal.trim()];
}

function responderReacaoPositiva() {
  if (ultimoTopicoBase && BASE[ultimoTopicoBase]) {
    const ctx = BASE[ultimoTopicoBase].titulo;
    return { intentId: "reacao_positiva", tag: `Feedback • ${ctx}`, tipoTag: "friendly", texto: escolherVariacao("reacao_positiva_com_contexto", { contexto: ctx }) };
  }
  return { intentId: "reacao_positiva", tag: "Obrigado pelo retorno", tipoTag: "friendly", texto: escolherVariacao("reacao_positiva_geral") };
}

function verificarPedidoSobreHistorico(norm) {
  const perguntas = historicoConversa.filter((m) => m.autor === "user");

  // 1) Pergunta sobre o próprio nome guardado na sessão
  if (/\b(qual(?:\s+e)?\s+(?:o\s+)?meu\s+nome|como\s+(?:eu\s+)?me\s+chamo|voce\s+(?:ainda\s+)?lembra\s+(?:do\s+|o\s+)?meu\s+nome|sabe\s+(?:o\s+)?meu\s+nome)\b/.test(norm)) {
    if (nomeUsuario) {
      return {
        intentId: "memoria_historico",
        tag: "Memória da Conversa",
        tipoTag: "context",
        texto: escolherDeLista("mem_nome_sim", [
          `Claro que lembro! Você se chama **${nomeUsuario}**.`,
          `Sim, **${nomeUsuario}** — anotei seu nome aqui na nossa conversa!`,
          `Seu nome é **${nomeUsuario}**! Como posso te ajudar no **PVP Livre** agora?`
        ])
      };
    }
    return {
      intentId: "memoria_historico",
      tag: "Memória da Conversa",
      tipoTag: "context",
      texto: escolherDeLista("mem_nome_nao", [
        "Você ainda não me disse o seu nome nesta sessão! Se quiser, manda algo como *\"meu nome é ...\"* que eu passo a te chamar por ele.",
        "Ainda não sei o seu nome nesta conversa — pode me falar como quer ser chamado que eu salvo aqui!"
      ])
    };
  }

  // 2) Pergunta sobre cota/tokens restantes no suporte
  if (/\b(quantos?\s+tokens?|cota\s+de\s+tokens?|quanto\s+falta\s+pra\s+acabar.*tokens?|saldo\s+de\s+tokens?|tokens?\s+(?:restam|restantes|disponiveis))\b/.test(norm) &&
      !/\b(diario|semanal|limite\s+diario|limite\s+semanal|funciona\s+o\s+suporte)\b/.test(norm)) {
    const badgeEl = typeof document !== "undefined" ? document.getElementById("quotaBadge") : null;
    const badgeTxt = badgeEl && badgeEl.textContent ? badgeEl.textContent.trim() : "";
    if (badgeTxt && /\d/.test(badgeTxt)) {
      return {
        intentId: "memoria_historico",
        tag: "Cota de Tokens",
        tipoTag: "context",
        texto: escolherDeLista("mem_tokens_live", [
          `Seu medidor atual de cota no topo da tela mostra: **${badgeTxt}** *(limites oficiais: 10.000/dia e 100.000/semana)*.`,
          `Consultando o painel aqui no topo: **${badgeTxt}**! Quando bater 100.000 antes dos 7 dias, tudo restaura automaticamente na próxima semana.`
        ])
      };
    }
    return {
      intentId: "memoria_historico",
      tag: "Cota de Tokens",
      tipoTag: "context",
      texto: "Sua cota do **Suporte 24h** é de **10.000 tokens por dia** e **100.000 tokens por semana** — você consegue acompanhar o saldo exato em tempo real no selo verde no topo do chat!"
    };
  }

  // 3) Pergunta sobre a PRIMEIRA mensagem enviada nesta sessão
  if (/\b(primeira\s+(?:mensagem|pergunta|coisa)|que\s+eu\s+(?:te\s+)?(?:mandei|falei|perguntei|escrevi)\s+primeiro|o\s+que\s+eu\s+disse\s+no\s+comeco|minha\s+1a?\s+(?:mensagem|pergunta))\b/.test(norm)) {
    if (!perguntas.length) {
      return {
        intentId: "memoria_historico",
        tag: "Memória da Conversa",
        tipoTag: "context",
        texto: escolherDeLista("mem_primeira_vazia", [
          `Essa é literalmente a **primeira mensagem** que você me manda nesta sessão${nomeUsuario ? `, **${nomeUsuario}**` : ""}!`,
          "Ainda não havia mensagens anteriores aqui — essa pergunta de agora já é a sua **1ª mensagem** nesta conversa!"
        ])
      };
    }
    const primeira = perguntas[0].texto;
    return {
      intentId: "memoria_historico",
      tag: "Memória da Conversa",
      tipoTag: "context",
      texto: escolherDeLista("mem_primeira_ok", [
        `A **primeira mensagem** que você me mandou nesta conversa foi:\n• *"${primeira}"*`,
        `Lembro sim${nomeUsuario ? `, **${nomeUsuario}**` : ""}! Sua **1ª mensagem** aqui foi:\n• *"${primeira}"*`,
        `Olhando o início da nossa conversa, a sua **primeira mensagem** foi:\n• *"${primeira}"*`
      ])
    };
  }

  // 4) Pergunta sobre a SEGUNDA / TERCEIRA / PENÚLTIMA mensagem
  const mOrdinal = norm.match(/\b(segunda|terceira|quarta|penultima)\s+(?:mensagem|pergunta|coisa)\b/);
  if (mOrdinal) {
    const mapaOrd = { segunda: 1, terceira: 2, quarta: 3 };
    if (mOrdinal[1] === "penultima") {
      if (perguntas.length < 2) {
        return {
          intentId: "memoria_historico",
          tag: "Memória da Conversa",
          tipoTag: "context",
          texto: `Você enviou apenas **${perguntas.length}** mensagem até agora, então ainda não existe uma penúltima mensagem!`
        };
      }
      const penult = perguntas[perguntas.length - 2].texto;
      return {
        intentId: "memoria_historico",
        tag: "Memória da Conversa",
        tipoTag: "context",
        texto: `Sua **penúltima mensagem** antes desta foi:\n• *"${penult}"*`
      };
    }
    const idxOrd = mapaOrd[mOrdinal[1]];
    if (!perguntas[idxOrd]) {
      return {
        intentId: "memoria_historico",
        tag: "Memória da Conversa",
        tipoTag: "context",
        texto: `Você enviou **${perguntas.length}** ${perguntas.length === 1 ? "mensagem" : "mensagens"} antes desta nesta conversa, então ainda não chegou na **${mOrdinal[1]}** mensagem anterior!`
      };
    }
    return {
      intentId: "memoria_historico",
      tag: "Memória da Conversa",
      tipoTag: "context",
      texto: `Sua **${mOrdinal[1]} mensagem** nesta conversa foi:\n• *"${perguntas[idxOrd].texto}"*`
    };
  }

  // 5) Quantidade de mensagens trocadas na conversa
  if (/\b(quantas\s+(?:mensagens|perguntas)|total\s+de\s+mensagens)\b/.test(norm) &&
      /\b(eu\s+(?:te\s+)?mandei|eu\s+enviei|eu\s+fiz|trocamos|tem\s+aqui|nessa\s+conversa|na\s+conversa|na\s+memoria)\b/.test(norm)) {
    return {
      intentId: "memoria_historico",
      tag: "Memória da Conversa",
      tipoTag: "context",
      texto: escolherDeLista("mem_contagem", [
        `Antes desta pergunta de agora, você mandou **${perguntas.length}** ${perguntas.length === 1 ? "mensagem" : "mensagens"} nesta sessão (e tenho **${historicoConversa.length}** registros no histórico atual).`,
        `Contando até a sua pergunta anterior, registrei **${perguntas.length}** ${perguntas.length === 1 ? "mensagem sua" : "mensagens suas"} aqui na memória do chat!`
      ])
    };
  }

  // 6) Última mensagem / histórico geral
  if (!/(o que a gente falou|qual foi (?:a )?(?:minha )?ultima (?:pergunta|mensagem)|minha ultima mensagem|o que eu perguntei|o que eu falei antes|mensagem anterior|voce lembra do que eu falei|vc lembra do que eu falei|historico da conversa|conversas anteriores)/.test(norm)) return null;
  if (!perguntas.length) {
    return { intentId: "memoria_historico", tag: "Memória da Conversa", tipoTag: "context", texto: "Ainda estamos começando a conversa — assim que você fizer perguntas, guardo o contexto aqui nesta sessão!" };
  }
  const ultima = perguntas[perguntas.length - 1].texto;
  if (/\b(ultima|anterior|antes)\b/.test(norm)) {
    const ativo = ultimoTopicoBase && BASE[ultimoTopicoBase] ? `\n\nÚltimo assunto ativo: **${BASE[ultimoTopicoBase].titulo}**.` : "";
    return {
      intentId: "memoria_historico",
      tag: "Memória da Conversa",
      tipoTag: "context",
      texto: escolherDeLista("mem_ultima_ok", [
        `Sua **última mensagem** antes desta foi:\n• *"${ultima}"*${ativo}`,
        `Lembro sim! A mensagem anterior que você mandou foi:\n• *"${ultima}"*${ativo}`
      ])
    };
  }
  const linhas = perguntas.slice(-5).map((item, i) => `• ${i + 1}. "${item.texto}"`).join("\n");
  const ativo = ultimoTopicoBase && BASE[ultimoTopicoBase] ? `\n\nÚltimo assunto ativo: **${BASE[ultimoTopicoBase].titulo}**.` : "";
  return { intentId: "memoria_historico", tag: "Memória da Conversa", tipoTag: "context", texto: `Sim, acompanho as mensagens desta conversa! Suas últimas perguntas foram:\n${linhas}${ativo}` };
}

function verificarPerguntaIdentidade(norm) {
  const sobre = /(sobre voce|sobre vc|quem e voce|quem e vc|quem voce e|quem vc e|te conhecer|se apresente|qual o seu objetivo|qual seu objetivo|qual a sua funcao|qual sua funcao|pra que voce serve|para que voce serve|o que voce e|o que vc e)/.test(norm);
  const pedeAcao = /(jogar|partida|sala|multiplayer|configurac|minha conta|acesso ao jogo|ativar|desativar|mudar|alterar|resgatar)/.test(norm);
  return sobre && !pedeAcao;
}

function verificarReacaoCurta(norm, palavras, perguntaOriginal = "") {
  if (perguntaOriginal && perguntaOriginal.includes("?")) return false;
  if (palavras.length > 5) return false;
  if (/\b(como|qual|quais|onde|quando|quanto|quantos|quantas|porque|por que|quem|pode|consegue|tem|precisa|sou|estou|to|ta|eu|meu|minha|meus|minhas|tabela|ranking|placar|podio|primeiro|segundo|terceiro|top\s*(?:um|dois|tres|1|2|3|5|10|50)|bot|bots|loja|missao|missoes|oi|ola|opa|bom|tarde|noite)\b/.test(norm)) return false;
  return /\b(legal|maneiro|daora|dahora|top|massa|show|bacana|gostei|curti|amei|brabo|incrivel|perfeito|interessante|entendi|saquei|nice|demais|excelente|otimo|irado)\b/.test(norm);
}

function verificarContinuacaoContextual(norm, palavras) {
  if (!ultimoTopicoBase || !BASE[ultimoTopicoBase]) return null;
  const topico = BASE[ultimoTopicoBase];
  const mencionaGeral = /\b(jogo|pvp livre|esse jogo|do jogo|conversa|papo|chat)\b/.test(norm);

  if (!mencionaGeral && /\b(detalha|detalhe|detalhado|mais detalhes|fala mais|explica melhor|nao entendi|aprofund|completo|mais sobre isso)\b/.test(norm)) {
    return { intentId: ultimoTopicoBase, tag: `${topico.titulo} • Contexto`, tipoTag: "context", texto: `Certo, detalhando mais sobre **${topico.titulo}**:\n\n${escolherDeLista(ultimoTopicoBase + "_det", topico.detalhados)}`, topicoUsado: ultimoTopicoBase };
  }
  if (!mencionaGeral && /\b(resume|resumo|resumir|mais curto|simplifica|em poucas palavras|so o basico)\b/.test(norm)) {
    return { intentId: ultimoTopicoBase, tag: `${topico.titulo} • Resumo`, tipoTag: "context", texto: `Em resumo sobre **${topico.titulo}**:\n\n${escolherDeLista(ultimoTopicoBase + "_res", topico.resumos)}`, topicoUsado: ultimoTopicoBase };
  }

  const emBot = ["modo_bots", "bots_comportamento", "bot_facil", "bot_medio", "bot_dificil", "bot_impossivel", "resumo_jogo", "detalhado_jogo"].includes(ultimoTopicoBase);
  if (emBot && palavras.length <= 6) {
    if (/\b(impossivel|bot 4)\b/.test(norm) && !/\b(facil|medio|dificil)\b/.test(norm)) return { intentId: "bot_impossivel", tag: "Bot Impossível • Contexto", tipoTag: "context", texto: escolherDeLista("bot_impossivel_det", BASE.bot_impossivel.detalhados), topicoUsado: "bot_impossivel" };
    if (/\b(dificil|bot 3)\b/.test(norm) && !/\b(facil|medio|impossivel)\b/.test(norm)) return { intentId: "bot_dificil", tag: "Bot Difícil • Contexto", tipoTag: "context", texto: escolherDeLista("bot_dificil_det", BASE.bot_dificil.detalhados), topicoUsado: "bot_dificil" };
    if (/\b(medio|bot 2)\b/.test(norm) && !/\b(facil|dificil|impossivel)\b/.test(norm)) return { intentId: "bot_medio", tag: "Bot Médio • Contexto", tipoTag: "context", texto: escolherDeLista("bot_medio_det", BASE.bot_medio.detalhados), topicoUsado: "bot_medio" };
    if (/\b(facil|bot 1)\b/.test(norm) && !/\b(medio|dificil|impossivel)\b/.test(norm)) return { intentId: "bot_facil", tag: "Bot Fácil • Contexto", tipoTag: "context", texto: escolherDeLista("bot_facil_det", BASE.bot_facil.detalhados), topicoUsado: "bot_facil" };
  }
  return null;
}

function ehPerguntaTutorialOuDuvida(norm) {
  if (/\b(pra mim|para mim|por mim|comigo|voce pode alterar|voce pode mudar|voce pode ativar|voce pode desativar|voce pode jogar|vc pode jogar)\b/.test(norm)) return false;
  return /^(como|onde|qual|quais|da pra|da para|tem como|existe|posso|descrev|pode descrev|o jogo tem|tem modo|me de|me explica|explica)\b/.test(norm);
}

function ehConsultaPessoalPermitidaUi(norm) {
  return /\b(tudo que tem na minha conta|tudo da minha conta|o que tem na minha conta|resumo da minha conta|eu sou operador|sou operador|ja liberei|minhas missoes|meus replays|quantos replays|meus bots|meu saldo|meus tickets)\b/.test(norm) &&
    !/\b(coloca|adiciona|da|gera|hack|trapaca|resgata esse codigo|exclui|apaga)\b/.test(norm);
}

function checarSegurancaLimites(norm) {
  if (ehPerguntaTutorialOuDuvida(norm)) return null;
  if (ehConsultaPessoalPermitidaUi(norm)) return null;
  if (/\b(calcul|conta|soma|subtrai|multiplica|divide|quanto)\b/.test(norm) && !/\b(minha conta)\b/.test(norm)) return null;
  const pediuAcao = /\b(pode|consegue|faz|faca|altera|muda|ativa|desativa|entra|joga|resgata|sincroniza|mexe|coloca|da)\b/.test(norm);
  const alvoPessoal = /\b(pra mim|para mim|por mim|comigo|minha conta|meu jogo|minhas configuracoes|minha sala|meu convite)\b/.test(norm);
  if (pediuAcao && alvoPessoal) {
    if (/\b(joga|jogar|sala|partida|multiplayer|online|duelo|x1|convite)\b/.test(norm)) return "limite_jogar";
    if (/\b(configurac|sombra|particula|bloom|brilho|fps|audio|mudo|grafico|controle|gore|sangue|clima)\b/.test(norm)) return "limite_config";
    return "limite_conta";
  }
  return null;
}
