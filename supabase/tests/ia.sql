create or replace function tests.ia() returns void language plpgsql as $$
declare ua uuid := tests.mk_user(); ub uuid := tests.mk_user(); ea uuid; eb uuid; r int; ok boolean; n int;
begin
 ea := tests.mk_empresa(ua); eb := tests.mk_empresa(ub);
 perform tests.as_user(ua);
 r := public.reservar_uso_ia(ea); assert r = 299, 'trial profissional_ia: restam 299, viu '||r;
 perform tests.as_admin();
 update public.planos set ia_limite_mes = 2 where codigo = 'profissional_ia';
 perform tests.as_user(ua);
 r := public.reservar_uso_ia(ea); assert r = 0, 'segunda reserva restam 0';
 ok := false; begin perform public.reservar_uso_ia(ea); exception when sqlstate 'LIA01' then ok := true; end; assert ok, 'limite excedido bloqueia';
 perform tests.as_admin(); select count(*) into n from public.uso_ia where empresa_id = ea; assert n = 2, 'so 2 usos registrados (bloqueado nao conta)';
 update public.assinaturas set plano_id = (select id from public.planos where codigo='autonomo') where empresa_id = ea;
 perform tests.as_user(ua);
 ok := false; begin perform public.reservar_uso_ia(ea); exception when sqlstate 'LIA01' then ok := true; end; assert ok, 'plano sem IA bloqueia';
 perform tests.as_user(ub);
 ok := false; begin perform public.reservar_uso_ia(ea); exception when insufficient_privilege then ok := true; end; assert ok, 'outra empresa nao reserva';
 perform tests.as_admin();
 raise exception 'TESTES_OK';
end $$;
