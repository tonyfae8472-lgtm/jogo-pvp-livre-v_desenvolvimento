-- Migration inicial idempotente alinhada ao esquema base do Supabase (PvP Livre)
create extension if not exists pgcrypto;

create table if not exists public.perfis (
  id                   uuid primary key default gen_random_uuid(),
  firebase_uid         text unique,
  identificador        text not null,
  nome                 text not null,
  avatar_url           text,
  idade                int check (idade is null or (idade between 5 and 120)),
  menor_16             boolean not null default false,
  moedas               int not null default 0 check (moedas >= 0),
  vitorias_multiplayer int not null default 0 check (vitorias_multiplayer >= 0),
  vitorias_bot_1       int not null default 0 check (vitorias_bot_1 >= 0),
  vitorias_bot_2       int not null default 0 check (vitorias_bot_2 >= 0),
  vitorias_bot_3       int not null default 0 check (vitorias_bot_3 >= 0),
  vitorias_bot_4       int not null default 0 check (vitorias_bot_4 >= 0),
  missoes_concluidas   int not null default 0 check (missoes_concluidas >= 0),
  itens                jsonb not null default '{"armas":["espada_ferro"],"escudos":["escudo_madeira"],"skins":[]}'::jsonb,
  equipados            jsonb not null default '{"arma":"espada_ferro","escudo":"escudo_madeira"}'::jsonb,
  missoes              jsonb not null default '{}'::jsonb,
  configuracoes        jsonb not null default '{}'::jsonb,
  pontuacao            int generated always as (
    least(moedas, vitorias_multiplayer, vitorias_bot_1, vitorias_bot_2,
          vitorias_bot_3, vitorias_bot_4, missoes_concluidas)
  ) stored,
  criado_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);

create unique index if not exists perfis_identificador_uq on public.perfis (lower(identificador));
create index if not exists perfis_ranking_idx on public.perfis (pontuacao desc, criado_em asc);

create table if not exists public.amizades (
  id           uuid primary key default gen_random_uuid(),
  solicitante  uuid not null references public.perfis(id) on delete cascade,
  destinatario uuid not null references public.perfis(id) on delete cascade,
  status       text not null default 'pendente' check (status in ('pendente','aceita')),
  criado_em    timestamptz not null default now(),
  check (solicitante <> destinatario)
);

create index if not exists amizades_dest_idx on public.amizades (destinatario);

create table if not exists public.mensagens (
  id        bigint generated always as identity primary key,
  de        uuid not null references public.perfis(id) on delete cascade,
  para      uuid not null references public.perfis(id) on delete cascade,
  tipo      text not null default 'texto' check (tipo in ('texto','convite')),
  conteudo  text not null,
  criada_em timestamptz not null default now(),
  check (de <> para)
);

create index if not exists mensagens_conversa_idx on public.mensagens (de, para, criada_em desc);
create index if not exists mensagens_para_idx on public.mensagens (para, criada_em desc);

create table if not exists public.punicoes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid references auth.users(id) on delete cascade,
  ip        text,
  device_id text,
  tipo      text not null check (tipo in ('banido','suspenso','expulso')),
  motivo    text not null default 'Violação das regras do jogo.',
  expira_em timestamptz,
  ativa     boolean not null default true,
  criada_em timestamptz not null default now(),
  check (user_id is not null or ip is not null or device_id is not null),
  check (tipo <> 'suspenso' or expira_em is not null)
);

create index if not exists punicoes_user_idx on public.punicoes (user_id);
create index if not exists punicoes_ip_idx on public.punicoes (ip);
create index if not exists punicoes_device_idx on public.punicoes (device_id);

create table if not exists public.dispositivos (
  user_id   uuid not null references auth.users(id) on delete cascade,
  ip        text,
  device_id text not null,
  visto_em  timestamptz not null default now(),
  primary key (user_id, device_id)
);

create table if not exists public.recompensas_ranking (
  posicao int primary key check (posicao between 1 and 3),
  moedas  int not null check (moedas >= 0)
);

create table if not exists public.entregas_ranking (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.perfis(id) on delete cascade,
  posicao     int not null,
  moedas      int not null,
  pontuacao   int not null,
  entregue_em timestamptz not null default now()
);
