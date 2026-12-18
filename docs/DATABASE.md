# DATABASE — PvP Livre

## 1. Visão Geral
O projeto utiliza **100% Supabase PostgreSQL** (zero persistência local em JSON no servidor), acessado no backend via **Prisma ORM** (`backend/prisma/`) e **@supabase/supabase-js** (`backend/src/lib/supabase.js`). A configuração de conexão fica em `backend/.env` (`DATABASE_URL` via transaction pooler na porta `6543` com `pgbouncer=true` e `DIRECT_URL` via session pooler na porta `5432`).

```text
backend/
├── .env                              # SUPABASE_*, DATABASE_URL e DIRECT_URL (ignorado pelo git)
├── database/
│   └── supabase-schema.sql           # Script SQL completo de referência (tabelas, RLS, triggers e Storage)
└── prisma/
    ├── schema.prisma                 # Modelos Prisma ORM mapeados para o PostgreSQL do Supabase
    ├── seed.js                       # Seed idempotente (recompensas, catálogo oficial e usuário inicial)
    └── migrations/
        ├── migration_lock.toml
        ├── 20261215000001_init/migration.sql
        ├── 20261215000002_add_catalogo_e_usuarios/migration.sql
        ├── 20261215000003_corrigir_tabela_perfis/migration.sql
        └── 20261215000004_pacote_operador_exclusivo/migration.sql
```

---

## 2. Tabelas e Modelos Prisma (`backend/prisma/schema.prisma`)

| Tabela (`public`) | Modelo Prisma | Finalidade |
| :--- | :--- | :--- |
| `catalogo_itens` | `ItemCatalogo` | Catálogo oficial de armas e escudos (`espada_ferro`, `escudo_madeira`, etc.). |
| `usuarios` | `Usuario` | Contas da API (`nome`, `email`, `senhaHash` bcrypt, `skin`, `moedas`, `inventario`, `estatisticas`). |
| `perfis` | `Perfil` | Progresso em nuvem do jogo, `firebase_uid`, flag `operador`, idade/trava `< 16`, itens, missões, configurações e `pontuacao` gerada (`least(...)`). |
| `amizades` | `Amizade` | Solicitações e amizades aceitas entre jogadores. |
| `mensagens` | `Mensagem` | Mensagens de texto simples (até 300 chars, sem links) e convites de partida (Realtime). |
| `punicoes` | `Punicao` | Banimentos, suspensões com expiração e expulsões por `user_id`, `ip` ou `device_id`. |
| `dispositivos` | `Dispositivo` | Vínculo entre `user_id`, `ip` e `device_id` para moderação. |
| `recompensas_ranking` | `RecompensaRanking` | Premiação em moedas para Top 1 (`500`), 2 (`300`) e 3 (`150`). |
| `entregas_ranking` | `EntregaRanking` | Histórico de recompensas entregues ao Top 3. |
| `pacotes_operador` | `PacoteOperador` | Pacote visual exclusivo entregue somente para contas com `perfis.operador = true` via RLS. |
| `denuncias` | `Denuncia` | Registros de denúncias enviadas pelos jogadores com contexto da partida/chat (`INSERT` via RLS). |
| `ia_permissoes_usuario` | `IaPermissaoUsuario` | Chave mestre opt-in e permissões granulares da IA por menu/subaba. |
| `ia_permissoes_logs` | `IaPermissaoLog` | Auditoria das decisões de consentimento/negação/revogação da IA na interface. |
| `missoes_resgates_logs` | `MissaoResgateLog` | Comprovante anti-duplicação e cooldown de 24h dos resgates validados pela RPC `resgatar_missao_dinamica`. |
| `progressao_economia` | `ProgressaoEconomia` | Bots comprados/alugados, equipamentos alugados 24h, `bots_derrotados`, `tutorial_completo`, `missoes_desbloqueadas` e `suporte_completo_desbloqueado`. |

---

## 3. Catálogo Oficial (`catalogo_itens`, populado via Seed)

### 3.1. Armas (`categoria = 'armas'`)
| ID | Nome | Dano | Alcance | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `espada_ferro` | Espada de Ferro | `8` | `155` | `0` | `comum` | Sim |
| `espada_aco_real` | Espada de Aço Real | `10` | `162` | `100` | `raro` | Não |
| `lamina_arcana` | Lâmina Arcana | `11` | `168` | `200` | `epico` | Não |
| `lamina_cibernetica` | Lâmina Cibernética | `12` | `170` | `250` | `epico` | Não |

### 3.2. Escudos (`categoria = 'escudos'`)
| ID | Nome | Dano ao Atacar | Redução de Dano | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `escudo_madeira` | Escudo de Carvalho | `2` | `100%` (`1.0`) | `0` | `comum` | Sim |
| `escudo_aco` | Escudo de Aço Reforçado | `3` | `100%` (`1.0`) | `120` | `raro` | Não |
| `egide_cibernetica` | Égide Cibernética | `4` | `100%` (`1.0`) | `280` | `epico` | Não |

---

## 4. Migrations e Seeds
- **Aplicar migrations no Supabase**: `npm --prefix backend run db:migrate` (`npx prisma migrate deploy`)
- **Verificar status das migrations**: `npm --prefix backend run db:migrate:status`
- **Executar seed idempotente**: `npm --prefix backend run db:seed` (`node prisma/seed.js`)
  - Popula `recompensas_ranking`, todos os itens de `catalogo_itens` e cria o usuário inicial de demonstração (`Guardiao` / `guardiao@pvplivre.local`) com senha criptografada via `bcrypt`.
- **Segurança**: o campo `senha_hash` (`senhaHash`) de `usuarios` nunca é retornado pelas respostas HTTP (`sanitizarUsuario()`), e as tabelas `usuarios` e `pacotes_operador` mantêm RLS habilitado no Supabase para bloquear leitura anônima via chave `anon` no cliente.

---

## 5. Persistência no Navegador (`localStorage`)
O cliente armazena seis chaves principais no `localStorage`:
- `pvp_livre_v3` (`frontend/scripts/script.js`): preferências de vídeo, controles, áudio, rede, permissões da IA, nick e skin selecionada.
- `pvp_livre_usuario_v1` (`frontend/scripts/firebase-auth.js` e `frontend/scripts/script.js`): dados públicos da sessão do usuário logado (`uid`, `supabaseId`, `email`, `nome`, `identificador`, `fotoUrl`, `provedor`).
- `pvp_livre_loja_v1` (`frontend/scripts/moeda.js`): saldo de LâminaCoins, Tickets Online e itens da loja desbloqueados/equipados.
- `pvp_livre_progressao_v1` (`frontend/scripts/progressao-economia.js`): progressão da escada de bots, aluguéis 24h (`expiresAt` UTC), `botsDerrotados`, `tutorialCompleto`, `missoesDesbloqueadas` e `suporteCompletoDesbloqueado`.
- `pvp_livre_missoes_v1` (`frontend/scripts/missoes.js`): progresso dos desafios fixos e sincronização de `perfis.missoes`.
- `pvp_livre_missoes_dinamicas_v1` (`frontend/scripts/missoes-dinamicas.js`): missões dinâmicas ativas (3 diárias + 2 recicláveis), `streakAtual`, `melhorStreak`, `proximoResetDiario` e `cooldownOnlineAte`.
- `pvp_device_id` (`frontend/scripts/supabase-client.js`): identificador aleatório do dispositivo para verificação de punições.
