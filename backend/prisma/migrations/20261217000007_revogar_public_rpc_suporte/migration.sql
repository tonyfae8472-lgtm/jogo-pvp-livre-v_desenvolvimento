-- Remove permissão padrão herdada de PUBLIC para impedir chamadas diretas de anon/authenticated às RPCs de cota
revoke all on function public.suporte_ia_consumir_tokens(text, int, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.suporte_ia_consultar_cota(text, uuid, text, text, text) from public, anon, authenticated;

grant execute on function public.suporte_ia_consumir_tokens(text, int, uuid, text, text, text) to service_role;
grant execute on function public.suporte_ia_consultar_cota(text, uuid, text, text, text) to service_role;

delete from public.suporte_ia_cotas where chave_jogador = 'anon_burla';

notify pgrst, 'reload schema';
