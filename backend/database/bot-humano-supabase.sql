-- =============================================================================
-- PvP Livre — Bot "Humano" Híbrido (Baseline Global + Telemetria Anônima)
-- Execute no Supabase SQL Editor (ou via Prisma migrate deploy).
-- =============================================================================

-- 1. Baseline Global de pesos calibrados do comportamento humano
create table if not exists public.bot_humano_baseline (
  id             uuid primary key default gen_random_uuid(),
  versao         int not null unique,
  schema_version int not null default 1,
  ativo          boolean not null default true,
  parametros     jsonb not null,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

create index if not exists bot_humano_baseline_ativo_versao_idx
  on public.bot_humano_baseline (ativo, versao desc);

alter table public.bot_humano_baseline enable row level security;

revoke insert, update, delete, truncate on table public.bot_humano_baseline from anon, authenticated;
grant select on table public.bot_humano_baseline to anon, authenticated;

drop policy if exists "Leitura publica de bot_humano_baseline" on public.bot_humano_baseline;
create policy "Leitura publica de bot_humano_baseline"
  on public.bot_humano_baseline
  for select
  to anon, authenticated
  using (ativo = true);

insert into public.bot_humano_baseline (versao, schema_version, ativo, parametros)
values (
  1,
  1,
  true,
  '{
    "schemaVersion": 1,
    "versao": 1,
    "reacaoMinTicks": 11,
    "reacaoMaxTicks": 20,
    "ruidoDistanciaPx": 22,
    "distanciaFootsies": 148,
    "agressividadeBase": 0.44,
    "usoEscudoBase": 0.34,
    "taxaPuloBase": 0.045,
    "taxaErroWhiff": 0.14,
    "atrasoTrocaSlotTicks": 6,
    "taxaBloqueioErrado": 0.22,
    "amplitudeFoco": 0.18,
    "periodoFadigaTicks": 720
  }'::jsonb
)
on conflict (versao) do nothing;

-- 2. Telemetria agregada estritamente anônima (SEM user_id, email, IP, chat ou device_id)
create table if not exists public.bot_humano_telemetria (
  id              uuid primary key default gen_random_uuid(),
  schema_version  int not null default 1,
  baseline_versao int not null default 1,
  duracao_ticks   int not null,
  resultado       text not null check (resultado in ('jogador_venceu', 'bot_venceu')),
  amostras        jsonb not null default '[]'::jsonb,
  resumo          jsonb not null default '{}'::jsonb,
  criado_em       timestamptz not null default now()
);

create index if not exists bot_humano_telemetria_criado_idx
  on public.bot_humano_telemetria (criado_em desc);

alter table public.bot_humano_telemetria enable row level security;

revoke all on table public.bot_humano_telemetria from anon, authenticated;

-- 3. RPC SECURITY DEFINER para gravação anônima validada em lote pós-partida
create or replace function public.bot_humano_enviar_telemetria(
  p_schema_version  int,
  p_baseline_versao int,
  p_duracao_ticks   int,
  p_resultado       text,
  p_amostras        jsonb default '[]'::jsonb,
  p_resumo          jsonb default '{}'::jsonb
)
returns table (
  id        uuid,
  criado_em timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resultado text := lower(trim(coalesce(p_resultado, '')));
  v_amostras  jsonb := '[]'::jsonb;
  v_resumo    jsonb := '{}'::jsonb;
  v_inserido  record;
begin
  if p_schema_version is null or p_schema_version < 1 or p_schema_version > 50 then
    raise exception 'schema_version inválido.';
  end if;
  if p_duracao_ticks is null or p_duracao_ticks < 1 or p_duracao_ticks > 216000 then
    raise exception 'duracao_ticks inválida.';
  end if;
  if v_resultado not in ('jogador_venceu', 'bot_venceu') then
    raise exception 'resultado inválido.';
  end if;

  if p_amostras is not null and jsonb_typeof(p_amostras) = 'array' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_amostras
    from (
      select elem
      from jsonb_array_elements(p_amostras) as elem
      limit 240
    ) sub;
  end if;

  if p_resumo is not null and jsonb_typeof(p_resumo) = 'object' then
    v_resumo := p_resumo;
  end if;

  insert into public.bot_humano_telemetria (
    schema_version,
    baseline_versao,
    duracao_ticks,
    resultado,
    amostras,
    resumo
  ) values (
    p_schema_version,
    greatest(1, coalesce(p_baseline_versao, 1)),
    p_duracao_ticks,
    v_resultado,
    v_amostras,
    v_resumo
  )
  returning
    bot_humano_telemetria.id,
    bot_humano_telemetria.criado_em
  into v_inserido;

  return query
  select v_inserido.id, v_inserido.criado_em;
end;
$$;

revoke all on function public.bot_humano_enviar_telemetria(int, int, int, text, jsonb, jsonb) from public;
grant execute on function public.bot_humano_enviar_telemetria(int, int, int, text, jsonb, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
