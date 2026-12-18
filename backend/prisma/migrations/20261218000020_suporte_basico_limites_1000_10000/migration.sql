-- =============================================================================
-- Suporte 24h: Ajusta limites do Modo Básico para 1.000/dia e 10.000/semana
-- - Modo Básico (sem Suporte Completo): 1.000 tokens/dia e 10.000 tokens/semana
-- - Modo Completo (progressao_economia.suporte_completo_desbloqueado = true):
--   10.000 tokens/dia e 100.000 tokens/semana
-- =============================================================================

create or replace function public.suporte_ia_consultar_cota(
  p_chave        text,
  p_user_id      uuid default null,
  p_firebase_uid text default null,
  p_device_id    text default null,
  p_ip_hash      text default null
)
returns table (
  tokens_dia           int,
  tokens_semana        int,
  limite_dia           int,
  limite_semana        int,
  restante_dia         int,
  restante_semana      int,
  bloqueado            boolean,
  motivo               text,
  dia_referencia       date,
  semana_inicio        date,
  proximo_reset_dia    date,
  proximo_reset_semana date
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chave        text := nullif(trim(coalesce(p_chave, '')), '');
  v_firebase_uid text := nullif(trim(coalesce(p_firebase_uid, '')), '');
  v_device_id    text := nullif(trim(coalesce(p_device_id, '')), '');
  v_ip_hash      text := nullif(trim(coalesce(p_ip_hash, '')), '');
  v_user_id      uuid := null;
  v_hoje         date := (now() at time zone 'America/Sao_Paulo')::date;
  v_completo     boolean := false;
  v_limite_dia   int := 1000;
  v_limite_sem   int := 10000;
  v_efetivo_dia  int := 0;
  v_efetivo_sem  int := 0;
  v_sem_inicio   date := v_hoje;
  v_motivo       text := 'OK';
  v_bloqueado    boolean := false;
begin
  if v_chave is null then
    raise exception 'Chave do jogador obrigatória.';
  end if;

  if p_user_id is not null then
    select id into v_user_id from public.perfis where id = p_user_id;
  end if;
  if v_user_id is null and v_firebase_uid is not null then
    select id into v_user_id from public.perfis where firebase_uid = v_firebase_uid limit 1;
  end if;

  if v_user_id is not null then
    select coalesce(pe.suporte_completo_desbloqueado, false)
      into v_completo
      from public.progressao_economia pe
     where pe.user_id = v_user_id;
    v_completo := coalesce(v_completo, false);
  end if;

  if v_completo then
    v_limite_dia := 10000;
    v_limite_sem := 100000;
  else
    v_limite_dia := 1000;
    v_limite_sem := 10000;
  end if;

  select
    coalesce(max(case when v_hoje >= s.semana_inicio + 7 or v_hoje > s.dia_referencia then 0 else s.tokens_dia end), 0),
    coalesce(max(case when v_hoje >= s.semana_inicio + 7 then 0 else s.tokens_semana end), 0),
    coalesce(min(case when v_hoje < s.semana_inicio + 7 then s.semana_inicio else null end), v_hoje)
  into v_efetivo_dia, v_efetivo_sem, v_sem_inicio
  from public.suporte_ia_cotas s
  where s.chave_jogador = v_chave
     or (v_firebase_uid is not null and s.firebase_uid = v_firebase_uid)
     or (v_user_id is not null and s.user_id = v_user_id)
     or (v_device_id is not null and s.device_id = v_device_id)
     or (v_ip_hash is not null and s.ip_hash = v_ip_hash);

  if v_efetivo_sem >= v_limite_sem then
    v_bloqueado := true;
    v_motivo := 'LIMITE_SEMANAL';
  elsif v_efetivo_dia >= v_limite_dia then
    v_bloqueado := true;
    v_motivo := 'LIMITE_DIARIO';
  end if;

  return query select
    v_efetivo_dia,
    v_efetivo_sem,
    v_limite_dia,
    v_limite_sem,
    greatest(0, least(v_limite_dia - v_efetivo_dia, v_limite_sem - v_efetivo_sem)),
    greatest(0, v_limite_sem - v_efetivo_sem),
    v_bloqueado,
    v_motivo,
    v_hoje,
    v_sem_inicio,
    v_hoje + 1,
    v_sem_inicio + 7;
end $$;

create or replace function public.suporte_ia_consumir_tokens(
  p_chave        text,
  p_tokens       int,
  p_user_id      uuid default null,
  p_firebase_uid text default null,
  p_device_id    text default null,
  p_ip_hash      text default null
)
returns table (
  permitido            boolean,
  motivo               text,
  tokens_gastos        int,
  tokens_dia           int,
  tokens_semana        int,
  limite_dia           int,
  limite_semana        int,
  restante_dia         int,
  restante_semana      int,
  dia_referencia       date,
  semana_inicio        date,
  proximo_reset_dia    date,
  proximo_reset_semana date
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chave        text := nullif(trim(coalesce(p_chave, '')), '');
  v_firebase_uid text := nullif(trim(coalesce(p_firebase_uid, '')), '');
  v_device_id    text := nullif(trim(coalesce(p_device_id, '')), '');
  v_ip_hash      text := nullif(trim(coalesce(p_ip_hash, '')), '');
  v_user_id      uuid := null;
  v_hoje         date := (now() at time zone 'America/Sao_Paulo')::date;
  v_completo     boolean := false;
  v_limite_max   constant int := 10000;
  v_limite_dia   int := 1000;
  v_limite_sem   int := 10000;
  v_tokens       int := 0;
  v_reg          public.suporte_ia_cotas%rowtype;
  v_efetivo_dia  int := 0;
  v_efetivo_sem  int := 0;
  v_sem_inicio   date := v_hoje;
  v_novo_dia     int := 0;
  v_novo_sem     int := 0;
begin
  if v_chave is null then
    raise exception 'Chave do jogador obrigatória.';
  end if;
  if p_tokens is null or p_tokens < 1 or p_tokens > v_limite_max then
    raise exception 'Quantidade de tokens inválida.';
  end if;

  if p_user_id is not null then
    select id into v_user_id from public.perfis where id = p_user_id;
  end if;
  if v_user_id is null and v_firebase_uid is not null then
    select id into v_user_id from public.perfis where firebase_uid = v_firebase_uid limit 1;
  end if;

  if v_user_id is not null then
    select coalesce(pe.suporte_completo_desbloqueado, false)
      into v_completo
      from public.progressao_economia pe
     where pe.user_id = v_user_id;
    v_completo := coalesce(v_completo, false);
  end if;

  if v_completo then
    v_limite_dia := 10000;
    v_limite_sem := 100000;
  else
    v_limite_dia := 1000;
    v_limite_sem := 10000;
  end if;

  v_tokens := greatest(12, least(p_tokens, v_limite_dia));

  insert into public.suporte_ia_cotas (
    chave_jogador, user_id, firebase_uid, device_id, ip_hash, dia_referencia, semana_inicio
  ) values (
    v_chave, v_user_id, v_firebase_uid, v_device_id, v_ip_hash, v_hoje, v_hoje
  )
  on conflict (chave_jogador) do nothing;

  select * into v_reg
  from public.suporte_ia_cotas
  where chave_jogador = v_chave
  for update;

  select
    coalesce(max(case when v_hoje >= s.semana_inicio + 7 or v_hoje > s.dia_referencia then 0 else s.tokens_dia end), 0),
    coalesce(max(case when v_hoje >= s.semana_inicio + 7 then 0 else s.tokens_semana end), 0),
    coalesce(min(case when v_hoje < s.semana_inicio + 7 then s.semana_inicio else null end), v_hoje)
  into v_efetivo_dia, v_efetivo_sem, v_sem_inicio
  from public.suporte_ia_cotas s
  where s.chave_jogador = v_chave
     or (v_firebase_uid is not null and s.firebase_uid = v_firebase_uid)
     or (v_user_id is not null and s.user_id = v_user_id)
     or (v_device_id is not null and s.device_id = v_device_id)
     or (v_ip_hash is not null and s.ip_hash = v_ip_hash);

  update public.suporte_ia_cotas
  set user_id        = coalesce(user_id, v_user_id),
      firebase_uid   = coalesce(firebase_uid, v_firebase_uid),
      device_id      = coalesce(device_id, v_device_id),
      ip_hash        = coalesce(ip_hash, v_ip_hash),
      tokens_dia     = v_efetivo_dia,
      tokens_semana  = v_efetivo_sem,
      dia_referencia = v_hoje,
      semana_inicio  = v_sem_inicio,
      atualizado_em  = now()
  where id = v_reg.id;

  if v_efetivo_sem >= v_limite_sem or v_efetivo_sem + v_tokens > v_limite_sem then
    return query select
      false,
      'LIMITE_SEMANAL'::text,
      0,
      v_efetivo_dia,
      v_efetivo_sem,
      v_limite_dia,
      v_limite_sem,
      greatest(0, least(v_limite_dia - v_efetivo_dia, v_limite_sem - v_efetivo_sem)),
      greatest(0, v_limite_sem - v_efetivo_sem),
      v_hoje,
      v_sem_inicio,
      v_hoje + 1,
      v_sem_inicio + 7;
    return;
  end if;

  if v_efetivo_dia >= v_limite_dia or v_efetivo_dia + v_tokens > v_limite_dia then
    return query select
      false,
      'LIMITE_DIARIO'::text,
      0,
      v_efetivo_dia,
      v_efetivo_sem,
      v_limite_dia,
      v_limite_sem,
      greatest(0, least(v_limite_dia - v_efetivo_dia, v_limite_sem - v_efetivo_sem)),
      greatest(0, v_limite_sem - v_efetivo_sem),
      v_hoje,
      v_sem_inicio,
      v_hoje + 1,
      v_sem_inicio + 7;
    return;
  end if;

  v_novo_dia := v_efetivo_dia + v_tokens;
  v_novo_sem := v_efetivo_sem + v_tokens;

  update public.suporte_ia_cotas
  set tokens_dia      = v_novo_dia,
      tokens_semana   = v_novo_sem,
      dia_referencia  = v_hoje,
      semana_inicio   = v_sem_inicio,
      total_consumido = total_consumido + v_tokens,
      total_mensagens = total_mensagens + 1,
      atualizado_em   = now()
  where id = v_reg.id;

  insert into public.suporte_ia_logs (
    cota_id, chave_jogador, tokens_gastos, tokens_dia_apos, tokens_semana_apos
  ) values (
    v_reg.id, v_chave, v_tokens, v_novo_dia, v_novo_sem
  );

  return query select
    true,
    'OK'::text,
    v_tokens,
    v_novo_dia,
    v_novo_sem,
    v_limite_dia,
    v_limite_sem,
    greatest(0, least(v_limite_dia - v_novo_dia, v_limite_sem - v_novo_sem)),
    greatest(0, v_limite_sem - v_novo_sem),
    v_hoje,
    v_sem_inicio,
    v_hoje + 1,
    v_sem_inicio + 7;
end $$;

grant execute on function public.suporte_ia_consultar_cota(text, uuid, text, text, text) to anon, authenticated, service_role;
grant execute on function public.suporte_ia_consumir_tokens(text, int, uuid, text, text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
