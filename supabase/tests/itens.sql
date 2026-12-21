create or replace function tests.itens() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ub uuid := tests.mk_user(); ea uuid; ca uuid := gen_random_uuid(); orc uuid := gen_random_uuid(); os1 uuid := gen_random_uuid(); n int; r record; ok boolean;
begin
 ea := tests.mk_empresa(ua); perform tests.mk_empresa(ub);
 insert into public.clientes(id,empresa_id,nome) values (ca,ea,'C');
 perform tests.as_user(ua);
 insert into public.orcamentos(id,empresa_id,cliente_id) values (orc,ea,ca);
 perform public.salvar_itens_orcamento(orc,'[{"tipo":"servico","descricao":"A","qtd":1,"valor_unit":100},{"tipo":"peca","descricao":"B","qtd":2,"valor_unit":10,"custo_unit":4}]'::jsonb);
 select count(*) into n from public.orcamento_itens where orcamento_id=orc; assert n=2,'2 itens';
 update public.orcamentos set status='enviado' where id=orc;
 perform public.salvar_itens_orcamento(orc,'[{"tipo":"servico","descricao":"A","qtd":1,"valor_unit":120},{"tipo":"peca","descricao":"B","qtd":1,"valor_unit":10},{"tipo":"material","descricao":"C","qtd":3,"valor_unit":5}]'::jsonb);
 select versao,status into r from public.orcamentos where id=orc; assert r.versao=2 and r.status='enviado','troca de itens em lote incrementa versao uma vez, viu '||r.versao;
 select count(*) into n from public.orcamento_itens where orcamento_id=orc; assert n=3,'itens substituidos';
 insert into public.ordens_servico(id,empresa_id,cliente_id) values (os1,ea,ca);
 perform public.salvar_itens_os(os1,'[{"tipo":"servico","descricao":"X","qtd":2,"valor_unit":50}]'::jsonb);
 perform public.salvar_itens_os(os1,'[{"tipo":"servico","descricao":"Y","qtd":1,"valor_unit":70}]'::jsonb);
 select total into r from public.os_totais where os_id=os1; assert r.total=70,'itens da OS substituidos';
 perform tests.as_user(ub);
 ok:=false; begin perform public.salvar_itens_os(os1,'[]'::jsonb); exception when insufficient_privilege then ok:=true; end; assert ok,'B nao altera itens da OS de A';
 ok:=false; begin perform public.salvar_itens_orcamento(orc,'[]'::jsonb); exception when insufficient_privilege then ok:=true; end; assert ok,'B nao altera itens do orcamento de A';
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
