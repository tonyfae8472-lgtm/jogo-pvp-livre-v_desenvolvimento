-- Pacote exclusivo de operador (Minecraft Azul + itens + selo) armazenado apenas no Supabase com RLS

alter table public.perfis add column if not exists operador boolean not null default false;

create or replace function public.perfis_protege()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();

  -- Somente SQL Editor / service role (auth.uid() nulo) pode conceder ou alterar operador
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.operador := false;
  elsif tg_op = 'UPDATE' and auth.uid() is not null then
    new.operador := old.operador;
  end if;

  -- Idade só pode ser definida uma vez (admin via SQL Editor, com auth.uid() nulo, pode alterar)
  if tg_op = 'UPDATE' and auth.uid() is not null and old.idade is not null then
    new.idade    := old.idade;
    new.menor_16 := old.menor_16;
  elsif new.idade is not null then
    new.menor_16 := (new.idade < 16);
  end if;

  -- Menor de 16: sangue e partes do corpo (gore) sempre desativados
  if new.menor_16 then
    new.configuracoes := coalesce(new.configuracoes, '{}'::jsonb) ||
      jsonb_build_object('video',
        coalesce(new.configuracoes->'video', '{}'::jsonb) || '{"sangue":false,"gore":false}'::jsonb);
  end if;
  return new;
end $$;

-- Libera operador exclusivamente para a conta do proprietário (@tony_game8472)
update public.perfis
set operador = true
where id = '4611d62d-011b-4081-aed8-209d64e147e5';

create table if not exists public.pacotes_operador (
  id              text primary key,
  nome            text not null,
  html_personagem text not null,
  html_espada     text not null,
  html_escudo     text not null,
  css             text not null,
  js              text not null,
  selo_token      text not null,
  ativo           boolean not null default true,
  atualizado_em   timestamptz not null default now()
);

alter table public.pacotes_operador enable row level security;
drop policy if exists pacotes_operador_select on public.pacotes_operador;
create policy pacotes_operador_select on public.pacotes_operador
  for select to authenticated
  using (
    ativo = true
    and exists (
      select 1 from public.perfis p
      where p.id = auth.uid() and p.operador = true
    )
  );

notify pgrst, 'reload schema';
