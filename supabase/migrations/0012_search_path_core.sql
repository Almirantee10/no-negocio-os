do $$ declare f record; begin
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='core' and p.proname in ('orc_before','os_before','transicao_ok','dividir') loop
  execute format('alter function %s set search_path = public, core, pg_temp', f.sig);
 end loop; end $$;
