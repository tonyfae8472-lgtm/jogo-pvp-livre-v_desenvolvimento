-- =============================================================================
-- PvP Livre — Base de Conhecimento do Suporte 24h no Supabase
-- Migrada exclusivamente de frontend/chat/data (sem o motor/engine local)
-- =============================================================================

-- 1. Tópicos estruturados da base (BASE em chat/data/base-conhecimento.js)
create table if not exists public.chat_base_conhecimento (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  titulo        text not null,
  categoria     text not null default 'geral',
  resumos       jsonb not null default '[]'::jsonb,
  detalhados    jsonb not null default '[]'::jsonb,
  ordem         int not null default 0,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists chat_base_conhecimento_ativo_ordem_idx
  on public.chat_base_conhecimento (ativo, ordem);

-- 2. Respostas variáveis / templates dinâmicos (RESPOSTAS_VARIAVEIS)
create table if not exists public.chat_respostas_variaveis (
  id            uuid primary key default gen_random_uuid(),
  chave         text not null unique,
  variacoes     jsonb not null default '[]'::jsonb,
  ordem         int not null default 0,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists chat_respostas_variaveis_ativo_ordem_idx
  on public.chat_respostas_variaveis (ativo, ordem);

-- 3. Tópicos ainda não definidos na documentação (INDEFINIDOS)
create table if not exists public.chat_topicos_indefinidos (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  titulo        text not null,
  respostas     jsonb not null default '[]'::jsonb,
  ordem         int not null default 0,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists chat_topicos_indefinidos_ativo_ordem_idx
  on public.chat_topicos_indefinidos (ativo, ordem);

-- 4. Dataset de treino por intenção (DATASET_TREINO em chat/data/dataset-treino.js)
create table if not exists public.chat_dataset_treino (
  id            uuid primary key default gen_random_uuid(),
  intent        text not null unique,
  textos        jsonb not null default '[]'::jsonb,
  ordem         int not null default 0,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists chat_dataset_treino_ativo_ordem_idx
  on public.chat_dataset_treino (ativo, ordem);

-- =============================================================================
-- Segurança: RLS habilitado + leitura pública + bloqueio total de escrita
-- =============================================================================

alter table public.chat_base_conhecimento enable row level security;
alter table public.chat_respostas_variaveis enable row level security;
alter table public.chat_topicos_indefinidos enable row level security;
alter table public.chat_dataset_treino enable row level security;

revoke insert, update, delete, truncate on table public.chat_base_conhecimento from anon, authenticated;
revoke insert, update, delete, truncate on table public.chat_respostas_variaveis from anon, authenticated;
revoke insert, update, delete, truncate on table public.chat_topicos_indefinidos from anon, authenticated;
revoke insert, update, delete, truncate on table public.chat_dataset_treino from anon, authenticated;

grant select on table public.chat_base_conhecimento to anon, authenticated;
grant select on table public.chat_respostas_variaveis to anon, authenticated;
grant select on table public.chat_topicos_indefinidos to anon, authenticated;
grant select on table public.chat_dataset_treino to anon, authenticated;

drop policy if exists "Leitura publica de chat_base_conhecimento" on public.chat_base_conhecimento;
create policy "Leitura publica de chat_base_conhecimento"
  on public.chat_base_conhecimento
  for select
  to anon, authenticated
  using (ativo = true);

drop policy if exists "Leitura publica de chat_respostas_variaveis" on public.chat_respostas_variaveis;
create policy "Leitura publica de chat_respostas_variaveis"
  on public.chat_respostas_variaveis
  for select
  to anon, authenticated
  using (ativo = true);

drop policy if exists "Leitura publica de chat_topicos_indefinidos" on public.chat_topicos_indefinidos;
create policy "Leitura publica de chat_topicos_indefinidos"
  on public.chat_topicos_indefinidos
  for select
  to anon, authenticated
  using (ativo = true);

drop policy if exists "Leitura publica de chat_dataset_treino" on public.chat_dataset_treino;
create policy "Leitura publica de chat_dataset_treino"
  on public.chat_dataset_treino
  for select
  to anon, authenticated
  using (ativo = true);

notify pgrst, 'reload schema';
