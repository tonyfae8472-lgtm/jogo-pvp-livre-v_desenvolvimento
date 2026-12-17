"use strict";

// =========================================================================
// 5. CALCULADORA SEGURA (SEM EVAL) + CATÁLOGO OFICIAL DE PREÇOS DO PVP LIVRE
// =========================================================================
let ultimoResultadoCalc = null;
let ultimaConsultaLoja = null;

const CATALOGO_PRECOS = [
  { nome: "Minecraft Azul", preco: null, operador: true, regex: /\b(?:skin\s+(?:de\s+)?)?(?:minecraft\s+azul|minecraft|blocos)\b/ },
  { nome: "Espada de Diamante", preco: null, operador: true, regex: /\b(?:espada\s+(?:de\s+)?diamante|espada\s+(?:de\s+)?operador|diamante)\b/ },
  { nome: "Escudo Azul", preco: null, operador: true, regex: /\b(?:escudo\s+azul|escudo\s+(?:de\s+)?operador)\b/ },
  { nome: "Conjunto Completo do Mago Sombrio", preco: 130, detalhe: "60 personagem + 40 espada + 30 escudo", regex: /\b(?:conjunto|kit|set)\s+(?:completo\s+)?(?:do\s+)?mago(?:\s+sombrio)?\b/ },
  { nome: "Conjunto Completo do Robô Cibernético", preco: 85, detalhe: "40 personagem + 30 espada + 15 escudo", regex: /\b(?:conjunto|kit|set)\s+(?:completo\s+)?(?:do\s+)?(?:robo\s+cibernetico|cibernetico|cyber)\b/ },
  { nome: "Conjunto Completo do Guerreiro", preco: 0, detalhe: "grátis (0)", regex: /\b(?:conjunto|kit|set)\s+(?:completo\s+)?(?:do\s+)?guerreiro(?:\s+de\s+armadura)?\b/ },
  { nome: "Todos os itens pagos da Loja", preco: 315, detalhe: "40 + 60 + 30 + 40 + 55 + 15 + 30 + 45", ehLojaToda: true, regex: /\b(?:toda\s+a\s+loja|loja\s+inteira|loja\s+toda|zerar\s+a\s+loja|todos\s+os\s+itens(?:\s+da\s+loja)?|tudo\s+(?:da|na)\s+loja)\b/ },
  { nome: "Espada do Mago Sombrio", preco: 40, regex: /\bespada\s+(?:do\s+)?mago(?:\s+sombrio)?\b/ },
  { nome: "Espada do Robô Cibernético", preco: 30, regex: /\bespada\s+(?:do\s+)?(?:robo\s+cibernetico|robo|cibernetico|cyber)\b/ },
  { nome: "Espada do Guerreiro", preco: 0, regex: /\bespada\s+(?:do\s+)?guerreiro\b/ },
  { nome: "Lâmina Solar", preco: 55, regex: /\b(?:lamina\s+solar|espada\s+solar|solar)\b/ },
  { nome: "Escudo do Mago Sombrio", preco: 30, regex: /\bescudo\s+(?:do\s+)?mago(?:\s+sombrio)?\b/ },
  { nome: "Escudo do Robô Cibernético", preco: 15, regex: /\bescudo\s+(?:do\s+)?(?:robo\s+cibernetico|robo|cibernetico|cyber)\b/ },
  { nome: "Escudo do Guerreiro", preco: 0, regex: /\bescudo\s+(?:do\s+)?guerreiro\b/ },
  { nome: "Escudo de Cristal", preco: 45, regex: /\b(?:escudo\s+(?:de\s+)?cristal|cristal)\b/ },
  { nome: "Mago Sombrio", preco: 60, regex: /\b(?:personagem\s+)?mago(?:\s+sombrio)?\b/ },
  { nome: "Robô Cibernético", preco: 40, regex: /\b(?:personagem\s+)?(?:robo\s+cibernetico|cibernetico|cyber)\b/ },
  { nome: "Guerreiro de Armadura", preco: 0, regex: /\b(?:personagem\s+)?guerreiro(?:\s+de\s+armadura)?\b/ },
  { nome: "Ticket (Modo Online)", preco: 10, regex: /\b(?:(?:1|um)\s+)?tickets?(?:\s+online)?\b/ }
];

const MISSOES_DADOS = [
  { nome: "Aquecimento na Arena", valor: 15, chaves: ["aquecimento", "aquecimento na arena"] },
  { nome: "Mistura Louca", valor: 15, chaves: ["mistura louca", "mistura"] },
  { nome: "Caçador de Difícil", valor: 30, chaves: ["cacador de dificil", "cacador"] },
  { nome: "Rei da Sala", valor: 35, chaves: ["rei da sala"] },
  { nome: "Escada Gradual", valor: 45, chaves: ["escada gradual", "escada"] },
  { nome: "Domínio do Bot Médio", valor: 50, chaves: ["dominio do bot medio", "dominio"] },
  { nome: "Desafio Impossível", valor: 60, chaves: ["desafio impossivel"] }
];

function formatarNumeroBR(num) {
  if (!Number.isFinite(num)) return "indefinido";
  const arred = Math.abs(num) < 1e-12 ? 0 : Number(num.toFixed(6));
  return Number.isInteger(arred)
    ? arred.toLocaleString("pt-BR")
    : arred.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}

function parseNumeroBR(str) {
  return parseFloat(String(str).replace(",", "."));
}

function detectarItensLoja(norm) {
  let restante = norm;
  const encontrados = [];
  for (const item of CATALOGO_PRECOS) {
    if (item.regex.test(restante)) {
      encontrados.push(item);
      restante = restante.replace(item.regex, " ").replace(/\s+/g, " ");
    }
  }
  return encontrados;
}

function avaliarExpressaoSegura(exprRaw) {
  const tokens = [];
  let i = 0;
  while (i < exprRaw.length) {
    const ch = exprRaw[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let numStr = "", pontos = 0;
      while (i < exprRaw.length && /[0-9.]/.test(exprRaw[i])) {
        if (exprRaw[i] === "." && ++pontos > 1) return null;
        numStr += exprRaw[i++];
      }
      const val = parseFloat(numStr);
      if (Number.isNaN(val)) return null;
      tokens.push({ tipo: "NUM", valor: val });
      continue;
    }
    if (exprRaw.slice(i, i + 4) === "sqrt") { tokens.push({ tipo: "SQRT" }); i += 4; continue; }
    if ("+-*/^()".includes(ch)) { tokens.push({ tipo: "OP", valor: ch }); i++; continue; }
    return null;
  }
  if (!tokens.length) return null;

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    if (left === null || typeof left === "object") return left;
    while (peek() && peek().tipo === "OP" && (peek().valor === "+" || peek().valor === "-")) {
      const op = consume().valor;
      const right = parseTerm();
      if (right === null || typeof right === "object") return right;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm() {
    let left = parsePower();
    if (left === null || typeof left === "object") return left;
    while (peek() && peek().tipo === "OP" && (peek().valor === "*" || peek().valor === "/")) {
      const op = consume().valor;
      const right = parsePower();
      if (right === null || typeof right === "object") return right;
      if (op === "/") {
        if (right === 0) return { erroDivZero: true };
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }
  function parsePower() {
    let base = parseUnary();
    if (base === null || typeof base === "object") return base;
    if (peek() && peek().tipo === "OP" && peek().valor === "^") {
      consume();
      const exp = parsePower();
      if (exp === null || typeof exp === "object") return exp;
      return Math.pow(base, exp);
    }
    return base;
  }
  function parseUnary() {
    if (peek() && peek().tipo === "OP" && (peek().valor === "+" || peek().valor === "-")) {
      const op = consume().valor;
      const val = parseUnary();
      if (val === null || typeof val === "object") return val;
      return op === "-" ? -val : val;
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) return null;
    if (tok.tipo === "NUM") { consume(); return tok.valor; }
    if (tok.tipo === "SQRT") {
      consume();
      let inner;
      if (peek() && peek().tipo === "OP" && peek().valor === "(") {
        consume();
        inner = parseExpr();
        if (!peek() || peek().valor !== ")") return null;
        consume();
      } else {
        inner = parseUnary();
      }
      if (inner === null || typeof inner === "object") return inner;
      if (inner < 0) return { erroRaizNegativa: true };
      return Math.sqrt(inner);
    }
    if (tok.tipo === "OP" && tok.valor === "(") {
      consume();
      const inner = parseExpr();
      if (inner === null || typeof inner === "object") return inner;
      if (!peek() || peek().valor !== ")") return null;
      consume();
      return inner;
    }
    return null;
  }

  const resultado = parseExpr();
  if (resultado === null || typeof resultado === "object") return resultado;
  return pos === tokens.length ? resultado : null;
}

function prepararExpressaoMatematica(textoOriginal) {
  let s = textoOriginal.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/(\d),(\d)/g, "$1.$2");

  if (ultimoResultadoCalc !== null) {
    const mCont = s.match(/^\s*(?:e\s+)?(?:(\+|mais|soma|somar)|(-|menos|subtrai|subtrair)|(\*|x|vezes|multiplica|multiplicar)|(\/|÷|divide|dividir|dividido))\s*(?:por\s*)?(\d+(?:\.\d+)?)\s*$/);
    if (mCont) {
      const op = mCont[2] ? "-" : mCont[3] ? "*" : mCont[4] ? "/" : "+";
      return {
        expr: `${ultimoResultadoCalc} ${op} ${mCont[5]}`,
        exibicao: `${formatarNumeroBR(ultimoResultadoCalc)} ${op.replace("*", "×").replace("/", "÷")} ${mCont[5].replace(".", ",")}`,
        usouMemoriaCalc: true
      };
    }
  }

  s = s
    .replace(/\b(quanto\s+e|quanto\s+da|quanto\s+fica|qual\s+e|qual\s+o\s+resultado\s+de|calcula|calcule|calcular|faz\s+a\s+conta|faca\s+a\s+conta|faz\s+essa\s+conta|conta|pra\s+mim|para\s+mim|por\s+favor|pfv|pf)\b/g, " ")
    .replace(/×/g, "*").replace(/÷/g, "/")
    .replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/g, "(($1 / 100) * $2)")
    .replace(/(\d+(?:\.\d+)?)\s*por\s*cento\s*de\s*(\d+(?:\.\d+)?)/g, "(($1 / 100) * $2)")
    .replace(/(\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%/g, "($1 $2 ($1 * ($3 / 100)))")
    .replace(/\braiz\s+quadrada\s+de\s+(\d+(?:\.\d+)?)/g, "sqrt($1)")
    .replace(/\braiz\s+de\s+(\d+(?:\.\d+)?)/g, "sqrt($1)")
    .replace(/\bao\s+quadrado\b/g, "^2").replace(/\bao\s+cubo\b/g, "^3").replace(/\belevado\s+a\b/g, "^")
    .replace(/\bdividido\s+por\b/g, "/").replace(/\bdividido\b/g, "/")
    .replace(/\bvezes\b/g, "*").replace(/\bmais\b/g, "+").replace(/\bmenos\b/g, "-")
    .replace(/(\d+(?:\.\d+)?)\s*[x:]\s*(\d+(?:\.\d+)?)/g, (m, a, b) => (m.includes(":") ? `${a} / ${b}` : `${a} * ${b}`))
    .replace(/[?!=]/g, " ").replace(/\s+/g, " ").trim();

  if (!s || !/[+\-*/^]|sqrt/.test(s) || !/\d/.test(s)) return null;
  if (/[^0-9.+\-*/^()\ssqrt]/.test(s)) return null;

  return {
    expr: s,
    exibicao: s.replace(/sqrt\(([^)]+)\)/g, "√($1)").replace(/\*/g, "×").replace(/\//g, "÷").replace(/\./g, ","),
    usouMemoriaCalc: false
  };
}

function resolverMatematica(textoOriginal, norm) {
  const semAcento = textoOriginal.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const nums = (semAcento.match(/\d+(?:[.,]\d+)?/g) || []).map(parseNumeroBR);

  // A) CÁLCULO AUTOMÁTICO COM OS PREÇOS OFICIAIS DA LOJA E TICKET
  let itensLoja = detectarItensLoja(norm);
  if (/\b(missao|missoes|reciclad|cooldown|restaura|24\s*h)\b/.test(norm)) {
    itensLoja = itensLoja.filter((it) => !/ticket/i.test(it.nome));
  }
  const perguntaSobreCompraOuPreco = /\b(moeda|moedas|laminacoin|laminacoins|comprar|custa|custam|custar|preco|precos|valor|falta|faltam|preciso|juntar|tenho|gratis|graca|zerar|soma|total|\+)\b/.test(semAcento);

  if (itensLoja.length > 0 && perguntaSobreCompraOuPreco) {
    const operadores = itensLoja.filter((it) => it.operador);
    const compraveis = itensLoja.filter((it) => !it.operador);

    if (operadores.length > 0 && compraveis.length === 0) {
      const nomesOp = operadores.map((it) => `**${it.nome}**`).join(" e ");
      return {
        intentId: "itens_operador", tag: "Item Exclusivo • Operador", tipoTag: "limit",
        texto: `${nomesOp} não ${operadores.length > 1 ? "têm" : "tem"} preço na loja pública — ${operadores.length > 1 ? "são itens exclusivos" : "é um item exclusivo"} de operador!`
      };
    }

    const precoTotal = compraveis.reduce((acc, it) => acc + it.preco, 0);
    const nomesLista = compraveis.map((it) => `**${it.nome}**`).join(" + ");
    const detalheUnico = compraveis.length === 1 ? compraveis[0].detalhe : null;
    const ehLojaToda = compraveis.length === 1 && Boolean(compraveis[0].ehLojaToda);

    ultimaConsultaLoja = { nome: nomesLista, preco: precoTotal, detalhe: detalheUnico, ehLojaToda };

    const avisoOp = operadores.length > 0
      ? `\n*(Observação: ${operadores.map((o) => `**${o.nome}**`).join(" e ")} não entra na conta por ser exclusivo de operador.)*`
      : "";

    if (precoTotal === 0) {
      ultimoResultadoCalc = 0;
      return {
        intentId: "calculo_matematica", tag: "Loja • Grátis", tipoTag: "calc",
        texto: `${nomesLista} custa **0 LâminaCoins (Grátis)**! Você já começa com acesso sem precisar gastar moedas.${avisoOp}`
      };
    }

    const mTenho = semAcento.match(/\b(?:tenho|com|possuo|saldo\s+de|ja\s+tenho)\s*(\d+(?:[.,]\d+)?)/);
    const tenho = mTenho ? parseNumeroBR(mTenho[1]) : (nums.length === 1 && /\b(falta|faltam|sobra|sobram|da\s+pra\s+comprar)\b/.test(semAcento) ? nums[0] : null);

    let linhaPreco = "";
    if (compraveis.length > 1) {
      const somaStr = compraveis.map((it) => `${it.preco} (${it.nome})`).join(" + ");
      linhaPreco = `• **Soma oficial:** ${somaStr} = **${precoTotal} LâminaCoins**\n`;
    } else if (compraveis[0].detalhe) {
      linhaPreco = `• **Cálculo:** \`${compraveis[0].detalhe} = ${precoTotal} LâminaCoins\`\n`;
    }

    if (tenho !== null) {
      if (tenho >= precoTotal) {
        const sobra = tenho - precoTotal;
        ultimoResultadoCalc = sobra;
        return {
          intentId: "calculo_matematica", tag: "Calculadora • Loja", tipoTag: "calc",
          texto:
            `Você já consegue comprar ${nomesLista} (**${precoTotal} LâminaCoins**)! 🎉\n` +
            linhaPreco +
            `• **Saldo após a compra:** \`${formatarNumeroBR(tenho)} - ${precoTotal} = ${formatarNumeroBR(sobra)}\` LâminaCoins sobrando.${avisoOp}`
        };
      }

      const faltam = precoTotal - tenho;
      const vF = Math.ceil(faltam / 4), vM = Math.ceil(faltam / 6);
      ultimoResultadoCalc = faltam;
      return {
        intentId: "calculo_matematica", tag: "Calculadora • Loja", tipoTag: "calc",
        texto:
          `${nomesLista} custa **${precoTotal} LâminaCoins**. Como você já tem **${formatarNumeroBR(tenho)}**, faltam **${formatarNumeroBR(faltam)} LâminaCoins**!\n` +
          linhaPreco +
          `• **Conta:** \`${precoTotal} - ${formatarNumeroBR(tenho)} = ${formatarNumeroBR(faltam)}\`\n` +
          `• **No Bot Fácil (\`+4\`):** **${vF} ${vF === 1 ? "vitória" : "vitórias"}** (${formatarNumeroBR(vF * 4)} moedas).\n` +
          `• **No Bot Médio (\`+6\`):** **${vM} ${vM === 1 ? "vitória" : "vitórias"}** (${formatarNumeroBR(vM * 6)} moedas).${avisoOp}`
      };
    }

    const vF = Math.ceil(precoTotal / 4), vM = Math.ceil(precoTotal / 6);
    ultimoResultadoCalc = precoTotal;
    const dicaMissoes = ehLojaToda
      ? `\n• **Com as 7 Missões (250 moedas):** \`315 - 250 = 65 LâminaCoins\` restantes para zerar a loja!`
      : `\n*(Dica: se quiser, me diga quantas moedas você já tem que eu calculo exatamente quanto falta!)*`;

    return {
      intentId: "calculo_matematica", tag: "Calculadora • Loja", tipoTag: "calc",
      texto:
        `${nomesLista} custa **${precoTotal} LâminaCoins**!\n` +
        linhaPreco +
        `• **Do zero no Bot Fácil (\`+4\`):** **${vF} vitórias** (${vF * 4} moedas).\n` +
        `• **Do zero no Bot Médio (\`+6\`):** **${vM} vitórias** (${vM * 6} moedas).` +
        dicaMissoes + avisoOp
    };
  }

  // A2) CONTINUAÇÃO COM O ÚLTIMO ITEM DA LOJA QUANDO O JOGADOR INFORMA SEU SALDO
  if (ultimaConsultaLoja && ultimaConsultaLoja.preco > 0 && nums.length === 1) {
    const mSaldo = semAcento.match(/^(?:eu\s+)?(?:tenho|possuo|estou\s+com|ja\s+tenho|com|saldo(?:\s+de)?|apenas|so)?\s*(\d+(?:[.,]\d+)?)\s*(?:moedas?|coins?|laminacoins?)?$/);
    if (mSaldo) {
      const tenho = parseNumeroBR(mSaldo[1]);
      const { nome, preco: precoTotal } = ultimaConsultaLoja;
      if (tenho >= precoTotal) {
        const sobra = tenho - precoTotal;
        ultimoResultadoCalc = sobra;
        return {
          intentId: "calculo_matematica", tag: "Calculadora • Loja", tipoTag: "calc",
          texto:
            `Com **${formatarNumeroBR(tenho)} LâminaCoins**, você já consegue comprar ${nome} (**${precoTotal} LâminaCoins**)! 🎉\n` +
            `• **Saldo após a compra:** \`${formatarNumeroBR(tenho)} - ${precoTotal} = ${formatarNumeroBR(sobra)}\` LâminaCoins sobrando.`
        };
      }
      const faltam = precoTotal - tenho;
      const vF = Math.ceil(faltam / 4), vM = Math.ceil(faltam / 6);
      ultimoResultadoCalc = faltam;
      return {
        intentId: "calculo_matematica", tag: "Calculadora • Loja", tipoTag: "calc",
        texto:
          `${nome} custa **${precoTotal} LâminaCoins**. Como você tem **${formatarNumeroBR(tenho)}**, faltam **${formatarNumeroBR(faltam)} LâminaCoins**!\n` +
          `• **Conta:** \`${precoTotal} - ${formatarNumeroBR(tenho)} = ${formatarNumeroBR(faltam)}\`\n` +
          `• **No Bot Fácil (\`+4\`):** **${vF} ${vF === 1 ? "vitória" : "vitórias"}** (${formatarNumeroBR(vF * 4)} moedas).\n` +
          `• **No Bot Médio (\`+6\`):** **${vM} ${vM === 1 ? "vitória" : "vitórias"}** (${formatarNumeroBR(vM * 6)} moedas).`
      };
    }
  }

  // B) META GENÉRICA DE MOEDAS COM 2 NÚMEROS
  if (/\b(moeda|moedas|laminacoin|laminacoins|comprar|custa|custar|preco|falta|faltam|juntar|chegar|preciso)\b/.test(norm) && nums.length >= 2) {
    const mTenho = semAcento.match(/\b(?:tenho|com|possuo|saldo\s+de)\s*(\d+(?:[.,]\d+)?)/);
    const mAlvo = semAcento.match(/\b(?:custa|custar|preco\s+de|vale|quero|juntar|chegar\s+(?:a|em)|meta\s+de|preciso\s+de|de)\s*(\d+(?:[.,]\d+)?)/);
    if (mTenho && mAlvo) {
      const tenho = parseNumeroBR(mTenho[1]), alvo = parseNumeroBR(mAlvo[1]);
      if (tenho >= alvo) {
        const sobra = tenho - alvo;
        ultimoResultadoCalc = sobra;
        return {
          intentId: "calculo_matematica", tag: "Calculadora • LâminaCoins", tipoTag: "calc",
          texto: `Você já atingiu a meta de **${formatarNumeroBR(alvo)} LâminaCoins**!\n• **Conta:** \`${formatarNumeroBR(tenho)} - ${formatarNumeroBR(alvo)} = ${formatarNumeroBR(sobra)}\` LâminaCoins sobrando.`
        };
      }
      const faltam = alvo - tenho;
      const vF = Math.ceil(faltam / 4), vM = Math.ceil(faltam / 6);
      ultimoResultadoCalc = faltam;
      return {
        intentId: "calculo_matematica", tag: "Calculadora • LâminaCoins", tipoTag: "calc",
        texto:
          `Para chegar a **${formatarNumeroBR(alvo)} LâminaCoins** tendo **${formatarNumeroBR(tenho)}**, faltam **${formatarNumeroBR(faltam)} LâminaCoins**.\n` +
          `• **Conta:** \`${formatarNumeroBR(alvo)} - ${formatarNumeroBR(tenho)} = ${formatarNumeroBR(faltam)}\`\n` +
          `• **No Bot Fácil (\`+4\`):** **${vF} vitórias** | **No Bot Médio (\`+6\`):** **${vM} vitórias**.`
      };
    }
  }

  // C) DANO DE COMBATE (ESPADA = 8, ESCUDO = 2)
  if (/\b(dano|golpe|golpes|ataque|ataques|hit|hits|acertos)\b/.test(norm) && /\b(espada|escudo)\b/.test(norm) && nums.length >= 1) {
    if (/\b(quantos|quantas)\s+(golpe|golpes|ataque|ataques|hit|hits|acertos)\b/.test(norm)) {
      const alvoDano = nums[nums.length - 1];
      if (alvoDano > 0) {
        const usaEscudo = /\bescudo\b/.test(norm) && !/\bespada\b/.test(norm);
        const porGolpe = usaEscudo ? 2 : 8;
        const golpes = Math.ceil(alvoDano / porGolpe);
        ultimoResultadoCalc = golpes;
        return {
          intentId: "calculo_matematica", tag: "Calculadora • Combate", tipoTag: "calc",
          texto: `Para causar pelo menos **${formatarNumeroBR(alvoDano)} de dano** com **${usaEscudo ? "Escudo" : "Espada"}** (${porGolpe} por golpe), você precisa de **${golpes} ${golpes === 1 ? "golpe" : "golpes"}**.\n• **Conta:** \`${golpes} × ${porGolpe} = ${formatarNumeroBR(golpes * porGolpe)} de dano\`.`
        };
      }
    }
    const mEsp = semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:golpes?|ataques?|hits?|acertos?)?\s*(?:de|com\s+a?)?\s*espada/);
    const mEsc = semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:golpes?|ataques?|hits?|acertos?)?\s*(?:de|com\s+o?)?\s*escudo/);
    if (mEsp || mEsc) {
      const qEsp = mEsp ? parseNumeroBR(mEsp[1]) : 0, qEsc = mEsc ? parseNumeroBR(mEsc[1]) : 0;
      const total = qEsp * 8 + qEsc * 2;
      ultimoResultadoCalc = total;
      const partes = [];
      if (qEsp > 0) partes.push(`${formatarNumeroBR(qEsp)} × 8 (Espada) = ${formatarNumeroBR(qEsp * 8)}`);
      if (qEsc > 0) partes.push(`${formatarNumeroBR(qEsc)} × 2 (Escudo) = ${formatarNumeroBR(qEsc * 2)}`);
      return {
        intentId: "calculo_matematica", tag: "Calculadora • Combate", tipoTag: "calc",
        texto: `O dano total é de **${formatarNumeroBR(total)} de dano**!\n• **Conta:** ${partes.join(" + ")}${partes.length > 1 ? ` → **${formatarNumeroBR(total)}**` : ""}.`
      };
    }
  }

  // D) VITÓRIAS EM BOTS <-> LÂMINACOINS (FÁCIL = +4, MÉDIO = +6, DIFÍCIL = +8, IMPOSSÍVEL = +10)
  if (/\b(bot|robo|bots|robos)\b/.test(norm) && /\b(facil|medio|dificil|impossivel)\b/.test(norm) && nums.length >= 1) {
    if (/\b(quantas|quantos)\s+(vitoria|vitorias|partida|partidas|vezes|lutas)\b/.test(norm) && /\b(moeda|moedas|laminacoins|juntar|conseguir|chegar)\b/.test(norm)) {
      const meta = nums[nums.length - 1];
      if (meta > 0) {
        const ganho = /\bimpossivel\b/.test(norm) ? 10 : /\bdificil\b/.test(norm) ? 8 : /\bmedio\b/.test(norm) ? 6 : 4;
        const nomeBot = ganho === 10 ? "Bot Impossível" : ganho === 8 ? "Bot Difícil" : ganho === 6 ? "Bot Médio" : "Bot Fácil";
        const vits = Math.ceil(meta / ganho);
        ultimoResultadoCalc = vits;
        return {
          intentId: "calculo_matematica", tag: "Calculadora • Bots", tipoTag: "calc",
          texto: `Para juntar **${formatarNumeroBR(meta)} LâminaCoins** vencendo o **${nomeBot}** (\`+${ganho}\` base), você precisa de **${vits} ${vits === 1 ? "vitória" : "vitórias"}**.\n• **Conta:** \`${vits} × ${ganho} = ${formatarNumeroBR(vits * ganho)} LâminaCoins\`.`
        };
      }
    }
    if (/\b(moeda|moedas|laminacoins|ganho|ganha|rende|rendem|total|da|dao)\b/.test(norm)) {
      const mF = semAcento.match(/(?:bot|robo)\s+facil\s*(\d+(?:[.,]\d+)?)/) || semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:vezes|vitorias?|partidas?)?\s*(?:no|contra\s+o|do)?\s*(?:bot|robo)?\s*facil/);
      const mM = semAcento.match(/(?:bot|robo)\s+medio\s*(\d+(?:[.,]\d+)?)/) || semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:vezes|vitorias?|partidas?)?\s*(?:no|contra\s+o|do)?\s*(?:bot|robo)?\s*medio/);
      const mD = semAcento.match(/(?:bot|robo)\s+dificil\s*(\d+(?:[.,]\d+)?)/) || semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:vezes|vitorias?|partidas?)?\s*(?:no|contra\s+o|do)?\s*(?:bot|robo)?\s*dificil/);
      const mI = semAcento.match(/(?:bot|robo)\s+impossivel\s*(\d+(?:[.,]\d+)?)/) || semAcento.match(/(\d+(?:[.,]\d+)?)\s*(?:vezes|vitorias?|partidas?)?\s*(?:no|contra\s+o|do)?\s*(?:bot|robo)?\s*impossivel/);
      if (mF || mM || mD || mI) {
        const qF = mF ? parseNumeroBR(mF[1]) : 0;
        const qM = mM ? parseNumeroBR(mM[1]) : 0;
        const qD = mD ? parseNumeroBR(mD[1]) : 0;
        const qI = mI ? parseNumeroBR(mI[1]) : 0;
        const total = qF * 4 + qM * 6 + qD * 8 + qI * 10;
        ultimoResultadoCalc = total;
        const det = [];
        if (qF > 0) det.push(`${formatarNumeroBR(qF)} × 4 (Bot Fácil) = ${formatarNumeroBR(qF * 4)}`);
        if (qM > 0) det.push(`${formatarNumeroBR(qM)} × 6 (Bot Médio) = ${formatarNumeroBR(qM * 6)}`);
        if (qD > 0) det.push(`${formatarNumeroBR(qD)} × 8 (Bot Difícil) = ${formatarNumeroBR(qD * 8)}`);
        if (qI > 0) det.push(`${formatarNumeroBR(qI)} × 10 (Bot Impossível) = ${formatarNumeroBR(qI * 10)}`);
        return {
          intentId: "calculo_matematica", tag: "Calculadora • Bots", tipoTag: "calc",
          texto: `Você ganha **${formatarNumeroBR(total)} LâminaCoins**!\n• **Conta:** ${det.join(" + ")}${det.length > 1 ? ` → **${formatarNumeroBR(total)}**` : ""}.`
        };
      }
    }
  }

  // E) SOMA DAS MISSÕES DA ARENA
  if (/\b(missao|missoes)\b/.test(norm) && /\b(total|todas|soma|somar|juntas|quantas moedas|quantas laminacoins)\b/.test(norm)) {
    ultimoResultadoCalc = 250;
    return {
      intentId: "calculo_matematica", tag: "Calculadora • Missões", tipoTag: "calc",
      texto: "Completando todas as **7 Missões permanentes da Arena**, você ganha **250 LâminaCoins**!\n• **Conta:** `15 + 15 + 30 + 35 + 45 + 50 + 60 = 250 LâminaCoins`.\n*(Além delas, existe a **Missão Reciclada: Vitória Online**, que recompensa **+10 Tickets** a cada 24h!)*"
    };
  }
  const citadas = MISSOES_DADOS.filter((m) => m.chaves.some((ch) => norm.includes(ch)));
  if (citadas.length >= 2 && /\b(mais|soma|somar|total|juntas|quanto|quantas|\+)\b/.test(semAcento)) {
    const soma = citadas.reduce((acc, m) => acc + m.valor, 0);
    ultimoResultadoCalc = soma;
    return {
      intentId: "calculo_matematica", tag: "Calculadora • Missões", tipoTag: "calc",
      texto: `Essas missões juntas rendem **${soma} LâminaCoins**!\n• **Conta:** ${citadas.map((m) => `${m.valor} (${m.nome})`).join(" + ")} = **${soma}**.`
    };
  }

  // F) CALCULADORA GERAL
  const prep = prepararExpressaoMatematica(textoOriginal);
  if (prep) {
    const res = avaliarExpressaoSegura(prep.expr);
    if (res !== null) {
      if (typeof res === "object" && res.erroDivZero) return { intentId: "calculo_matematica", tag: "Calculadora", tipoTag: "calc", texto: "Na matemática não dá para dividir por zero! Tenta outro número." };
      if (typeof res === "object" && res.erroRaizNegativa) return { intentId: "calculo_matematica", tag: "Calculadora", tipoTag: "calc", texto: "Minha calculadora trabalha com números reais, então não calcula raiz de número negativo." };
      if (typeof res === "number" && Number.isFinite(res)) {
        ultimoResultadoCalc = res;
        return {
          intentId: "calculo_matematica", tag: prep.usouMemoriaCalc ? "Calculadora • Contexto" : "Calculadora", tipoTag: "calc",
          texto: `O resultado de \`${prep.exibicao}\` é **${formatarNumeroBR(res)}**!`
        };
      }
    }
  }
  return null;
}
