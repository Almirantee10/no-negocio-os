-- Limites de usuários ativos no total: PRO 3, MASTER 10.
update public.planos set max_usuarios = 3, recursos = jsonb_set(recursos, '{0}', '"Até 3 usuários ativos no total"') where codigo = 'pro';
update public.planos set max_usuarios = 10, recursos = jsonb_set(recursos, '{0}', '"Até 10 usuários ativos no total"') where codigo = 'master';
