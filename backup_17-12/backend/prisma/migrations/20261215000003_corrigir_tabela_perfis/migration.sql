-- Corrige a tabela public.perfis no Supabase:
-- restaura id (uuid PK), coluna identificador (text) e pontuacao (generated stored),
-- além das políticas RLS e chaves estrangeiras dependentes.

alter table public.perfis drop constraint if exists perfis_identificador_formato;
alter table public.perfis drop constraint if exists perfis_identificador_key;
drop index if exists public.perfis_identificador_key;
drop index if exists public.perfis_identificador_uq;
drop index if exists public.perfis_ranking_idx;

do $$
declare
  v_id_tipo text;
  v_tem_identificador boolean;
  v_tem_pk boolean;
  v_pontuacao_gen text;
begin
  select data_type into v_id_tipo
  from information_schema.columns
  where table_schema = 'public' and table_name = 'perfis' and column_name = 'id';

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'perfis' and column_name = 'identificador'
  ) into v_tem_identificador;

  if not v_tem_identificador and v_id_tipo = 'text' then
    alter table public.perfis rename column id to identificador;
    alter table public.perfis add column id uuid primary key default gen_random_uuid();
  elsif not v_tem_identificador then
    alter table public.perfis add column identificador text not null;
  end if;

  select exists (
    select 1 from pg_constraint
    where conrelid = 'public.perfis'::regclass and contype = 'p'
  ) into v_tem_pk;

  if not v_tem_pk then
    alter table public.perfis add primary key (id);
  end if;

  select is_generated into v_pontuacao_gen
  from information_schema.columns
  where table_schema = 'public' and table_name = 'perfis' and column_name = 'pontuacao';

  if v_pontuacao_gen is distinct from 'ALWAYS' then
    alter table public.perfis drop column if exists pontuacao;
    alter table public.perfis add column pontuacao int generated always as (
      least(moedas, vitorias_multiplayer, vitorias_bot_1, vitorias_bot_2,
            vitorias_bot_3, vitorias_bot_4, missoes_concluidas)
    ) stored;
  end if;
end $$;

alter table public.perfis add constraint perfis_identificador_formato
  check (identificador ~ '^[a-z0-9_]{3,20}$');
create unique index if not exists perfis_identificador_uq on public.perfis (lower(identificador));
create index if not exists perfis_ranking_idx on public.perfis (pontuacao desc, criado_em asc);

alter table public.perfis enable row level security;
drop policy if exists perfis_select on public.perfis;
drop policy if exists perfis_insert on public.perfis;
drop policy if exists perfis_update on public.perfis;
create policy perfis_select on public.perfis for select to authenticated using (true);
create policy perfis_insert on public.perfis for insert to authenticated with check (id = auth.uid());
create policy perfis_update on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

grant execute on function public.identificador_disponivel(text) to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.amizades'::regclass and conname = 'amizades_solicitante_fkey'
  ) then
    alter table public.amizades
      add constraint amizades_solicitante_fkey
      foreign key (solicitante) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.amizades'::regclass and conname = 'amizades_destinatario_fkey'
  ) then
    alter table public.amizades
      add constraint amizades_destinatario_fkey
      foreign key (destinatario) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.mensagens'::regclass and conname = 'mensagens_de_fkey'
  ) then
    alter table public.mensagens
      add constraint mensagens_de_fkey
      foreign key (de) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.mensagens'::regclass and conname = 'mensagens_para_fkey'
  ) then
    alter table public.mensagens
      add constraint mensagens_para_fkey
      foreign key (para) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.entregas_ranking'::regclass and conname = 'entregas_ranking_user_id_fkey'
  ) then
    alter table public.entregas_ranking
      add constraint entregas_ranking_user_id_fkey
      foreign key (user_id) references public.perfis(id) on delete cascade;
  end if;
end $$;

notify pgrst, 'reload schema';
