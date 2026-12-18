# PRD — PvP Livre

## 1. Visão Geral do Produto
**PvP Livre** é um jogo de duelo 2D em tempo real executado diretamente no navegador, projetado para funcionar de forma unificada em **computadores** (teclado e mouse) e **dispositivos móveis** (controles por toque e rotação automática para modo paisagem). Toda a experiência visual e sonora é gerada proceduralmente em código no cliente (`frontend/`), contando com uma API em **Node.js + Express** conectada **100% ao Supabase** (via Prisma ORM e `@supabase/supabase-js`) em `backend/` e autenticação integrada com **Firebase Auth** e **Supabase Auth**.

## 2. Objetivos e Proposta de Valor
- **Acesso imediato e PWA**: splash screen em `frontend/index.html` com suporte a instalação como Web App no celular (`manifest.webmanifest` + `sw.js`), redirecionando para `frontend/pages/jogo.html`.
- **Autenticação e Nuvem**: login com **e-mail e senha**, **Google**, **GitHub** e **redefinição de senha (forgot password)** via **Firebase Auth** (`frontend/scripts/firebase-auth.js`) integrado ao **Supabase Auth / PostgreSQL** (`frontend/scripts/supabase-client.js`), com persistência local do usuário logado em `localStorage` (`pvp_livre_usuario_v1`).
- **Paridade multiplataforma**: mesma física, mesmas regras de combate e mesmo protocolo de rede entre celular e PC.
- **Progressão, economia e missões**: moedas **LâminaCoins** (`frontend/scripts/moeda.js`), **Tickets Online** (`10 LâminaCoins` por ticket, mínimo de 1 ticket por jogador), loja de cosméticos sem vantagem em combate (`personagem`, `espada`, `escudo`), **Sistema de 10 Modelos de Missões Dinâmicas** (`frontend/scripts/missoes-dinamicas.js`) + desafios fixos da Arena (`frontend/scripts/missoes.js`), e sincronização automática em nuvem com validação server-side via RPC no Supabase.
- **Recursos sociais e moderação**: Ranking Global por pontuação justa em 7 pilares (`moedas`, `vitorias_multiplayer`, `vitorias_bot_1..4`, `missoes_concluidas`) com premiação para Top 1/2/3 (`500`/`300`/`150` moedas), sistema de amizades, chat em tempo real (somente texto simples até `300 caracteres`, sem links), verificação de idade (`< 16` anos) e punições verificadas por conta/dispositivo/IP.
- **Personalização avançada**: ajustes detalhados de gráficos, controles (remapeamento de teclas e editor visual de botões touch), áudio e taxa de rede.

## 3. Personas e Casos de Uso
- **Jogador Casual (Mobile/PC)**: escolhe seu nick, personaliza seu guerreiro e enfrenta o robô em até 4 dificuldades (`fácil`, `médio`, `difícil`, `impossível`).
- **Jogador Competitivo / Amigos**: conecta sua conta, adiciona amigos por `@identificador`, conversa no chat, envia convites de duelo e cria/entra em salas online com código de 4 caracteres.
- **Operador Autorizado**: contas com flag `operador = true` no Supabase carregam dinamicamente o pacote exclusivo de operador via política RLS (`pacotes_operador`) e exibem o selo verificado (`✔️`) quando ativo.

## 4. Requisitos Funcionais

### 4.1. Conta, Persistência Local (`localStorage`) e Nuvem (`Firebase` + `Supabase`)
- Na primeira execução sem nick salvo, o jogador informa seu nome em `#screen-name` (ou carrega automaticamente da sessão salva/nuvem).
- A sessão do usuário autenticado é persistida em `localStorage` na chave `pvp_livre_usuario_v1` (além de `Auth.Persistence.LOCAL` no Firebase e sessão do `supabase-js`), permitindo manter os dados do usuário logado entre recarregamentos e offline.
- A tela **Conta & Nuvem** (`#screen-conta`) oferece:
  - Login com **e-mail e senha** (Firebase + Supabase), **Google** e **GitHub** (Firebase).
  - Cadastro de conta com nome, `@identificador` único (`[a-z0-9_]{3,20}`), e-mail e senha (salvo no Firebase e no Supabase, com opção de código de 6 dígitos por e-mail).
  - Fluxo de **Esqueci minha senha** (`#conta-painel-recuperar` / `sendPasswordResetEmail` no Firebase e `resetPasswordForEmail` no Supabase).
  - Verificação única de idade (`#screen-idade`): menores de 16 anos têm `sangue` e `gore` desativados e travados no cliente e no banco (`menor_16 = true`).
- O backend em `backend/src/` oferece API REST protegida por **rate limit**, **JWT** e **bcrypt**, conectada ao **Supabase PostgreSQL** via Prisma ORM e `@supabase/supabase-js` (`catalogo_itens`, `usuarios`, `perfis`, `ranking`, `amizades`, `mensagens`, `punicoes`, `pacotes_operador`).
- Preferências de vídeo, controles, áudio e rede são salvas em `localStorage` na chave `pvp_livre_v3`, a loja/moedas em `pvp_livre_loja_v1`, as missões em `pvp_livre_missoes_v1` e o ID de dispositivo em `pvp_device_id`.

### 4.2. Loja, Aparências e Cosméticos (`#screen-loja`)
Os itens da loja são exclusivamente cosméticos e podem ser combinados livremente entre as 3 abas:
1. **Personagens (`script.js`)**: `guerreiro` (Guerreiro de Armadura, grátis), `cyber` (Robô Cibernético, 40 LâminaCoins) e `mago` (Mago Sombrio, 60 LâminaCoins).
2. **Espadas (`frontend/scripts/espada.js`)**: `guerreiro` (grátis), `cyber` (30), `mago` (40) e `solar` (Lâmina Solar, 55).
3. **Escudos (`frontend/scripts/escudo.js`)**: `guerreiro` (grátis), `cyber` (15), `mago` (30) e `cristal` (Escudo de Cristal, 45).
4. **Pacote Exclusivo de Operador**: carregado dinamicamente do Supabase (`pacotes_operador`) apenas para perfis autorizados via RLS (`operador = true`).

### 4.3. Missões e Economia (`LâminaCoin` + `MissoesDinamicas` + `Missoes`)
- Vitórias concedem de **4 a 10 LâminaCoins** conforme a dificuldade do robô ou duelo online (com bônus de `+2` ao vencer com `HP >= 70`).
- **Tickets Online**: cada ticket custa **10 LâminaCoins**, sendo necessário `>= 1 Ticket` de cada jogador para iniciar partidas online (descontado somente quando os dois confirmam entrada).
- **10 Modelos de Missões Dinâmicas (`frontend/scripts/missoes-dinamicas.js`)**: gera até **5 missões ativas** simultaneamente (3 Diárias com reset em 24h + 2 Recicláveis substituídas automaticamente ao resgatar), com trava anti-repetição na mesma vaga, ID único por missão, rastreamento de sequência (`streakAtual`), filtro de equipamentos já desbloqueados no Modelo 3 (`maestria_equipamento`) e validação server-side via RPC `resgatar_missao_dinamica` no Supabase:
  1. **Caçador de Bots (`vitorias_bots`)** — Diária 24h, `5–25` LâminaCoins.
  2. **Gladiador da Arena Online (`vitorias_online`)** — Reciclável com cooldown de 24h, ignora partidas `< 15s`, `10–25` LâminaCoins + `10` Tickets.
  3. **Maestria (`maestria_equipamento`)** — Reciclável, usa apenas espada/escudo já possuído pelo jogador, `10–20` LâminaCoins.
  4. **Golpe Relâmpago (`vitoria_rapida`)** — Reciclável, vencer em menos de `30s`/`45s`/`60s`, `10–25` LâminaCoins.
  5. **Armadura Intacta (`defesa_solida`)** — Diária 24h, perder no máximo `10%`/`20%`/`30%` da vida em Médio+ ou Online, `15–30` LâminaCoins.
  6. **Imbatível (`sequencia_vitorias`)** — Diária 24h, `2–5` vitórias seguidas sem perder em Bots Médio+ / Online / Qualquer Médio+, `15–35` LâminaCoins (`+1–3` Tickets se exclusivo Online).
  7. **Lâmina Brutal (`dano_total`)** — Reciclável, `300`/`600`/`1000`/`1500` de dano acumulado, `10–25` LâminaCoins.
  8. **Sobrevivente (`sobrevivencia_alta`)** — Reciclável, sobreviver `40s`/`60s`/`90s` no Difícil/Impossível causando dano mínimo (vitória ou derrota conta), `15–25` LâminaCoins.
  9. **Veterano da Arena (`engajamento`)** — Diária 24h, completar `3`/`5`/`8` partidas (`duracaoSeg >= 15`), `5–15` LâminaCoins + `1–2` Tickets.
  10. **Desafio Supremo (`desafio_extremo`)** — Diária 24h, vencer no Difícil/Impossível sem usar escudo ou sem perder vida, `25–50` LâminaCoins + `2–4` Tickets.
- Ao encerrar cada duelo, `script.js` gera o objeto padronizado `resumoPartida` respeitando a **regra única de dano e escudo**: ataques bloqueados `100%` no escudo não contam como `danoSofrido`, mas marcam `usouEscudo = true`.
- **Desafios Fixos da Arena (`frontend/scripts/missoes.js`)**: mantém também os desafios permanentes clássicos e a missão reciclada online de compatibilidade.

### 4.4. Modos de Jogo
- **Jogar com o Robô (`bot`)**: 4 níveis de dificuldade (`fácil`, `médio`, `difícil`, `impossível`), com pausa real (`ESC` ou `#btn-pausa`).
- **Jogar Online (`online`)**: criação de sala com código aleatório de 4 caracteres (`A-Z0-9`) ou entrada por código via WebSocket (PieSocket), inclusive via convite direto no chat entre amigos, com tela de erro (`#screen-error`) e recuperação rápida.

### 4.5. Mecânicas de Combate, Efeitos e Configurações
- Arena virtual fixa de `1920 × 1080`, passo de física fixo a **60 ticks/segundo** (`PASSO = 1000 / 60`).
- Cada jogador inicia com **100 de HP** e alterna entre dois slots:
  - **Slot 1 — Arma (Espada)**: padrão `espada_ferro` (**8 de dano**, alcance `155`, cooldown `9` ticks), extensível via catálogo no Supabase (`catalogo_itens`).
  - **Slot 2 — Escudo**: padrão `escudo_madeira` (**2 de dano** ao atacar e **anula 100% do dano** recebido quando equipado durante o golpe adversário).
- Camada isolada de efeitos visuais `window.PvpEfeitos` (`frontend/css/efeitos.css` + `frontend/scripts/efeitos.js`) com durações calibradas para leitura clara no combate, sem alterar hitboxes ou `cooldownAtaque`.
- Ao zerar o HP de um lutador, dispara impacto final, ragdoll/gore (quando permitido/ativo), som de vitória/derrota, registro de moedas/missões/vitória em nuvem e retorno automático ao menu após ~5 segundos ou clique/toque.
- **7 climas**: `Manhã clara`, `Pôr do sol`, `Céu nublado`, `Tempestade`, `Noite estrelada`, `Névoa da manhã` e `Chuva fina`.
- **Resgate de códigos**: validação por SHA-256 (`pvp|<CODIGO>`), remoção com `<off` e bloqueio de 15s após 5 erros.
- **Configurações**: 4 abas (`Gráficos`, `Controles`, `Áudio`, `Jogo`) com preset automático adaptativo (`autoQualidade`).

## 5. Requisitos Não Funcionais
- **Separação Frontend/Backend**: cliente isolado em `frontend/` e servidor Express em camadas dentro de `backend/src/`, cada qual com seu `package.json`, `node_modules/`, `.env`, `.gitignore` e testes próprios.
- **Segurança**: proteção contra abuso de requisições (`express-rate-limit`), senhas armazenadas com `bcrypt`, rotas protegidas por `JWT`, isolamento RLS no Supabase e ausência de senhas/segredos em `localStorage` ou respostas HTTP.
- **Compatibilidade offline**: funciona em modo contra o robô sem conexão com a internet utilizando `localStorage` (`pvp_livre_v3`, `pvp_livre_usuario_v1`, `pvp_livre_loja_v1`, `pvp_livre_missoes_v1`).
