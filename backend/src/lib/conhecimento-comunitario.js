/**
 * @file backend/src/lib/conhecimento-comunitario.js
 * @description Funil obrigatório em 3 etapas para conhecimento comunitário 100% anônimo:
 *  1. Anonimização / Sanitização (remove PII, @menções, nomes, links e códigos privados).
 *  2. Filtro de Respeito (reaproveita moderacao.js anti-evasão).
 *  3. Filtro de Relevância do Jogo (termos/tópicos oficiais do PVP Livre, aceitando gírias respeitosas).
 */

import { createHash } from 'node:crypto';
import { moderarEntrada } from './moderacao.js';

export const AVISO_CONHECIMENTO_COMUNITARIO =
  'Esta informação foi feita pela comunidade e não tem nada oficial nem verificado por pessoas ou operadores.';

export const TAMANHO_MIN_REFINADO = 12;
export const TAMANHO_MAX_REFINADO = 400;

/**
 * Vocabulário oficial de domínio extraído de docs/ e frontend/chat/data/base-conhecimento.js.
 * Usado para validar relevância e inferir o tópico sem depender de autor/conta.
 */
const MAPA_TOPICOS_DOMINIO = Object.freeze({
  combate: {
    fortes: [
      'espada', 'escudo', 'parry', 'aparar', 'bloqueio', 'bloquear', 'bloqueou',
      'dash', 'esquiva', 'esquivar', 'combo', 'combos', 'brutal', 'imbativel',
      'finalizador', 'hitstop', 'knockback', 'pushbox', 'footsies', 'choque aereo',
      'ataque forte', 'ataque basico', 'golpe final', 'golpe forte', 'golpe aereo',
      'giro 360', 'lunge', 'muralha', 'arena', 'hp', '100 hp', 'ragdoll', 'sangue',
      '999', '-999', 'bait', 'baits', 'stagger', 'hitstun', 'flanquear', 'costas',
      'lamina', 'corte', 'ribbons', 'pvp livre', 'pvp'
    ],
    contextuais: [
      'ataque', 'atacar', 'golpe', 'golpear', 'defesa', 'defender', 'dano', 'vida',
      'pular', 'pulo', 'salto', 'saltar', 'andar', 'correr', 'alcance', 'cooldown',
      'recarga', 'frame', 'frames', 'janela', 'tempo', 'contra', 'luta', 'duelo',
      'partida', 'batalha', 'vencer', 'ganhar', 'perder', 'derrotar', 'derrotado',
      'vencedor', 'ar', 'chao', 'parede', 'canto', 'distancia', 'movimento', 'animacao'
    ]
  },
  reliquias: {
    fortes: [
      'reliquia', 'reliquias', 'orbe de eter', 'sigilo de ferro', 'nucleo de sobrecarga',
      'overclock', 'absorcao', 'aura arcana', 'medalhao', 'medalhoes', 'slot 4', 'slot 5'
    ],
    contextuais: [
      'orbe', 'eter', 'sigilo', 'nucleo', 'sobrecarga', 'slot', 'slots', 'aura',
      'barreira', 'lentidao', 'velocidade', 'especial', 'especiais', 'ativar', 'recarga'
    ]
  },
  bots: {
    fortes: [
      'bot humano', 'robo humano', 'bot facil', 'bot medio', 'bot dificil',
      'bot impossivel', 'quinta dificuldade', 'escada de bots', 'tutorial completo'
    ],
    contextuais: [
      'bot', 'bots', 'robo', 'ia', 'facil', 'medio', 'dificil', 'impossivel',
      'humano', 'dificuldade', 'offline', 'treino', 'treinar', 'desbloquear', 'liberar'
    ]
  },
  online: {
    fortes: [
      'matchmaking', 'desafio aberto', 'revanche', 'piesocket', 'radio', 'frequencia',
      'ticket online', 'tickets online', 'ranking global', 'sala de 4', 'modo online'
    ],
    contextuais: [
      'online', 'multiplayer', 'sala', 'ticket', 'tickets', 'ranking', 'top 3',
      'top 1', 'convite', 'amigos', 'amigo', 'chat', 'conexao', 'ping', 'lag', 'host'
    ]
  },
  economia_loja: {
    fortes: [
      'laminacoin', 'laminacoins', 'lamina coin', 'lamina coins', 'aluguel 24h',
      'lamina solar', 'escudo de cristal', 'robo cibernetico', 'mago sombrio',
      'guerreiro de armadura', 'pacote operador', 'skin', 'skins'
    ],
    contextuais: [
      'loja', 'moeda', 'moedas', 'comprar', 'compra', 'alugar', 'aluguel', 'preco',
      'precos', 'custa', 'saldo', 'economia', 'farm', 'farmar', 'recompensa', 'recompensas',
      'premio', 'guerreiro', 'cyber', 'mago', 'equipar', 'equipamento', 'cosmetico'
    ]
  },
  missoes: {
    fortes: [
      'missao reciclada', 'missoes dinamicas', 'missoes da arena', 'resgatar missao',
      'maestria', 'streak', 'diarias', 'diaria'
    ],
    contextuais: [
      'missao', 'missoes', 'desafio', 'desafios', 'resgatar', 'resgate', 'diario',
      'reciclar', 'reciclavel', 'progresso', 'objetivo', 'vaga', 'vagas'
    ]
  },
  replays_config: {
    fortes: [
      'indexeddb', 'replays locais', 'replay local', 'keyboardevent', 'remapeamento',
      'camera dinamica', 'trava 16', 'suporte 24h', 'suporte completo', 'suporte basico',
      'quantidade de sangue', 'bloom', 'vinheta', 'fps', '165hz', '60hz'
    ],
    contextuais: [
      'replay', 'replays', 'gravar', 'gravacao', 'tecla', 'teclas', 'controle',
      'controles', 'botao', 'botoes', 'toque', 'mobile', 'celular', 'pc', 'teclado',
      'mouse', 'config', 'configuracao', 'configuracoes', 'video', 'audio', 'clima',
      'chuva', 'nevoa', 'sombra', 'sombras', 'particula', 'particulas', 'selo',
      'operador', 'conta', 'idade', 'denuncia', 'suporte', 'pwa'
    ]
  }
});

// Gírias saudáveis de jogadores permitidas (não dispensam relevância nem passam por cima do filtro de respeito)
const STOPWORDS_PT = new Set([
  'a', 'o', 'e', 'é', 'ao', 'aos', 'as', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'num', 'numa',
  'por', 'para', 'pra', 'pro', 'com', 'sem', 'sob', 'sobre', 'que', 'se', 'ja', 'já',
  'mas', 'mais', 'muito', 'muita', 'tambem', 'tbm', 'so', 'só', 'ou', 'nem', 'nao', 'não',
  'sim', 'eu', 'tu', 'ele', 'ela', 'nos', 'vos', 'eles', 'elas', 'me', 'te', 'meu', 'minha',
  'seu', 'sua', 'isso', 'isto', 'aquilo', 'esse', 'essa', 'este', 'esta', 'aqui', 'ali', 'la',
  'vai', 'vou', 'ta', 'tá', 'to', 'tô', 'eh', 'ser', 'estar', 'ter', 'tem', 'foi', 'era',
  'quando', 'onde', 'como', 'qual', 'quais', 'quem', 'porque', 'por que',
  'mano', 'cara', 'galera', 'pessoal', 'bro', 'vei', 'veio', 'mlk', 'po', 'pow', 'tipo',
  'gg', 'boa', 'bora', 'slk', 'massa', 'top', 'show', 'valeu', 'vlw', 'dica', 'macete', 'jogador'
]);

function normalizarComparacao(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Etapa 1 — Anonimização e Sanitização Prévia (remoção de PII, @menções, nomes e links).
 * @param {string} textoBruto
 * @param {{ nomesConhecidos?: string[] }} [opcoes]
 * @returns {{ ok: boolean, textoSanitizado: string, motivo?: string, remocoes: string[] }}
 */
export function sanitizarTextoComunitario(textoBruto, opcoes = {}) {
  const remocoes = [];
  let texto = String(textoBruto || '').replace(/\r?\n+/g, ' ').trim();
  if (!texto) {
    return { ok: false, textoSanitizado: '', motivo: 'Texto vazio.', remocoes };
  }

  const aplicar = (regex, substituto, etiqueta) => {
    if (regex.test(texto)) {
      regex.lastIndex = 0;
      texto = texto.replace(regex, substituto);
      if (!remocoes.includes(etiqueta)) remocoes.push(etiqueta);
    }
  };

  // 1. E-mails (ANTES de domínios e @menções para não deixar fragmentos de e-mail)
  aplicar(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, '[email]', 'email');

  // 2. Links, URLs e domínios
  aplicar(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]', 'url');
  aplicar(/\bwss?:\/\/\S+/gi, '[link]', 'websocket');
  aplicar(/\b[a-z0-9-]+\.(?:com\.br|com|net|org|gg|io|app|dev|me|xyz|tv|br)(?:\/\S*)?\b/gi, '[link]', 'dominio');

  // 3. Menções (@usuario)
  aplicar(/(^|[\s([{"'])@[a-z0-9_.-]{2,32}\b/gi, '$1[jogador]', 'mencao');

  // 4. Senhas, chaves, tokens e UUIDs
  aplicar(/\b(senha|password|pass)\s*(?:e|é|:|=)\s*\S+/gi, '$1 [privado]', 'senha');
  aplicar(/\b(?:AIza[a-z0-9_-]{8,}|sb_secret_[a-z0-9_-]{8,}|sb_publishable_[a-z0-9_-]{8,}|eyJ[a-z0-9._-]{12,})\b/gi, '[privado]', 'token');
  aplicar(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[privado]', 'uuid');

  // 5. CPF (com ou sem pontuação)
  aplicar(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[privado]', 'cpf');

  // 6. Telefones brasileiros e internacionais
  aplicar(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\s*)?\d{4}[-.\s]?\d{4}\b/g, '[privado]', 'telefone');

  // 7. Códigos de sala, rádio ou frequência privados
  aplicar(/\b(sala|codigo|código|room|radio|rádio|canal|frequencia|frequência)\s*(?::|#|-|\be\b|\bé\b)?\s*[a-z0-9]{4,8}\b/gi, '$1 [codigo]', 'codigo_sala');

  // 8. Números privados longos (>= 6 dígitos consecutivos)
  aplicar(/\b\d{6,}\b/g, '[privado]', 'numero_privado');

  // 9. Padrões nominais explícitos ("meu nome é João", "chama o Pedro", "nick X")
  aplicar(/\b(meu\s+nome\s+(?:e|é)|me\s+chamo|sou\s+[oa]|nick(?:\s+do|\s+da|\s+e|\s+é)?)\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-zà-öø-ÿ0-9_]{2,24}(?:\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-zà-öø-ÿ]{2,24})?/g, '$1 [jogador]', 'nome_explicito');
  aplicar(/\b(chama\s+[oa]|fala\s+com\s+[oa]|pergunta\s+pr[oa]|avisa\s+[oa]|manda\s+pr[oa])\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-zà-öø-ÿ0-9_]{2,24}\b/g, '$1 [jogador]', 'nome_citado');

  // 10. Lista opcional de nomes/nicks conhecidos
  const nomes = Array.isArray(opcoes.nomesConhecidos) ? opcoes.nomesConhecidos : [];
  for (const rawNome of nomes) {
    const nome = String(rawNome || '').trim();
    if (nome.length < 3 || nome.length > 40) continue;
    const regexNome = new RegExp(`(?<![\\p{L}\\p{N}_])${escaparRegex(nome)}(?![\\p{L}\\p{N}_])`, 'giu');
    if (regexNome.test(texto)) {
      regexNome.lastIndex = 0;
      texto = texto.replace(regexNome, '[jogador]');
      if (!remocoes.includes('nome_conhecido')) remocoes.push('nome_conhecido');
    }
  }

  // Remove espaços duplicados, placeholders consecutivos duplicados e ajusta pontuação
  texto = texto
    .replace(/\[jogador\](?:\s*,?\s*\[jogador\])+/g, '[jogador]')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim();

  // Remove marcadores de link/privado se sobrou quase só lixo mascarado
  const textoSemTags = texto.replace(/\[(jogador|link|email|privado|codigo)\]/gi, '').replace(/[^a-zà-öø-ÿ0-9]/gi, '').trim();
  if (texto.length < TAMANHO_MIN_REFINADO || textoSemTags.length < 10) {
    return {
      ok: false,
      textoSanitizado: '',
      motivo: 'Texto insuficiente após remoção de dados pessoais/privados.',
      remocoes
    };
  }

  if (texto.length > TAMANHO_MAX_REFINADO) {
    texto = texto.slice(0, TAMANHO_MAX_REFINADO).replace(/\s+\S*$/, '').trim();
  }

  return { ok: true, textoSanitizado: texto, remocoes };
}

/**
 * Etapa 3 — Filtro de Relevância ao universo do PVP Livre e inferência de tópico.
 * Aceita gírias saudáveis de jogadores desde que haja conteúdo relevante ao jogo.
 * @param {string} textoSanitizado
 * @returns {{ relevante: boolean, topico: string|null, score: number, fortes: string[], contextuais: string[] }}
 */
export function avaliarRelevanciaJogo(textoSanitizado) {
  const limpo = String(textoSanitizado || '').replace(/\[(jogador|link|email|privado|codigo)\]/gi, ' ');
  const norm = normalizarComparacao(limpo);
  if (!norm) {
    return { relevante: false, topico: null, score: 0, fortes: [], contextuais: [] };
  }

  const tokensSignificativos = norm.split(' ').filter((p) => p.length >= 2 && !STOPWORDS_PT.has(p));
  if (tokensSignificativos.length < 2) {
    return { relevante: false, topico: null, score: 0, fortes: [], contextuais: [] };
  }

  const acolchoado = ` ${norm} `;
  let melhorTopico = null;
  let melhorScoreTopico = 0;
  let scoreTotal = 0;
  const fortesEncontrados = new Set();
  const contextuaisEncontrados = new Set();

  for (const [topico, termos] of Object.entries(MAPA_TOPICOS_DOMINIO)) {
    let scoreTopico = 0;
    for (const termo of termos.fortes) {
      if (acolchoado.includes(` ${termo} `)) {
        scoreTopico += 3;
        scoreTotal += 3;
        fortesEncontrados.add(termo);
      }
    }
    for (const termo of termos.contextuais) {
      if (acolchoado.includes(` ${termo} `)) {
        scoreTopico += 1;
        scoreTotal += 1;
        contextuaisEncontrados.add(termo);
      }
    }
    if (scoreTopico > melhorScoreTopico) {
      melhorScoreTopico = scoreTopico;
      melhorTopico = topico;
    }
  }

  const relevante =
    (fortesEncontrados.size >= 1 && tokensSignificativos.length >= 2) ||
    (contextuaisEncontrados.size >= 2 && tokensSignificativos.length >= 3);

  return {
    relevante,
    topico: relevante ? melhorTopico : null,
    score: scoreTotal,
    fortes: Array.from(fortesEncontrados),
    contextuais: Array.from(contextuaisEncontrados)
  };
}

/**
 * Gera hash SHA-256 canônico do texto refinado para deduplicação (evita spam/duplicatas).
 * @param {string} textoRefinado
 * @returns {string}
 */
export function gerarHashConteudo(textoRefinado) {
  const canonico = normalizarComparacao(
    String(textoRefinado || '').replace(/\[(jogador|link|email|privado|codigo)\]/gi, ' ')
  );
  return createHash('sha256').update(`comunitario|${canonico}`).digest('hex');
}

/**
 * Executa o funil completo e obrigatório em 3 etapas antes de qualquer gravação.
 * NUNCA recebe, processa ou retorna identificadores de autor/conta/IP.
 * @param {string} textoBruto
 * @param {{ nomesConhecidos?: string[] }} [opcoes]
 */
export function processarMensagemParaComunidade(textoBruto, opcoes = {}) {
  // Etapa 1: Anonimização / Sanitização
  const san = sanitizarTextoComunitario(textoBruto, opcoes);
  if (!san.ok) {
    return {
      aceito: false,
      etapaRejeicao: 'sanitizacao',
      motivo: san.motivo || 'Falha na sanitização.',
      remocoes: san.remocoes
    };
  }

  // Etapa 2: Filtro de Respeito (reaproveita moderacao.js anti-evasão)
  const modBruto = moderarEntrada(String(textoBruto || ''), { origem: 'ingestao_comunitaria_bruto' });
  const modSan = moderarEntrada(san.textoSanitizado, { origem: 'ingestao_comunitaria_sanitizado' });
  if (!modBruto.permitido || !modSan.permitido) {
    return {
      aceito: false,
      etapaRejeicao: 'respeito',
      motivo: 'Mensagem bloqueada pelo filtro de respeito.',
      categoriaModeracao: (!modBruto.permitido ? modBruto.categoria : modSan.categoria) || null,
      remocoes: san.remocoes
    };
  }

  // Etapa 3: Filtro de Relevância do Jogo
  const rel = avaliarRelevanciaJogo(san.textoSanitizado);
  if (!rel.relevante) {
    return {
      aceito: false,
      etapaRejeicao: 'relevancia',
      motivo: 'Conteúdo não pertence ao universo do PVP Livre.',
      remocoes: san.remocoes
    };
  }

  const hashConteudo = gerarHashConteudo(san.textoSanitizado);
  return {
    aceito: true,
    etapaRejeicao: null,
    motivo: null,
    textoRefinado: san.textoSanitizado,
    topico: rel.topico,
    hashConteudo,
    scoreRelevancia: rel.score,
    remocoes: san.remocoes
  };
}
