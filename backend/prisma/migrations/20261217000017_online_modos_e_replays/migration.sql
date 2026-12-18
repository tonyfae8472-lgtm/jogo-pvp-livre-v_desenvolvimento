-- =============================================================================
-- PVP Livre — Novos Modos Online (Matchmaking Global & Desafio no Ranking)
-- e Envio Voluntário de Replays para Tutorial do Suporte (Supabase + RLS)
-- =============================================================================

-- 1. FILA GLOBAL DE MATCHMAKING ALEATÓRIO --------------------------------------
create table if not exists public.fila_matchmaking (
  id             uuid primary key default gen_random_uuid(),
  chave_jogador  text not null,
  nome           text not null default 'Jogador',
  skin           text not null default 'guerreiro',
  status         text not null default 'aguardando' check (status in ('aguardando', 'pareado', 'cancelado')),
  sala_codigo    text,
  eh_host        boolean not null default false,
  oponente_chave text,
  oponente_nome  text,
  criado_em      timestamptz not null default now(),
  expira_em      timestamptz not null default (now() + interval '90 seconds')
);

create index if not exists fila_matchmaking_status_criado_idx
  on public.fila_matchmaking (status, criado_em asc);

create index if not exists fila_matchmaking_chave_status_idx
  on public.fila_matchmaking (chave_jogador, status);

alter table public.fila_matchmaking enable row level security;

revoke all on table public.fila_matchmaking from anon, authenticated;
grant select, insert, update, delete on table public.fila_matchmaking to service_role;

drop policy if exists "fila_matchmaking_service_role_all" on public.fila_matchmaking;
create policy "fila_matchmaking_service_role_all"
  on public.fila_matchmaking
  for all
  to service_role
  using (true)
  with check (true);

create or replace function public.entrar_fila_matchmaking(
  p_chave_jogador text,
  p_nome          text,
  p_skin          text default 'guerreiro'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_chave       text := left(trim(coalesce(p_chave_jogador, '')), 120);
  v_nome        text := left(coalesce(nullif(trim(p_nome), ''), 'Jogador'), 28);
  v_skin        text := left(coalesce(nullif(trim(p_skin), ''), 'guerreiro'), 40);
  v_oponente    record;
  v_novo_id     uuid := gen_random_uuid();
  v_sala_codigo text;
begin
  if char_length(v_chave) < 3 then
    return jsonb_build_object('ok', false, 'erro', 'Identificador de jogador inválido para matchmaking.');
  end if;

  -- Expira entradas antigas para evitar pareamento com jogadores offline
  update public.fila_matchmaking as fm
     set status = 'cancelado'
   where fm.status = 'aguardando'
     and fm.expira_em <= now();

  -- Cancela fila pendente anterior do mesmo jogador
  update public.fila_matchmaking as fm
     set status = 'cancelado'
   where fm.chave_jogador = v_chave
     and fm.status = 'aguardando';

  -- Busca oponente aguardando há mais tempo com bloqueio atômico SKIP LOCKED
  select fm.id, fm.chave_jogador, fm.nome
    into v_oponente
    from public.fila_matchmaking as fm
   where fm.status = 'aguardando'
     and fm.chave_jogador <> v_chave
     and fm.expira_em > now()
   order by fm.criado_em asc
   for update skip locked
   limit 1;

  if found then
    v_sala_codigo := 'MM' || upper(substr(md5(gen_random_uuid()::text), 1, 4));

    update public.fila_matchmaking as fm
       set status = 'pareado',
           sala_codigo = v_sala_codigo,
           eh_host = true,
           oponente_chave = v_chave,
           oponente_nome = v_nome,
           expira_em = now() + interval '120 seconds'
     where fm.id = v_oponente.id;

    insert into public.fila_matchmaking (
      id, chave_jogador, nome, skin, status, sala_codigo, eh_host, oponente_chave, oponente_nome, expira_em
    ) values (
      v_novo_id, v_chave, v_nome, v_skin, 'pareado', v_sala_codigo, false, v_oponente.chave_jogador, v_oponente.nome, now() + interval '120 seconds'
    );

    return jsonb_build_object(
      'ok', true,
      'pareado', true,
      'status', 'pareado',
      'ticket_id', v_novo_id,
      'sala_codigo', v_sala_codigo,
      'eh_host', false,
      'oponente_nome', v_oponente.nome
    );
  end if;

  insert into public.fila_matchmaking (
    id, chave_jogador, nome, skin, status, sala_codigo, eh_host, expira_em
  ) values (
    v_novo_id, v_chave, v_nome, v_skin, 'aguardando', null, true, now() + interval '90 seconds'
  );

  return jsonb_build_object(
    'ok', true,
    'pareado', false,
    'status', 'aguardando',
    'ticket_id', v_novo_id,
    'sala_codigo', null,
    'eh_host', true
  );
end;
$$;

create or replace function public.consultar_fila_matchmaking(
  p_ticket_id     uuid,
  p_chave_jogador text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_chave text := left(trim(coalesce(p_chave_jogador, '')), 120);
  v_reg   record;
begin
  if p_ticket_id is null or char_length(v_chave) < 3 then
    return jsonb_build_object('ok', false, 'erro', 'Ticket inválido.');
  end if;

  select fm.id, fm.status, fm.sala_codigo, fm.eh_host, fm.oponente_nome, fm.expira_em
    into v_reg
    from public.fila_matchmaking as fm
   where fm.id = p_ticket_id
     and fm.chave_jogador = v_chave
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Ticket de matchmaking não encontrado.');
  end if;

  if v_reg.status = 'aguardando' and v_reg.expira_em <= now() then
    update public.fila_matchmaking as fm
       set status = 'cancelado'
     where fm.id = v_reg.id;
    return jsonb_build_object('ok', true, 'pareado', false, 'status', 'expirado', 'sala_codigo', null, 'eh_host', false);
  end if;

  if v_reg.status = 'aguardando' then
    update public.fila_matchmaking as fm
       set expira_em = now() + interval '90 seconds'
     where fm.id = v_reg.id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'pareado', v_reg.status = 'pareado',
    'status', v_reg.status,
    'sala_codigo', v_reg.sala_codigo,
    'eh_host', v_reg.eh_host,
    'oponente_nome', v_reg.oponente_nome
  );
end;
$$;

create or replace function public.sair_fila_matchmaking(
  p_ticket_id     uuid,
  p_chave_jogador text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_chave text := left(trim(coalesce(p_chave_jogador, '')), 120);
begin
  if p_ticket_id is null or char_length(v_chave) < 3 then
    return jsonb_build_object('ok', false, 'erro', 'Ticket inválido.');
  end if;

  update public.fila_matchmaking as fm
     set status = 'cancelado'
   where fm.id = p_ticket_id
     and fm.chave_jogador = v_chave
     and fm.status = 'aguardando';

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.entrar_fila_matchmaking(text, text, text) from public;
grant execute on function public.entrar_fila_matchmaking(text, text, text) to anon, authenticated, service_role;

revoke all on function public.consultar_fila_matchmaking(uuid, text) from public;
grant execute on function public.consultar_fila_matchmaking(uuid, text) to anon, authenticated, service_role;

revoke all on function public.sair_fila_matchmaking(uuid, text) from public;
grant execute on function public.sair_fila_matchmaking(uuid, text) to anon, authenticated, service_role;

-- 2. DESAFIO ABERTO NO RANKING GLOBAL -----------------------------------------
create table if not exists public.desafios_ranking (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references public.perfis(id) on delete cascade,
  nome          text not null,
  identificador text not null,
  sala_codigo   text not null,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  expira_em     timestamptz not null default (now() + interval '5 minutes')
);

create index if not exists desafios_ranking_ativo_expira_idx
  on public.desafios_ranking (ativo, expira_em desc);

alter table public.desafios_ranking enable row level security;

grant select on table public.desafios_ranking to anon, authenticated;
grant insert, update, delete on table public.desafios_ranking to authenticated;
grant all on table public.desafios_ranking to service_role;

drop policy if exists "desafios_ranking_select_ativos" on public.desafios_ranking;
create policy "desafios_ranking_select_ativos"
  on public.desafios_ranking
  for select
  to anon, authenticated
  using (ativo = true and expira_em > now());

drop policy if exists "desafios_ranking_insert_proprio" on public.desafios_ranking;
create policy "desafios_ranking_insert_proprio"
  on public.desafios_ranking
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "desafios_ranking_update_proprio" on public.desafios_ranking;
create policy "desafios_ranking_update_proprio"
  on public.desafios_ranking
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "desafios_ranking_delete_proprio" on public.desafios_ranking;
create policy "desafios_ranking_delete_proprio"
  on public.desafios_ranking
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. ENVIO VOLUNTÁRIO DE REPLAYS PARA TUTORIAL DO SUPORTE ----------------------
create table if not exists public.replays_tutorial_suporte (
  id                       uuid primary key default gen_random_uuid(),
  enviado_por_uid          text,
  autor_nick               text,
  modo                     text not null,
  dificuldade              text,
  resultado                text not null,
  duracao_seg              numeric(8,2) not null default 0,
  consentimento_confirmado boolean not null default false check (consentimento_confirmado = true),
  observacao_jogador       text,
  resumo                   jsonb not null default '{}'::jsonb,
  frames_amostra           jsonb not null default '[]'::jsonb,
  eventos                  jsonb not null default '[]'::jsonb,
  status                   text not null default 'pendente' check (status in ('pendente', 'aprovado', 'arquivado')),
  criado_em                timestamptz not null default now()
);

create index if not exists replays_tutorial_suporte_status_idx
  on public.replays_tutorial_suporte (status, criado_em desc);

alter table public.replays_tutorial_suporte enable row level security;

revoke all on table public.replays_tutorial_suporte from anon, authenticated;
grant insert on table public.replays_tutorial_suporte to anon, authenticated;
grant select, insert, update, delete on table public.replays_tutorial_suporte to service_role;

drop policy if exists "replays_tutorial_insert_consentido" on public.replays_tutorial_suporte;
create policy "replays_tutorial_insert_consentido"
  on public.replays_tutorial_suporte
  for insert
  to anon, authenticated
  with check (consentimento_confirmado = true);

drop policy if exists "replays_tutorial_service_role_all" on public.replays_tutorial_suporte;
create policy "replays_tutorial_service_role_all"
  on public.replays_tutorial_suporte
  for all
  to service_role
  using (true)
  with check (true);

notify pgrst, 'reload schema';
