# API & Contratos de Dados — PvP Livre

O **PvP Livre** possui quatro camadas de comunicação:
1. **API REST Local (`api/`)**: servidor Node.js nativo (`api/server.js`) que expõe endpoints `/api/*` para persistir usuários e inventário (armas e escudos) em `database/usuarios.json`.
2. **Autenticação Firebase (`scripts/firebase-auth.js` → `window.PvpFirebaseAuth`)**: login com e-mail/senha, recuperação de senha e login social (Google e GitHub) via SDK compat do Firebase.
3. **Cliente Supabase (`scripts/supabase-client.js` → `window.PvpNuvem`)**: integração front-end com PostgreSQL (`perfis`, `amizades`, `mensagens`, `punicoes`), Realtime e Storage (`avatares`), complementada pelo **Prisma ORM** (`prisma/schema.prisma`) para acesso/migrações ao Postgres via `.env`.
4. **Protocolo Multiplayer Online (`scripts/script.js`)**: comunicação 1v1 em tempo real via WebSocket utilizando o serviço PieSocket.

---

## 1. API REST Local (`api/server.js` e `api/rotas-usuarios.js`)

Inicialização padrão: `npm start` ou `node api/server.js` (porta padrão `3000`, configurável por `PORT`).

### 1.1. Endpoints Disponíveis

| Método | Rota | Descrição | Resposta |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Verifica disponibilidade da API | `200 { ok, servico, timestamp }` |
| `GET` | `/api/catalogo` | Lista armas e escudos de `database/catalogo.json` | `200 { versao, armas, escudos }` |
| `GET` | `/api/usuarios` | Lista todos os usuários cadastrados | `200 { usuarios: [...] }` |
| `GET` | `/api/usuarios/:nome` | Busca usuário pelo nome (`404` se não existir) | `200 { usuario }` |
| `POST` | `/api/usuarios` | Cadastra novo usuário ou atualiza `skin` | `201` ou `200 { criado, usuario }` |
| `POST` | `/api/usuarios/:nome/inventario` | Adquire arma ou escudo para o inventário | `200 { usuario }` |
| `PATCH` | `/api/usuarios/:nome/equipar` | Equipa arma ou escudo já adquirido | `200 { usuario }` |
| `POST` | `/api/usuarios/:nome/partida` | Registra vitória/derrota e recompensa moedas | `200 { usuario }` |

### 1.2. Exemplos de Payloads REST

- **Cadastrar / Atualizar Usuário (`POST /api/usuarios`)**:
  ```json
  { "nome": "JOGADOR", "skin": "guerreiro" }
  ```
- **Adquirir Arma ou Escudo (`POST /api/usuarios/:nome/inventario`)**:
  ```json
  { "tipo": "armas", "itemId": "espada_aco_real", "equipar": true, "cobrarMoedas": true }
  ```
- **Equipar Item (`PATCH /api/usuarios/:nome/equipar`)**:
  ```json
  { "tipo": "escudos", "itemId": "escudo_aco" }
  ```
- **Registrar Partida (`POST /api/usuarios/:nome/partida`)**:
  ```json
  { "venceu": true }
  ```

### 1.3. Ponte Cliente (`api/cliente.js` → `window.PvpAPI`)
Expõe para os scripts do jogo:
- `PvpAPI.carregarCatalogo()` / `PvpAPI.obterCatalogo()`
- `PvpAPI.obterUsuarioAtual()` / `PvpAPI.obterEquipado()` (retorna `{ arma, escudo }` usados em `scripts/combate.js`)
- `PvpAPI.registrarUsuario({ nome, skin })`
- `PvpAPI.adquirirItem({ nome, tipo, itemId, equipar, cobrarMoedas })`
- `PvpAPI.equiparItem({ nome, tipo, itemId })`
- `PvpAPI.registrarPartida(nome, { venceu })`

Quando aberto via `file://` ou sem o servidor Node ativo, `PvpAPI` grava automaticamente em `localStorage` (`pvp_livre_db_v1`) sem interromper o jogo.

---

## 2. Protocolo Multiplayer Online (WebSocket — `scripts/rede.js`)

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

## 3. Persistência de Preferências (`localStorage`)
- **Configurações do cliente (`scripts/config.js`)**: chave `pvp_livre_v3` (com migração de `pvp_swords_online_v1` e `pvp_swords_mobile_v1`).
- **Banco local offline (`api/cliente.js`)**: chave `pvp_livre_db_v1`.
- **Resgate de códigos (`scripts/resgate.js`)**: hash `sha256('pvp|' + CODIGO)` comparado a `CODIGOS_RESGATE`, remoção por sufixo `<OFF` e bloqueio de 15s após 5 erros seguidos.
