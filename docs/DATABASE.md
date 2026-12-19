# DATABASE — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [Arquitetura](ARCHITECTURE.md) · [PRD](PRD.md) · [Design](DESIGN.md) · [API](API.md)

## 1. Visão Geral
O projeto utiliza **100% Supabase PostgreSQL** (zero persistência local em JSON no servidor), acessado no backend via **Prisma ORM** (`backend/prisma/`) e **@supabase/supabase-js** (`backend/src/lib/supabase.js`). A configuração de conexão fica em `backend/.env` (`DATABASE_URL` via transaction pooler na porta `6543` com `pgbouncer=true` e `DIRECT_URL` via session pooler na porta `5432`).

```text
backend/
├── .env                                              # SUPABASE_*, DATABASE_URL e DIRECT_URL (ignorado pelo git)
├── database/
│   ├── supabase-schema.sql                           # DDL principal (tabelas, RLS, triggers, RPCs)
│   ├── bot-humano-supabase.sql                       # Baseline e telemetria anônima do Bot Humano
│   ├── denuncias-supabase.sql                        # Tabela e política de INSERT para denúncias
│   ├── ia-permissoes-supabase.sql                    # Permissões granulares e logs da IA na UI
│   ├── missoes-dinamicas-supabase.sql                # RPC resgatar_missao_dinamica e logs
│   ├── progressao-economia-supabase.sql              # Tabela progressao_economia e RLS
│   ├── online-modos-replays-supabase.sql             # Matchmaking, desafios no ranking e replays de tutorial
│   ├── suporte-comunitario-supabase.sql              # Base secundária comunitária anônima e RLS
│   ├── maestria-patentes-supabase.sql                # Patentes de Maestria Individual (isolado do ranking)
│   ├── temporadas-privacidade-supabase.sql           # Histórico mensal, privacidade, stats e RPCs seguras
│   └── emote-ranking-supabase.sql                    # RPC obter_detalhes_jogador_publico com emote_equipado
└── prisma/
    ├── schema.prisma                                 # 29 modelos Prisma ORM mapeados para o Supabase
    ├── seed.js                                       # Seed idempotente (recompensas, catálogo e usuário inicial)
    └── migrations/                                   # 24 migrations SQL aplicadas no Supabase
        ├── migration_lock.toml
        ├── 20261215000001_init/
        ├── 20261215000002_add_catalogo_e_usuarios/
        ├── 20261215000003_corrigir_tabela_perfis/
        ├── 20261215000004_pacote_operador_exclusivo/
        ├── 20261217000005_suporte_ia_cotas/
        ├── 20261217000006_seguranca_producao_publica/
        ├── 20261217000007_revogar_public_rpc_suporte/
        ├── 20261217000008_rpc_suporte_seguro_e_config/
        ├── 20261217000009_chat_contribuicoes_treino/
        ├── 20261217000010_remover_chat_contribuicoes_treino/
        ├── 20261217000011_bot_humano_hibrido/
        ├── 20261217000012_denuncias/
        ├── 20261217000013_ia_permissoes/
        ├── 20261217000014_missoes_dinamicas/
        ├── 20261217000015_progressao_economia/
        ├── 20261217000016_fix_rpc_resgatar_missao/
        ├── 20261217000017_online_modos_e_replays/
        ├── 20261218000018_reliquias_e_controles/
        ├── 20261218000019_suporte_basico_limites_100_1000/
        ├── 20261218000020_suporte_basico_limites_1000_10000/
        ├── 20261218000021_suporte_conhecimento_comunitario/
        ├── 20261218000022_maestria_patentes/
        ├── 20261218000023_temporadas_privacidade_inspecao/
        └── 20261218000024_emote_detalhes_ranking/
```

---

## 2. Tabelas e Modelos Prisma (`backend/prisma/schema.prisma`)

| Tabela (`public`) | Modelo Prisma | Finalidade |
| :--- | :--- | :--- |
| `perfis` | `Perfil` | Progresso em nuvem do jogo, `firebase_uid`, flag `operador`, idade/trava `< 16`, itens, missões, configurações e `pontuacao` gerada. |
| `amizades` | `Amizade` | Solicitações e amizades aceitas entre jogadores. |
| `mensagens` | `Mensagem` | Mensagens de texto simples (até 300 chars, sem links) e convites de partida (Realtime). |
| `punicoes` | `Punicao` | Banimentos, suspensões com expiração e expulsões por `user_id`, `ip` ou `device_id`. |
| `dispositivos` | `Dispositivo` | Vínculo entre `user_id`, `ip` e `device_id` para moderação. |
| `recompensas_ranking` | `RecompensaRanking` | Premiação em moedas para Top 1 (`500`), 2 (`300`) e 3 (`150`). |
| `entregas_ranking` | `EntregaRanking` | Histórico de recompensas entregues ao Top 3. |
| `catalogo_itens` | `ItemCatalogo` | Catálogo oficial de armas e escudos na API (`espada_ferro`, `escudo_madeira`, etc.). |
| `usuarios` | `Usuario` | Contas da API (`nome`, `email`, `senhaHash` bcrypt, `skin`, `moedas`, `inventario`, `estatisticas`). |
| `pacotes_operador` | `PacoteOperador` | Pacote visual exclusivo entregue somente para contas com `perfis.operador = true` via RLS. |
| `suporte_ia_cotas` | `SuporteIaCota` | Cotas diárias e semanais de tokens do Suporte 24h por jogador, dispositivo e hash de IP. |
| `suporte_ia_logs` | `SuporteIaLog` | Auditoria de consumo de tokens do Suporte 24h vinculada à cota. |
| `configuracoes_app` | `ConfiguracaoApp` | Configurações dinâmicas do cliente (`publica = true` lido por `/api/config/cliente`). |
| `bot_humano_baseline` | `BotHumanoBaseline` | Parâmetros calibrados (versão e `schema_version`) do Bot Humano Híbrido. |
| `bot_humano_telemetria` | `BotHumanoTelemetria` | Amostras anônimas opt-in de partidas (bloqueadas para `< 16`) usadas para calibração. |
| `denuncias` | `Denuncia` | Registros de denúncias enviadas pelos jogadores com contexto da partida/chat (`INSERT` via RLS). |
| `ia_permissoes_usuario` | `IaPermissaoUsuario` | Chave mestre opt-in e permissões granulares da IA por menu/subaba. |
| `ia_permissoes_logs` | `IaPermissaoLog` | Auditoria das decisões de consentimento/negação/revogação da IA na interface. |
| `missoes_resgates_logs` | `MissaoResgateLog` | Comprovante anti-duplicação e cooldown de 24h dos resgates validados pela RPC `resgatar_missao_dinamica`. |
| `progressao_economia` | `ProgressaoEconomia` | Bots comprados/alugados, equipamentos alugados 24h, `bots_derrotados`, `tutorial_completo`, `missoes_desbloqueadas` e `suporte_completo_desbloqueado`. |
| `fila_matchmaking` | `FilaMatchmaking` | Fila global de pareamento aleatório 1v1 com expiração automática. |
| `desafios_ranking` | `DesafioRanking` | Desafios abertos publicados no Ranking Global com código de sala e expiração. |
| `replays_tutorial_suporte` | `ReplayTutorialSuporte` | Replays enviados voluntariamente (com `consentimento_confirmado = true`) para estudo/tutorial. |
| `jogador_reliquias_controles` | `JogadorReliquiasControles` | Persistência em nuvem dos `relic_slots` (`1..5`), `reliquias_compradas`, `reliquias_equipadas` e `controles` primário/secundário. |
| `suporte_conhecimento_comunitario` | `SuporteConhecimentoComunitario` | Base secundária comunitária **100% anônima** (`id`, `texto_refinado`, `topico`, `hash_conteudo`, `confirmacoes`, `status`, `created_at`, `updated_at`), sem qualquer campo de autor/conta/IP. RLS libera `SELECT` público somente com `status = 'aprovado'`; escrita restrita ao `service_role`/backend. |
| `maestria_patentes` | `MaestriaPatente` | **Patentes de Maestria Individual** (`user_id` PK FK → `perfis.id` cascade, `patente_atual`, `subnivel_atual`, `pontos_patente`, `temporada_atual`, `pico_patente_temporada`, `pico_subnivel_temporada`, `pontos_temporada_atual`, `historico_desbloqueios`, `criado_em`, `atualizado_em`). Totalmente isolada de `perfis.pontuacao` e do Ranking Global. RLS libera `SELECT`/`INSERT`/`UPDATE` apenas ao dono (`auth.uid() = user_id`) e acesso total ao `service_role`. |
| `maestria_patentes_historico_mensal` | `MaestriaPatenteHistoricoMensal` | Histórico mensal (`YYYY-MM`) das temporadas de maestria (patente alcançada, pico, pontos obtidos e reset parcial `-5` subníveis sem apagar histórico). RLS apenas dono/`service_role`. |
| `privacidade_perfil` | `PrivacidadePerfil` | Preferências de privacidade da conta (`tudo_privado`, 9 controles individuais e `ocultar_amigos_dos_amigos`). RLS apenas dono/`service_role`. |
| `estatisticas_arena_jogador` | `EstatisticaArenaJogador` | Métricas acumuladas de arena (totais, online, bots detalhado por dificuldade, sequência máx., dano total e tempo total em duelo). RLS apenas dono/`service_role`. |

---

## 3. Catálogo Oficial (`catalogo_itens`, populado via Seed)

> **Importante — Combate Real no Jogo:** no motor de combate do **PvP Livre** (`frontend/scripts/script.js` + `espada.js` + `escudo.js`), **todas as espadas e escudos da loja são apenas skins cosméticas**. Todos os lutadores iniciam com **100 pontos de vida** e causam o mesmo dano base com espada (`8` básico, `14` forte, `16` choque aéreo). O escudo é **exclusivamente defensivo** (`0` de dano, não ataca) e bloqueia `100%` apenas ataques frontais (ataques pelas costas atravessam a guarda). **A única mecânica futura que poderá conceder mais dano ou mais vida a um jogador serão as próximas Relíquias Especiais** (a serem adicionadas posteriormente). Os valores numéricos de `catalogo_itens` abaixo existem como contrato de referência da API REST e do seed no PostgreSQL.

### 3.1. Armas (`categoria = 'armas'`)
| ID | Nome | Dano (Catálogo API) | Alcance | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `espada_ferro` | Espada de Ferro | `8` | `155` | `0` | `comum` | Sim |
| `espada_aco_real` | Espada de Aço Real | `10` | `162` | `100` | `raro` | Não |
| `lamina_arcana` | Lâmina Arcana | `11` | `168` | `200` | `epico` | Não |
| `lamina_cibernetica` | Lâmina Cibernética | `12` | `170` | `250` | `epico` | Não |

### 3.2. Escudos (`categoria = 'escudos'`)
| ID | Nome | Dano ao Atacar (API) | Redução de Dano | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `escudo_madeira` | Escudo de Carvalho | `0` | `100%` frontal (`1.0`) | `0` | `comum` | Sim |
| `escudo_aco` | Escudo de Aço Reforçado | `0` | `100%` frontal (`1.0`) | `120` | `raro` | Não |
| `egide_cibernetica` | Égide Cibernética | `0` | `100%` frontal (`1.0`) | `280` | `epico` | Não |

---

## 4. Migrations e Seeds
- **Aplicar migrations no Supabase**: `npm --prefix backend run db:migrate` (`npx prisma migrate deploy`)
- **Verificar status das migrations**: `npm --prefix backend run db:migrate:status`
- **Executar seed idempotente**: `npm --prefix backend run db:seed` (`node prisma/seed.js`)
  - Popula `recompensas_ranking`, todos os itens de `catalogo_itens` e cria o usuário inicial de demonstração (`Guardiao` / `guardiao@pvplivre.local`) com senha criptografada via `bcrypt`.
- **Segurança**: o campo `senha_hash` (`senhaHash`) de `usuarios` nunca é retornado pelas respostas HTTP (`sanitizarUsuario()`), e tabelas sensíveis (`usuarios`, `pacotes_operador`, `suporte_ia_cotas`, `suporte_ia_logs`) mantêm RLS restritivo no Supabase para bloquear leitura anônima via chave `anon` no cliente.

---

## 5. Persistência no Navegador (`localStorage` e `IndexedDB`)
- `pvp_livre_v3` (`frontend/scripts/script.js`): preferências de vídeo, controles, áudio, rede, permissões da IA, nick e skin selecionada.
- `pvp_livre_usuario_v1` (`frontend/scripts/firebase-auth.js` e `frontend/scripts/script.js`): dados públicos da sessão do usuário logado (`uid`, `supabaseId`, `email`, `nome`, `identificador`, `fotoUrl`, `provedor`).
- `pvp_livre_loja_v1` (`frontend/scripts/moeda.js`): saldo de LâminaCoins, Tickets Online e skins cosméticas desbloqueadas/equipadas.
- `pvp_livre_progressao_v1` (`frontend/scripts/progressao-economia.js`): progressão da escada de bots, aluguéis 24h (`expiresAt` UTC), `botsDerrotados`, `tutorialCompleto`, `missoesDesbloqueadas` e `suporteCompletoDesbloqueado`.
- `pvp_livre_reliquias_v1` (`frontend/scripts/reliquias.js`): `slotsDesbloqueados`, relíquias compradas e equipadas por slot (`1..5`).
- `pvp_livre_missoes_v1` (`frontend/scripts/missoes.js`): progresso dos desafios fixos e sincronização de `perfis.missoes`.
- `pvp_livre_maestria_patentes_v1` (`frontend/scripts/patentes.js`): fallback offline do progresso individual de patentes (`patente_atual`, `subnivel_atual`, `pontos_patente`, temporada ativa e `historico_mensal`), 100% isolado do Ranking Global.
- `pvp_livre_privacidade_v1` / `pvp_livre_estatisticas_arena_v1` (`frontend/scripts/privacidade.js`): preferências de privacidade da conta e estatísticas acumuladas de arena com fallback offline seguro.
- `pvp_livre_missoes_dinamicas_v1` (`frontend/scripts/missoes-dinamicas.js`): missões dinâmicas ativas (3 diárias + 2 recicláveis), `streakAtual`, `melhorStreak`, `proximoResetDiario` e `cooldownOnlineAte`.
- `pvp_livre_bot_perfil_v1_<uid>` (`frontend/scripts/bot-humano.js`): perfil de adaptação local do Bot Humano.
- `pvp_device_id` (`frontend/scripts/supabase-client.js`): identificador aleatório do dispositivo para verificação de punições e cotas.
- **IndexedDB `pvp_livre_replays_v1`** (fallback `localStorage` `pvp_livre_replays_fallback_v1`, `frontend/scripts/replays-locais.js`): armazenamento 100% local de até 20 replays de partidas.
