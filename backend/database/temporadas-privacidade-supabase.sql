-- =============================================================================
-- PVP Livre — Histórico Mensal de Patentes (Temporadas YYYY-MM),
-- Configurações de Privacidade (incluindo "Ocultar para amigos dos amigos"),
-- Estatísticas de Arena e RPCs Seguras de Inspeção / Ranking Público.
-- Mantém maestria_patentes 100% isolada de ranking_global / perfis.pontuacao.
-- =============================================================================

-- 1) Campos de temporada ativa em public.maestria_patentes
alter table public.maestria_patentes
  add column if not exists temporada_atual text not null default to_char(now() at time zone 'utc', 'YYYY-MM'),
  add column if not exists pico_patente_temporada text not null default 'recruta',
  add column if not exists pico_subnivel_temporada int not null default 1,
  add column if not exists pontos_temporada_atual int not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'maestria_patentes_temporada_chk') then
    alter table public.maestria_patentes
      add constraint maestria_patentes_temporada_chk check (temporada_atual ~ '^\d{4}-(0[1-9]|1[0-2])$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'maestria_patentes_pico_patente_chk') then
    alter table public.maestria_patentes
      add constraint maestria_patentes_pico_patente_chk check (
        pico_patente_temporada in ('recruta', 'soldado', 'veterano', 'campeao', 'soberano')
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'maestria_patentes_pico_subnivel_chk') then
    alter table public.maestria_patentes
      add constraint maestria_patentes_pico_subnivel_chk check (
        (pico_patente_temporada = 'recruta'  and pico_subnivel_temporada between 1 and 5) or
        (pico_patente_temporada = 'soldado'  and pico_subnivel_temporada between 1 and 4) or
        (pico_patente_temporada = 'veterano' and pico_subnivel_temporada between 1 and 3) or
        (pico_patente_temporada = 'campeao'  and pico_subnivel_temporada between 1 and 2) or
        (pico_patente_temporada = 'soberano' and pico_subnivel_temporada = 1)
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'maestria_patentes_pontos_temp_chk') then
    alter table public.maestria_patentes
      add constraint maestria_patentes_pontos_temp_chk check (pontos_temporada_atual >= 0);
  end if;
end $$;

-- 2) Histórico mensal de temporadas de maestria (isolado do Ranking Global)
create table if not exists public.maestria_patentes_historico_mensal (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.perfis(id) on delete cascade,
  temporada_id             text not null,
  patente_alcancada        text not null,
  subnivel_alcancado       int not null,
  codigo_alcancado         text not null,
  pico_patente             text not null,
  pico_subnivel            int not null,
  pico_codigo              text not null,
  pontos_obtidos_temporada int not null default 0,
  reset_aplicado_subniveis int not null default 5,
  patente_pos_reset        text not null,
  subnivel_pos_reset       int not null,
  codigo_pos_reset         text not null,
  encerrado_em             timestamptz not null default now(),
  criado_em                timestamptz not null default now(),
  constraint maestria_hist_mensal_temp_chk check (temporada_id ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  constraint maestria_hist_mensal_pat_chk check (
    patente_alcancada in ('recruta', 'soldado', 'veterano', 'campeao', 'soberano')
    and pico_patente in ('recruta', 'soldado', 'veterano', 'campeao', 'soberano')
    and patente_pos_reset in ('recruta', 'soldado', 'veterano', 'campeao', 'soberano')
  ),
  constraint maestria_hist_mensal_pts_chk check (pontos_obtidos_temporada >= 0),
  constraint maestria_hist_mensal_reset_chk check (reset_aplicado_subniveis between 0 and 5),
  constraint maestria_hist_mensal_user_temp_uniq unique (user_id, temporada_id)
);

create index if not exists maestria_hist_mensal_user_temp_idx
  on public.maestria_patentes_historico_mensal (user_id, temporada_id desc);

alter table public.maestria_patentes_historico_mensal enable row level security;
revoke all on table public.maestria_patentes_historico_mensal from public, anon, authenticated;
grant select, insert, update on table public.maestria_patentes_historico_mensal to authenticated;
grant all on table public.maestria_patentes_historico_mensal to service_role;

drop policy if exists "Dono le seu historico mensal de patentes" on public.maestria_patentes_historico_mensal;
create policy "Dono le seu historico mensal de patentes"
  on public.maestria_patentes_historico_mensal
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Dono insere seu historico mensal de patentes" on public.maestria_patentes_historico_mensal;
create policy "Dono insere seu historico mensal de patentes"
  on public.maestria_patentes_historico_mensal
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza seu historico mensal de patentes" on public.maestria_patentes_historico_mensal;
create policy "Dono atualiza seu historico mensal de patentes"
  on public.maestria_patentes_historico_mensal
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) Configurações de privacidade por conta
create table if not exists public.privacidade_perfil (
  user_id                    uuid primary key references public.perfis(id) on delete cascade,
  tudo_privado               boolean not null default false,
  mostrar_patente_atual      boolean not null default true,
  mostrar_historico_patentes boolean not null default true,
  mostrar_ranking_global     boolean not null default true,
  mostrar_laminacoins        boolean not null default true,
  mostrar_partidas_totais    boolean not null default true,
  mostrar_partidas_online    boolean not null default true,
  mostrar_bots_detalhado     boolean not null default true,
  mostrar_total_amigos       boolean not null default true,
  mostrar_metricas_extras    boolean not null default true,
  ocultar_amigos_dos_amigos  boolean not null default false,
  criado_em                  timestamptz not null default now(),
  atualizado_em              timestamptz not null default now()
);

alter table public.privacidade_perfil enable row level security;
revoke all on table public.privacidade_perfil from public, anon, authenticated;
grant select, insert, update on table public.privacidade_perfil to authenticated;
grant all on table public.privacidade_perfil to service_role;

drop policy if exists "Dono le sua privacidade" on public.privacidade_perfil;
create policy "Dono le sua privacidade"
  on public.privacidade_perfil
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Dono insere sua privacidade" on public.privacidade_perfil;
create policy "Dono insere sua privacidade"
  on public.privacidade_perfil
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza sua privacidade" on public.privacidade_perfil;
create policy "Dono atualiza sua privacidade"
  on public.privacidade_perfil
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.privacidade_perfil_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_privacidade_perfil_touch on public.privacidade_perfil;
create trigger trg_privacidade_perfil_touch
  before update on public.privacidade_perfil
  for each row execute function public.privacidade_perfil_touch();

-- 4) Estatísticas detalhadas de arena (separado de ranking_global)
create table if not exists public.estatisticas_arena_jogador (
  user_id                  uuid primary key references public.perfis(id) on delete cascade,
  partidas_totais          int not null default 0 check (partidas_totais >= 0),
  vitorias_totais          int not null default 0 check (vitorias_totais >= 0),
  derrotas_totais          int not null default 0 check (derrotas_totais >= 0),
  vitorias_online          int not null default 0 check (vitorias_online >= 0),
  derrotas_online          int not null default 0 check (derrotas_online >= 0),
  bot_facil_vitorias       int not null default 0 check (bot_facil_vitorias >= 0),
  bot_facil_derrotas       int not null default 0 check (bot_facil_derrotas >= 0),
  bot_medio_vitorias       int not null default 0 check (bot_medio_vitorias >= 0),
  bot_medio_derrotas       int not null default 0 check (bot_medio_derrotas >= 0),
  bot_dificil_vitorias     int not null default 0 check (bot_dificil_vitorias >= 0),
  bot_dificil_derrotas     int not null default 0 check (bot_dificil_derrotas >= 0),
  bot_impossivel_vitorias  int not null default 0 check (bot_impossivel_vitorias >= 0),
  bot_impossivel_derrotas  int not null default 0 check (bot_impossivel_derrotas >= 0),
  sequencia_atual_vitorias int not null default 0 check (sequencia_atual_vitorias >= 0),
  sequencia_max_vitorias   int not null default 0 check (sequencia_max_vitorias >= 0),
  dano_total_causado       int not null default 0 check (dano_total_causado >= 0),
  tempo_total_duelo_seg    numeric(12, 2) not null default 0 check (tempo_total_duelo_seg >= 0),
  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

alter table public.estatisticas_arena_jogador enable row level security;
revoke all on table public.estatisticas_arena_jogador from public, anon, authenticated;
grant select, insert, update on table public.estatisticas_arena_jogador to authenticated;
grant all on table public.estatisticas_arena_jogador to service_role;

drop policy if exists "Dono le suas estatisticas de arena" on public.estatisticas_arena_jogador;
create policy "Dono le suas estatisticas de arena"
  on public.estatisticas_arena_jogador
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Dono insere suas estatisticas de arena" on public.estatisticas_arena_jogador;
create policy "Dono insere suas estatisticas de arena"
  on public.estatisticas_arena_jogador
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Dono atualiza suas estatisticas de arena" on public.estatisticas_arena_jogador;
create policy "Dono atualiza suas estatisticas de arena"
  on public.estatisticas_arena_jogador
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.estatisticas_arena_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_estatisticas_arena_touch on public.estatisticas_arena_jogador;
create trigger trg_estatisticas_arena_touch
  before update on public.estatisticas_arena_jogador
  for each row execute function public.estatisticas_arena_touch();

-- 5) RPC Segura: Ranking público respeitando privacidade (mínimo necessário na linha)
create or replace function public.listar_ranking_publico(p_limite int default 50)
returns table (
  id uuid,
  identificador text,
  nome text,
  avatar_url text,
  pontuacao int,
  moedas int,
  vitorias_multiplayer int,
  missoes_concluidas int,
  posicao bigint,
  privado boolean
)
language sql
security definer
set search_path = public
as $$
  select
    p.id,
    p.identificador,
    p.nome,
    p.avatar_url,
    p.pontuacao,
    case
      when p.id = auth.uid() or (not coalesce(pr.tudo_privado, false) and coalesce(pr.mostrar_laminacoins, true))
      then p.moedas
      else null
    end as moedas,
    case
      when p.id = auth.uid() or (not coalesce(pr.tudo_privado, false) and coalesce(pr.mostrar_partidas_online, true))
      then p.vitorias_multiplayer
      else null
    end as vitorias_multiplayer,
    case
      when p.id = auth.uid() or not coalesce(pr.tudo_privado, false)
      then p.missoes_concluidas
      else null
    end as missoes_concluidas,
    row_number() over (order by p.pontuacao desc, p.criado_em asc) as posicao,
    coalesce(pr.tudo_privado, false) as privado
  from public.perfis p
  left join public.privacidade_perfil pr on pr.user_id = p.id
  order by p.pontuacao desc, p.criado_em asc
  limit least(100, greatest(1, coalesce(p_limite, 50)));
$$;

revoke all on function public.listar_ranking_publico(int) from public, anon;
grant execute on function public.listar_ranking_publico(int) to authenticated, service_role;

-- 6) RPC Segura: Inspeção pública de jogador ("Ver detalhes") sem vazar números privados
--    e aplicando regra anti-exposição "Ocultar para amigos dos amigos" no banco.
create or replace function public.obter_detalhes_jogador_publico(
  p_alvo_id uuid,
  p_solicitante_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_solicitante uuid;
  v_eh_proprio boolean := false;
  v_eh_amigo boolean := false;
  v_perfil record;
  v_priv record;
  v_maestria record;
  v_stats record;
  v_posicao int := null;
  v_tudo_privado boolean := false;
  v_total_amigos int := 0;
  v_amigos_visiveis jsonb := '[]'::jsonb;
  v_hist_json jsonb := '[]'::jsonb;
  v_taxa_vitoria numeric(5, 1) := 0;
  v_bloco_patente jsonb;
  v_bloco_hist jsonb;
  v_bloco_ranking jsonb;
  v_bloco_moedas jsonb;
  v_bloco_partidas jsonb;
  v_bloco_online jsonb;
  v_bloco_bots jsonb;
  v_bloco_amigos jsonb;
  v_bloco_extras jsonb;
begin
  if auth.uid() is not null then
    v_solicitante := auth.uid();
  else
    v_solicitante := p_solicitante_id;
  end if;

  if v_solicitante is null then
    raise exception 'Autenticação necessária para inspecionar jogadores.';
  end if;

  select p.id, p.identificador, p.nome, p.avatar_url, p.pontuacao, p.moedas, p.criado_em
    into v_perfil
  from public.perfis p
  where p.id = p_alvo_id;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Jogador não encontrado.');
  end if;

  v_eh_proprio := (v_solicitante = p_alvo_id);

  if not v_eh_proprio then
    select exists(
      select 1 from public.amizades a
      where a.status = 'aceita'
        and ((a.solicitante = v_solicitante and a.destinatario = p_alvo_id)
          or (a.solicitante = p_alvo_id and a.destinatario = v_solicitante))
    ) into v_eh_amigo;
  end if;

  select * into v_priv from public.privacidade_perfil where user_id = p_alvo_id;
  v_tudo_privado := coalesce(v_priv.tudo_privado, false);

  -- Patente atual (maestria_patentes — isolada do ranking_global)
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_patente_atual, true)) then
    select patente_atual, subnivel_atual, pontos_patente, temporada_atual,
           pico_patente_temporada, pico_subnivel_temporada, pontos_temporada_atual
      into v_maestria
    from public.maestria_patentes where user_id = p_alvo_id;

    v_bloco_patente := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'patente_atual', coalesce(v_maestria.patente_atual, 'recruta'),
        'subnivel_atual', coalesce(v_maestria.subnivel_atual, 1),
        'pontos_patente', coalesce(v_maestria.pontos_patente, 0),
        'temporada_atual', coalesce(v_maestria.temporada_atual, to_char(now() at time zone 'utc', 'YYYY-MM')),
        'pico_patente_temporada', coalesce(v_maestria.pico_patente_temporada, coalesce(v_maestria.patente_atual, 'recruta')),
        'pico_subnivel_temporada', coalesce(v_maestria.pico_subnivel_temporada, coalesce(v_maestria.subnivel_atual, 1)),
        'pontos_temporada_atual', coalesce(v_maestria.pontos_temporada_atual, 0)
      )
    );
  else
    v_bloco_patente := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Histórico mensal de patentes
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_historico_patentes, true)) then
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'temporada_id', h.temporada_id,
        'patente_alcancada', h.patente_alcancada,
        'subnivel_alcancado', h.subnivel_alcancado,
        'codigo_alcancado', h.codigo_alcancado,
        'pico_patente', h.pico_patente,
        'pico_subnivel', h.pico_subnivel,
        'pico_codigo', h.pico_codigo,
        'pontos_obtidos_temporada', h.pontos_obtidos_temporada,
        'reset_aplicado_subniveis', h.reset_aplicado_subniveis,
        'patente_pos_reset', h.patente_pos_reset,
        'subnivel_pos_reset', h.subnivel_pos_reset,
        'codigo_pos_reset', h.codigo_pos_reset
      ) order by h.temporada_id desc
    ), '[]'::jsonb)
      into v_hist_json
    from public.maestria_patentes_historico_mensal h
    where h.user_id = p_alvo_id;

    v_bloco_hist := jsonb_build_object('visivel', true, 'privado', false, 'dados', v_hist_json);
  else
    v_bloco_hist := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Posição / pontos no Ranking Global
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_ranking_global, true)) then
    select pos::int into v_posicao
    from (
      select id, row_number() over (order by pontuacao desc, criado_em asc) as pos
      from public.perfis
    ) r where r.id = p_alvo_id;

    v_bloco_ranking := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object('posicao', v_posicao, 'pontuacao', v_perfil.pontuacao)
    );
  else
    v_bloco_ranking := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Saldo de LâminaCoins
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_laminacoins, true)) then
    v_bloco_moedas := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object('moedas', v_perfil.moedas)
    );
  else
    v_bloco_moedas := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  select * into v_stats from public.estatisticas_arena_jogador where user_id = p_alvo_id;

  -- Partidas totais, vitórias e derrotas
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_partidas_totais, true)) then
    v_bloco_partidas := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'partidas_totais', coalesce(v_stats.partidas_totais, 0),
        'vitorias_totais', coalesce(v_stats.vitorias_totais, 0),
        'derrotas_totais', coalesce(v_stats.derrotas_totais, 0)
      )
    );
  else
    v_bloco_partidas := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Partidas online
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_partidas_online, true)) then
    v_bloco_online := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'vitorias_online', coalesce(v_stats.vitorias_online, 0),
        'derrotas_online', coalesce(v_stats.derrotas_online, 0)
      )
    );
  else
    v_bloco_online := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Bots detalhado (Fácil, Médio, Difícil, Impossível)
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_bots_detalhado, true)) then
    v_bloco_bots := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'facil', jsonb_build_object('vitorias', coalesce(v_stats.bot_facil_vitorias, 0), 'derrotas', coalesce(v_stats.bot_facil_derrotas, 0)),
        'medio', jsonb_build_object('vitorias', coalesce(v_stats.bot_medio_vitorias, 0), 'derrotas', coalesce(v_stats.bot_medio_derrotas, 0)),
        'dificil', jsonb_build_object('vitorias', coalesce(v_stats.bot_dificil_vitorias, 0), 'derrotas', coalesce(v_stats.bot_dificil_derrotas, 0)),
        'impossivel', jsonb_build_object('vitorias', coalesce(v_stats.bot_impossivel_vitorias, 0), 'derrotas', coalesce(v_stats.bot_impossivel_derrotas, 0))
      )
    );
  else
    v_bloco_bots := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Métricas extras úteis de arena
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_metricas_extras, true)) then
    if coalesce(v_stats.partidas_totais, 0) > 0 then
      v_taxa_vitoria := round((coalesce(v_stats.vitorias_totais, 0)::numeric * 100.0) / v_stats.partidas_totais::numeric, 1);
    end if;
    v_bloco_extras := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'sequencia_max_vitorias', coalesce(v_stats.sequencia_max_vitorias, 0),
        'dano_total_causado', coalesce(v_stats.dano_total_causado, 0),
        'tempo_total_duelo_seg', coalesce(v_stats.tempo_total_duelo_seg, 0),
        'taxa_vitoria_pct', v_taxa_vitoria
      )
    );
  else
    v_bloco_extras := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  -- Amigos + REGRA ANTI-EXPOSIÇÃO "Ocultar para amigos dos amigos"
  if v_eh_proprio or (not v_tudo_privado and coalesce(v_priv.mostrar_total_amigos, true)) then
    with amigos_alvo as (
      select case when a.solicitante = p_alvo_id then a.destinatario else a.solicitante end as amigo_id
      from public.amizades a
      where a.status = 'aceita'
        and (a.solicitante = p_alvo_id or a.destinatario = p_alvo_id)
    )
    select count(*)::int into v_total_amigos from amigos_alvo;

    with amigos_alvo as (
      select case when a.solicitante = p_alvo_id then a.destinatario else a.solicitante end as amigo_id
      from public.amizades a
      where a.status = 'aceita'
        and (a.solicitante = p_alvo_id or a.destinatario = p_alvo_id)
    )
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'id', ap.id,
        'nome', ap.nome,
        'identificador', ap.identificador,
        'avatar_url', ap.avatar_url
      ) order by ap.nome asc
    ), '[]'::jsonb)
      into v_amigos_visiveis
    from amigos_alvo aa
    join public.perfis ap on ap.id = aa.amigo_id
    left join public.privacidade_perfil fp on fp.user_id = aa.amigo_id
    where v_eh_proprio
       or aa.amigo_id = v_solicitante
       or not coalesce(fp.ocultar_amigos_dos_amigos, false);

    v_bloco_amigos := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object(
        'total_amigos', v_total_amigos,
        'amigos_visiveis', v_amigos_visiveis
      )
    );
  else
    v_bloco_amigos := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

  return jsonb_build_object(
    'ok', true,
    'jogador', jsonb_build_object(
      'id', v_perfil.id,
      'nome', v_perfil.nome,
      'identificador', v_perfil.identificador,
      'avatar_url', v_perfil.avatar_url,
      'eh_proprio', v_eh_proprio,
      'eh_amigo', v_eh_amigo
    ),
    'tudo_privado', v_tudo_privado,
    'blocos', jsonb_build_object(
      'patente_atual', v_bloco_patente,
      'historico_patentes', v_bloco_hist,
      'ranking_global', v_bloco_ranking,
      'laminacoins', v_bloco_moedas,
      'partidas_totais', v_bloco_partidas,
      'partidas_online', v_bloco_online,
      'bots_detalhado', v_bloco_bots,
      'amigos', v_bloco_amigos,
      'metricas_extras', v_bloco_extras
    )
  );
end;
$$;

revoke all on function public.obter_detalhes_jogador_publico(uuid, uuid) from public, anon;
grant execute on function public.obter_detalhes_jogador_publico(uuid, uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
