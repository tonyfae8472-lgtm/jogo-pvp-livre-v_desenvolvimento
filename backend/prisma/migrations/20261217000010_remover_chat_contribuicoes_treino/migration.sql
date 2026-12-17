-- Remove RPC e tabela de contribuições de treino dos jogadores
drop function if exists public.suporte_ia_registrar_contribuicao(text, text, text, jsonb, uuid, text, text, text);
drop table if exists public.chat_contribuicoes_treino;

notify pgrst, 'reload schema';
