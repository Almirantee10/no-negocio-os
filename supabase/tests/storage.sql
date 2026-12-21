create or replace function tests.storage() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ub uuid := tests.mk_user(); ut uuid := tests.mk_user(); ea uuid; eb uuid; n int; ok boolean;
begin
 ea := tests.mk_empresa(ua); eb := tests.mk_empresa(ub);
 insert into public.membros(empresa_id,user_id,papel) values (ea,ut,'tecnico');
 perform tests.as_user(ua);
 insert into storage.objects(bucket_id,name,owner) values ('midias', ea::text||'/os1/foto.jpg', ua);
 select count(*) into n from storage.objects where bucket_id='midias' and name like ea::text||'/%'; assert n=1,'A ve o proprio arquivo';
 perform tests.as_user(ub);
 select count(*) into n from storage.objects where bucket_id='midias' and name like ea::text||'/%'; assert n=0,'B nao ve arquivo de A';
 ok:=false; begin insert into storage.objects(bucket_id,name,owner) values ('midias', ea::text||'/os1/invasor.jpg', ub); exception when insufficient_privilege then ok:=true; end; assert ok,'B nao grava na pasta de A';
 ok:=false; begin insert into storage.objects(bucket_id,name,owner) values ('midias', 'nao-e-uuid/x.jpg', ub); exception when insufficient_privilege then ok:=true; end; assert ok,'pasta invalida negada';
 perform tests.as_user(ut);
 insert into storage.objects(bucket_id,name,owner) values ('midias', ea::text||'/os1/tec.jpg', ut);
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
