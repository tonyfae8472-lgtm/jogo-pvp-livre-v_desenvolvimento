-- Cria tabela privada de contribuições para treino da IA e RPC segura SECURITY DEFINER
create table if not exists public.chat_contribuicoes_treino (
  id                  uuid primary key default gen_random_uuid(),
  chave_jogador       text not null,
  user_id             uuid references public.perfis(id) on delete set null,
  firebase_uid        text,
  device_id           text,
  ip_hash             text,
  pergunta_gatilho    text not null,
  resposta_principal  text not null,
  respostas_variaveis jsonb not null default '[]'::jsonb,
  status              text not null default 'pendente',
  recompensa_moedas   int not null default 0,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);

create index if not exists chat_contribuicoes_treino_status_idx
  on public.chat_contribuicoes_treino (status, criado_em desc);

create index if not exists chat_contribuicoes_treino_chave_idx
  on public.chat_contribuicoes_treino (chave_jogador);

alter table public.chat_contribuicoes_treino enable row level security;

revoke all on table public.chat_contribuicoes_treino from anon, authenticated;

create or replace function public.suporte_ia_registrar_contribuicao(
  p_chave        text,
  p_pergunta     text,
  p_resposta     text,
  p_variacoes    jsonb default '[]'::jsonb,
  p_user_id      uuid default null,
  p_firebase_uid text default null,
  p_device_id    text default null,
  p_ip_hash      text default null
)
returns table (
  id                uuid,
  status            text,
  recompensa_moedas int,
  criado_em         timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chave        text := nullif(trim(coalesce(p_chave, '')), '');
  v_pergunta     text := trim(coalesce(p_pergunta, ''));
  v_resposta     text := trim(coalesce(p_resposta, ''));
  v_firebase_uid text := nullif(trim(coalesce(p_firebase_uid, '')), '');
  v_device_id    text := nullif(trim(coalesce(p_device_id, '')), '');
  v_ip_hash      text := nullif(trim(coalesce(p_ip_hash, '')), '');
  v_user_id      uuid := null;
  v_variacoes    jsonb := '[]'::jsonb;
  v_inserido     record;
begin
  if v_chave is null then
    raise exception 'Chave do jogador obrigatória.';
  end if;
  if char_length(v_pergunta) < 3 or char_length(v_pergunta) > 300 then
    raise exception 'Pergunta / Gatilho deve ter entre 3 e 300 caracteres.';
  end if;
  if char_length(v_resposta) < 3 or char_length(v_resposta) > 1000 then
    raise exception 'Resposta Principal deve ter entre 3 e 1000 caracteres.';
  end if;

  if p_variacoes is not null and jsonb_typeof(p_variacoes) = 'array' then
    select coalesce(jsonb_agg(to_jsonb(item_limpo)), '[]'::jsonb)
    into v_variacoes
    from (
      select left(trim(elem), 1000) as item_limpo
      from jsonb_array_elements_text(p_variacoes) as elem
      where char_length(trim(elem)) >= 1
      limit 5
    ) sub;
  end if;

  if p_user_id is not null then
    select p.id into v_user_id from public.perfis p where p.id = p_user_id;
  end if;

  insert into public.chat_contribuicoes_treino (
    chave_jogador,
    user_id,
    firebase_uid,
    device_id,
    ip_hash,
    pergunta_gatilho,
    resposta_principal,
    respostas_variaveis,
    status,
    recompensa_moedas
  ) values (
    left(v_chave, 160),
    v_user_id,
    left(v_firebase_uid, 128),
    left(v_device_id, 128),
    left(v_ip_hash, 64),
    v_pergunta,
    v_resposta,
    v_variacoes,
    'pendente',
    0
  )
  returning
    chat_contribuicoes_treino.id,
    chat_contribuicoes_treino.status,
    chat_contribuicoes_treino.recompensa_moedas,
    chat_contribuicoes_treino.criado_em
  into v_inserido;

  return query
  select
    v_inserido.id,
    v_inserido.status,
    v_inserido.recompensa_moedas,
    v_inserido.criado_em;
end;
$$;

revoke all on function public.suporte_ia_registrar_contribuicao(text, text, text, jsonb, uuid, text, text, text) from public;
grant execute on function public.suporte_ia_registrar_contribuicao(text, text, text, jsonb, uuid, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
