create or replace function tests.catalogo() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ub uuid := tests.mk_user(); ut uuid := tests.mk_user(); ea uuid; eb uuid; n int; ok boolean;
begin
 ea := tests.mk_empresa(ua); eb := tests.mk_empresa(ub);
 insert into public.membros(empresa_id,user_id,papel) values (ea,ut,'tecnico');
 perform tests.as_user(ua);
 insert into public.produtos(empresa_id,codigo,descricao,tipo,custo,venda) values (ea,'A1','Capacitor','produto',20,45.5),(ea,null,'Mao de obra','servico',0,100),(ea,null,'Visita','servico',0,80);
 ok:=false; begin insert into public.produtos(empresa_id,codigo,descricao,venda) values (ea,'A1','Dup',1); exception when unique_violation then ok:=true; end; assert ok,'codigo duplicado na empresa falha (varios NULL permitidos)';
 perform tests.as_user(ub);
 insert into public.produtos(empresa_id,codigo,descricao,venda) values (eb,'A1','Outro',1);
 select count(*) into n from public.produtos; assert n=1,'B so ve os seus';
 perform tests.as_user(ut);
 select count(*) into n from public.produtos; assert n=3,'tecnico le catalogo da empresa';
 ok:=false; begin insert into public.produtos(empresa_id,descricao,venda) values (ea,'X',1); exception when insufficient_privilege then ok:=true; end; assert ok,'tecnico nao grava catalogo';
 perform tests.as_user(ua);
 ok:=false; begin insert into public.produtos(empresa_id,descricao,venda,custo) values (ea,'Neg',-1,0); exception when check_violation then ok:=true; end; assert ok,'preco negativo rejeitado';
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
