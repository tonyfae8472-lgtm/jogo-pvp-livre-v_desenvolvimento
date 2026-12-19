# Evolução Contínua do Agente de Suporte 24h — PvP Livre

> Navegação: [Índice Docs](README.md) · [Regras Invioláveis](REGRAS.md) · [Arquitetura](ARCHITECTURE.md) · [API](API.md) · [Database](DATABASE.md)

Este documento registra cada ciclo diário de melhoria do agente de Suporte 24h (`frontend/chat/`), cobrindo da **rede neural** até a **base de conhecimento local + Supabase PostgreSQL**.

---

## Ciclo 1 — Concluído (2026-12-19)

### O que foi evoluído
1. **Rede Neural e Corretor Fuzzy (`frontend/chat/engine/rede-neural.js`):**
   - **Damerau-Levenshtein distância 1:** `dist1(a, b)` agora corrige também transposições adjacentes (ex.: `paetnte` → `patente`, `meote` → `emote`, `esucdo` → `escudo`).
   - **`MAPA_ERROS` expandido:** adicionadas variações comuns para `patentes`, `maestria`, `soberano`, `recruta`, `soldado`, `veterano`, `campeao`, `privacidade`, `tampar`, `ocultar`, `emotes`, `farpa`, `reliquias`, `sangue`, `criador` e `temporadas`.
   - **TF-IDF (IDF suavizado) + Normalização L2:** termos discriminativos passam a ter peso maior que palavras genéricas (`como`, `jogo`).
   - **Early Stopping por convergência:** encerramento automático a partir da época `20` quando `acuraciaTreino >= 0.992` e `perdaFinal < 0.09`.
   - **Margem e Diagnóstico:** `prever()` agora retorna `margem` (`top1 - top2`), e foi adicionado `obterDiagnostico()`.

2. **Base de Conhecimento e Dataset (`frontend/chat/data/`):**
   - Adicionados **3 novos tópicos oficiais** em `base-conhecimento.js`:
     - `maestria_patentes` (escada piramidal 15 degraus, pontuação `+25`/`+10`/`+5..+15`, teto `+40`, transbordo, anti-farm, Pirâmide/Régua, "Onde estou" e Histórico Mensal `-5`).
     - `privacidade_inspecao` (`Tudo privado`, 9 controles individuais, `Ocultar para amigos dos amigos`, modal "Ver detalhes" e "Tampar específico"/"Tampar tudo").
     - `emotes_pos_luta` (3 emotes cosméticos, disparo automático bot/online via PieSocket e janela anti-skip).
   - Atualizados tópicos existentes:
     - `sobre_criador` (`@tony_game8472` e página oficial).
     - `config_sangue_gore` (slider `0%–100%`, padrão `5%` recomendado para aparelhos mais fracos, trava `< 16`).
     - `indef_regras` (escudo exclusivamente defensivo, `0` de dano, bloqueio `100%` frontal e vulnerável pelas costas).
   - Adicionados **4 grupos** em `dataset-treino.js`: `maestria_patentes`, `privacidade_inspecao`, `emotes_pos_luta` e `reliquias_combate`.

3. **Motor de Decisão (`frontend/chat/engine/motor-decisao.js`):**
   - Desambiguação limpa para `maestria_patentes`, `privacidade_inspecao` e `emotes_pos_luta`.
   - Calibração do limiar pós-IDF+L2 (`0.34` para `<= 2` palavras e `0.30` para demais), reduzindo falsos positivos fora de domínio.
   - No **Nível 3 (`fora_mapeamento`)**, sugestões automáticas de até 2 tópicos oficiais próximos quando `confianca >= 0.12` (sem inventar respostas).

4. **Sincronização Supabase (`frontend/chat/supabase/migrar-base-conhecimento.mjs`):**
   - Classificação de categorias atualizada e upsert idempotente executado no Supabase PostgreSQL:
     - `chat_base_conhecimento`: **61** registros
     - `chat_respostas_variaveis`: **18** registros
     - `chat_topicos_indefinidos`: **7** registros
     - `chat_dataset_treino`: **77** registros

### Métricas Reais Medidas (Ciclo 1)
- `intents`: **77**
- `numFeatures`: **4048**
- `amostras`: **612**
- `epocasExecutadas`: **20** (parada antecipada por convergência)
- `acuraciaTreino`: **1.0000 (100%)**
- `perdaFinal`: **0.0277**
- `tempoTreinoMs`: **490 ms**
- `usaIdf`: **true**

---

## Roadmap Diário (Próximos Ciclos)

| Ciclo | Foco | Entregáveis Planejados |
| :--- | :--- | :--- |
| **Ciclo 2** | **Qualidade & Avaliação Real (Out-of-Sample)** | Criar script de validação cruzada *k-fold* + matriz de confusão e lista de frases reais "não vistas" para detectar intents que mais se confundem. |
| **Ciclo 3** | **Busca Semântica Comunitária (BM25)** | Evoluir `buscarNaBaseComunitaria()` de sobreposição simples de tokens para ranking **BM25** com radicais leves em PT-BR (mantendo trava `status = 'aprovado'` e aviso obrigatório). |
| **Ciclo 4** | **Cache de Pesos Pré-Treinados** | Serializar pesos `W1`/`b1`/`W2`/`b2`/`idf`/`vocab` em JSON compactado versionado por hash do dataset para reduzir inicialização no navegador/celular para `< 50 ms`. |
| **Ciclo 5** | **Memória Multi-Turno Inteligente** | Resolver pronomes/referências de tópicos recentes (`"ele"`, `"disso"`, `"e o preço?"`) usando janela ponderada dos últimos 3 turnos em vez de apenas `ultimoTopicoBase`. |
| **Ciclo 6** | **Curadoria Anônima de Lacunas** | Painel/relatório agregado (100% sem PII/UID/IP) das categorias que mais caem em `fora_mapeamento` para alimentar novos exemplos de `dataset-treino.js` e `base-conhecimento.js`. |
