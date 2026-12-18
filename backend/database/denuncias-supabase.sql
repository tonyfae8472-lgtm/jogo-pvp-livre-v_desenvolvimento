-- =============================================================================
-- PVP Livre — Tabela de Denúncias de Jogadores (Supabase + RLS)
-- Execute no Supabase SQL Editor (ou via Prisma migrate deploy).
-- =============================================================================

create extension if not exists pgcrypto;

create table if not exists public.denuncias (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  denunciante_uid  text null,
  denunciado_uid   text null,
  denunciado_nick  text null,
  descricao        text not null,
  contexto_partida jsonb null,
  status           text not null default 'pendente',
  notas_analise    text null,
  constraint denuncias_descricao_tamanho_chk
    check (char_length(trim(descricao)) >= 5 and char_length(descricao) <= 1000),
  constraint denuncias_status_chk
    check (status in ('pendente', 'em_analise', 'resolvida', 'descartada'))
);

create index if not exists denuncias_status_created_idx
  on public.denuncias (status, created_at desc);

create index if not exists denuncias_denunciado_uid_idx
  on public.denuncias (denunciado_uid)
  where denunciado_uid is not null;

create index if not exists denuncias_denunciante_uid_idx
  on public.denuncias (denunciante_uid)
  where denunciante_uid is not null;

alter table public.denuncias enable row level security;

revoke all on table public.denuncias from public, anon, authenticated;
grant insert on table public.denuncias to anon, authenticated;
grant all on table public.denuncias to service_role;

drop policy if exists "Insercao de denuncias por jogadores" on public.denuncias;
create policy "Insercao de denuncias por jogadores"
  on public.denuncias
  for insert
  to anon, authenticated
  with check (
    char_length(trim(descricao)) >= 5
    and char_length(descricao) <= 1000
    and status = 'pendente'
    and notas_analise is null
  );

notify pgrst, 'reload schema';
