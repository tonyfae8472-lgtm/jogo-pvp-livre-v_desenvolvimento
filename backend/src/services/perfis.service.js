/**
 * @file backend/services/perfis.service.js
 * @description Serviço de perfis em nuvem conectado à tabela public.perfis do Supabase.
 */

import { ErroApi, mapearErroSupabase } from '../lib/erros.js';
import { obterClienteSupabase } from '../lib/supabase.js';
import { exigirIdentificador, exigirUuid } from '../lib/validacao.js';

const CAMPOS_PROGRESSO = new Set([
  'moedas',
  'vitorias_multiplayer',
  'vitorias_bot_1',
  'vitorias_bot_2',
  'vitorias_bot_3',
  'vitorias_bot_4',
  'missoes_concluidas',
  'itens',
  'equipados',
  'missoes',
  'configuracoes',
  'nome'
]);

/**
 * Verifica disponibilidade de @identificador via função RPC identificador_disponivel.
 * @param {string} identificador
 */
export async function verificarDisponibilidadeIdentificador(identificador) {
  const limpo = exigirIdentificador(identificador);
  const sb = obterClienteSupabase();

  const { data, error } = await sb.rpc('identificador_disponivel', { p_identificador: limpo });
  if (error) throw mapearErroSupabase(error, 'Erro ao verificar disponibilidade do identificador.');

  return { identificador: limpo, disponivel: data === true };
}

/**
 * Busca resumo público de um perfil pelo @identificador.
 * @param {string} identificador
 * @param {string|null} [token]
 */
export async function buscarPerfilPorIdentificador(identificador, token = null) {
  const limpo = exigirIdentificador(identificador);
  const sb = obterClienteSupabase(token);

  const { data, error } = await sb
    .from('perfis')
    .select('id, identificador, nome, avatar_url, pontuacao')
    .ilike('identificador', limpo)
    .maybeSingle();

  if (error) throw mapearErroSupabase(error, 'Erro ao buscar perfil pelo identificador.');
  if (!data) throw new ErroApi(404, 'Jogador não encontrado.');

  return data;
}

/**
 * Busca perfil completo pelo UUID do usuário.
 * @param {string} id
 * @param {string|null} [token]
 */
export async function buscarPerfilPorId(id, token = null) {
  const uid = exigirUuid(id, 'ID do perfil');
  const sb = obterClienteSupabase(token);

  const { data, error } = await sb
    .from('perfis')
    .select('*')
    .eq('id', uid)
    .maybeSingle();

  if (error) throw mapearErroSupabase(error, 'Erro ao buscar perfil.');
  if (!data) throw new ErroApi(404, 'Perfil não encontrado.');

  return data;
}

/**
 * Cria um perfil em public.perfis.
 * @param {{id: string, identificador: string, nome: string, firebaseUid?: string}} dados
 * @param {string|null} [token]
 */
export async function criarPerfil({ id, identificador, nome, firebaseUid }, token = null) {
  const uid = exigirUuid(id, 'ID do usuário');
  const idLimpo = exigirIdentificador(identificador);
  const nomeLimpo = String(nome || '').trim().slice(0, 24);
  if (!nomeLimpo) {
    throw new ErroApi(400, 'Informe o nome do jogador.');
  }

  const payload = { id: uid, identificador: idLimpo, nome: nomeLimpo };
  if (firebaseUid) payload.firebase_uid = String(firebaseUid).trim();

  const sb = obterClienteSupabase(token);
  const { data, error } = await sb.from('perfis').insert(payload).select().single();
  if (error) throw mapearErroSupabase(error, 'Erro ao criar perfil.');

  return data;
}

/**
 * Atualiza campos permitidos de progresso do perfil.
 * @param {string} id
 * @param {Record<string, unknown>} parcial
 * @param {string|null} [token]
 */
export async function atualizarProgresso(id, parcial, token = null) {
  const uid = exigirUuid(id, 'ID do perfil');
  const entrada = (parcial && typeof parcial === 'object') ? parcial : {};
  const lote = {};

  for (const chave of Object.keys(entrada)) {
    if (CAMPOS_PROGRESSO.has(chave)) {
      lote[chave] = entrada[chave];
    }
  }

  if (!Object.keys(lote).length) {
    throw new ErroApi(400, 'Nenhum campo válido de progresso foi enviado.');
  }

  const sb = obterClienteSupabase(token);

  if (lote.configuracoes && typeof lote.configuracoes === 'object') {
    const atual = await buscarPerfilPorId(uid, token);
    if (atual.menor_16) {
      lote.configuracoes = {
        ...lote.configuracoes,
        video: {
          ...(lote.configuracoes.video || {}),
          sangue: false,
          gore: false
        }
      };
    }
  }

  const { data, error } = await sb
    .from('perfis')
    .update(lote)
    .eq('id', uid)
    .select()
    .maybeSingle();

  if (error) throw mapearErroSupabase(error, 'Erro ao atualizar progresso.');
  if (!data) throw new ErroApi(404, 'Perfil não encontrado.');

  return data;
}

/**
 * Define a idade do jogador (permitido apenas uma única vez).
 * @param {string} id
 * @param {number|string} idade
 * @param {string|null} [token]
 */
export async function definirIdade(id, idade, token = null) {
  const uid = exigirUuid(id, 'ID do perfil');
  const valor = parseInt(String(idade), 10);
  if (!Number.isInteger(valor) || valor < 5 || valor > 120) {
    throw new ErroApi(400, 'Idade inválida. Informe um número entre 5 e 120.');
  }

  const atual = await buscarPerfilPorId(uid, token);
  if (atual.idade !== null && atual.idade !== undefined) {
    throw new ErroApi(409, 'A idade já foi definida e não pode ser alterada.');
  }

  const sb = obterClienteSupabase(token);
  const { data, error } = await sb
    .from('perfis')
    .update({ idade: valor })
    .eq('id', uid)
    .select()
    .single();

  if (error) throw mapearErroSupabase(error, 'Erro ao definir idade.');
  return data;
}

/**
 * Incrementa o contador de vitórias no modo multiplayer ou bot (1..4).
 * @param {string} id
 * @param {'multiplayer'|1|2|3|4|string} modo
 * @param {string|null} [token]
 */
export async function registrarVitoria(id, modo, token = null) {
  const uid = exigirUuid(id, 'ID do perfil');
  let campo = null;
  if (modo === 'multiplayer') {
    campo = 'vitorias_multiplayer';
  } else {
    const nivel = parseInt(String(modo), 10);
    if (nivel >= 1 && nivel <= 4) {
      campo = `vitorias_bot_${nivel}`;
    }
  }

  if (!campo) {
    throw new ErroApi(400, 'Modo inválido. Use "multiplayer" ou nível do bot entre 1 e 4.');
  }

  const atual = await buscarPerfilPorId(uid, token);
  const novoTotal = (atual[campo] || 0) + 1;

  const sb = obterClienteSupabase(token);
  const { data, error } = await sb
    .from('perfis')
    .update({ [campo]: novoTotal })
    .eq('id', uid)
    .select()
    .single();

  if (error) throw mapearErroSupabase(error, 'Erro ao registrar vitória.');
  return data;
}
