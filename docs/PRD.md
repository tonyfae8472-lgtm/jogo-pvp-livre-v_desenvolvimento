# PRD — PvP Livre

## 1. Visão Geral do Produto
**PvP Livre** é um jogo de duelo 2D em tempo real executado diretamente no navegador, projetado para funcionar de forma unificada em **computadores** (teclado e mouse) e **dispositivos móveis** (controles por toque e rotação automática para modo paisagem). Toda a experiência visual e sonora é gerada proceduralmente em código, contando também com uma camada local de **API** (`api/`) e **banco de dados JSON** (`database/`) para registrar jogadores e itens adquiridos (armas e escudos).

## 2. Objetivos e Proposta de Valor
- **Acesso imediato e PWA**: splash screen em `index.html` com suporte a instalação como Web App no celular (`manifest.webmanifest` + `sw.js`), redirecionando para `pages/jogo.html`.
- **Autenticação e Nuvem**: preparação para login via **Firebase Auth** (e-mail/senha e login social) integrado ao banco PostgreSQL no **Supabase** via **Prisma ORM**.
- **Paridade multiplataforma**: mesma física, mesmas regras de combate e mesmo protocolo de rede entre celular e PC.
- **Progressão e inventário extensível**: cadastro de jogadores por nome em `database/usuarios.json` com inventário inicial de armas e escudos e catálogo preparado para novas aquisições.
- **Personalização avançada**: ajustes detalhados de gráficos, controles (remapeamento de teclas e editor visual de botões touch), áudio e taxa de rede.

## 3. Personas e Casos de Uso
- **Jogador Casual (Mobile/PC)**: cadastra seu nick, escolhe uma aparência e enfrenta o robô em até 4 dificuldades.
- **Jogador Competitivo / Amigos**: cria uma sala online, compartilha o código de 4 caracteres e duela 1v1 em tempo real.
- **Operador / Testador**: utiliza o sistema de resgate de código para desbloquear aparência exclusiva (`minecraft_azul`) e selo de verificação (`✔️`).

## 4. Requisitos Funcionais

### 4.1. Cadastro, Perfil e Persistência (`database/` + `api/`)
- Na primeira execução (quando não há nome salvo), o jogador escolhe seu nick em `#screen-name` (máximo de 16 caracteres, salvo sem o caractere de selo `✔️`).
- O cadastro registra o usuário em `database/usuarios.json` (quando servido por `api/server.js`) e em `localStorage` (`pvp_livre_db_v1`), criando automaticamente seu inventário inicial com `espada_ferro` e `escudo_madeira` a partir de `database/catalogo.json`.
- Resultados de partidas atualizam estatísticas (`partidas`, `vitorias`, `derrotas`) e saldo de `moedas` (`+25` por vitória, `+10` por derrota) para futuras compras/desbloqueios.
- Preferências de vídeo, controles, áudio e rede são salvas em `localStorage` na chave `pvp_livre_v3`, com migração das chaves legadas `pvp_swords_online_v1` e `pvp_swords_mobile_v1`.

### 4.2. Aparências (Skins)
Quatro aparências desenhadas em tempo real:
1. **Guerreiro de Armadura** (`guerreiro`) — aço polido, capa e penacho.
2. **Robô Cibernético** (`cyber`) — liga escura e visor/núcleo emissivos.
3. **Mago Sombrio** (`mago`) — vestes pesadas, capuz e olhos brilhantes.
4. **Minecraft Azul** (`minecraft_azul`) — skin pixel-art exclusiva de operador, liberada apenas após resgate de código válido.

### 4.3. Modos de Jogo
- **Jogar com o Robô (`bot`)**: 4 níveis de dificuldade (`fácil`, `médio`, `difícil`, `impossível`), com pausa real (`ESC` ou `#btn-pausa`).
- **Jogar Online (`online`)**: criação de sala com código aleatório de 4 caracteres (`A-Z0-9`) ou entrada por código via WebSocket (PieSocket), com tela de erro (`#screen-error`) e recuperação rápida.

### 4.4. Mecânicas de Combate, Armas e Escudos
- Arena virtual fixa de `1920 × 1080`, passo de física fixo a **60 ticks/segundo** (`PASSO = 1000 / 60`).
- Cada jogador inicia com **100 de HP** e alterna entre dois slots:
  - **Slot 1 — Arma (Espada)**: padrão `espada_ferro` (**8 de dano**, alcance `155`, cooldown `9` ticks), extensível via equipamento no inventário (`database/catalogo.json`).
  - **Slot 2 — Escudo**: padrão `escudo_madeira` (**2 de dano** ao atacar e **anula 100% do dano** recebido quando equipado durante o golpe adversário).
- Ao zerar o HP de um lutador, dispara ragdoll/gore (quando ativo), som de vitória/derrota, registro da partida em `PvpAPI` e retorno automático ao menu após ~5 segundos ou clique/toque.

### 4.5. Clima, Resgate de Códigos e Configurações
- **7 climas**: `Manhã clara`, `Pôr do sol`, `Céu nublado`, `Tempestade`, `Noite estrelada`, `Névoa da manhã` e `Chuva fina`.
- **Resgate de códigos**: validação por SHA-256 (`pvp|<CODIGO>`), remoção com `<off` e bloqueio de 15s após 5 erros.
- **Configurações**: 4 abas (`Gráficos`, `Controles`, `Áudio`, `Jogo`) com preset automático adaptativo (`autoQualidade`).

## 5. Requisitos Não Funcionais
- **Modularidade**: código do cliente separado por responsabilidade em `scripts/` e `css/`, e persistência/API isoladas em `database/` e `api/`.
- **Zero dependências externas**: funciona com Node.js padrão e navegador moderno sem instalação de pacotes de terceiros.
- **Compatibilidade offline**: funciona integralmente em `file://` com fallback em `localStorage` no modo contra o robô.
