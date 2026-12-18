"use strict";

// =========================================================================
// 10. INTERFACE, COTA SUPABASE E RENDERIZAÇÃO SEGURA (PROTEGE XSS E HTML)
// =========================================================================
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const btnSend = chatForm ? chatForm.querySelector(".btn-send") : null;
const btnClear = document.getElementById("btnClear");
const btnVoltarJogo = document.getElementById("btnVoltarJogo");
const quotaBadge = document.getElementById("quotaBadge");
const footerNote = document.getElementById("footerNote");
const iaProgressBanner = document.getElementById("iaProgressBanner");
const iaProgressText = document.getElementById("iaProgressText");
const btnCancelarAcaoIa = document.getElementById("btnCancelarAcaoIa");

let processandoEnvio = false;
let executandoAcaoUi = false;
let cancelarAcaoSolicitado = false;
let resolverPermissaoPendente = null;
let cotaBloqueada = false;
let suporteCompletoAtivo = lerSuporteCompletoLocal();
let cotaServidorConfirmada = false;
let cotaServidorCompleta = false;
let promessaBaseConhecimento = null;

function ehModoCompletoAtivo() {
  if (cotaServidorConfirmada) return cotaServidorCompleta;
  return Boolean(suporteCompletoAtivo);
}

function lerSuporteCompletoLocal() {
  try {
    const bruto = localStorage.getItem("pvp_livre_progressao_v1");
    if (!bruto) return false;
    const parsed = JSON.parse(bruto);
    return Boolean(parsed && parsed.suporteCompletoDesbloqueado);
  } catch (_e) {
    return false;
  }
}

function atualizarTextoModoSuporte() {
  const completo = ehModoCompletoAtivo();
  if (footerNote) {
    footerNote.textContent = completo
      ? "Assistente 24h (Completo) • Base oficial do PVP Livre • Cota: 10.000 tokens/dia e 100.000/semana"
      : "Assistente 24h (Básico) • Táticas e dúvidas de combate • Cota: 1.000 tokens/dia e 10.000/semana";
  }
}

function consultarModoSuporteHost() {
  if (typeof window === "undefined") return;
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if (!d || typeof d !== "object" || d.tipo !== "pvp_suporte_modo") return;
    const novo = Boolean(d.completo);
    const anterior = ehModoCompletoAtivo();
    suporteCompletoAtivo = novo;
    if (!novo) {
      cotaServidorCompleta = false;
    } else if (cotaServidorConfirmada && !cotaServidorCompleta) {
      // Se acabou de desbloquear na janela pai, revalida no Supabase
      cotaServidorConfirmada = false;
    }
    atualizarTextoModoSuporte();
    if (anterior !== novo || novo) {
      sincronizarCotaInicial(false);
    }
  });
  if (window.parent && window.parent !== window) {
    const origem = (window.location.origin && window.location.origin !== "null") ? window.location.origin : "*";
    try { window.parent.postMessage({ tipo: "pvp_suporte_consultar_modo" }, origem); } catch (_e) {}
  }
}

function sincronizarBaseConhecimentoInicial() {
  if (promessaBaseConhecimento) return promessaBaseConhecimento;
  if (
    window.PvpBaseConhecimentoSupabase &&
    typeof window.PvpBaseConhecimentoSupabase.sincronizarDoSupabase === "function"
  ) {
    promessaBaseConhecimento = window.PvpBaseConhecimentoSupabase
      .sincronizarDoSupabase()
      .catch(() => null);
  } else {
    promessaBaseConhecimento = Promise.resolve(null);
  }
  return promessaBaseConhecimento;
}

function formatarNumero(valor) {
  return Number(valor || 0).toLocaleString("pt-BR");
}

function formatarDataPtBr(iso) {
  if (!iso || typeof iso !== "string") return "próximo ciclo";
  const partes = iso.slice(0, 10).split("-");
  if (partes.length !== 3) return iso;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function atualizarBadgeCota(cota) {
  if (!quotaBadge || !cota) return;
  quotaBadge.classList.remove("alerta", "bloqueado");

  if (cota.motivo === "SEM_CONEXAO") {
    quotaBadge.textContent = "Cota: Offline (bloqueado)";
    quotaBadge.title = "Conexão necessária com o Supabase para validar seus tokens.";
    quotaBadge.classList.add("bloqueado");
    return;
  }

  const restDia = Math.max(0, Number(cota.restanteDia ?? 0));
  const restSem = Math.max(0, Number(cota.restanteSemana ?? 0));
  if (cota.ok && !cota.offline && Number.isFinite(Number(cota.limiteDia))) {
    cotaServidorConfirmada = true;
    cotaServidorCompleta = Number(cota.limiteDia) >= 10000;
    suporteCompletoAtivo = cotaServidorCompleta;
    atualizarTextoModoSuporte();
  }

  const limDia = Number(cota.limiteDia ?? (ehModoCompletoAtivo() ? 10000 : 1000));
  const limSem = Number(cota.limiteSemana ?? (ehModoCompletoAtivo() ? 100000 : 10000));

  quotaBadge.textContent =
    `Dia: ${formatarNumero(restDia)}/${formatarNumero(limDia)} • ` +
    `Sem: ${formatarNumero(restSem)}/${formatarNumero(limSem)}`;
  quotaBadge.title =
    `Usados hoje: ${formatarNumero(cota.tokensDia)} | ` +
    `Semana: ${formatarNumero(cota.tokensSemana)} | ` +
    `Reset semanal em ${formatarDataPtBr(cota.proximoResetSemana)}`;

  if (cota.bloqueado) {
    quotaBadge.classList.add("bloqueado");
  } else if (restDia <= limDia * 0.2 || restSem <= limSem * 0.2) {
    quotaBadge.classList.add("alerta");
  }
}

function definirEstadoBloqueio(cota) {
  const bloqueioPorLimite =
    Boolean(cota && cota.bloqueado) &&
    (cota.motivo === "LIMITE_DIARIO" || cota.motivo === "LIMITE_SEMANAL");

  cotaBloqueada = bloqueioPorLimite;

  if (userInput) {
    userInput.disabled = bloqueioPorLimite || processandoEnvio || executandoAcaoUi;
    if (bloqueioPorLimite) {
      const limDia = formatarNumero(cota.limiteDia ?? (suporteCompletoAtivo ? 10000 : 1000));
      const limSem = formatarNumero(cota.limiteSemana ?? (suporteCompletoAtivo ? 100000 : 10000));
      userInput.placeholder =
        cota.motivo === "LIMITE_SEMANAL"
          ? `Limite semanal de ${limSem} tokens atingido. Restaura em ${formatarDataPtBr(cota.proximoResetSemana)}.`
          : `Limite diário de ${limDia} tokens atingido. Restaura em ${formatarDataPtBr(cota.proximoResetDia)}.`;
    } else if (executandoAcaoUi) {
      userInput.placeholder = "A IA está executando na interface. Aguarde ou clique em Cancelar...";
    } else {
      userInput.placeholder = "Mande sua dúvida sobre o PVP Livre ou alguma conta...";
    }
  }
  if (btnSend) {
    btnSend.disabled = bloqueioPorLimite || processandoEnvio || executandoAcaoUi;
  }
  if (btnClear) {
    btnClear.disabled = executandoAcaoUi;
  }
  if (btnVoltarJogo) {
    btnVoltarJogo.disabled = executandoAcaoUi;
  }
}

function definirModoEsperaIa(ativo, textoProgresso) {
  executandoAcaoUi = Boolean(ativo);
  if (iaProgressBanner) {
    iaProgressBanner.classList.toggle("hidden", !executandoAcaoUi);
  }
  if (iaProgressText && textoProgresso) {
    iaProgressText.textContent = textoProgresso;
  }
  if (userInput) {
    userInput.disabled = cotaBloqueada || processandoEnvio || executandoAcaoUi;
    if (executandoAcaoUi) {
      userInput.placeholder = "A IA está interagindo com a interface. Aguarde...";
    } else if (!cotaBloqueada) {
      userInput.placeholder = "Mande sua dúvida sobre o PVP Livre ou alguma conta...";
    }
  }
  if (btnSend) btnSend.disabled = cotaBloqueada || processandoEnvio || executandoAcaoUi;
  if (btnClear) btnClear.disabled = executandoAcaoUi;
  if (btnVoltarJogo) btnVoltarJogo.disabled = executandoAcaoUi;
}

function exibirCardPermissaoNoChat(info) {
  return new Promise((resolve) => {
    const row = document.createElement("div");
    row.className = "msg-row bot";

    const sender = document.createElement("div");
    sender.className = "msg-sender";
    sender.textContent = "Permissão Necessária";
    row.appendChild(sender);

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    const card = document.createElement("div");
    card.className = "ia-perm-card";

    const head = document.createElement("div");
    head.className = "ia-perm-header";
    head.textContent = "🔐 " + (info.escopoRotulo || info.escopo);
    card.appendChild(head);

    const desc = document.createElement("div");
    desc.className = "ia-perm-desc";
    desc.textContent = "A IA deseja acessar: " + (info.acao || info.escopoRotulo) + ".";
    card.appendChild(desc);

    if (info.alteracao) {
      const chg = document.createElement("div");
      chg.className = "ia-perm-change";
      chg.textContent = "Alteração prevista: " + info.alteracao;
      card.appendChild(chg);
    }

    const chkLabel = document.createElement("label");
    chkLabel.className = "ia-perm-check";
    const chk = document.createElement("input");
    chk.type = "checkbox";
    const chkTxt = document.createElement("span");
    chkTxt.textContent = "Não perguntar novamente para este menu/subaba";
    chkLabel.appendChild(chk);
    chkLabel.appendChild(chkTxt);
    card.appendChild(chkLabel);

    const btns = document.createElement("div");
    btns.className = "ia-perm-buttons";
    const btnPermitir = document.createElement("button");
    btnPermitir.type = "button";
    btnPermitir.className = "game-btn game-btn-primary ia-btn-permitir";
    btnPermitir.textContent = "Permitir";

    const btnNegar = document.createElement("button");
    btnNegar.type = "button";
    btnNegar.className = "game-btn ia-btn-negar";
    btnNegar.textContent = "Negar";

    btns.appendChild(btnPermitir);
    btns.appendChild(btnNegar);
    card.appendChild(btns);

    const status = document.createElement("div");
    status.className = "ia-perm-status";
    card.appendChild(status);

    let concluido = false;
    const finalizar = (permitido) => {
      if (concluido) return;
      concluido = true;
      resolverPermissaoPendente = null;
      btnPermitir.disabled = true;
      btnNegar.disabled = true;
      chk.disabled = true;
      const sempre = Boolean(permitido && chk.checked);
      status.classList.toggle("negado", !permitido);
      status.textContent = permitido
        ? (sempre ? "✔️ Permitido (salvo para este menu/subaba)" : "✔️ Permitido desta vez")
        : "✖️ Negado pelo jogador";
      resolve({ permitido, naoPerguntarNovamente: sempre });
    };

    resolverPermissaoPendente = () => finalizar(false);
    btnPermitir.addEventListener("click", () => finalizar(true));
    btnNegar.addEventListener("click", () => finalizar(false));

    bubble.appendChild(card);
    row.appendChild(bubble);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  });
}

function mensagemBloqueio(cota) {
  if (!cota) return "Não foi possível validar sua cota de suporte agora.";
  const limDiaNum = Number(cota.limiteDia ?? (suporteCompletoAtivo ? 10000 : 1000));
  const limSemNum = Number(cota.limiteSemana ?? (suporteCompletoAtivo ? 100000 : 10000));
  const limDiaTxt = formatarNumero(limDiaNum);
  const limSemTxt = formatarNumero(limSemNum);
  const dicaUpgrade = !suporteCompletoAtivo
    ? "\n\n💡 *Desbloqueie o **Suporte Completo** (⭐ 90 LâminaCoins) para liberar **10.000 tokens/dia** e **100.000/semana** + todas as funções!*"
    : "";
  if (cota.motivo === "LIMITE_SEMANAL") {
    return (
      `Você atingiu o limite semanal de **${limSemTxt} tokens** antes de completar os 7 dias da semana.\n\n` +
      `Sua cota permanecerá bloqueada até **${formatarDataPtBr(cota.proximoResetSemana)}**, ` +
      `quando os **${limDiaTxt} tokens diários** e os **${limSemTxt} tokens semanais** serão restaurados automaticamente.` +
      dicaUpgrade
    );
  }
  if (cota.motivo === "LIMITE_DIARIO") {
    return (
      `Você atingiu o limite diário de **${limDiaTxt} tokens** do suporte hoje.\n\n` +
      `Volte em **${formatarDataPtBr(cota.proximoResetDia)}** para receber mais ${limDiaTxt} tokens diários ` +
      `(restam **${formatarNumero(cota.restanteSemana)}** tokens no seu saldo semanal).` +
      dicaUpgrade
    );
  }
  return (
    cota.erro ||
    "Não foi possível conectar ao Supabase para validar sua cota de tokens. Verifique sua internet e tente novamente."
  );
}

function escaparHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatarTextoSeguro(str) {
  return escaparHtml(str)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\n---DIV---\n/g, '<hr class="multi-divider">')
    .replace(/\n/g, "<br>");
}

function adicionarMensagem(autor, texto, tags = [], isWarning = false) {
  const row = document.createElement("div");
  row.className = `msg-row ${autor}`;

  const sender = document.createElement("div");
  sender.className = "msg-sender";
  sender.textContent = autor === "bot" ? "Assistente PVP Livre" : (nomeUsuario || "Você");
  row.appendChild(sender);

  const bubble = document.createElement("div");
  bubble.className = isWarning ? "bubble warning-bubble" : "bubble";

  if (autor === "bot" && tags.length) {
    const metaRow = document.createElement("div");
    metaRow.className = "meta-row";
    for (const t of tags) {
      const badge = document.createElement("span");
      badge.className = `meta-tag ${t.tipo || ""}`.trim();
      badge.textContent = t.texto;
      metaRow.appendChild(badge);
    }
    bubble.appendChild(metaRow);
  }

  const body = document.createElement("div");
  body.innerHTML = autor === "bot" ? formatarTextoSeguro(texto) : escaparHtml(texto);
  bubble.appendChild(body);

  row.appendChild(bubble);
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sincronizarCotaInicial(mostrarAvisoSeBloqueado) {
  if (!window.PvpSuporteCotas) return;
  const cota = await window.PvpSuporteCotas.consultarCota();
  atualizarBadgeCota(cota);
  definirEstadoBloqueio(cota);
  if (mostrarAvisoSeBloqueado && cota.bloqueado) {
    adicionarMensagem(
      "bot",
      mensagemBloqueio(cota),
      [{ texto: cota.motivo === "SEM_CONEXAO" ? "Sem Conexão" : "Cota Atingida", tipo: "danger" }],
      true
    );
  }
}

function iniciarChat() {
  chatMessages.innerHTML = "";
  historicoConversa.length = 0;
  ultimoTopicoBase = null;
  ultimoResultadoCalc = null;
  ultimaConsultaLoja = null;
  nomeUsuario = null;
  perguntouNome = false;
  aguardandoNome = false;
  turnosDesdeUltimoToque = 0;
  atualizarBadgeMemoria();

  const rel = obterInfoRelogio();
  let abertura = escolherVariacao("boas_vindas");
  if (rel.ehMadrugada) {
    abertura += escolherVariacao("madrugada_aviso");
  }
  adicionarMensagem("bot", abertura, [{ texto: `Suporte Oficial • ${rel.horaStr}`, tipo: "friendly" }]);
  sincronizarCotaInicial(true);
}

async function enviarPergunta(texto) {
  const limpo = texto.trim();
  if (!limpo || processandoEnvio || cotaBloqueada) return;
  adicionarMensagem("user", limpo);

  processandoEnvio = true;
  if (btnSend) btnSend.disabled = true;

  try {
    if (typeof moderarEntrada === "function") {
      const analiseEntrada = moderarEntrada(limpo, { origem: "chat_frontend_entrada", direcao: "entrada" });
      if (!analiseEntrada.permitido) {
        adicionarMensagem("bot", analiseEntrada.respostaPadrao, [{ texto: "Respeito e Segurança", tipo: "danger" }], true);
        return;
      }
    }

    if (window.PvpSuporteCotas && !cotaServidorConfirmada) {
      await sincronizarCotaInicial(false);
    }

    const modoCompleto = ehModoCompletoAtivo();
    const planoUi = window.PvpIaAcoesChat
      ? window.PvpIaAcoesChat.analisarPedidoAcaoUi(limpo)
      : null;

    if (planoUi && !modoCompleto) {
      const msgBasico = planoUi.tipo === "consultar_capacidade_ui"
        ? "A interação com a interface exige o **Suporte Completo** desbloqueado (e a opção **\"Permitir que a IA interaja com minha conta\"** ativada em **Configurações → Jogo**). Na versão **Básica (grátis)** respondo apenas dúvidas essenciais sobre controles, regras de combate, armas/escudos e objetivo da partida."
        : "Esse recurso faz parte do **Suporte Completo**. Na versão **Básica (grátis)** respondo apenas dúvidas essenciais sobre controles, regras de combate, armas/escudos e objetivo da partida.";
      adicionarMensagem(
        "bot",
        msgBasico,
        [{ texto: "Suporte Básico", tipo: "limit" }],
        false
      );
      return;
    }

    if (planoUi) {
      if (window.PvpSuporteCotas) {
        const cotaCheck = await window.PvpSuporteCotas.consultarCota();
        atualizarBadgeCota(cotaCheck);
        definirEstadoBloqueio(cotaCheck);
        if (!cotaCheck.permitido) {
          adicionarMensagem(
            "bot",
            mensagemBloqueio(cotaCheck),
            [{ texto: cotaCheck.motivo === "SEM_CONEXAO" ? "Sem Conexão" : "Limite de Tokens", tipo: "danger" }],
            true
          );
          return;
        }
      }

      const ehConsultaCapacidade = planoUi.tipo === "consultar_capacidade_ui";
      cancelarAcaoSolicitado = false;
      if (!ehConsultaCapacidade) {
        definirModoEsperaIa(true, "Verificando permissões na conta...");
      }
      let resUi;
      try {
        resUi = await window.PvpIaAcoesChat.executarPlanoAcoes(planoUi, {
          onProgresso: (msg) => {
            if (!ehConsultaCapacidade) definirModoEsperaIa(true, msg);
          },
          estaCancelado: () => cancelarAcaoSolicitado,
          solicitarPermissao: (info) => exibirCardPermissaoNoChat(info)
        });
      } finally {
        if (!ehConsultaCapacidade) {
          definirModoEsperaIa(false);
        }
      }

      let textoFinalUi = (resUi && resUi.textoResposta) || "Não foi possível concluir a ação solicitada.";
      let tagsUi = (resUi && resUi.chaveDesligada)
        ? [{ texto: "Recurso Desativado", tipo: "limit" }]
        : (resUi && resUi.consultaCapacidade && resUi.habilitada
          ? [{ texto: "Assistente Interativo", tipo: "friendly" }]
          : (resUi && resUi.ok
            ? [{ texto: "Interface Real", tipo: "context" }]
            : [{ texto: "Ação na Interface", tipo: "danger" }]));
      let avisoUi = !(resUi && resUi.ok) && !(resUi && resUi.consultaCapacidade);

      if (typeof moderarSaida === "function") {
        const checkSaida = moderarSaida(textoFinalUi, { origem: "chat_acao_ui_saida" });
        if (!checkSaida.permitido) {
          textoFinalUi = checkSaida.textoSeguro;
          tagsUi = [{ texto: "Respeito e Segurança", tipo: "danger" }];
          avisoUi = true;
        }
      }

      if (window.PvpSuporteCotas) {
        const cotaConsumida = await window.PvpSuporteCotas.consumirTokens(limpo, textoFinalUi);
        atualizarBadgeCota(cotaConsumida);
        definirEstadoBloqueio(cotaConsumida);
        if (!cotaConsumida.permitido) {
          adicionarMensagem(
            "bot",
            mensagemBloqueio(cotaConsumida),
            [{ texto: cotaConsumida.motivo === "SEM_CONEXAO" ? "Sem Conexão" : "Limite de Tokens", tipo: "danger" }],
            true
          );
          return;
        }
      }

      historicoConversa.push({ autor: "user", texto: limpo, topico: "acao_ui" });
      historicoConversa.push({ autor: "bot", texto: textoFinalUi, topico: "acao_ui" });
      if (historicoConversa.length > 24) historicoConversa.splice(0, historicoConversa.length - 24);
      atualizarBadgeMemoria();
      adicionarMensagem("bot", textoFinalUi, tagsUi, avisoUi);
      return;
    }

    await sincronizarBaseConhecimentoInicial();
    const modoCompletoAgora = ehModoCompletoAtivo();
    const resposta = responderMensagem(limpo, { modoBasico: !modoCompletoAgora });

    if (resposta && resposta.bloqueadoPorModeracao) {
      adicionarMensagem("bot", resposta.texto, resposta.tags, true);
      return;
    }

    if (window.PvpSuporteCotas) {
      const cota = await window.PvpSuporteCotas.consumirTokens(limpo, resposta.texto);
      atualizarBadgeCota(cota);
      definirEstadoBloqueio(cota);

      if (!cota.permitido) {
        adicionarMensagem(
          "bot",
          mensagemBloqueio(cota),
          [{ texto: cota.motivo === "SEM_CONEXAO" ? "Sem Conexão" : "Limite de Tokens", tipo: "danger" }],
          true
        );
        return;
      }
    }

    if (!resposta.bloquearMemoria) {
      historicoConversa.push({ autor: "user", texto: limpo, topico: ultimoTopicoBase });
      historicoConversa.push({ autor: "bot", texto: resposta.texto, topico: ultimoTopicoBase });
      if (historicoConversa.length > 24) historicoConversa.splice(0, historicoConversa.length - 24);
      atualizarBadgeMemoria();
    }
    adicionarMensagem("bot", resposta.texto, resposta.tags, resposta.isWarning);
  } catch (err) {
    adicionarMensagem(
      "bot",
      "Ops, tropecei tentando processar essa mensagem! Tenta mandar de novo com outras palavras.",
      [{ texto: "Erro Interno", tipo: "undefined-topic" }]
    );
  } finally {
    processandoEnvio = false;
    definirModoEsperaIa(false);
    if (userInput) userInput.disabled = cotaBloqueada;
    if (btnSend) btnSend.disabled = cotaBloqueada;
    if (!cotaBloqueada && userInput) userInput.focus();
  }
}

if (btnCancelarAcaoIa) {
  btnCancelarAcaoIa.addEventListener("click", () => {
    cancelarAcaoSolicitado = true;
    if (typeof resolverPermissaoPendente === "function") {
      resolverPermissaoPendente();
    }
    definirModoEsperaIa(true, "Cancelando e destravando...");
  });
}

if (chatForm) {
  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (processandoEnvio || cotaBloqueada) return;
    const texto = userInput ? userInput.value : "";
    if (userInput) userInput.value = "";
    enviarPergunta(texto);
  });
}

if (btnClear) {
  btnClear.addEventListener("click", () => {
    if (executandoAcaoUi) return;
    sincronizarBaseConhecimentoInicial();
    iniciarChat();
    if (!cotaBloqueada && userInput) userInput.focus();
  });
}

if (btnVoltarJogo) {
  btnVoltarJogo.addEventListener("click", () => {
    if (executandoAcaoUi) return;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ tipo: "pvp_fechar_suporte" }, "*");
    } else {
      window.location.href = "../pages/jogo.html";
    }
  });
}

if (typeof document !== "undefined" && document.body && window.parent && window.parent !== window) {
  document.body.classList.add("em-modal");
}

if (typeof window !== "undefined" && window.visualViewport && chatMessages) {
  window.visualViewport.addEventListener("resize", () => {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  });
}

consultarModoSuporteHost();
atualizarTextoModoSuporte();
sincronizarBaseConhecimentoInicial();
iniciarChat();
