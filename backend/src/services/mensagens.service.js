/**
 * @file backend/services/mensagens.service.js
 * @description Serviço de mensagens entre amigos conectado à tabela public.mensagens do Supabase.
 */

import { ErroApi, mapearErroSupabase } from '../lib/erros.js';
import { obterClienteSupabase } from '../lib/supabase.js';
import { exigirUuid, validarTextoChat } from '../lib/validacao.js';
import { ingerirMensagemComunitaria } from './suporte-comunitario.service.js';

/**
 * Lista o histórico de conversa entre dois jogadores em ordem cronológica.
 * @param {string} userId
 * @param {string} amigoId
 * @param {number} [limite]
 * @param {string|null} [token]
 */
export async function listarConversa(userId, amigoId, limite = 50, token = null) {
  const eu = exigirUuid(userId, 'ID do usuário');
  const amigo = exigirUuid(amigoId, 'ID do amigo');
  const lim = Math.min(100, Math.max(1, parseInt(String(limite), 10) || 50));

  const sb = obterClienteSupabase(token);
  const filtro = `and(de.eq.${eu},para.eq.${amigo}),and(de.eq.${amigo},para.eq.${eu})`;
  const { data, error } = await sb
    .from('mensagens')
    .select('*')
    .or(filtro)
    .order('criada_em', { ascending: false })
    .limit(lim);

  if (error) throw mapearErroSupabase(error, 'Erro ao carregar histórico de chat.');
  return (data || []).reverse();
}

/**
 * Envia uma mensagem de texto simples ou convite de partida entre amigos.
 * @param {{de: string, para: string, tipo?: string, conteudo: string}} dados
 * @param {string|null} [token]
 */
export async function enviarMensagem({ de, para, tipo = 'texto', conteudo }, token = null) {
  const remetente = exigirUuid(de, 'ID do remetente');
  const destinatario = exigirUuid(para, 'ID do destinatário');

  if (remetente === destinatario) {
    throw new ErroApi(400, 'Não é possível enviar mensagem para si mesmo.');
  }

  let conteudoFinal = '';
  if (tipo === 'texto') {
    conteudoFinal = validarTextoChat(conteudo);
  } else if (tipo === 'convite') {
    conteudoFinal = String(conteudo || 'Vamos jogar uma partida?').trim().slice(0, 60);
    if (!conteudoFinal) {
      throw new ErroApi(400, 'Conteúdo do convite é obrigatório.');
    }
  } else {
    throw new ErroApi(400, 'Tipo de mensagem inválido. Use "texto" ou "convite".');
  }

  const sb = obterClienteSupabase(token);
  const { data, error } = await sb
    .from('mensagens')
    .insert({
      de: remetente,
      para: destinatario,
      tipo,
      conteudo: conteudoFinal
    })
    .select()
    .single();

  if (error) throw mapearErroSupabase(error, 'Erro ao enviar mensagem.');
  if (tipo === 'texto' && conteudoFinal) {
    // Ingestão 100% anônima e não-bloqueante: envia exclusivamente o texto puro, sem autor/conta
    ingerirMensagemComunitaria({ texto: conteudoFinal }).catch(() => {});
  }
  return data;
}
