-- Acrescenta à análise de gestão os orçamentos aprovados por mês (evolução mensal/anual). Só leitura.
do $$ declare v text; begin
  select pg_get_functiondef(p.oid) into v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'gestao_analise';
  if v is null or position('orcamentos_por_mes' in v) > 0 then return; end if;
  v := replace(v, '''servicos_top'', (select', '''orcamentos_por_mes'', (select coalesce(jsonb_agg(jsonb_build_object(''mes'', m, ''n'', n) order by m), ''[]''::jsonb) from (select to_char(q.aprovado_em at time zone ''America/Sao_Paulo'', ''YYYY-MM'') m, count(*)::int n from public.orcamentos q left join os o on o.id = q.os_id where q.empresa_id = p_empresa and q.status = ''aprovado'' and q.aprovado_em is not null and (q.aprovado_em at time zone ''America/Sao_Paulo'')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico) and (p_categoria is null or o.id is not null) group by 1) s),
    ''servicos_top'', (select');
  execute v;
end $$;
