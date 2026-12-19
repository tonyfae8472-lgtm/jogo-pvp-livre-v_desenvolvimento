-- =============================================================================
-- PVP Livre — Patentes de Maestria Individual (100% isolado do Ranking Global)
-- Nunca mistura pontuação, tabelas ou lógica com perfis.pontuacao / ranking_global.
-- =============================================================================

create table if not exists public.maestria_patentes (
  user_id                uuid primary key references public.perfis(id) on delete cascade,
  patente_atual          text not null default 'recruta',
  subnivel_atual         int not null default 1,
  pontos_patente         int not null default 0,
  historico_desbloqueios jsonb not null default '[]'::jsonb,
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now(),
  constraint maestria_patentes_patente_chk check (
    patente_atual in ('recruta', 'soldado', 'veterano', 'campeao', 'soberano')
  ),
  constraint maestria_patentes_subnivel_chk check (
    (patente_atual = 'recruta'  and subnivel_atual between 1 and 5) or
    (patente_atual = 'soldado'  and subnivel_atual between 1 and 4) or
    (patente_atual = 'veterano' and subnivel_atual between 1 and 3) or
    (patente_atual = 'campeao'  and subnivel_atual between 1 and 2) or
    (patente_atual = 'soberano' and subnivel_atual = 1)
  ),
  constraint maestria_patentes_pontos_chk check (pontos_patente >= 0),
  constraint maestria_patentes_historico_chk check (jsonb_typeof(historico_desbloqueios) = 'array')
);

alter table public.maestria_patentes enable row level security;

revoke all on table public.maestria_patentes from public, anon, authenticated;
grant select, insert, update on table public.maestria_patentes to authenticated;
grant all on table public.maestria_patentes to service_role;

drop policy if exists "Dono le sua maestria de patentes" on public.maestria_patentes;
create policy "Dono le sua maestria de patentes"
  on public.maestria_patentes
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Dono insere sua maestria de patentes" on public.maestria_patentes;
create policy "Dono insere sua maestria de patentes"
  on public.maestria_patentes
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza sua maestria de patentes" on public.maestria_patentes;
create policy "Dono atualiza sua maestria de patentes"
  on public.maestria_patentes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.maestria_patentes_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_maestria_patentes_touch on public.maestria_patentes;
create trigger trg_maestria_patentes_touch
  before update on public.maestria_patentes
  for each row execute function public.maestria_patentes_touch();

notify pgrst, 'reload schema';
