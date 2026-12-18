-- =============================================================================
-- PVP Livre — Missões Dinâmicas (Auditoria + Validação de Resgate no Supabase)
-- Execute no Supabase SQL Editor (ou via Prisma migrate deploy).
-- =============================================================================

create extension if not exists pgcrypto;

create table if not exists public.missoes_resgates_logs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.perfis(id) on delete cascade,
  missao_id         text not null,
  modelo_id         text not null,
  recompensa_moedas int not null default 0 check (recompensa_moedas >= 0),
  recompensa_tickets int not null default 0 check (recompensa_tickets >= 0),
  resgatado_em      timestamptz not null default now(),
  constraint missoes_resgates_logs_unico unique (user_id, missao_id)
);

create index if not exists missoes_resgates_logs_user_modelo_idx
  on public.missoes_resgates_logs (user_id, modelo_id, resgatado_em desc);

alter table public.missoes_resgates_logs enable row level security;

revoke all on table public.missoes_resgates_logs from public, anon, authenticated;
grant select on table public.missoes_resgates_logs to authenticated;
grant all on table public.missoes_resgates_logs to service_role;

drop policy if exists "Dono le logs de resgates de missoes" on public.missoes_resgates_logs;
create policy "Dono le logs de resgates de missoes"
  on public.missoes_resgates_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.resgatar_missao_dinamica(
  p_missao_id      text,
  p_modelo_id      text,
  p_moedas         int,
  p_tickets        int,
  p_estado_missoes jsonb default null
)
returns table (
  ok                 boolean,
  saldo_moedas       int,
  saldo_tickets      int,
  missoes_concluidas int,
  erro               text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid           uuid := auth.uid();
  v_missao_id     text := trim(coalesce(p_missao_id, ''));
  v_modelo_id     text := trim(coalesce(p_modelo_id, ''));
  v_moedas        int := coalesce(p_moedas, 0);
  v_tickets       int := coalesce(p_tickets, 0);
  v_min_moedas    int := 0;
  v_max_moedas    int := 0;
  v_min_tickets   int := 0;
  v_max_tickets   int := 0;
  v_perfil        record;
  v_novas_moedas  int;
  v_novos_tickets int;
  v_novas_missoes int;
  v_itens         jsonb;
begin
  if v_uid is null then
    return query select false, 0, 0, 0, 'Usuário não autenticado.';
    return;
  end if;

  if char_length(v_missao_id) < 4 or char_length(v_missao_id) > 120 then
    return query select false, 0, 0, 0, 'Identificador de missão inválido.';
    return;
  end if;

  case v_modelo_id
    when 'vitorias_bots' then
      v_min_moedas := 5;  v_max_moedas := 25; v_min_tickets := 0; v_max_tickets := 0;
    when 'vitorias_online' then
      v_min_moedas := 10; v_max_moedas := 25; v_min_tickets := 10; v_max_tickets := 10;
    when 'maestria_equipamento' then
      v_min_moedas := 10; v_max_moedas := 20; v_min_tickets := 0; v_max_tickets := 0;
    when 'vitoria_rapida' then
      v_min_moedas := 10; v_max_moedas := 25; v_min_tickets := 0; v_max_tickets := 0;
    when 'defesa_solida' then
      v_min_moedas := 15; v_max_moedas := 30; v_min_tickets := 0; v_max_tickets := 0;
    when 'sequencia_vitorias' then
      v_min_moedas := 15; v_max_moedas := 35; v_min_tickets := 0; v_max_tickets := 3;
    when 'dano_total' then
      v_min_moedas := 10; v_max_moedas := 25; v_min_tickets := 0; v_max_tickets := 0;
    when 'sobrevivencia_alta' then
      v_min_moedas := 15; v_max_moedas := 25; v_min_tickets := 0; v_max_tickets := 0;
    when 'engajamento' then
      v_min_moedas := 5;  v_max_moedas := 15; v_min_tickets := 1; v_max_tickets := 2;
    when 'desafio_extremo' then
      v_min_moedas := 25; v_max_moedas := 50; v_min_tickets := 2; v_max_tickets := 4;
    else
      return query select false, 0, 0, 0, 'Modelo de missão inválido.';
      return;
  end case;

  if v_moedas < v_min_moedas or v_moedas > v_max_moedas or v_tickets < v_min_tickets or v_tickets > v_max_tickets then
    return query select false, 0, 0, 0, 'Recompensa fora dos limites permitidos para este modelo.';
    return;
  end if;

  if exists (
    select 1 from public.missoes_resgates_logs as l
    where l.user_id = v_uid and l.missao_id = v_missao_id
  ) then
    return query select false, 0, 0, 0, 'Esta missão já foi resgatada.';
    return;
  end if;

  if v_modelo_id = 'vitorias_online' and exists (
    select 1 from public.missoes_resgates_logs as l
    where l.user_id = v_uid
      and l.modelo_id = 'vitorias_online'
      and l.resgatado_em > now() - interval '24 hours'
  ) then
    return query select false, 0, 0, 0, 'A missão Gladiador da Arena Online está em cooldown de 24h.';
    return;
  end if;

  select p.moedas, p.itens, p.missoes_concluidas, p.missoes
  into v_perfil
  from public.perfis as p
  where p.id = v_uid
  for update;

  if not found then
    return query select false, 0, 0, 0, 'Perfil não encontrado.';
    return;
  end if;

  v_novas_moedas := least(999999, greatest(0, coalesce(v_perfil.moedas, 0)) + v_moedas);
  v_novos_tickets := least(999999, greatest(0, coalesce((v_perfil.itens->>'tickets')::int, 0)) + v_tickets);
  v_novas_missoes := greatest(0, coalesce(v_perfil.missoes_concluidas, 0)) + 1;
  v_itens := jsonb_set(coalesce(v_perfil.itens, '{}'::jsonb), '{tickets}', to_jsonb(v_novos_tickets), true);

  update public.perfis as p
  set
    moedas = v_novas_moedas,
    itens = v_itens,
    missoes_concluidas = v_novas_missoes,
    missoes = case
      when p_estado_missoes is not null and jsonb_typeof(p_estado_missoes) = 'object'
        then p_estado_missoes
      else v_perfil.missoes
    end,
    atualizado_em = now()
  where p.id = v_uid;

  insert into public.missoes_resgates_logs (
    user_id, missao_id, modelo_id, recompensa_moedas, recompensa_tickets
  ) values (
    v_uid, v_missao_id, v_modelo_id, v_moedas, v_tickets
  );

  return query select true, v_novas_moedas, v_novos_tickets, v_novas_missoes, null::text;
end;
$$;

revoke all on function public.resgatar_missao_dinamica(text, text, int, int, jsonb) from public, anon;
grant execute on function public.resgatar_missao_dinamica(text, text, int, int, jsonb) to authenticated;

notify pgrst, 'reload schema';
