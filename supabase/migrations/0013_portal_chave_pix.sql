-- Inclui a chave Pix da empresa no retorno publico do portal do orcamento.
do $$ declare d text; begin
  select pg_get_functiondef('core.portal_orc_json(uuid)'::regprocedure) into d;
  if position('chave_pix' in d) = 0 then
    d := replace(d, '''logo_path'', e.logo_path', '''logo_path'', e.logo_path, ''chave_pix'', e.chave_pix');
    execute d;
  end if;
end $$;
