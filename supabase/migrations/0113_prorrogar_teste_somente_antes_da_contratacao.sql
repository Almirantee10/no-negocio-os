-- Estender teste: só vale para quem ainda não contratou (assinante ativo não volta a "em teste").
-- (Aplicado no banco por patch da função admin_acao_acesso: acrescenta a verificação no ramo 'prorrogar'.)
do $$ declare d text; n text; begin
 d := pg_get_functiondef('public.admin_acao_acesso(uuid,text,text,timestamptz,int)'::regprocedure);
 if position('já é assinante' in d) > 0 then return; end if;
 n := replace(d, E'elsif p_tipo = ''prorrogar'' then\n    if coalesce(p_dias, 0) < 1 or p_dias > 365 then raise exception ''Informe de 1 a 365 dias.''; end if;', E'elsif p_tipo = ''prorrogar'' then\n    if coalesce(p_dias, 0) < 1 or p_dias > 365 then raise exception ''Informe de 1 a 365 dias.''; end if;\n    if a.contratada_em is not null or a.status in (''ativa'',''vencida'',''cancelada'') then raise exception ''Esta empresa já é assinante: o teste só pode ser estendido antes da contratação.''; end if;');
 if n = d then raise exception 'padrão não encontrado'; end if;
 execute n;
end $$;
