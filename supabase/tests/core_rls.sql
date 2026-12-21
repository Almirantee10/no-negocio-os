-- Teste de RLS do core. Roda tudo e termina com RAISE 'TESTES_OK' (rollback). Qualquer falha levanta outro erro.
do $$
declare ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid(); uc uuid := gen_random_uuid(); ut uuid := gen_random_uuid();
 ea uuid; eb uuid; n int; ok boolean; td timestamptz;
begin
 insert into auth.users(id,email) values (ua,'a@t.com'),(ub,'b@t.com'),(uc,'c@t.com'),(ut,'t@t.com');
 perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
 set local role authenticated;
 ea := public.criar_empresa('{"nome":"Empresa A","responsavel":"A"}'::jsonb);
 perform set_config('request.jwt.claims', json_build_object('sub',ub,'role','authenticated')::text, true);
 eb := public.criar_empresa('{"nome":"Empresa B","responsavel":"B"}'::jsonb);
 -- A so ve a propria empresa
 perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
 select count(*) into n from public.empresas; assert n=1, 'A deve ver 1 empresa, viu '||n;
 select count(*) into n from public.empresas where id=eb; assert n=0, 'A nao pode ver empresa B';
 select count(*) into n from public.membros; assert n=1, 'A ve so seu membro';
 -- trial de 7 dias
 select trial_fim into td from public.assinaturas where empresa_id=ea;
 assert td > now()+interval '6 days 23 hours' and td < now()+interval '7 days 1 hour', 'trial 7 dias';
 -- A nao insere membro na empresa B
 ok := false;
 begin insert into public.membros(empresa_id,user_id,papel) values (eb,uc,'tecnico'); exception when insufficient_privilege then ok := true; end;
 assert ok, 'A nao pode inserir membro em B';
 -- A nao altera planos
 update public.planos set preco_mensal=0; get diagnostics n = row_count; assert n=0, 'A nao altera planos';
 -- A (proprietario) adiciona tecnico
 insert into public.membros(empresa_id,user_id,papel) values (ea,ut,'tecnico');
 assert core.tem_permissao(ea,'financeiro.ver'), 'proprietario ve financeiro';
 -- tecnico
 perform set_config('request.jwt.claims', json_build_object('sub',ut,'role','authenticated')::text, true);
 assert not core.tem_permissao(ea,'financeiro.ver'), 'tecnico sem financeiro';
 assert not core.tem_permissao(eb,'os.editar'), 'tecnico sem acesso a B';
 ok := false;
 begin insert into public.membros(empresa_id,user_id,papel) values (ea,uc,'gestor'); exception when insufficient_privilege then ok := true; end;
 assert ok, 'tecnico nao gerencia equipe';
 -- usuario sem vinculo
 perform set_config('request.jwt.claims', json_build_object('sub',uc,'role','authenticated')::text, true);
 select count(*) into n from public.empresas; assert n=0, 'C sem empresas';
 -- permissao extra concedida
 reset role;
 update public.membros set permissoes_extra='{"financeiro.ver":true}' where empresa_id=ea and user_id=ut;
 set local role authenticated;
 perform set_config('request.jwt.claims', json_build_object('sub',ut,'role','authenticated')::text, true);
 assert core.tem_permissao(ea,'financeiro.ver'), 'permissao extra vale';
 -- membro removido perde acesso
 reset role; update public.membros set ativo=false where empresa_id=ea and user_id=ut; set local role authenticated;
 select count(*) into n from public.empresas; assert n=0, 'removido nao ve empresa';
 assert not core.tem_permissao(ea,'financeiro.ver'), 'removido sem permissao';
 reset role;
 raise exception 'TESTES_OK';
end $$;
