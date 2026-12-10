# DATABASE — PvP Livre

## 1. Visão Geral
O projeto conta com duas frentes de persistência:
1. **Persistência local (`database/`)**: arquivos JSON (`usuarios.json`, `catalogo.json`) e camada `db.js` usados pelo servidor HTTP local (`api/server.js`).
2. **Persistência em nuvem (`Supabase PostgreSQL` + `Prisma ORM`)**: definida em `database/supabase-schema.sql` e mapeada em `prisma/schema.prisma` com conexão configurada em `.env` (`DATABASE_URL` via transaction pooler na porta `6543` com `pgbouncer=true` e `DIRECT_URL` via session pooler na porta `5432`).

```text
database/
├── db.js               # Camada de acesso a dados local (ESM Node.js, leitura/escrita em JSON)
├── usuarios.json       # Registro local dos jogadores, moedas, estatísticas e inventário
├── catalogo.json       # Catálogo base de armas e escudos do jogo
└── supabase-schema.sql # Script SQL completo para Supabase (tabelas, RLS, triggers e Storage)

prisma/
└── schema.prisma       # Modelos Prisma ORM (Perfil, Amizade, Mensagem, Punicao, Dispositivo, Ranking)
```

---

## 2. Esquema de `database/usuarios.json`

Armazena um objeto raiz com versão e lista de usuários:

```json
{
  "versao": 1,
  "usuarios": [
    {
      "id": "usr_a1b2c3d4",
      "nome": "JOGADOR",
      "skin": "guerreiro",
      "moedas": 25,
      "inventario": {
        "armas": ["espada_ferro", "espada_aco_real"],
        "escudos": ["escudo_madeira"],
        "equipado": {
          "arma": "espada_ferro",
          "escudo": "escudo_madeira"
        }
      },
      "estatisticas": {
        "partidas": 1,
        "vitorias": 1,
        "derrotas": 0
      },
      "criadoEm": "2026-12-08T11:00:00.000Z",
      "atualizadoEm": "2026-12-08T11:05:00.000Z"
    }
  ]
}
```

### Campos do Usuário
| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único gerado automaticamente (`usr_<8 hex>`). |
| `nome` | `string` | Nick cadastrado pelo jogador (máximo 16 caracteres, sem o selo `✔️`). |
| `skin` | `string` | Skin selecionada (`guerreiro`, `cyber`, `mago`, `minecraft_azul`). |
| `moedas` | `number` | Saldo acumulado por partidas (`+25` por vitória, `+10` por derrota) para futuras aquisições. |
| `inventario.armas` | `string[]` | IDs das armas adquiridas pelo usuário (inicia com `espada_ferro`). |
| `inventario.escudos` | `string[]` | IDs dos escudos adquiridos pelo usuário (inicia com `escudo_madeira`). |
| `inventario.equipado` | `object` | `{ arma, escudo }` ativos em combate (`scripts/combate.js`). |
| `estatisticas` | `object` | Contadores `{ partidas, vitorias, derrotas }`. |
| `criadoEm` / `atualizadoEm` | `string` | Timestamps ISO-8601 de criação e última atualização. |

---

## 3. Esquema de `database/catalogo.json`

Define os itens disponíveis no jogo divididos por categoria (`armas` e `escudos`).

### 3.1. Armas (`armas`)
| ID | Nome | Dano | Alcance | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `espada_ferro` | Espada de Ferro | `8` | `155` | `0` | `comum` | Sim |
| `espada_aco_real` | Espada de Aço Real | `10` | `162` | `100` | `raro` | Não |
| `lamina_arcana` | Lâmina Arcana | `11` | `168` | `200` | `epico` | Não |
| `lamina_cibernetica` | Lâmina Cibernética | `12` | `170` | `250` | `epico` | Não |

### 3.2. Escudos (`escudos`)
| ID | Nome | Dano ao Atacar | Redução de Dano | Preço | Raridade | Inicial |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `escudo_madeira` | Escudo de Carvalho | `2` | `100%` (`1.0`) | `0` | `comum` | Sim |
| `escudo_aco` | Escudo de Aço Reforçado | `3` | `100%` (`1.0`) | `120` | `raro` | Não |
| `egide_cibernetica` | Égide Cibernética | `4` | `100%` (`1.0`) | `280` | `epico` | Não |

---

## 4. Operações em `database/db.js`
- `lerCatalogo()` — carrega o catálogo oficial de armas e escudos.
- `lerBanco()` / `salvarBanco(dados)` — lê e grava `database/usuarios.json` criando o arquivo automaticamente caso não exista.
- `listarUsuarios()` / `buscarUsuarioPorNome(nome)` — consulta usuários cadastrados (comparação *case-insensitive*).
- `registrarOuAtualizarUsuario({ nome, skin })` — cadastra novo jogador com inventário inicial (`espada_ferro` + `escudo_madeira`) ou atualiza um perfil existente.
- `adquirirItemUsuario(nome, { tipo, itemId, equipar, cobrarMoedas })` — valida o item no catálogo, evita duplicação, desconta moedas (opcional) e registra no inventário.
- `equiparItemUsuario(nome, { tipo, itemId })` — equipa uma arma ou escudo já presente no inventário do usuário.
- `registrarResultadoPartida(nome, { venceu })` — atualiza `estatisticas` e saldo de `moedas`.

---

## 5. Esquema Supabase & Prisma ORM (`prisma/schema.prisma` + `database/supabase-schema.sql`)

### 5.1. Modelos e Tabelas
| Tabela (`public`) | Modelo Prisma | Finalidade |
| :--- | :--- | :--- |
| `perfis` | `Perfil` | Progresso em nuvem, `firebase_uid` (opcional para vínculo com Firebase Auth), idade/trava `< 16`, itens, configurações e `pontuacao` gerada (`least(...)`). |
| `amizades` | `Amizade` | Solicitações e amizades aceitas entre usuários. |
| `mensagens` | `Mensagem` | Mensagens de texto simples (até 300 chars, sem links) e convites de partida (Realtime). |
| `punicoes` | `Punicao` | Banimentos, suspensões com expiração e expulsões por `user_id`, `ip` ou `device_id`. |
| `dispositivos` | `Dispositivo` | Vínculo entre `user_id`, `ip` e `device_id` para moderação. |
| `recompensas_ranking` | `RecompensaRanking` | Premiação em moedas para Top 1, 2 e 3. |
| `entregas_ranking` | `EntregaRanking` | Histórico de recompensas entregues ao Top 3. |

### 5.2. Configuração de Conexão (`.env`)
- `DATABASE_URL`: Transaction-mode pooler (`aws-1-us-east-2.pooler.supabase.com:6543/postgres?pgbouncer=true`).
- `DIRECT_URL`: Session-mode pooler (`aws-1-us-east-2.pooler.supabase.com:5432/postgres`), usado pelo Prisma para introspecção e migrações.

---

## 6. Persistência Complementar no Navegador (`localStorage`)
Quando o jogo é aberto sem servidor ou antes da migração completa para nuvem, o cliente `api/cliente.js` espelha os registros na chave `pvp_livre_db_v1` do `localStorage`, mantendo as preferências de vídeo/áudio/controles na chave `pvp_livre_v3`. No cliente Supabase (`scripts/supabase-client.js`), apenas o identificador de dispositivo (`pvp_device_id`) é salvo localmente.
