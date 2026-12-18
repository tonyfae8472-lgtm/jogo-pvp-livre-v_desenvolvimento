"use strict";

// =========================================================================
// 7. NORMALIZAÇÃO + CORRETOR FUZZY + REDE NEURAL (MLP)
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
  agr: "agora", qnt: "quantos", qnts: "quantos", qntas: "quantas", pfv: "por favor", tbm: "tambem"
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

function dist1(a, b) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return 2;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; }
    else {
      if (++edits > 1) return 2;
      if (la > lb) i++;
      else if (lb > la) j++;
      else { i++; j++; }
    }
  }
  if (i < la || j < lb) edits++;
  return edits;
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

class RedeNeuralSuporte {
  constructor(dataset) {
    this.intents = dataset.map((d) => d.intent);
    this.vocab = new Map();
    this.amostras = [];
    for (let c = 0; c < dataset.length; c++) {
      for (const frase of dataset[c].textos) {
        for (const f of extrairFeaturesTexto(frase)) {
          if (!this.vocab.has(f)) this.vocab.set(f, this.vocab.size);
        }
      }
    }
    for (let c = 0; c < dataset.length; c++) {
      for (const frase of dataset[c].textos) {
        this.amostras.push({ indices: this.vetorizar(frase), classe: c });
      }
    }
    this.numFeatures = this.vocab.size;
    this.hiddenSize = 72;
    this.numClasses = this.intents.length;
    this.inicializarPesos();
    this.treinar(75, 0.28);
  }

  vetorizar(texto) {
    const vistos = new Set(), indices = [];
    for (const f of extrairFeaturesTexto(texto)) {
      const idx = this.vocab.get(f);
      if (idx !== undefined && !vistos.has(idx)) { vistos.add(idx); indices.push(idx); }
    }
    return indices;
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

  forward(indices) {
    const H = this.hiddenSize, C = this.numClasses;
    const h = new Float32Array(H);
    for (let j = 0; j < H; j++) h[j] = this.b1[j];
    const nf = indices.length > 0 ? 1 / Math.sqrt(indices.length) : 1;
    for (let k = 0; k < indices.length; k++) {
      const base = indices[k] * H;
      for (let j = 0; j < H; j++) h[j] += this.W1[base + j] * nf;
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
    return { h, probs, normFactor: nf };
  }

  treinar(epocas, taxaInicial) {
    const H = this.hiddenSize, C = this.numClasses, reg = 0.0003;
    const h = new Float32Array(H), logits = new Float32Array(C), probs = new Float32Array(C), dH = new Float32Array(H);
    const ordem = Array.from({ length: this.amostras.length }, (_, i) => i);
    let seed = 98765;
    for (let ep = 0; ep < epocas; ep++) {
      const lr = taxaInicial / (1 + ep * 0.015);
      for (let i = ordem.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const tmp = ordem[i]; ordem[i] = ordem[j]; ordem[j] = tmp;
      }
      for (let a = 0; a < ordem.length; a++) {
        const { indices, classe } = this.amostras[ordem[a]];
        const lenIdx = indices.length;
        if (!lenIdx) continue;
        for (let j = 0; j < H; j++) h[j] = this.b1[j];
        const normFactor = 1 / Math.sqrt(lenIdx);
        for (let k = 0; k < lenIdx; k++) {
          const base = indices[k] * H;
          for (let j = 0; j < H; j++) h[j] += this.W1[base + j] * normFactor;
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
        for (let c = 0; c < C; c++) { probs[c] = Math.exp(logits[c] - maxL); expSum += probs[c]; }
        for (let c = 0; c < C; c++) probs[c] /= expSum;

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
          for (let j = 0; j < H; j++) {
            if (dH[j] !== 0) this.W1[base + j] -= lr * (dH[j] * normFactor + reg * this.W1[base + j]);
          }
        }
      }
    }
  }

  prever(texto) {
    const indices = this.vetorizar(texto);
    if (!indices.length) return { intent: null, confianca: 0, ranking: [] };
    const { probs } = this.forward(indices);
    const ranking = [];
    for (let c = 0; c < probs.length; c++) ranking.push({ intent: this.intents[c], confianca: probs[c] });
    ranking.sort((a, b) => b.confianca - a.confianca);
    return { intent: ranking[0].intent, confianca: ranking[0].confianca, ranking: ranking.slice(0, 4) };
  }
}

const redeNeural = new RedeNeuralSuporte(DATASET_TREINO);
