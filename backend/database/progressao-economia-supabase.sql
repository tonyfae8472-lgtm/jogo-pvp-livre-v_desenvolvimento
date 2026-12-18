-- =============================================================================
-- PVP Livre — Progressão Econômica, Aluguéis 24h e Desbloqueios (Supabase + RLS)
-- Execute no Supabase SQL Editor (ou via Prisma migrate deploy).
-- =============================================================================

create table if not exists public.progressao_economia (
  user_id                      uuid primary key references public.perfis(id) on delete cascade,
  bots_comprados               jsonb not null default '["fácil"]'::jsonb,
  bots_alugados                jsonb not null default '{}'::jsonb,
  equipamentos_alugados        jsonb not null default '{"personagem":{},"espada":{},"escudo":{}}'::jsonb,
  bots_derrotados              jsonb not null default '{"fácil":false,"médio":false,"difícil":false,"impossível":false}'::jsonb,
  tutorial_completo            boolean not null default false,
  missoes_desbloqueadas        boolean not null default false,
  suporte_completo_desbloqueado boolean not null default false,
  criado_em                    timestamptz not null default now(),
  atualizado_em                timestamptz not null default now(),
  constraint progressao_economia_bots_comprados_chk check (jsonb_typeof(bots_comprados) = 'array'),
  constraint progressao_economia_bots_alugados_chk check (jsonb_typeof(bots_alugados) = 'object'),
  constraint progressao_economia_equip_alugados_chk check (jsonb_typeof(equipamentos_alugados) = 'object'),
  constraint progressao_economia_bots_derrotados_chk check (jsonb_typeof(bots_derrotados) = 'object')
);

alter table public.progressao_economia enable row level security;

revoke all on table public.progressao_economia from public, anon, authenticated;
grant select, insert, update on table public.progressao_economia to authenticated;
grant all on table public.progressao_economia to service_role;

drop policy if exists "Dono le sua progressao economica" on public.progressao_economia;
create policy "Dono le sua progressao economica"
  on public.progressao_economia
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Dono insere sua progressao economica" on public.progressao_economia;
create policy "Dono insere sua progressao economica"
  on public.progressao_economia
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza sua progressao economica" on public.progressao_economia;
create policy "Dono atualiza sua progressao economica"
  on public.progressao_economia
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
