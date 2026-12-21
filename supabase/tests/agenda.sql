create or replace function tests.agenda() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ut uuid := tests.mk_user(); ut2 uuid := tests.mk_user(); ea uuid; ca uuid := gen_random_uuid();
 o1 uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); o3 uuid := gen_random_uuid(); o4 uuid := gen_random_uuid(); a1 uuid := gen_random_uuid(); n int; ok boolean; r record;
begin
 ea := tests.mk_empresa(ua);
 insert into public.membros(empresa_id,user_id,papel) values (ea,ut,'tecnico'),(ea,ut2,'tecnico');
 insert into public.clientes(id,empresa_id,nome) values (ca,ea,'Cli');
 perform tests.as_user(ua);
 insert into public.ordens_servico(id,empresa_id,cliente_id,descricao) values (o1,ea,ca,'1'),(o2,ea,ca,'2'),(o3,ea,ca,'3'),(o4,ea,ca,'4');
 insert into public.agendamentos(id,empresa_id,os_id,tecnico_id,inicio,fim) values (a1,ea,o1,ut,'2030-03-04 09:00-03','2030-03-04 10:00-03');
 select status,tecnico_id,previsto_em into r from public.ordens_servico where id=o1; assert r.status='agendada' and r.tecnico_id=ut and r.previsto_em='2030-03-04 09:00-03','OS vira agendada com tecnico e previsao';
 ok:=false; begin insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o2,ut,'2030-03-04 09:30-03','2030-03-04 10:30-03'); exception when exclusion_violation then ok:=true; end; assert ok,'conflito mesmo tecnico deve falhar';
 insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o2,ut2,'2030-03-04 09:30-03','2030-03-04 10:30-03');
 insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o3,ut,'2030-03-04 10:00-03','2030-03-04 11:00-03');
 ok:=false; begin insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o4,ut,'2030-03-04 12:00-03','2030-03-04 12:00-03'); exception when check_violation then ok:=true; end; assert ok,'fim deve ser depois do inicio';
 select count(*) into n from public.agenda_ocupada(ut,'2030-03-04'); assert n=2,'ocupados do dia, viu '||n;
 update public.agendamentos set inicio='2030-03-04 14:00-03', fim='2030-03-04 15:00-03' where id=a1;
 select count(*) into n from public.agendamentos where id=a1 and os_id=o1; assert n=1,'reagendar mantem OS';
 insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o4,ut,'2030-03-04 09:00-03','2030-03-04 10:00-03');
 update public.agendamentos set ativo=false where id=a1;
 insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o1,ut,'2030-03-04 14:30-03','2030-03-04 15:30-03');
 perform tests.as_user(ut);
 select count(*) into n from public.agendamentos where tecnico_id=ut2; assert n=0,'tecnico nao ve agenda alheia';
 select count(*) into n from public.agendamentos where tecnico_id=ut; assert n>=1,'tecnico ve a propria agenda';
 ok:=false; begin insert into public.agendamentos(empresa_id,os_id,tecnico_id,inicio,fim) values (ea,o2,ut,'2030-03-05 09:00-03','2030-03-05 10:00-03'); exception when insufficient_privilege then ok:=true; end; assert ok,'tecnico nao agenda';
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
