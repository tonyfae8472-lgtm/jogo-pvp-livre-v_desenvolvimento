/**
 * @file backend/src/services/online.service.js
 * @description Regras de negócio para Matchmaking Global Aleatório,
 * Desafios Abertos no Ranking e Envio Voluntário de Replays para Tutorial do Suporte.
 */

import { prisma } from '../lib/prisma.js';
import { ErroApi } from '../lib/erros.js';
import { exigirUuid } from '../lib/validacao.js';

function limparTexto(valor, limite = 120) {
  return String(valor || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, limite);
}

function normalizarObjetoRpc(linha) {
  if (!linha || typeof linha !== 'object') return null;
  const valores = Object.values(linha);
  const candidato = valores.length === 1 && typeof valores[0] === 'object' ? valores[0] : linha;
  return candidato;
}

/**
 * Coloca o jogador na fila global de matchmaking ou realiza pareamento atômico imediato.
 */
export async function entrarFilaMatchmaking({ chaveJogador, nome, skin }) {
  const chave = limparTexto(chaveJogador, 120);
  if (!chave || chave.length < 3) {
    throw new ErroApi(400, 'Identificador de jogador inválido para matchmaking.', 'CHAVE_INVALIDA');
  }
  const nomeLimpo = limparTexto(nome, 28) || 'Jogador';
  const skinLimpa = limparTexto(skin, 40) || 'guerreiro';

  const resultado = await prisma.$queryRaw`
    SELECT public.entrar_fila_matchmaking(${chave}::text, ${nomeLimpo}::text, ${skinLimpa}::text) AS payload
  `;
  const payload = normalizarObjetoRpc(Array.isArray(resultado) ? resultado[0] : null);
  if (!payload || payload.ok === false) {
    throw new ErroApi(400, payload?.erro || 'Falha ao entrar na fila de matchmaking.');
  }
  return payload;
}

/**
 * Consulta o status atual de um ticket na fila global de matchmaking.
 */
export async function consultarFilaMatchmaking(ticketId, chaveJogador) {
  const id = exigirUuid(ticketId, 'ticketId');
  const chave = limparTexto(chaveJogador, 120);
  if (!chave || chave.length < 3) {
    throw new ErroApi(400, 'Identificador de jogador inválido.', 'CHAVE_INVALIDA');
  }

  const resultado = await prisma.$queryRaw`
    SELECT public.consultar_fila_matchmaking(${id}::uuid, ${chave}::text) AS payload
  `;
  const payload = normalizarObjetoRpc(Array.isArray(resultado) ? resultado[0] : null);
  if (!payload || payload.ok === false) {
    throw new ErroApi(404, payload?.erro || 'Ticket de matchmaking não encontrado.');
  }
  return payload;
}

/**
 * Cancela um ticket aguardando na fila de matchmaking.
 */
export async function sairFilaMatchmaking(ticketId, chaveJogador) {
  const id = exigirUuid(ticketId, 'ticketId');
  const chave = limparTexto(chaveJogador, 120);
  if (!chave || chave.length < 3) {
    throw new ErroApi(400, 'Identificador de jogador inválido.', 'CHAVE_INVALIDA');
  }

  const resultado = await prisma.$queryRaw`
    SELECT public.sair_fila_matchmaking(${id}::uuid, ${chave}::text) AS payload
  `;
  const payload = normalizarObjetoRpc(Array.isArray(resultado) ? resultado[0] : null);
  return payload || { ok: true };
}

/**
 * Lista desafios abertos ativos no Ranking Global.
 */
export async function listarDesafiosRanking() {
  const agora = new Date();
  const registros = await prisma.desafioRanking.findMany({
    where: {
      ativo: true,
      expiraEm: { gt: agora }
    },
    orderBy: { criadoEm: 'desc' },
    take: 50,
    select: {
      id: true,
      userId: true,
      nome: true,
      identificador: true,
      salaCodigo: true,
      criadoEm: true,
      expiraEm: true
    }
  });

  return registros.map(item => ({
    id: item.id,
    user_id: item.userId,
    nome: item.nome,
    identificador: item.identificador,
    sala_codigo: item.salaCodigo,
    criado_em: item.criadoEm,
    expira_em: item.expiraEm
  }));
}

/**
 * Publica ou renova um desafio aberto no Ranking para o usuário autenticado.
 */
export async function publicarDesafioRanking(userId, { nome, identificador, salaCodigo }) {
  const uid = exigirUuid(userId, 'userId');
  const codigo = limparTexto(salaCodigo, 16).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (codigo.length < 3) {
    throw new ErroApi(400, 'Código de sala inválido para desafio no ranking.', 'SALA_INVALIDA');
  }

  const perfil = await prisma.perfil.findUnique({
    where: { id: uid },
    select: { id: true, nome: true, identificador: true }
  });
  if (!perfil) {
    throw new ErroApi(404, 'Perfil não encontrado na nuvem para publicar desafio.', 'PERFIL_NAO_ENCONTRADO');
  }

  const expiraEm = new Date(Date.now() + 5 * 60 * 1000);
  const salvo = await prisma.desafioRanking.upsert({
    where: { userId: uid },
    create: {
      userId: uid,
      nome: limparTexto(nome, 28) || perfil.nome,
      identificador: limparTexto(identificador, 24) || perfil.identificador,
      salaCodigo: codigo,
      ativo: true,
      expiraEm
    },
    update: {
      nome: limparTexto(nome, 28) || perfil.nome,
      identificador: limparTexto(identificador, 24) || perfil.identificador,
      salaCodigo: codigo,
      ativo: true,
      criadoEm: new Date(),
      expiraEm
    },
    select: {
      id: true,
      userId: true,
      nome: true,
      identificador: true,
      salaCodigo: true,
      expiraEm: true
    }
  });

  return {
    id: salvo.id,
    user_id: salvo.userId,
    nome: salvo.nome,
    identificador: salvo.identificador,
    sala_codigo: salvo.salaCodigo,
    expira_em: salvo.expiraEm
  };
}

/**
 * Cancela qualquer desafio aberto ativo do usuário.
 */
export async function cancelarDesafioRanking(userId) {
  const uid = exigirUuid(userId, 'userId');
  await prisma.desafioRanking.updateMany({
    where: { userId: uid, ativo: true },
    data: { ativo: false }
  });
  return { ok: true };
}

/**
 * Salva um replay enviado voluntariamente pelo jogador para compor tutoriais futuros do suporte.
 * Exige consentimento explícito (`consentimentoConfirmado === true`).
 */
export async function salvarReplayTutorialVoluntario(dados) {
  if (!dados || dados.consentimentoConfirmado !== true) {
    throw new ErroApi(
      400,
      'O envio de replay é estritamente voluntário e requer consentimento explícito.',
      'CONSENTIMENTO_OBRIGATORIO'
    );
  }

  const modo = limparTexto(dados.modo, 24) || 'bot';
  const resultado = limparTexto(dados.resultado, 24) || 'indefinido';
  const dificuldade = dados.dificuldade ? limparTexto(dados.dificuldade, 24) : null;
  const duracaoSegNum = Math.max(0, Math.min(3600, Number(dados.duracaoSeg) || 0));
  const autorNick = limparTexto(dados.autorNick, 32) || 'Jogador';
  const enviadoPorUid = dados.enviadoPorUid ? limparTexto(dados.enviadoPorUid, 120) : null;
  const observacaoJogador = dados.observacao ? limparTexto(dados.observacao, 400) : null;

  const framesOrig = Array.isArray(dados.framesAmostra) ? dados.framesAmostra.slice(0, 900) : [];
  const eventosOrig = Array.isArray(dados.eventos) ? dados.eventos.slice(0, 200) : [];
  const resumoObj = dados.resumo && typeof dados.resumo === 'object' ? dados.resumo : {};

  const criado = await prisma.replayTutorialSuporte.create({
    data: {
      enviadoPorUid,
      autorNick,
      modo,
      dificuldade,
      resultado,
      duracaoSeg: duracaoSegNum,
      consentimentoConfirmado: true,
      observacaoJogador,
      resumo: resumoObj,
      framesAmostra: framesOrig,
      eventos: eventosOrig,
      status: 'pendente'
    },
    select: {
      id: true,
      modo: true,
      resultado: true,
      status: true,
      criadoEm: true
    }
  });

  return {
    ok: true,
    id: criado.id,
    modo: criado.modo,
    resultado: criado.resultado,
    status: criado.status,
    criadoEm: criado.criadoEm
  };
}
