-- Tabela central de configurações no Supabase + revogação de RPCs anônimas de escrita de cota
create table if not exists public.configuracoes_app (
  chave         text primary key,
  valor         jsonb not null,
  publica       boolean not null default false,
  atualizado_em timestamptz not null default now()
);

alter table public.configuracoes_app enable row level security;

revoke insert, update, delete, truncate on table public.configuracoes_app from anon, authenticated;
grant select on table public.configuracoes_app to anon, authenticated;

drop policy if exists "Leitura publica de configuracoes_app" on public.configuracoes_app;
create policy "Leitura publica de configuracoes_app"
  on public.configuracoes_app
  for select
  to anon, authenticated
  using (publica = true);

-- Impede chamadas diretas de anon às RPCs de cota da IA (consumo somente via backend Express)
revoke execute on function public.suporte_ia_consumir_tokens(text, int, uuid, text, text, text) from anon;
revoke execute on function public.suporte_ia_consultar_cota(text, uuid, text, text, text) from anon;

notify pgrst, 'reload schema';
