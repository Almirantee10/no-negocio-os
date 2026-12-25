-- Histórico de alterações da O.S.: registra mudanças de prioridade e de responsável (quem, quando, antes e depois).
create or replace function core.os_log_alteracoes() returns trigger language plpgsql security definer set search_path = public, core, pg_temp as $$
begin
  if new.prioridade is distinct from old.prioridade then
    insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, user_id) values (new.empresa_id, new.id, 'prioridade', old.prioridade, new.prioridade, auth.uid());
  end if;
  if new.tecnico_id is distinct from old.tecnico_id then
    insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, user_id) values (new.empresa_id, new.id, 'responsavel', old.tecnico_id::text, new.tecnico_id::text, auth.uid());
  end if;
  return new;
end $$;
revoke execute on function core.os_log_alteracoes() from public, anon, authenticated;
drop trigger if exists t_os_log_alteracoes on public.ordens_servico;
create trigger t_os_log_alteracoes after update of prioridade, tecnico_id on public.ordens_servico for each row execute function core.os_log_alteracoes();
