-- =====================================================================
-- PvP Livre — Esquema Supabase (cole inteiro no SQL Editor e execute)
-- É idempotente: pode ser executado mais de uma vez.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PERFIS (progresso 100% em nuvem)
-- ---------------------------------------------------------------------
create table if not exists public.perfis (
  id                   uuid primary key default gen_random_uuid(),
  firebase_uid         text unique,
  identificador        text not null,
  nome                 text not null,
  avatar_url           text,
  idade                int  check (idade is null or (idade between 5 and 120)),
  menor_16             boolean not null default false,
  operador             boolean not null default false,

  moedas               int not null default 0 check (moedas >= 0),
  vitorias_multiplayer int not null default 0 check (vitorias_multiplayer >= 0),
  vitorias_bot_1       int not null default 0 check (vitorias_bot_1 >= 0),
  vitorias_bot_2       int not null default 0 check (vitorias_bot_2 >= 0),
  vitorias_bot_3       int not null default 0 check (vitorias_bot_3 >= 0),
  vitorias_bot_4       int not null default 0 check (vitorias_bot_4 >= 0),
  missoes_concluidas   int not null default 0 check (missoes_concluidas >= 0),

  itens                jsonb not null default '{"armas":["espada_ferro"],"escudos":["escudo_madeira"],"skins":[]}'::jsonb,
  equipados            jsonb not null default '{"arma":"espada_ferro","escudo":"escudo_madeira"}'::jsonb,
  missoes              jsonb not null default '{}'::jsonb,   -- progresso das missões em andamento
  configuracoes        jsonb not null default '{}'::jsonb,   -- teclas, áudio, C.video.* etc.

  -- Pontuação justa: só sobe quando TODOS os requisitos sobem.
  pontuacao int generated always as (
    least(moedas, vitorias_multiplayer, vitorias_bot_1, vitorias_bot_2,
          vitorias_bot_3, vitorias_bot_4, missoes_concluidas)
  ) stored,

  criado_em            timestamptz not null default now(),
  atualizado_em        timestamptz not null default now()
);

-- @identificador: 3–20 chars, minúsculas/números/underscore, único (sem diferenciar caixa)
alter table public.perfis drop constraint if exists perfis_identificador_formato;
alter table public.perfis add constraint perfis_identificador_formato
  check (identificador ~ '^[a-z0-9_]{3,20}$');
create unique index if not exists perfis_identificador_uq on public.perfis (lower(identificador));
create index if not exists perfis_ranking_idx on public.perfis (pontuacao desc, criado_em asc);

-- Trava de idade + controle parental aplicado NO BANCO (não só na interface)
create or replace function public.perfis_protege()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();

  -- Somente SQL Editor / service role (auth.uid() nulo) pode conceder ou alterar operador
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.operador := false;
  elsif tg_op = 'UPDATE' and auth.uid() is not null then
    new.operador := old.operador;
  end if;

  -- Idade só pode ser definida uma vez (admin via SQL Editor, com auth.uid() nulo, pode alterar)
  if tg_op = 'UPDATE' and auth.uid() is not null and old.idade is not null then
    new.idade    := old.idade;
    new.menor_16 := old.menor_16;
  elsif new.idade is not null then
    new.menor_16 := (new.idade < 16);
  end if;

  -- Menor de 16: sangue e partes do corpo (gore) sempre desativados
  if new.menor_16 then
    new.configuracoes := coalesce(new.configuracoes, '{}'::jsonb) ||
      jsonb_build_object('video',
        coalesce(new.configuracoes->'video', '{}'::jsonb) || '{"sangue":false,"gore":false}'::jsonb);
  end if;
  return new;
end $$;

drop trigger if exists trg_perfis_protege on public.perfis;
create trigger trg_perfis_protege
  before insert or update on public.perfis
  for each row execute function public.perfis_protege();

alter table public.perfis enable row level security;
drop policy if exists perfis_select on public.perfis;
drop policy if exists perfis_insert on public.perfis;
drop policy if exists perfis_update on public.perfis;
create policy perfis_select on public.perfis for select to authenticated using (true);
create policy perfis_insert on public.perfis for insert to authenticated with check (id = auth.uid());
create policy perfis_update on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- ATENÇÃO (modo teste): o cliente pode editar moedas/vitórias do próprio perfil.
-- Para produção, mova a gravação desses campos para funções RPC security definer.

-- Checagem pública de disponibilidade de @identificador (usada antes de criar a conta)
create or replace function public.identificador_disponivel(p_identificador text)
returns boolean language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.perfis where lower(identificador) = lower(p_identificador));
$$;
grant execute on function public.identificador_disponivel(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. AMIZADES
-- ---------------------------------------------------------------------
create table if not exists public.amizades (
  id            uuid primary key default gen_random_uuid(),
  solicitante   uuid not null references public.perfis(id) on delete cascade,
  destinatario  uuid not null references public.perfis(id) on delete cascade,
  status        text not null default 'pendente' check (status in ('pendente','aceita')),
  criado_em     timestamptz not null default now(),
  check (solicitante <> destinatario)
);
create unique index if not exists amizades_par_uq on public.amizades (
  (case when solicitante < destinatario then solicitante else destinatario end),
  (case when solicitante < destinatario then destinatario else solicitante end)
);
create index if not exists amizades_dest_idx on public.amizades (destinatario);

alter table public.amizades enable row level security;
drop policy if exists amz_select on public.amizades;
drop policy if exists amz_insert on public.amizades;
drop policy if exists amz_update on public.amizades;
drop policy if exists amz_delete on public.amizades;
create policy amz_select on public.amizades for select to authenticated
  using (auth.uid() in (solicitante, destinatario));
create policy amz_insert on public.amizades for insert to authenticated
  with check (solicitante = auth.uid() and status = 'pendente');
create policy amz_update on public.amizades for update to authenticated
  using (destinatario = auth.uid()) with check (destinatario = auth.uid());
create policy amz_delete on public.amizades for delete to authenticated
  using (auth.uid() in (solicitante, destinatario));

create or replace function public.sao_amigos(a uuid, b uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.amizades
    where status = 'aceita'
      and ((solicitante = a and destinatario = b) or (solicitante = b and destinatario = a))
  );
$$;

-- ---------------------------------------------------------------------
-- 3. MENSAGENS (somente texto simples e convite de partida)
-- ---------------------------------------------------------------------
create table if not exists public.mensagens (
  id         bigint generated always as identity primary key,
  de         uuid not null references public.perfis(id) on delete cascade,
  para       uuid not null references public.perfis(id) on delete cascade,
  tipo       text not null default 'texto' check (tipo in ('texto','convite')),
  conteudo   text not null,
  criada_em  timestamptz not null default now(),
  check (de <> para),
  check (
    (tipo = 'texto'
      and char_length(conteudo) between 1 and 300
      and conteudo !~* '(https?:|ftp:|www\.|data:|[a-z0-9-]+\.(com|net|org|br|io|gg|ly|me|xyz|app|dev|co|info|ru|tk)(/|\s|$))')
    or
    (tipo = 'convite' and char_length(conteudo) <= 60)
  )
);
create index if not exists mensagens_conversa_idx on public.mensagens (de, para, criada_em desc);
create index if not exists mensagens_para_idx on public.mensagens (para, criada_em desc);

alter table public.mensagens enable row level security;
drop policy if exists msg_select on public.mensagens;
drop policy if exists msg_insert on public.mensagens;
create policy msg_select on public.mensagens for select to authenticated
  using (auth.uid() in (de, para));
create policy msg_insert on public.mensagens for insert to authenticated
  with check (de = auth.uid() and public.sao_amigos(de, para));

-- Realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mensagens') then
    alter publication supabase_realtime add table public.mensagens;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'amizades') then
    alter publication supabase_realtime add table public.amizades;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 4. PUNIÇÕES
-- ---------------------------------------------------------------------
create table if not exists public.punicoes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  ip         text,
  device_id  text,
  tipo       text not null check (tipo in ('banido','suspenso','expulso')),
  motivo     text not null default 'Violação das regras do jogo.',
  expira_em  timestamptz,                 -- NULL = permanente (suspenso exige data)
  ativa      boolean not null default true,
  criada_em  timestamptz not null default now(),
  check (user_id is not null or ip is not null or device_id is not null),
  check (tipo <> 'suspenso' or expira_em is not null)
);
create index if not exists punicoes_user_idx   on public.punicoes (user_id);
create index if not exists punicoes_ip_idx     on public.punicoes (ip);
create index if not exists punicoes_device_idx on public.punicoes (device_id);

alter table public.punicoes enable row level security;
drop policy if exists pun_select_propria on public.punicoes;
create policy pun_select_propria on public.punicoes for select to authenticated
  using (user_id = auth.uid());
-- Inserir/editar/remover punições: apenas pelo painel/SQL Editor (service role).

-- Consulta segura (funciona sem login, pois o bloqueio ocorre antes do login)
create or replace function public.verificar_punicao(p_ip text, p_device text)
returns table (tipo text, motivo text, expira_em timestamptz)
language sql security definer set search_path = public stable as $$
  select p.tipo, p.motivo, p.expira_em
  from public.punicoes p
  where p.ativa
    and (p.expira_em is null or p.expira_em > now())
    and (
      (auth.uid() is not null and p.user_id = auth.uid())
      or (p_ip is not null and p_ip <> '' and p.ip = p_ip)
      or (p_device is not null and p_device <> '' and p.device_id = p_device)
    )
  order by (p.expira_em is null) desc, p.expira_em desc
  limit 1;
$$;
grant execute on function public.verificar_punicao(text, text) to anon, authenticated;

-- Vincula conta ↔ IP/dispositivo (permite ao admin banir por IP/dispositivo conhecido)
create table if not exists public.dispositivos (
  user_id    uuid not null references auth.users(id) on delete cascade,
  ip         text,
  device_id  text not null,
  visto_em   timestamptz not null default now(),
  primary key (user_id, device_id)
);
alter table public.dispositivos enable row level security;
drop policy if exists disp_all on public.dispositivos;
create policy disp_all on public.dispositivos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. RECOMPENSAS DO RANKING (Top 1/2/3) — estrutura pronta
-- ---------------------------------------------------------------------
create table if not exists public.recompensas_ranking (
  posicao   int primary key check (posicao between 1 and 3),
  moedas    int not null check (moedas >= 0)
);
insert into public.recompensas_ranking (posicao, moedas) values (1, 500), (2, 300), (3, 150)
on conflict (posicao) do nothing;

create table if not exists public.entregas_ranking (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.perfis(id) on delete cascade,
  posicao     int not null,
  moedas      int not null,
  pontuacao   int not null,
  entregue_em timestamptz not null default now()
);
alter table public.recompensas_ranking enable row level security;
alter table public.entregas_ranking enable row level security;
drop policy if exists rec_select on public.recompensas_ranking;
drop policy if exists ent_select on public.entregas_ranking;
create policy rec_select on public.recompensas_ranking for select to authenticated using (true);
create policy ent_select on public.entregas_ranking for select to authenticated using (user_id = auth.uid());

-- Entrega as moedas ao Top 3 atual. Execute manualmente (ex.: toda semana):
--   select public.entregar_recompensas_ranking();
create or replace function public.entregar_recompensas_ranking()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select p.id, p.pontuacao, row_number() over (order by p.pontuacao desc, p.criado_em asc) as pos
    from public.perfis p
    where p.pontuacao > 0
    order by p.pontuacao desc, p.criado_em asc
    limit 3
  loop
    insert into public.entregas_ranking (user_id, posicao, moedas, pontuacao)
      select r.id, r.pos, rr.moedas, r.pontuacao from public.recompensas_ranking rr where rr.posicao = r.pos;
    update public.perfis set moedas = moedas + (select moedas from public.recompensas_ranking where posicao = r.pos)
      where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.entregar_recompensas_ranking() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. STORAGE — bucket de avatares (público p/ leitura, escrita só na própria pasta)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152,
      allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists avatares_leitura on storage.objects;
drop policy if exists avatares_insert  on storage.objects;
drop policy if exists avatares_update  on storage.objects;
drop policy if exists avatares_delete  on storage.objects;
create policy avatares_leitura on storage.objects for select
  using (bucket_id = 'avatares');
create policy avatares_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatares_update on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatares_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 7. CATÁLOGO DE ARMAS E ESCUDOS (catalogo_itens)
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 8. USUÁRIOS DA API (usuarios)
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 9. PACOTE EXCLUSIVO DE OPERADOR (pacotes_operador)
-- ---------------------------------------------------------------------
create table if not exists public.pacotes_operador (
  id              text primary key,
  nome            text not null,
  html_personagem text not null,
  html_espada     text not null,
  html_escudo     text not null,
  css             text not null,
  js              text not null,
  selo_token      text not null,
  ativo           boolean not null default true,
  atualizado_em   timestamptz not null default now()
);

alter table public.pacotes_operador enable row level security;
drop policy if exists pacotes_operador_select on public.pacotes_operador;
create policy pacotes_operador_select on public.pacotes_operador
  for select to authenticated
  using (
    ativo = true
    and exists (
      select 1 from public.perfis p
      where p.id = auth.uid() and p.operador = true
    )
  );

-- ---------------------------------------------------------------------
-- 10. SUPORTE IA 24H — COTAS ANTI-BURLA (Básico: 1.000/dia e 10.000/semana; Completo: 10.000/dia e 100.000/semana)
-- ---------------------------------------------------------------------
create table if not exists public.suporte_ia_cotas (
  id              uuid primary key default gen_random_uuid(),
  chave_jogador   text not null unique,
  user_id         uuid references public.perfis(id) on delete set null,
  firebase_uid    text,
  device_id       text,
  ip_hash         text,
  tokens_dia      int not null default 0 check (tokens_dia >= 0),
  tokens_semana   int not null default 0 check (tokens_semana >= 0),
  dia_referencia  date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  semana_inicio   date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  total_consumido bigint not null default 0 check (total_consumido >= 0),
  total_mensagens int not null default 0 check (total_mensagens >= 0),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index if not exists suporte_ia_cotas_firebase_idx on public.suporte_ia_cotas (firebase_uid);
create index if not exists suporte_ia_cotas_user_idx on public.suporte_ia_cotas (user_id);
create index if not exists suporte_ia_cotas_device_idx on public.suporte_ia_cotas (device_id);
create index if not exists suporte_ia_cotas_ip_idx on public.suporte_ia_cotas (ip_hash);

create table if not exists public.suporte_ia_logs (
  id                 bigserial primary key,
  cota_id            uuid not null references public.suporte_ia_cotas(id) on delete cascade,
  chave_jogador      text not null,
  tokens_gastos      int not null check (tokens_gastos > 0),
  tokens_dia_apos    int not null,
  tokens_semana_apos int not null,
  criado_em          timestamptz not null default now()
);
create index if not exists suporte_ia_logs_cota_idx on public.suporte_ia_logs (cota_id, criado_em desc);

alter table public.suporte_ia_cotas enable row level security;
alter table public.suporte_ia_logs enable row level security;

-- ---------------------------------------------------------------------
-- 11. CONFIGURAÇÕES CENTRAIS DA APLICAÇÃO (configuracoes_app)
-- ---------------------------------------------------------------------
create table if not exists public.configuracoes_app (
  chave         text primary key,
  valor         jsonb not null,
  publica       boolean not null default false,
  atualizado_em timestamptz not null default now()
);

alter table public.configuracoes_app enable row level security;
revoke insert, update, delete, truncate on table public.configuracoes_app from anon, authenticated;
grant select on table public.configuracoes_app to anon, authenticated;
drop policy if exists "Leitura publica de configuracoes_app" on public.configuracoes_app;
create policy "Leitura publica de configuracoes_app"
  on public.configuracoes_app
  for select
  to anon, authenticated
  using (publica = true);

-- ---------------------------------------------------------------------
-- 12. RELÍQUIAS ESPECIAIS E CONTROLES (jogador_reliquias_controles)
-- ---------------------------------------------------------------------
create table if not exists public.jogador_reliquias_controles (
  user_id             uuid primary key references public.perfis(id) on delete cascade,
  relic_slots         int not null default 1 check (relic_slots between 1 and 5),
  reliquias_compradas jsonb not null default '[]'::jsonb,
  reliquias_equipadas jsonb not null default '[null,null,null,null,null]'::jsonb,
  controles           jsonb not null default '{}'::jsonb,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  constraint jogador_reliquias_compradas_chk check (jsonb_typeof(reliquias_compradas) = 'array'),
  constraint jogador_reliquias_equipadas_chk check (
    jsonb_typeof(reliquias_equipadas) = 'array'
    and jsonb_array_length(reliquias_equipadas) = 5
  ),
  constraint jogador_controles_obj_chk check (jsonb_typeof(controles) = 'object')
);

alter table public.jogador_reliquias_controles enable row level security;
revoke all on table public.jogador_reliquias_controles from public, anon, authenticated;
grant select, insert, update on table public.jogador_reliquias_controles to authenticated;
grant all on table public.jogador_reliquias_controles to service_role;

drop policy if exists "Dono le suas reliquias e controles" on public.jogador_reliquias_controles;
create policy "Dono le suas reliquias e controles"
  on public.jogador_reliquias_controles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Dono insere suas reliquias e controles" on public.jogador_reliquias_controles;
create policy "Dono insere suas reliquias e controles"
  on public.jogador_reliquias_controles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza suas reliquias e controles" on public.jogador_reliquias_controles;
create policy "Dono atualiza suas reliquias e controles"
  on public.jogador_reliquias_controles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- EXEMPLOS DE PUNIÇÃO (execute à parte quando precisar):
--   insert into punicoes (user_id, tipo, motivo) values ('UUID', 'banido', 'Uso de trapaça');
--   insert into punicoes (ip, tipo, motivo, expira_em) values ('200.1.2.3','suspenso','Ofensas', now() + interval '3 days');
--   insert into punicoes (device_id, tipo, motivo) values ('dev_xxx','expulso','Comportamento abusivo');
--   update punicoes set ativa = false where id = 'UUID';   -- remove a punição
-- ---------------------------------------------------------------------
