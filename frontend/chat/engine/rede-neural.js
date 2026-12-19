"use strict";

// =========================================================================
// 7. NORMALIZAÇÃO + CORRETOR FUZZY (DAMERAU-LEVENSHTEIN) + REDE NEURAL (TF-IDF + MLP)
//    Com suporte a cache de pesos pré-treinados quantizados (Int16 + Base64)
//    validado por hash determinístico do dataset e fallback automático.
// =========================================================================
const MAPA_ERROS = {
  oline: "online", onlaine: "online", onine: "online", onlne: "online", onlien: "online", onlini: "online",
  mutiplayer: "multiplayer", multplayer: "multiplayer", multiplaier: "multiplayer", multiplay: "multiplayer",
  inpossivel: "impossivel", imposivel: "impossivel", inposivel: "impossivel", impossvel: "impossivel",
  dificiu: "dificil", dificel: "dificil", faciu: "facil", fasil: "facil", mediun: "medio",
  convesa: "conversa", convesas: "conversas", cohencimento: "conhecimento",
  laminacoin: "laminacoins", laminascoin: "laminacoins", moedas: "laminacoins",
  config: "configuracoes", configs: "configuracoes", configuracao: "configuracoes",
  logim: "login", loguin: "login", neoral: "neural", inportante: "importante",
  persoangem: "personagem", persongem: "personagem", personagen: "personagem", personajens: "personagens",
  ekipar: "equipar", ekipa: "equipa", iquipar: "equipar", iquipa: "equipa",
  cobinacao: "combinacao", conbinacao: "combinacao", combinassao: "combinacao",
  misoes: "missoes", misao: "missao", micoes: "missoes", micao: "missao", missaos: "missoes",
  tiket: "ticket", tikets: "tickets", tiquete: "ticket", tiquetes: "tickets", ingreco: "ingresso",
  grafikos: "graficos", grafiko: "grafico", otimisa: "otimiza", otimise: "otimize",
  aluguer: "alugar", alugueu: "aluguel", alugel: "aluguel", alugueis: "alugueis",
  desblokeia: "desbloqueia", desbloquiar: "desbloquear", desblokear: "desbloquear",
  rezgatar: "resgatar", volumi: "volume", espda: "espada", esucdo: "escudo",
  guereiro: "guerreiro", sombriu: "sombrio", humanu: "humano",
  denucia: "denuncia", denuciar: "denunciar", suport: "suporte",
  permicao: "permissao", permisoes: "permissoes", climatico: "clima",
  sombrs: "sombras", partikulas: "particulas", ranque: "ranking", rankin: "ranking",
  goupes: "golpes", goupe: "golpe", golpi: "golpe", golpis: "golpes", gopes: "golpes", gope: "golpe",
  repleys: "replays", repley: "replay", riplay: "replay", riplays: "replays",
  replai: "replay", replais: "replays", repays: "replays", repay: "replay",
  gravacoes: "gravacoes", gravacao: "gravacao",
  esrou: "estou", estu: "estou", to: "estou", tavo: "estava",
  dessse: "desse", dese: "desse",
  estrategia: "estrategia", estratejia: "estrategia", istrategia: "estrategia",
  estrategias: "estrategias", estratejias: "estrategias", istrategias: "estrategias",
  confuzo: "confuso", confuza: "confusa", econimia: "economia", ecomomia: "economia", ecoomia: "economia",
  revanxe: "revanche", revanch: "revanche", revanchi: "revanche",
  macthmaking: "matchmaking", machmaking: "matchmaking", matcmaking: "matchmaking",
  radinho: "radio", operado: "operador", operadror: "operador", opreador: "operador",
  camara: "camera", canera: "camera", finalisador: "finalizador", finalizadr: "finalizador",
  conbo: "combo", conbos: "combos", iniciantes: "iniciante", novato: "iniciante", novatos: "iniciante",
  senario: "cenario", senarios: "cenarios",
  tomkens: "tokens", tonkens: "tokens", tokems: "tokens", tokem: "token",
  primeira: "primeira", primeiro: "primeiro", segunda: "segunda", segundo: "segundo",
  terceira: "terceira", terceiro: "terceiro", quarta: "quarta", quarto: "quarto",
  penultima: "penultima", penultimo: "penultimo", mensagem: "mensagem", mensagens: "mensagens",
  agr: "agora", qnt: "quantos", qnts: "quantos", qntas: "quantas", pfv: "por favor", tbm: "tambem",
  // Novos sistemas: Patentes de Maestria, Privacidade, Emotes, Relíquias, Sangue e Criador
  paetnte: "patente", paetntes: "patentes", patenti: "patente", patentis: "patentes",
  maestia: "maestria", mastria: "maestria", maetria: "maestria",
  sobrano: "soberano", soberanu: "soberano", recuta: "recruta", recrutas: "recruta",
  soudado: "soldado", soldao: "soldado", vetrano: "veterano", veteranu: "veterano",
  canpeao: "campeao", campao: "campeao",
  privacidae: "privacidade", privasidade: "privacidade", privadidade: "privacidade",
  privadu: "privado", tampo: "tampar", tampado: "tampar", ocukar: "ocultar", oculta: "ocultar",
  meote: "emote", meotes: "emotes", emoti: "emote", emotis: "emotes", emotes: "emotes",
  farpas: "farpa", provocasao: "provocacao", provocaao: "provocacao",
  relikia: "reliquia", relikias: "reliquias", reliqua: "reliquia", reliquas: "reliquias",
  sangui: "sangue", sague: "sangue", kriador: "criador", creador: "criador",
  tenporada: "temporada", tenporadas: "temporadas", temporad: "temporada"
};

function normalizarBasico(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\bon[\s-]+line\b/g, "online").replace(/\blamina\s+coins?\b/g, "laminacoins")
    .replace(/\bop\s+(modo|menu|jogo|bot|ranking|chat|suporte|replay|replays|online|multiplayer|escudo)\b/g, "o $1")
    .replace(/[^a-z0-9@<>\s-]/g, " ")
    .replace(/([rs])\1{2,}/g, "$1$1")
    .replace(/([aeiou])\1+/g, "$1")
    .replace(/([^aeiours])\1+/g, "$1")
    .replace(/(^|\s)-(?=\s|$)/g, " ")
    .replace(/\s+/g, " ").trim();
}

/**
 * Distância Damerau-Levenshtein limitada a 1:
 * detecta inserção, remoção, substituição OU transposição adjacente (ab <-> ba).
 */
function dist1(a, b) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return 2;
  if (la === lb) {
    let i = 0;
    while (i < la && a[i] === b[i]) i++;
    if (i === la) return 0;
    if (i + 1 < la && a[i] === b[i + 1] && a[i + 1] === b[i]) {
      for (let k = i + 2; k < la; k++) {
        if (a[k] !== b[k]) return 2;
      }
      return 1;
    }
    for (let k = i + 1; k < la; k++) {
      if (a[k] !== b[k]) return 2;
    }
    return 1;
  }
  const menor = la < lb ? a : b;
  const maior = la < lb ? b : a;
  let i = 0, j = 0, edits = 0;
  while (i < menor.length && j < maior.length) {
    if (menor[i] === maior[j]) { i++; j++; }
    else {
      if (++edits > 1) return 2;
      j++;
    }
  }
  return 1;
}

const PALAVRAS_CONHECIDAS = new Set();
const LISTA_FUZZY = [];
for (const g of DATASET_TREINO) {
  for (const f of g.textos) {
    for (const w of normalizarBasico(f).split(" ")) if (w) PALAVRAS_CONHECIDAS.add(w);
  }
}
for (const w of PALAVRAS_CONHECIDAS) if (w.length >= 5) LISTA_FUZZY.push(w);

function corrigirPalavra(w) {
  if (MAPA_ERROS[w]) return MAPA_ERROS[w];
  if (w.length < 5 || PALAVRAS_CONHECIDAS.has(w)) return w;
  for (const c of LISTA_FUZZY) {
    if (c[0] === w[0] && dist1(w, c) === 1) return c;
  }
  return w;
}

function normalizar(texto) {
  const b = normalizarBasico(texto);
  return b ? b.split(" ").map(corrigirPalavra).join(" ") : "";
}

function extrairFeaturesTexto(texto) {
  const tokens = normalizar(texto).split(" ").filter(Boolean);
  const feats = [];
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    feats.push("w:" + w);
    if (i < tokens.length - 1) feats.push("b:" + w + "_" + tokens[i + 1]);
    if (w.length >= 4) {
      const pad = "^" + w + "$";
      for (let j = 0; j <= pad.length - 3; j++) feats.push("c:" + pad.slice(j, j + 3));
    }
  }
  return feats;
}

// =========================================================================
// HASH DETERMINÍSTICO DO DATASET + CODIFICAÇÃO BASE64/INT16 PURA (JS)
// Funciona em navegador, file://, PWA e node:vm sem depender de Buffer.
// =========================================================================
const BASE64_ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function calcularHashDataset(dataset) {
  const itens = Array.isArray(dataset)
    ? dataset
        .map((g) => ({
          intent: String(g && g.intent ? g.intent : ""),
          textos: Array.isArray(g && g.textos ? g.textos : [])
            ? g.textos.map((t) => normalizar(String(t || ""))).sort()
            : []
        }))
        .sort((a, b) => (a.intent < b.intent ? -1 : a.intent > b.intent ? 1 : 0))
    : [];

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const serial = "v2|" + itens.map((g) => g.intent + ":" + g.textos.join("|")).join("||");
  for (let i = 0; i < serial.length; i++) {
    const ch = serial.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + (i & 255);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

function bytesParaBase64(bytes) {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;
    out += BASE64_ALFABETO[b0 >> 2];
    out += BASE64_ALFABETO[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < len ? BASE64_ALFABETO[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < len ? BASE64_ALFABETO[b2 & 63] : "=";
  }
  return out;
}

function base64ParaBytes(b64) {
  const mapa = new Int16Array(128).fill(-1);
  for (let i = 0; i < BASE64_ALFABETO.length; i++) mapa[BASE64_ALFABETO.charCodeAt(i)] = i;
  const limpo = String(b64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
  let pad = 0;
  if (limpo.endsWith("==")) pad = 2;
  else if (limpo.endsWith("=")) pad = 1;
  const totalBytes = Math.floor((limpo.length * 3) / 4) - pad;
  const bytes = new Uint8Array(Math.max(0, totalBytes));
  let ptr = 0;
  for (let i = 0; i < limpo.length; i += 4) {
    const c0 = mapa[limpo.charCodeAt(i)];
    const c1 = mapa[limpo.charCodeAt(i + 1)];
    const c2 = i + 2 < limpo.length && limpo[i + 2] !== "=" ? mapa[limpo.charCodeAt(i + 2)] : 0;
    const c3 = i + 3 < limpo.length && limpo[i + 3] !== "=" ? mapa[limpo.charCodeAt(i + 3)] : 0;
    if (ptr < totalBytes) bytes[ptr++] = (c0 << 2) | (c1 >> 4);
    if (ptr < totalBytes) bytes[ptr++] = ((c1 & 15) << 4) | (c2 >> 2);
    if (ptr < totalBytes) bytes[ptr++] = ((c2 & 3) << 6) | c3;
  }
  return bytes;
}

function codificarFloat32Base64(arr) {
  let maxAbs = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = Math.abs(arr[i]);
    if (v > maxAbs) maxAbs = v;
  }
  const scale = maxAbs > 0 ? maxAbs / 32767 : 1;
  const inv = scale > 0 ? 1 / scale : 0;
  const q = new Int16Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    const val = Math.round(arr[i] * inv);
    q[i] = val > 32767 ? 32767 : val < -32767 ? -32767 : val;
  }
  const bytes = new Uint8Array(q.buffer, q.byteOffset, q.byteLength);
  return { scale: Number(scale.toExponential(6)), len: arr.length, b64: bytesParaBase64(bytes) };
}

function decodificarFloat32Base64(obj) {
  if (!obj || typeof obj !== "object" || typeof obj.b64 !== "string") return null;
  const scale = Number(obj.scale);
  const len = Number(obj.len);
  if (!Number.isFinite(scale) || !Number.isInteger(len) || len <= 0) return null;
  const bytes = base64ParaBytes(obj.b64);
  if (bytes.byteLength !== len * 2) return null;
  const view = new Int16Array(bytes.buffer, bytes.byteOffset, len);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = view[i] * scale;
  return out;
}

const STOPWORDS_OOD = new Set([
  "como", "qual", "quais", "onde", "quando", "quem", "porque", "para", "pela", "pelo",
  "essa", "esse", "esta", "este", "isso", "isto", "aqui", "fazer", "pode", "quero",
  "favor", "muito", "mais", "menos", "sobre", "tudo", "todo", "toda", "todos", "todas",
  "qualquer", "algo", "algum", "alguma", "voce", "minha", "meu", "seus", "suas", "nosso",
  "tem", "tenho", "esta", "estao", "sao", "sera", "ainda", "tambem", "preciso", "precisa",
  "frase", "coisa", "jeito", "forma", "tipo", "modo", "me", "te", "se", "nao", "sim",
  "explica", "fala", "mostra", "diga", "passa", "indica", "manda", "ajuda", "funciona"
]);

function calcularFatorCoberturaLexical(texto, vocab) {
  if (!vocab || typeof vocab.has !== "function") return 1;
  const tokens = normalizar(texto).split(" ").filter((t) => t.length >= 4 && !STOPWORDS_OOD.has(t));
  if (!tokens.length) return 1;
  let conhecidos = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (vocab.has("w:" + tokens[i])) conhecidos++;
  }
  if (conhecidos === 0) return 0.25;
  return 1;
}

class RedeNeuralSuporte {
  constructor(dataset, opcoes) {
    const opts = opcoes || {};
    this.datasetHash = calcularHashDataset(dataset);
    this.usaIdf = true;
    this.epocasExecutadas = 0;
    this.acuraciaTreino = 0;
    this.perdaFinal = 0;
    this.tempoTreinoMs = 0;
    this.fonteTreino = "treino_local";
    this.hiddenSize = 72;

    const pesosCandidato = opts.forcarTreino
      ? null
      : (opts.pesosPreTreinados !== undefined
          ? opts.pesosPreTreinados
          : (typeof globalThis !== "undefined" ? globalThis.PESOS_REDE_NEURAL_PRETREINADA : null));

    if (pesosCandidato && this.tentarHidratarPesos(pesosCandidato, dataset)) {
      return;
    }

    this.intents = dataset.map((d) => d.intent);
    this.vocab = new Map();
    this.amostrasBrutas = [];
    this.amostras = [];

    const dfContagem = [];
    let totalDocs = 0;
    for (let c = 0; c < dataset.length; c++) {
      for (const frase of dataset[c].textos) {
        totalDocs++;
        const feats = extrairFeaturesTexto(frase);
        const vistos = new Set();
        const indicesUnicos = [];
        for (let k = 0; k < feats.length; k++) {
          const f = feats[k];
          let idx = this.vocab.get(f);
          if (idx === undefined) {
            idx = this.vocab.size;
            this.vocab.set(f, idx);
            dfContagem.push(0);
          }
          if (!vistos.has(idx)) {
            vistos.add(idx);
            dfContagem[idx]++;
            indicesUnicos.push(idx);
          }
        }
        this.amostrasBrutas.push({ indices: indicesUnicos, classe: c });
      }
    }

    this.numFeatures = this.vocab.size;
    this.numClasses = this.intents.length;

    this.idf = new Float32Array(this.numFeatures);
    for (let i = 0; i < this.numFeatures; i++) {
      this.idf[i] = 1 + Math.log((totalDocs + 1) / (dfContagem[i] + 1));
    }

    for (let a = 0; a < this.amostrasBrutas.length; a++) {
      const { indices, classe } = this.amostrasBrutas[a];
      const pesos = new Float32Array(indices.length);
      let somaSq = 0;
      for (let k = 0; k < indices.length; k++) {
        const w = this.idf[indices[k]];
        pesos[k] = w;
        somaSq += w * w;
      }
      const normL2 = somaSq > 0 ? 1 / Math.sqrt(somaSq) : 1;
      for (let k = 0; k < pesos.length; k++) pesos[k] *= normL2;
      this.amostras.push({ indices, pesos, classe });
    }

    this.inicializarPesos();
    const t0 = Date.now();
    this.treinar(56, 0.34);
    this.tempoTreinoMs = Date.now() - t0;
    this.fonteTreino = "treino_local";
  }

  tentarHidratarPesos(pacote, _dataset) {
    try {
      if (!pacote || typeof pacote !== "object") return false;
      if (pacote.versao !== 2 || pacote.datasetHash !== this.datasetHash) return false;
      if (!Array.isArray(pacote.intents) || !Array.isArray(pacote.vocab) || !pacote.tensores) return false;
      const hidden = Number(pacote.hiddenSize);
      const numF = pacote.vocab.length;
      const numC = pacote.intents.length;
      if (!Number.isInteger(hidden) || hidden <= 0 || numF <= 0 || numC <= 0) return false;

      const t0 = Date.now();
      const idf = decodificarFloat32Base64(pacote.tensores.idf);
      const W1 = decodificarFloat32Base64(pacote.tensores.W1);
      const b1 = decodificarFloat32Base64(pacote.tensores.b1);
      const W2 = decodificarFloat32Base64(pacote.tensores.W2);
      const b2 = decodificarFloat32Base64(pacote.tensores.b2);

      if (!idf || !W1 || !b1 || !W2 || !b2) return false;
      if (idf.length !== numF || W1.length !== numF * hidden || b1.length !== hidden || W2.length !== hidden * numC || b2.length !== numC) {
        return false;
      }

      const vocab = new Map();
      for (let i = 0; i < numF; i++) vocab.set(String(pacote.vocab[i]), i);

      this.intents = pacote.intents.slice();
      this.vocab = vocab;
      this.numFeatures = numF;
      this.hiddenSize = hidden;
      this.numClasses = numC;
      this.idf = idf;
      this.W1 = W1;
      this.b1 = b1;
      this.W2 = W2;
      this.b2 = b2;
      this.amostrasBrutas = [];
      this.amostras = [];
      this.epocasExecutadas = Number(pacote.diagnostico && pacote.diagnostico.epocasExecutadas) || 0;
      this.acuraciaTreino = Number(pacote.diagnostico && pacote.diagnostico.acuraciaTreino) || 0;
      this.perdaFinal = Number(pacote.diagnostico && pacote.diagnostico.perdaFinal) || 0;
      this.totalAmostrasMeta = Number(pacote.diagnostico && pacote.diagnostico.amostras) || 0;
      this.tempoTreinoMs = Date.now() - t0;
      this.fonteTreino = "pretreinado_cache";
      return true;
    } catch (_e) {
      return false;
    }
  }

  exportarPesos(metadadosExtras) {
    const vocabLista = new Array(this.numFeatures);
    this.vocab.forEach((idx, chave) => {
      vocabLista[idx] = chave;
    });
    const diag = this.obterDiagnostico();
    return {
      versao: 2,
      formato: "tfidf_mlp_int16_b64",
      datasetHash: this.datasetHash,
      geradoEm: new Date().toISOString(),
      hiddenSize: this.hiddenSize,
      intents: this.intents.slice(),
      vocab: vocabLista,
      diagnostico: {
        intents: diag.intents,
        numFeatures: diag.numFeatures,
        hiddenSize: diag.hiddenSize,
        amostras: diag.amostras,
        epocasExecutadas: diag.epocasExecutadas,
        acuraciaTreino: diag.acuraciaTreino,
        perdaFinal: diag.perdaFinal,
        tempoTreinoOriginalMs: diag.tempoTreinoMs,
        usaIdf: true,
        ...(metadadosExtras || {})
      },
      tensores: {
        idf: codificarFloat32Base64(this.idf),
        W1: codificarFloat32Base64(this.W1),
        b1: codificarFloat32Base64(this.b1),
        W2: codificarFloat32Base64(this.W2),
        b2: codificarFloat32Base64(this.b2)
      }
    };
  }

  vetorizar(texto) {
    const vistos = new Set();
    const indices = [];
    const pesosRaw = [];
    let somaSq = 0;
    for (const f of extrairFeaturesTexto(texto)) {
      const idx = this.vocab.get(f);
      if (idx !== undefined && !vistos.has(idx)) {
        vistos.add(idx);
        const w = this.idf ? this.idf[idx] : 1;
        indices.push(idx);
        pesosRaw.push(w);
        somaSq += w * w;
      }
    }
    const pesos = new Float32Array(pesosRaw.length);
    const normL2 = somaSq > 0 ? 1 / Math.sqrt(somaSq) : 1;
    for (let k = 0; k < pesosRaw.length; k++) pesos[k] = pesosRaw[k] * normL2;
    return { indices, pesos };
  }

  inicializarPesos() {
    let seed = 2026;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    const s1 = Math.sqrt(2 / (this.numFeatures + this.hiddenSize));
    const s2 = Math.sqrt(2 / (this.hiddenSize + this.numClasses));
    this.W1 = new Float32Array(this.numFeatures * this.hiddenSize);
    this.b1 = new Float32Array(this.hiddenSize);
    this.W2 = new Float32Array(this.hiddenSize * this.numClasses);
    this.b2 = new Float32Array(this.numClasses);
    for (let i = 0; i < this.W1.length; i++) this.W1[i] = rand() * s1;
    for (let i = 0; i < this.W2.length; i++) this.W2[i] = rand() * s2;
  }

  forward(entrada) {
    const indices = Array.isArray(entrada) ? entrada : entrada.indices;
    const pesos = Array.isArray(entrada) ? null : entrada.pesos;
    const H = this.hiddenSize, C = this.numClasses;
    const h = new Float32Array(H);
    for (let j = 0; j < H; j++) h[j] = this.b1[j];
    const fallbackNf = indices.length > 0 ? 1 / Math.sqrt(indices.length) : 1;
    for (let k = 0; k < indices.length; k++) {
      const base = indices[k] * H;
      const w = pesos ? pesos[k] : fallbackNf;
      for (let j = 0; j < H; j++) h[j] += this.W1[base + j] * w;
    }
    for (let j = 0; j < H; j++) if (h[j] < 0) h[j] = 0;

    const logits = new Float32Array(C);
    let maxL = -Infinity;
    for (let c = 0; c < C; c++) {
      let sum = this.b2[c];
      for (let j = 0; j < H; j++) sum += h[j] * this.W2[j * C + c];
      logits[c] = sum;
      if (sum > maxL) maxL = sum;
    }
    const probs = new Float32Array(C);
    let expSum = 0;
    for (let c = 0; c < C; c++) { probs[c] = Math.exp(logits[c] - maxL); expSum += probs[c]; }
    for (let c = 0; c < C; c++) probs[c] /= expSum;
    return { h, probs };
  }

  treinar(maxEpocas, taxaInicial) {
    const H = this.hiddenSize, C = this.numClasses, reg = 0.00025;
    const h = new Float32Array(H), logits = new Float32Array(C), probs = new Float32Array(C), dH = new Float32Array(H);
    const ordem = Array.from({ length: this.amostras.length }, (_, i) => i);
    let seed = 98765;
    let ultimaAcc = 0;
    let ultimaPerda = Infinity;
    let epExecutadas = 0;

    for (let ep = 0; ep < maxEpocas; ep++) {
      epExecutadas = ep + 1;
      const lr = taxaInicial / (1 + ep * 0.022);
      for (let i = ordem.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const tmp = ordem[i]; ordem[i] = ordem[j]; ordem[j] = tmp;
      }

      let acertosEp = 0;
      let perdaEp = 0;
      let avaliados = 0;

      for (let a = 0; a < ordem.length; a++) {
        const { indices, pesos, classe } = this.amostras[ordem[a]];
        const lenIdx = indices.length;
        if (!lenIdx) continue;
        avaliados++;

        for (let j = 0; j < H; j++) h[j] = this.b1[j];
        for (let k = 0; k < lenIdx; k++) {
          const base = indices[k] * H;
          const w = pesos[k];
          for (let j = 0; j < H; j++) h[j] += this.W1[base + j] * w;
        }
        for (let j = 0; j < H; j++) if (h[j] < 0) h[j] = 0;

        let maxL = -Infinity;
        for (let c = 0; c < C; c++) {
          let sum = this.b2[c];
          for (let j = 0; j < H; j++) sum += h[j] * this.W2[j * C + c];
          logits[c] = sum;
          if (sum > maxL) maxL = sum;
        }
        let expSum = 0;
        let melhorC = 0;
        let melhorP = -1;
        for (let c = 0; c < C; c++) {
          const p = Math.exp(logits[c] - maxL);
          probs[c] = p;
          expSum += p;
        }
        for (let c = 0; c < C; c++) {
          probs[c] /= expSum;
          if (probs[c] > melhorP) { melhorP = probs[c]; melhorC = c; }
        }
        if (melhorC === classe) acertosEp++;
        perdaEp -= Math.log(Math.max(1e-9, probs[classe]));

        for (let j = 0; j < H; j++) dH[j] = 0;
        for (let c = 0; c < C; c++) {
          const dLogit = probs[c] - (c === classe ? 1 : 0);
          this.b2[c] -= lr * dLogit;
          for (let j = 0; j < H; j++) {
            const idx = j * C + c;
            dH[j] += dLogit * this.W2[idx];
            this.W2[idx] -= lr * (dLogit * h[j] + reg * this.W2[idx]);
          }
        }
        for (let j = 0; j < H; j++) {
          if (h[j] <= 0) dH[j] = 0;
          else this.b1[j] -= lr * dH[j];
        }
        for (let k = 0; k < lenIdx; k++) {
          const base = indices[k] * H;
          const w = pesos[k];
          for (let j = 0; j < H; j++) {
            if (dH[j] !== 0) this.W1[base + j] -= lr * (dH[j] * w + reg * this.W1[base + j]);
          }
        }
      }

      if (avaliados > 0) {
        ultimaAcc = acertosEp / avaliados;
        ultimaPerda = perdaEp / avaliados;
        if (epExecutadas >= 20 && epExecutadas % 4 === 0 && ultimaAcc >= 0.992 && ultimaPerda < 0.09) {
          break;
        }
      }
    }

    this.epocasExecutadas = epExecutadas;
    this.acuraciaTreino = ultimaAcc;
    this.perdaFinal = ultimaPerda;
  }

  prever(texto) {
    const vetor = this.vetorizar(texto);
    if (!vetor.indices.length) return { intent: null, confianca: 0, margem: 0, ranking: [] };
    const { probs } = this.forward(vetor);
    const fatorOod = calcularFatorCoberturaLexical(texto, this.vocab);
    const ranking = [];
    for (let c = 0; c < probs.length; c++) {
      ranking.push({ intent: this.intents[c], confianca: probs[c] * fatorOod });
    }
    ranking.sort((a, b) => b.confianca - a.confianca);
    const top1 = ranking[0].confianca;
    const top2 = ranking[1] ? ranking[1].confianca : 0;
    return {
      intent: ranking[0].intent,
      confianca: top1,
      margem: top1 - top2,
      ranking: ranking.slice(0, 4)
    };
  }

  obterDiagnostico() {
    return {
      intents: this.numClasses,
      numFeatures: this.numFeatures,
      hiddenSize: this.hiddenSize,
      amostras: this.amostras.length || this.totalAmostrasMeta || 0,
      epocasExecutadas: this.epocasExecutadas,
      acuraciaTreino: Number(this.acuraciaTreino.toFixed(4)),
      perdaFinal: Number(this.perdaFinal.toFixed(4)),
      tempoTreinoMs: this.tempoTreinoMs,
      usaIdf: this.usaIdf,
      fonteTreino: this.fonteTreino,
      datasetHash: this.datasetHash
    };
  }
}

const redeNeural = new RedeNeuralSuporte(DATASET_TREINO);
