create or replace function tests.clientes() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ub uuid := tests.mk_user(); ut uuid := tests.mk_user(); ea uuid; eb uuid; ca uuid := gen_random_uuid(); n int; ok boolean;
begin
 ea := tests.mk_empresa(ua); eb := tests.mk_empresa(ub);
 insert into public.membros(empresa_id,user_id,papel) values (ea,ut,'tecnico');
 perform tests.as_user(ua);
 insert into public.clientes(id,empresa_id,nome,doc,whatsapp) values (ca,ea,'João Silva','12345678901','11999990000');
 insert into public.clientes(id,empresa_id,nome,doc) values (ca,ea,'João Silva','12345678901') on conflict (id) do nothing;
 select count(*) into n from public.clientes; assert n=1, 'upsert idempotente, viu '||n;
 ok:=false; begin insert into public.clientes(empresa_id,nome,doc) values (ea,'Outro','12345678901'); exception when unique_violation then ok:=true; end; assert ok,'doc duplicado na mesma empresa deve falhar';
 ok:=false; begin insert into public.clientes(empresa_id,nome,whatsapp) values (ea,'Outro','11999990000'); exception when unique_violation then ok:=true; end; assert ok,'whatsapp duplicado deve falhar';
 insert into public.enderecos(empresa_id,cliente_id,rotulo,logradouro) values (ea,ca,'Casa','Rua A');
 insert into public.equipamentos(empresa_id,cliente_id,categoria,nome,marca) values (ea,ca,'Ar-condicionado','Split 12000','LG');
 select count(*) into n from public.equipamentos where qr_token is not null and length(qr_token)>=32; assert n=1,'qr_token gerado';
 perform tests.as_user(ub);
 insert into public.clientes(empresa_id,nome,doc) values (eb,'João Silva','12345678901');
 select count(*) into n from public.clientes where id=ca; assert n=0,'B nao ve cliente de A';
 ok:=false; begin insert into public.equipamentos(empresa_id,cliente_id,nome) values (eb,ca,'X'); exception when foreign_key_violation then ok:=true; end; assert ok,'FK cruzada entre empresas bloqueada';
 ok:=false; begin insert into public.clientes(empresa_id,nome) values (ea,'Invasor'); exception when insufficient_privilege then ok:=true; end; assert ok,'B nao insere em A';
 perform tests.as_user(ut);
 select count(*) into n from public.clientes; assert n=1,'tecnico le clientes da empresa';
 ok:=false; begin insert into public.clientes(empresa_id,nome) values (ea,'T'); exception when insufficient_privilege then ok:=true; end; assert ok,'tecnico nao grava cliente';
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
