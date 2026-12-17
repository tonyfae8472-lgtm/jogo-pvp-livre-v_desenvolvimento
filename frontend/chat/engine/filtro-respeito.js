"use strict";

// =========================================================================
// 4. FILTRO DE CONVERSA SAUDÁVEL (ANTI-XINGAMENTO E ANTI-DESRESPEITO)
// =========================================================================
const PALAVRAS_OFENSIVAS = [
  "porra", "caralho", "krl", "crlh", "buceta", "boceta", "xoxota", "piroca", "pica", "rola",
  "puta", "puto", "putaria", "vadia", "vagabunda", "vagabundo", "piranha", "corno", "corna",
  "cu", "cuzao", "cuzona", "arrombado", "arrombada", "foda", "fodase", "foder", "fuder",
  "fodido", "fudido", "merda", "bosta", "cacete", "desgraca", "desgracado", "desgracada",
  "fdp", "vsf", "vtnc", "pqp", "tnc", "kct", "prr", "idiota", "imbecil", "burro", "burra",
  "estupido", "estupida", "otario", "otaria", "babaca", "trouxa", "retardado", "retardada",
  "mongoloide", "inutil", "lixo", "nojento", "nojenta", "ridiculo", "ridicula", "palhaco",
  "palhaca", "escroto", "escrota", "verme", "animal", "jumento", "jumenta", "anta", "besta",
  "maldito", "maldita"
];

const FRASES_DESRESPEITOSAS = [
  "cala a boca", "calaboca", "cale a boca", "vai tomar no", "vai se ferrar", "vai se foder",
  "vai se fuder", "vai a merda", "vai pro inferno", "filho da puta", "filha da puta",
  "vai te lascar", "vai cagar", "ninguem te perguntou", "ngm te perguntou", "nao serve pra nada",
  "nao serve para nada", "nao presta", "voce e horrivel", "vc e horrivel", "voce e pessimo",
  "vc e pessimo", "te odeio", "odeio voce", "odeio vc", "ia burra", "bot burro", "bot lixo",
  "ia lixo", "jogo lixo", "jogo merda", "jogo bosta", "seu lixo", "sua bosta", "some daqui",
  "vai embora", "foda se", "fodase", "pau no cu", "pau no seu"
];

function verificarDesrespeito(textoOriginal) {
  const base = textoOriginal.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const limpo = base.split(/\s+/).map((tok) => {
    if (!/[a-z]/.test(tok)) return "";
    return tok.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a")
              .replace(/5/g, "s").replace(/7/g, "t").replace(/\$/g, "s").replace(/[^a-z]/g, "");
  }).filter(Boolean).join(" ").trim();

  if (!limpo) return false;
  for (const frase of FRASES_DESRESPEITOSAS) {
    if (limpo.includes(frase)) return true;
  }

  const compacto = limpo.replace(/\s+/g, "");
  if (/\b(f\s+d\s+p|v\s+t\s+n\s+c|v\s+s\s+f|p\s+q\s+p|t\s+n\s+c|c\s+u\s+z\s+a\s+o)\b/.test(limpo)) return true;
  if (["fdp", "vtnc", "vsf", "pqp", "tnc", "fodase", "calaboca"].includes(compacto)) return true;

  for (const token of limpo.split(" ")) {
    const max2 = token.replace(/(.)\1{2,}/g, "$1$1");
    const max1 = token.replace(/(.)\1+/g, "$1");
    if (PALAVRAS_OFENSIVAS.includes(token) || PALAVRAS_OFENSIVAS.includes(max2) || (max1.length >= 4 && PALAVRAS_OFENSIVAS.includes(max1))) {
      return true;
    }
  }
  return false;
}
