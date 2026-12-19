# API & Contratos de Dados — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Combate/Rig/VFX/Sangue](COMBAT_VFX_RIG.md) · [Arquitetura](ARCHITECTURE.md) · [PRD](PRD.md) · [Design](DESIGN.md) · [Database](DATABASE.md)

O **PvP Livre** possui quatro frentes de comunicação:
1. **API REST Express (`backend/src/`)**: servidor Node.js + Express conectado **100% ao Supabase PostgreSQL** via **Prisma ORM** e **`@supabase/supabase-js`**, protegido por **express-rate-limit**, **JWT**, **bcrypt** e moderação anti-evasão.
2. **Autenticação Firebase (`frontend/scripts/firebase-auth.js` → `window.PvpFirebaseAuth`)**: login com e-mail/senha, cadastro, recuperação de senha (*forgot password*), login social (Google e GitHub), Firebase Analytics e persistência da sessão do usuário em `localStorage` (`pvp_livre_usuario_v1`).
3. **Cliente Supabase Direto (`frontend/scripts/supabase-client.js` → `window.PvpNuvem`)**: integração front-end com PostgreSQL, Realtime (`mensagens`, `amizades`), RPCs (`resgatar_missao_dinamica`, `entrar_fila_matchmaking`, `cancelar_fila_matchmaking`, etc.) e carregamento condicional de `pacotes_operador` via RLS.
4. **Protocolo Multiplayer Online (`frontend/scripts/script.js`)**: comunicação 1v1 em tempo real via WebSocket utilizando PieSocket.

---

## 1. API REST Express (`backend/src/server.js`)

Inicialização padrão: `npm --prefix backend start` (ou `npm start` na raiz; porta configurável em `backend/.env`, padrão `3000`).

### 1.1. Segurança e Rate Limit
- **Rate Limit Geral (`limitadorGeral`)**: aplicado a todo o prefixo `/api/*` (padrão `120` requisições por janela de `15 min`, configurável via `RATE_LIMIT_WINDOW_MS` e `RATE_LIMIT_MAX` em `backend/.env`). Expõe headers padrão `RateLimit-*`.
- **Rate Limit de Autenticação (`limitadorAuth`)**: aplicado a `POST /api/auth/registrar` e `POST /api/auth/login` (padrão `20` tentativas por janela, via `AUTH_RATE_LIMIT_MAX`).
- **Hashing de Senhas**: `bcrypt` (10 rounds) em `backend/src/lib/senha.js`; o campo `senhaHash` nunca é retornado pelas respostas da API.
- **Tokens JWT**: assinados com `JWT_SECRET` (`backend/.env`) e validados pelo middleware `exigirAuth` (`Authorization: Bearer <token>`).
- **Supabase RLS**: rotas que operam com sessão Supabase aceitam `Authorization: Bearer <supabase_access_token>` opcional (`authOpcional`).

### 1.2. Endpoints de Saúde, Configuração, Autenticação, Catálogo e Usuários (Supabase/Prisma)

| Método | Rota | Segurança | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `limitadorGeral` | Saúde da API e status Supabase/Prisma (`?db=true` testa conexão real) |
| `GET` | `/api/config/cliente` | `limitadorGeral` | Lê configurações públicas do cliente na tabela `configuracoes_app` (via RLS) |
| `POST` | `/api/auth/registrar` | `limitadorAuth` | Cria conta no Supabase (`usuarios`) com senha `bcrypt` e retorna `{ usuario, token }` |
| `POST` | `/api/auth/login` | `limitadorAuth` | Valida credenciais com `bcrypt` no Supabase e retorna `{ usuario, token }` |
| `POST` | `/api/auth/firebase-sync` | `limitadorAuth` | Garante backup automático de usuários salvos no Firebase nas tabelas `perfis` (`firebase_uid`) e `usuarios` do Supabase |
| `GET` | `/api/auth/me` | `exigirAuth` (JWT) | Retorna `{ usuario }` autenticado |
| `GET` | `/api/catalogo` | `limitadorGeral` | Lista armas e escudos da tabela `catalogo_itens` no Supabase |
| `GET` | `/api/usuarios` | `limitadorGeral` | Lista usuários da tabela `usuarios` no Supabase (sem `senhaHash`) |
| `GET` | `/api/usuarios/:nome` | `limitadorGeral` | Busca usuário por nome (`404` se não existir) |
| `POST` | `/api/usuarios` | `limitadorGeral` | Cadastra usuário ou atualiza `skin` no Supabase |
| `POST` | `/api/usuarios/:nome/inventario` | `exigirAuth` (JWT) | Adquire arma ou escudo para o inventário do usuário |
| `PATCH` | `/api/usuarios/:nome/equipar` | `exigirAuth` (JWT) | Equipa arma ou escudo já adquirido |
| `POST` | `/api/usuarios/:nome/partida` | `exigirAuth` (JWT) | Registra vitória/derrota e recompensa moedas |

### 1.3. Endpoints Conectados ao Supabase (`@supabase/supabase-js`)

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/perfis/disponivel/:identificador` | Verifica disponibilidade de `@identificador` via RPC `identificador_disponivel` |
| `GET` | `/api/perfis/buscar/:identificador` | Busca resumo público por `@identificador` |
| `GET` | `/api/perfis/:id` | Busca perfil completo por UUID |
| `POST` | `/api/perfis` | Cria registro em `public.perfis` |
| `PATCH` | `/api/perfis/:id/progresso` | Atualiza campos permitidos de progresso (preservando trava `< 16`) |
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

### 1.4. Modos Online e Replays (`online.routes.js`)

| Método | Rota | Segurança | Descrição |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/online/matchmaking/entrar` | `limitadorGeral` | Entra na fila global (`fila_matchmaking`) e realiza pareamento atômico via RPC |
| `GET` | `/api/online/matchmaking/:ticketId` | `limitadorGeral` | Consulta status do ticket na fila de matchmaking |
| `DELETE` | `/api/online/matchmaking/:ticketId` | `limitadorGeral` | Sai/cancela ticket de matchmaking ativo |
| `GET` | `/api/online/desafios-ranking` | `limitadorGeral` | Lista desafios abertos ativos no Ranking (`desafios_ranking`) |
| `POST` | `/api/online/desafios-ranking` | `authOpcional` | Publica desafio aberto no Ranking com código de sala |
| `DELETE` | `/api/online/desafios-ranking` | `authOpcional` | Cancela desafio aberto no Ranking |
| `POST` | `/api/online/replays-tutorial` | `limitadorGeral` | Recebe replay local enviado voluntariamente (exige `consentimentoConfirmado === true`) |

### 1.5. Suporte 24h (IA) — Cotas e Moderação (`suporte.routes.js`)

| Método | Rota | Segurança | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/suporte/cota` | `limitadorGeral` | Consulta saldo e bloqueios no Supabase (`Básico`: `1.000/dia` e `10.000/semana`; `Completo`: `10.000/dia` e `100.000/semana`) por `firebaseUid`, `userId`, `deviceId` e hash de IP |
| `POST` | `/api/suporte/consumir` | `limitadorGeral` + `moderarEntradaSuporte` | Valida moderação na entrada, calcula tokens no servidor (`pergunta` + `resposta`), executa RPC transacional `suporte_ia_consumir_tokens` (`FOR UPDATE`), registra em `suporte_ia_logs` e retorna `429` ao atingir o limite |
| `POST` | `/api/suporte/moderar` | `limitadorGeral` | Valida textos de entrada/saída contra ofensas, evasão (*leetspeak*) e *prompt injection* |
| `GET` | `/api/suporte/moderacao/metricas` | `limitadorGeral` | Retorna métricas agregadas de moderação (sem expor texto bruto) |
| `GET` | `/api/suporte/comunitario` | `limitadorGeral` | Consulta conhecimentos comunitários anônimos **exclusivamente com `status = 'aprovado'`** (`?topico=&busca=&limite=`), acompanhados de `avisoObrigatorio` |
| `POST` | `/api/suporte/comunitario/ingerir` | `limitadorComunitario` | Ingestão 100% anônima (lê **apenas** `texto` e `nomesConhecidos`, ignorando UID/userId/IP/headers). Executa o funil em 3 etapas (**Sanitização/PII** → **Respeito** → **Relevância PVP Livre**) e grava/incrementa `confirmacoes` por `hash_conteudo` em `suporte_conhecimento_comunitario` (`status = 'pendente'`) |
| `GET` | `/api/maestria-patentes/escada` | `limitadorGeral` | Retorna a escada piramidal de 15 degraus (`Recruta` 5, `Soldado` 4, `Veterano` 3, `Campeão` 2, `Soberano` 1), meta base `100` e `regrasPontuacao` (vitória `+25`, derrota com luta real `+10`, bônus `+5..+15`, teto `+40`, anti-farm `0 pts`) |
| `GET` | `/api/maestria-patentes/:userId/historico-mensal` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`sub`/`perfilId === userId`, `403` caso contrário). Lista o histórico mensal de temporadas (`YYYY-MM`) de maestria com pico, pontos e reset parcial `-5` |
| `GET` | `/api/maestria-patentes/:userId` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`403` caso contrário). Consulta o progresso individual em `maestria_patentes` + `historico_mensal` (sem tocar em `perfis.pontuacao`) |
| `PUT` | `/api/maestria-patentes/:userId` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`403` caso contrário). Valida e faz `upsert` em `maestria_patentes` e `maestria_patentes_historico_mensal` (isolado do Ranking Global) |
| `GET` | `/api/privacidade/:userId` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`403` caso contrário). Retorna `privacidade_perfil` e `estatisticas_arena_jogador` do jogador |
| `PUT` | `/api/privacidade/:userId` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`403` caso contrário). Atualiza as preferências de privacidade (`tudo_privado`, 9 flags individuais e `ocultar_amigos_dos_amigos`) |
| `PUT` | `/api/privacidade/:userId/estatisticas` | `limitadorGeral` + `exigirAuth` | Exige titularidade (`403` caso contrário). Atualiza estatísticas detalhadas de arena |
| `GET` | `/api/privacidade/detalhes/:alvoId` | `limitadorGeral` + `exigirAuth` | Executa a RPC `obter_detalhes_jogador_publico` derivando `solicitanteId` exclusivamente do JWT autenticado (ignora query/header forjados), sem vazar números privados e filtrando amigos com `ocultar_amigos_dos_amigos = true` |

---

## 2. Cliente Firebase Auth (`frontend/scripts/firebase-auth.js`)

Exposto em `window.PvpFirebaseAuth`, lê as variáveis públicas de `frontend/.env` via `window.__PVP_ENV__` (servido em `/env.js` pelo `dev-server.mjs`) com fallback para a configuração web do projeto `pvp-livre`:

- **Persistência**: ativa `firebase.auth.Auth.Persistence.LOCAL` e sincroniza automaticamente o usuário normalizado (`{ uid, supabaseId, email, nome, identificador, fotoUrl, provedor, emailVerificado, origem, salvoEm }`) na chave `localStorage` `pvp_livre_usuario_v1` — nunca armazenando senhas.
- **Métodos expostos**: `entrarComEmail`, `cadastrarComEmail`, `redefinirSenha`, `entrarComGoogle`, `entrarComGithub`, `sair`, `obterToken`, `aoMudarEstado`, `obterUsuarioLocal`, `salvarUsuarioLocal`, `limparUsuarioLocal`.

---

## 3. Protocolo Multiplayer Online (WebSocket — `frontend/scripts/script.js`)

### 3.1. Endpoint de Conexão
```text
wss://free.blr2.piesocket.com/v3/room_<SALA_ID>?api_key=<API_KEY>&notify_self=0
```

- `CLUSTER_ID`: `"free.blr2"` (carregado via `config-nuvem.js` / `.env`)
- `SALA_ID`: código alfanumérico de 4 caracteres (`[A-Z0-9]{4}`) ou canal de rádio/matchmaking.

### 3.2. Fluxo de Handshake, Sincronização e Revanche

```mermaid
sequenceDiagram
    participant Host as Host (isHost = true)
    participant WS as PieSocket Room
    participant Client as Client (isHost = false)

    Host->>WS: Conecta à sala room_XXXX e aguarda em #screen-host-wait
    Client->>WS: Conecta à sala room_XXXX
    loop A cada 500ms até confirm_host
        Client->>WS: {"tipo":"ready","rivalName":...,"rivalSkin":...,"rivalEspada":...,"rivalEscudo":...,"selo":...,"temTicket":true}
        WS-->>Host: ready
    end
    Host->>WS: {"tipo":"confirm_host","rivalName":...,"rivalSkin":...,"rivalEspada":...,"rivalEscudo":...,"selo":...,"temTicket":true}
    Host->>Host: startGame() (x = 300)
    WS-->>Client: confirm_host
    Client->>Client: startGame() (x = 1535)
    loop Durante emPartida (C.rede.taxa Hz)
        Host->>WS: {"tipo":"sync", ...}
        Client->>WS: {"tipo":"sync", ...}
    end
```

### 3.3. Mensagens JSON
- **`ready` (Client → Host)** e **`confirm_host` (Host → Client)**: `{ "tipo": "...", "rivalName": "...", "rivalSkin": "...", "rivalEspada": "...", "rivalEscudo": "...", "selo": "...", "temTicket": true }`
- **`sync` (Bidirecional)**: `{ "tipo": "sync", "x": 450.5, "y": 777.2, "atacando": true, "direcao": 1, "slotAtivo": 1, "seuHp": 92, "reliquias": { "orbe": 0, "sigilo": 1, "sobrecarga": 0, "abs": 24, "ref": 0 } }`
- **`revanche_pronto` / `revanche_iniciar` / `revanche_sair` / `sem_ticket`**: coordenação de confirmação dupla pós-partida e desconto seguro de Ticket Online antes de reiniciar com levantamento em 4 poses.
- **`radio_ping`**: descoberta/pareamento no modo Rádio / Frequência.

### 3.4. Validação de Selo e Falhas
- O remetente envia `seloEnvio()` (`C.seloToken` quando operador com selo ativo); o receptor valida em `aplicarSeloRival()` comparando com `seloTokenOperador` (carregado exclusivamente do Supabase via RLS).
- Em `socket.onerror` ou `socket.onclose` antes do fim da partida (`!fim`), executa `encerrarConexao()` e abre `#screen-error`.

---

## 4. Persistência no Navegador (`localStorage` e `IndexedDB`)
- **`pvp_livre_v3`** (`frontend/scripts/script.js`): configurações de vídeo, controles (primário/secundário), áudio, rede, permissões da IA (`iaInteracao`), nick e skin selecionada (sem `operador`/`seloToken`).
- **`pvp_livre_usuario_v1`** (`frontend/scripts/firebase-auth.js` e `frontend/scripts/script.js`): sessão persistida do usuário logado (`uid`, `supabaseId`, `email`, `nome`, `identificador`, `fotoUrl`, `provedor`, sem senhas).
- **`pvp_livre_loja_v1`** (`frontend/scripts/moeda.js`): saldo de LâminaCoins, Tickets Online, skins desbloqueadas e espada/escudo equipados.
- **`pvp_livre_progressao_v1`** (`frontend/scripts/progressao-economia.js`): bots comprados/alugados, equipamentos alugados 24h (`expiresAt` UTC), `botsDerrotados`, `tutorialCompleto`, `missoesDesbloqueadas` e `suporteCompletoDesbloqueado`.
- **`pvp_livre_reliquias_v1`** (`frontend/scripts/reliquias.js`): `slotsDesbloqueados` (`1..5`), relíquias compradas e equipadas por slot.
- **`pvp_livre_missoes_v1`** (`frontend/scripts/missoes.js`): progresso dos desafios fixos e sincronização de `perfis.missoes`.
- **`pvp_livre_maestria_patentes_v1`** (`frontend/scripts/patentes.js`): fallback offline de `maestria_patentes` (incluindo temporada ativa e `historico_mensal`).
- **`pvp_livre_privacidade_v1`** e **`pvp_livre_estatisticas_arena_v1`** e **`pvp_livre_ranking_tampar_v1`** (`frontend/scripts/privacidade.js`): fallback offline das configurações de privacidade, estatísticas acumuladas de arena e ocultação local de emotes/dados no Ranking (`Tampar específico` e `Tampar tudo`).
- **`pvp_livre_missoes_dinamicas_v1`** (`frontend/scripts/missoes-dinamicas.js`): 5 missões dinâmicas ativas (3 diárias + 2 recicláveis), `streakAtual`, `melhorStreak` e cooldowns.
- **`pvp_livre_bot_perfil_v1_<uid>`** (`frontend/scripts/bot-humano.js`): perfil de adaptação local do Bot Humano (deltas e EMAs clampadas).
- **`pvp_device_id`** (`frontend/scripts/supabase-client.js`): identificador aleatório do dispositivo usado em punições e cotas.
- **IndexedDB `pvp_livre_replays_v1`** (fallback `localStorage` `pvp_livre_replays_fallback_v1`, `frontend/scripts/replays-locais.js`): armazenamento 100% local de até 20 replays de partidas.
- **Resgate de códigos (`frontend/scripts/script.js`)**: hash `sha256('pvp|' + CODIGO)` comparado a `CODIGOS_RESGATE`, remoção por sufixo `<OFF` e bloqueio de 15s após 5 erros seguidos.
