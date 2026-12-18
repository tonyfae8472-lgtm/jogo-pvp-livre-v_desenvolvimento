-- =============================================================================
-- PVP Livre — Sistema de Relíquias Especiais, Slots Expansíveis (1..5)
-- e Configurações Completas de Controles (Primário + Secundário) no Supabase
-- =============================================================================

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

-- Atualiza timestamp automaticamente no update
create or replace function public.jogador_reliquias_controles_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_jogador_reliquias_controles_touch on public.jogador_reliquias_controles;
create trigger trg_jogador_reliquias_controles_touch
  before update on public.jogador_reliquias_controles
  for each row execute function public.jogador_reliquias_controles_touch();

notify pgrst, 'reload schema';
