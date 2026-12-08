# PvP Livre

Jogo de duelo 2D em tempo real para navegador, compatível com **PC** (teclado e mouse) e **celular** (controles por toque com rotação automática para modo paisagem). Todos os gráficos, animações de personagens, climas, partículas e efeitos sonoros são gerados diretamente em código via HTML5 Canvas 2D e Web Audio API.

- **Repositório oficial**: git remote add origin [https://github.com/tonyfae8472-lgtm/jogo-pvp-livre-v_desenvolvimento.git](git remote add origin https://github.com/tonyfae8472-lgtm/jogo-pvp-livre-v_desenvolvimento.git)

## Estrutura do Projeto

```text
curso-js.prisma/
├── index.html              # Estrutura HTML (canvas, HUD, botões mobile e telas de menu)
├── package.json            # Metadados do projeto e script de inicialização da API local
├── README.md               # Guia principal do projeto
├── AGENTS.md               # Orientações e contratos para agentes e contribuidores
├── css/
│   └── style.css           # Estilos visuais, responsividade e editor de layout touch
├── scripts/
│   ├── script.js           # Motor estável atualmente carregado pelo navegador
│   └── *.js                # Refatoração modular em espera; ainda não carregada
├── api/                    # Servidor HTTP local + cliente ponte navegador <-> banco
│   ├── server.js           # Servidor Node.js nativo (arquivos estáticos + /api/*)
│   ├── rotas-usuarios.js   # Rotas REST de usuários, catálogo e inventário
│   └── cliente.js          # Cliente browser (PvpAPI) com fallback offline em localStorage
├── database/               # Persistência de usuários e itens adquiridos
│   ├── db.js               # Camada de acesso a dados em arquivos JSON
│   ├── usuarios.json       # Dados dos usuários cadastrados (nome, skin, moedas, inventário)
│   └── catalogo.json       # Catálogo de armas e escudos disponíveis/adquiríveis
└── docs/                   # Documentação detalhada
    ├── PRD.md              # Requisitos e escopo do produto
    ├── DESIGN.md           # Sistema visual, HUD, renderização procedural e áudio
    ├── ARCHITECTURE.md     # Arquitetura técnica, módulos e fluxo de estado
    ├── API.md              # Endpoints REST, protocolo WebSocket e contratos
    └── DATABASE.md         # Modelo de dados de usuários e inventário (armas e escudos)
```

## Como Executar

### 1. Servidor local (página e API REST)
Requer apenas Node.js instalado (sem `npm install`, zero dependências externas):
```bash
npm start
# ou: node api/server.js
```
Acesse `http://localhost:3000`. O motor estável funciona no navegador; a integração do jogo com o banco da API está em espera até a refatoração modular ser concluída.

### 2. Modo estático / offline
Abra `index.html` diretamente no navegador ou utilize qualquer servidor estático (`npx serve`, Live Server, `python -m http.server`). As configurações do motor são salvas no `localStorage`.

> **Nota**: o modo **Jogar Online** requer acesso à internet para conectar ao WebSocket público do PieSocket (`wss://free.blr2.piesocket.com`). O modo **Jogar com o Robô** funciona 100% offline.

### Testes
Execute os testes automatizados, sem instalar dependências:
```bash
npm test
```
Os testes verificam a sintaxe JavaScript, o carregamento dos arquivos estáticos e os endpoints básicos da API local.

### GitHub Pages
O jogo estático pode ser publicado a partir da raiz do repositório. O GitHub Pages não executa `api/server.js` nem grava em `database/`; o jogo publicado funciona offline e guarda configurações no `localStorage`. A integração com a API permanece desativada no motor estável.

## Modos de Jogo e Regras
- **Jogar com o Robô**: enfrente a IA em 4 dificuldades (`Fácil`, `Médio`, `Difícil`, `Impossível`).
- **Jogar Online**: um jogador cria a sala e compartilha o código de 4 caracteres; o outro entra com esse código.
- **Combate**:
  - **Espada (`⚔️`)**: dano base `8`.
  - **Escudo (`🛡️`)**: dano base `2` ao atacar e bloqueio conforme as regras do motor.
  - Cada duelista inicia com `100` de HP.

## Controles Padrão

### PC (Teclado e Mouse)
- **Andar**: `A` / `D`
- **Pular**: `Espaço`
- **Trocar Espada / Escudo**: `Q`
- **Atacar**: `J` ou clique na arena
- **Pausar / Voltar**: `ESC`

*(Todas as teclas podem ser remapeadas em **Configurações → Controles**.)*

### Celular / Tablet (Toque)
- **◀ / ▶**: andar
- **▲**: pular
- **🔄**: alternar espada / escudo
- **Atacar**: tocar em qualquer ponto da arena (ou ativar o botão dedicado `⚔️` nas configurações)
- Em **Configurações → Controles**, é possível ajustar tamanho, opacidade e arrastar os botões pela tela.
