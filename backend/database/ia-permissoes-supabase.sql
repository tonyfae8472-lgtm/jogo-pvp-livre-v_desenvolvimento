-- =============================================================================
-- PVP Livre — Permissões Granulares e Logs de Consentimento da IA (Supabase + RLS)
-- Execute no Supabase SQL Editor (ou via Prisma migrate deploy).
-- =============================================================================

create extension if not exists pgcrypto;

create table if not exists public.ia_permissoes_usuario (
  user_id                 uuid primary key references public.perfis(id) on delete cascade,
  ia_interacao_habilitada boolean not null default false,
  permissoes              jsonb not null default '{}'::jsonb,
  criado_em               timestamptz not null default now(),
  atualizado_em           timestamptz not null default now(),
  constraint ia_permissoes_usuario_json_chk check (jsonb_typeof(permissoes) = 'object')
);

alter table public.ia_permissoes_usuario enable row level security;

revoke all on table public.ia_permissoes_usuario from public, anon, authenticated;
grant select, insert, update, delete on table public.ia_permissoes_usuario to authenticated;
grant all on table public.ia_permissoes_usuario to service_role;

drop policy if exists "Dono le suas permissoes da IA" on public.ia_permissoes_usuario;
create policy "Dono le suas permissoes da IA"
  on public.ia_permissoes_usuario
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Dono insere suas permissoes da IA" on public.ia_permissoes_usuario;
create policy "Dono insere suas permissoes da IA"
  on public.ia_permissoes_usuario
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza suas permissoes da IA" on public.ia_permissoes_usuario;
create policy "Dono atualiza suas permissoes da IA"
  on public.ia_permissoes_usuario
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Dono remove suas permissoes da IA" on public.ia_permissoes_usuario;
create policy "Dono remove suas permissoes da IA"
  on public.ia_permissoes_usuario
  for delete
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.ia_permissoes_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.perfis(id) on delete cascade,
  escopo        text not null,
  escopo_rotulo text not null,
  acao          text not null,
  decisao       text not null,
  detalhes      jsonb not null default '{}'::jsonb,
  criado_em     timestamptz not null default now(),
  constraint ia_permissoes_logs_decisao_chk
    check (decisao in ('permitido_unico', 'permitido_sempre', 'negado', 'revogado', 'chave_mestre_on', 'chave_mestre_off')),
  constraint ia_permissoes_logs_detalhes_chk
    check (jsonb_typeof(detalhes) = 'object')
);

create index if not exists ia_permissoes_logs_user_criado_idx
  on public.ia_permissoes_logs (user_id, criado_em desc);

alter table public.ia_permissoes_logs enable row level security;

revoke all on table public.ia_permissoes_logs from public, anon, authenticated;
grant select, insert on table public.ia_permissoes_logs to authenticated;
grant all on table public.ia_permissoes_logs to service_role;

drop policy if exists "Dono le logs de permissoes da IA" on public.ia_permissoes_logs;
create policy "Dono le logs de permissoes da IA"
  on public.ia_permissoes_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Dono registra log de permissao da IA" on public.ia_permissoes_logs;
create policy "Dono registra log de permissao da IA"
  on public.ia_permissoes_logs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
