# API & Contratos de Dados — PvP Livre

O **PvP Livre** possui quatro frentes de comunicação:
1. **API REST Express (`backend/src/`)**: servidor Node.js + Express conectado **100% ao Supabase PostgreSQL** via **Prisma ORM** e **`@supabase/supabase-js`**, protegido por **express-rate-limit**, **JWT** e **bcrypt**.
2. **Autenticação Firebase (`frontend/scripts/firebase-auth.js` → `window.PvpFirebaseAuth`)**: login com e-mail/senha, recuperação de senha e login social (Google e GitHub).
3. **Cliente Supabase Direto (`frontend/scripts/supabase-client.js` → `window.PvpNuvem`)**: integração front-end com PostgreSQL, Realtime e Storage (`avatares`), complementada pelo **Prisma ORM** (`backend/prisma/schema.prisma`).
4. **Protocolo Multiplayer Online (`frontend/scripts/script.js`)**: comunicação 1v1 em tempo real via WebSocket utilizando PieSocket.

---

## 1. API REST Express (`backend/src/server.js`)

Inicialização padrão: `npm --prefix backend start` (ou `npm start` na raiz; porta configurável em `backend/.env`, padrão `3000`).

### 1.1. Segurança e Rate Limit
- **Rate Limit Geral (`limitadorGeral`)**: aplicado a todo o prefixo `/api/*` (padrão `120` requisições por janela de `15 min`, configurável via `RATE_LIMIT_WINDOW_MS` e `RATE_LIMIT_MAX` em `backend/.env`). Expõe headers padrão `RateLimit-*`.
- **Rate Limit de Autenticação (`limitadorAuth`)**: aplicado a `POST /api/auth/registrar` e `POST /api/auth/login` (padrão `20` tentativas por janela, via `AUTH_RATE_LIMIT_MAX`).
- **Hashing de Senhas**: `bcrypt` (10 rounds) em `backend/src/lib/senha.js`; o campo `senhaHash` nunca é retornado pelas respostas da API.
- **Tokens JWT**: assinados com `JWT_SECRET` (`backend/.env`) e validados pelo middleware `exigirAuth` (`Authorization: Bearer <token>`).
- **Supabase RLS**: rotas de `perfis`, `ranking`, `amizades`, `mensagens` e `punicoes` aceitam `Authorization: Bearer <supabase_access_token>` opcional para respeitar políticas RLS do Postgres no contexto do usuário autenticado.

### 1.2. Endpoints de Saúde, Autenticação e Catálogo Local

| Método | Rota | Segurança | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `limitadorGeral` | Saúde da API e status Supabase/Prisma (`?db=true` testa conexão real) |
| `POST` | `/api/auth/registrar` | `limitadorAuth` | Cria conta no Supabase (`usuarios`) com senha `bcrypt` e retorna `{ usuario, token }` |
| `POST` | `/api/auth/login` | `limitadorAuth` | Valida credenciais com `bcrypt` no Supabase e retorna `{ usuario, token }` |
| `GET` | `/api/auth/me` | `exigirAuth` (JWT) | Retorna `{ usuario }` autenticado |
| `GET` | `/api/catalogo` | `limitadorGeral` | Lista armas e escudos da tabela `catalogo_itens` no Supabase |
| `GET` | `/api/usuarios` | `limitadorGeral` | Lista usuários da tabela `usuarios` no Supabase (sem `senhaHash`) |
| `GET` | `/api/usuarios/:nome` | `limitadorGeral` | Busca usuário por nome (`404` se não existir) |
| `POST` | `/api/usuarios` | `limitadorGeral` | Cadastra usuário ou atualiza `skin` no Supabase |
| `POST` | `/api/usuarios/:nome/inventario` | `limitadorGeral` | Adquire arma ou escudo para o inventário do usuário |
| `PATCH` | `/api/usuarios/:nome/equipar` | `limitadorGeral` | Equipa arma ou escudo já adquirido |
| `POST` | `/api/usuarios/:nome/partida` | `limitadorGeral` | Registra vitória/derrota e recompensa moedas |

### 1.3. Endpoints Conectados ao Supabase (`@supabase/supabase-js`)

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/perfis/disponivel/:identificador` | Verifica disponibilidade de `@identificador` via RPC `identificador_disponivel` |
| `GET` | `/api/perfis/buscar/:identificador` | Busca resumo público por `@identificador` |
| `GET` | `/api/perfis/:id` | Busca perfil completo por UUID |
| `POST` | `/api/perfis` | Cria registro em `public.perfis` |
| `PATCH` | `/api/perfis/:id/progresso` | Atualiza campos permitidos de progresso (preservando trava `<16`) |
| `PATCH` | `/api/perfis/:id/idade` | Define idade (permitida apenas uma vez) |
| `POST` | `/api/perfis/:id/vitoria` | Incrementa vitórias (`multiplayer` ou bot `1..4`) |
| `GET` | `/api/ranking` | Ranking global ordenado por pontuação (`?limite=50`) + Top 3 + recompensas |
| `GET` | `/api/ranking/recompensas` | Tabela de moedas por posição (`1..3`) |
| `GET` | `/api/amizades/:userId` | Lista `{ amigos, recebidos, enviados }` |
| `POST` | `/api/amizades` | Envia pedido de amizade (`{ solicitanteId, identificador }`) |
| `PATCH` | `/api/amizades/:id` | Aceita (`{ aceitar: true }`) ou recusa pedido |
| `DELETE` | `/api/amizades/:id` | Remove amizade ou cancela pedido |
| `GET` | `/api/mensagens/:userId/:amigoId` | Lista histórico cronológico de mensagens (`?limite=50`) |
| `POST` | `/api/mensagens` | Envia mensagem de texto (sem links, até 300 chars) ou convite |
| `POST` | `/api/punicoes/verificar` | Executa RPC `verificar_punicao` por IP/deviceId/usuário |

---

## 2. Protocolo Multiplayer Online (WebSocket — `frontend/scripts/script.js`)

### 2.1. Endpoint de Conexão
```text
wss://free.blr2.piesocket.com/v3/room_<SALA_ID>?api_key=<API_KEY>&notify_self=0
```

- `CLUSTER_ID`: `"free.blr2"`
- `SALA_ID`: código alfanumérico de 4 caracteres (`[A-Z0-9]{4}`).

### 2.2. Fluxo de Handshake e Sincronização

```mermaid
sequenceDiagram
    participant Host as Host (isHost = true)
    participant WS as PieSocket Room
    participant Client as Client (isHost = false)

    Host->>WS: Conecta à sala room_XXXX e aguarda em #screen-host-wait
    Client->>WS: Conecta à sala room_XXXX
    loop A cada 500ms até confirm_host
        Client->>WS: {"tipo":"ready","rivalName":...,"rivalSkin":...,"selo":...}
        WS-->>Host: ready
    end
    Host->>WS: {"tipo":"confirm_host","rivalName":...,"rivalSkin":...,"selo":...}
    Host->>Host: startGame() (x = 300)
    WS-->>Client: confirm_host
    Client->>Client: startGame() (x = 1535)
    loop Durante emPartida (C.rede.taxa Hz)
        Host->>WS: {"tipo":"sync", ...}
        Client->>WS: {"tipo":"sync", ...}
    end
```

### 2.3. Mensagens JSON
- **`ready` (Client → Host)**: `{ "tipo": "ready", "rivalName": "...", "rivalSkin": "...", "selo": "..." }`
- **`confirm_host` (Host → Client)**: `{ "tipo": "confirm_host", "rivalName": "...", "rivalSkin": "...", "selo": "..." }`
- **`sync` (Bidirecional)**: `{ "tipo": "sync", "x": 450.5, "y": 777.2, "atacando": true, "direcao": 1, "slotAtivo": 1, "seuHp": 92 }`

### 2.4. Validação de Selo e Falhas
- O remetente envia `seloEnvio()` (`C.seloToken` quando operador com selo ativo); o receptor valida em `aplicarSeloRival()` comparando com `SELO_TOKEN`.
- Em `socket.onerror` ou `socket.onclose` antes do fim da partida (`!fim`), executa `encerrarConexao()` e abre `#screen-error`.

---

## 3. Persistência no Navegador (`localStorage`)
- **Configurações do cliente (`frontend/scripts/script.js`)**: chave `pvp_livre_v3`.
- **Resgate de códigos (`frontend/scripts/script.js`)**: hash `sha256('pvp|' + CODIGO)` comparado a `CODIGOS_RESGATE`, remoção por sufixo `<OFF` e bloqueio de 15s após 5 erros seguidos.
