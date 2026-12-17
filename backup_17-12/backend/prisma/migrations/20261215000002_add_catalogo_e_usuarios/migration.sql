-- Migration para substituir os JSONs locais (catalogo.json e usuarios.json) no Supabase
create table if not exists public.catalogo_itens (
  id           text primary key,
  categoria    text not null check (categoria in ('armas', 'escudos')),
  nome         text not null,
  descricao    text not null,
  dano         int,
  alcance      int,
  dano_ataque  int,
  reducao_dano double precision,
  preco        int not null default 0 check (preco >= 0),
  raridade     text not null default 'comum',
  inicial      boolean not null default false,
  criado_em    timestamptz not null default now()
);

create index if not exists catalogo_itens_categoria_idx on public.catalogo_itens (categoria);

alter table public.catalogo_itens enable row level security;
drop policy if exists catalogo_leitura on public.catalogo_itens;
create policy catalogo_leitura on public.catalogo_itens
  for select to anon, authenticated
  using (true);

create table if not exists public.usuarios (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null unique,
  email         text unique,
  senha_hash    text,
  skin          text not null default 'guerreiro',
  moedas        int not null default 0 check (moedas >= 0),
  inventario    jsonb not null default '{"armas":["espada_ferro"],"escudos":["escudo_madeira"],"equipado":{"arma":"espada_ferro","escudo":"escudo_madeira"}}'::jsonb,
  estatisticas  jsonb not null default '{"partidas":0,"vitorias":0,"derrotas":0}'::jsonb,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.usuarios enable row level security;
