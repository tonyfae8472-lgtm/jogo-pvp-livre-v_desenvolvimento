-- =============================================================================
-- PVP Livre — Script de Referência Supabase
-- Base Secundária de Conhecimento Comunitário (100% Anônima)
-- Isolada da base oficial. Nenhum campo de autor, conta, UID, e-mail ou IP.
-- =============================================================================

create table if not exists public.suporte_conhecimento_comunitario (
  id             uuid primary key default gen_random_uuid(),
  texto_refinado text not null check (char_length(btrim(texto_refinado)) >= 12 and char_length(texto_refinado) <= 500),
  topico         text,
  hash_conteudo  text not null unique,
  confirmacoes   int not null default 1 check (confirmacoes >= 1),
  status         text not null default 'pendente' check (status in ('pendente', 'aprovado', 'rejeitado')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists suporte_conhecimento_comunitario_status_conf_idx
  on public.suporte_conhecimento_comunitario (status, confirmacoes desc);

create index if not exists suporte_conhecimento_comunitario_topico_status_idx
  on public.suporte_conhecimento_comunitario (topico, status);

-- Atualiza timestamp automaticamente no update
create or replace function public.suporte_conhecimento_comunitario_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_suporte_conhecimento_comunitario_touch on public.suporte_conhecimento_comunitario;
create trigger trg_suporte_conhecimento_comunitario_touch
  before update on public.suporte_conhecimento_comunitario
  for each row execute function public.suporte_conhecimento_comunitario_touch();

-- =============================================================================
-- Segurança: RLS habilitado
-- - Leitura pública permitida APENAS para registros com status = 'aprovado'.
-- - Inserção/atualização/exclusão restrita exclusivamente ao service_role/backend.
-- =============================================================================

alter table public.suporte_conhecimento_comunitario enable row level security;

revoke all on table public.suporte_conhecimento_comunitario from public, anon, authenticated;
grant select on table public.suporte_conhecimento_comunitario to anon, authenticated;
grant all on table public.suporte_conhecimento_comunitario to service_role;

drop policy if exists "Leitura publica apenas de conhecimento comunitario aprovado" on public.suporte_conhecimento_comunitario;
create policy "Leitura publica apenas de conhecimento comunitario aprovado"
  on public.suporte_conhecimento_comunitario
  for select
  to anon, authenticated
  using (status = 'aprovado');

notify pgrst, 'reload schema';
