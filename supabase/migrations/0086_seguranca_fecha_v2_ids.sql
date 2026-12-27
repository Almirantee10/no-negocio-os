-- Auditoria de segurança: v2_ids aceitava empresa/tabela arbitrárias de qualquer usuário logado. Só a função interna cadastros_semear_v3 a usa.
revoke execute on function public.v2_ids(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.v2_ids(uuid, text, jsonb) to service_role;
