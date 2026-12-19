-- =============================================================================
-- PVP Livre — Emotes Automáticos Pós-Luta no Ranking Público
-- Atualiza `public.obter_detalhes_jogador_publico` para incluir `emote_equipado`
-- validado contra whitelist ('guerreiro', 'mago', 'cyber') e respeitando
-- `privacidade_perfil.tudo_privado`.
-- =============================================================================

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
  v_emote_id text := 'guerreiro';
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
  v_bloco_emote jsonb;
begin
  if auth.uid() is not null then
    v_solicitante := auth.uid();
  else
    v_solicitante := p_solicitante_id;
  end if;

  if v_solicitante is null then
    raise exception 'Autenticação necessária para inspecionar jogadores.';
  end if;

  select p.id, p.identificador, p.nome, p.avatar_url, p.pontuacao, p.moedas, p.equipados, p.criado_em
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

  -- Emote de vitória equipado (whitelist estrita; 100% cosmético)
  if v_eh_proprio or not v_tudo_privado then
    v_emote_id := lower(trim(coalesce(v_perfil.equipados->>'emote', 'guerreiro')));
    if v_emote_id not in ('guerreiro', 'mago', 'cyber') then
      v_emote_id := 'guerreiro';
    end if;
    v_bloco_emote := jsonb_build_object(
      'visivel', true, 'privado', false,
      'dados', jsonb_build_object('emote_id', v_emote_id)
    );
  else
    v_bloco_emote := jsonb_build_object('visivel', false, 'privado', true, 'dados', null);
  end if;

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
      'metricas_extras', v_bloco_extras,
      'emote_equipado', v_bloco_emote
    )
  );
end;
$$;

revoke all on function public.obter_detalhes_jogador_publico(uuid, uuid) from public, anon;
grant execute on function public.obter_detalhes_jogador_publico(uuid, uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
