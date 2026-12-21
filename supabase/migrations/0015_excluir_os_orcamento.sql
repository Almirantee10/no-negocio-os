-- Exclusão controlada de O.S. e orçamentos. Só proprietário/gestor (os.ver_todas + os.editar).
-- Bloqueia quando há pagamento registrado (histórico financeiro não pode sumir) ou orçamento vinculado a O.S.
create or replace function public.excluir_os(p_os uuid) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare v_emp uuid; v_num int;
begin
  select empresa_id, numero into v_emp, v_num from public.ordens_servico where id = p_os;
  if v_emp is null or not core.tem_permissao(v_emp, 'os.ver_todas') or not core.tem_permissao(v_emp, 'os.editar') then
    raise exception 'O.S. não encontrada ou sem permissão para excluir' using errcode = '42501';
  end if;
  if exists (select 1 from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id and pa.empresa_id = pg.empresa_id
             join public.contas_receber c on c.id = pa.conta_id and c.empresa_id = pa.empresa_id where c.os_id = p_os and c.empresa_id = v_emp) then
    raise exception 'Esta O.S. tem recebimento registrado e não pode ser excluída.' using errcode = 'LEX01';
  end if;
  delete from public.pagamentos where parcela_id in (select pa.id from public.parcelas pa join public.contas_receber c on c.id = pa.conta_id and c.empresa_id = pa.empresa_id where c.os_id = p_os and c.empresa_id = v_emp);
  delete from public.parcelas where conta_id in (select id from public.contas_receber where os_id = p_os and empresa_id = v_emp);
  delete from public.contas_receber where os_id = p_os and empresa_id = v_emp;
  delete from public.portal_tokens where alvo_id = p_os and empresa_id = v_emp;
  delete from public.ordens_servico where id = p_os and empresa_id = v_emp;
end $$;
revoke execute on function public.excluir_os(uuid) from public, anon;
grant execute on function public.excluir_os(uuid) to authenticated;

create or replace function public.excluir_orcamento(p_orc uuid) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare v_emp uuid;
begin
  select empresa_id into v_emp from public.orcamentos where id = p_orc;
  if v_emp is null or not core.tem_permissao(v_emp, 'os.ver_todas') or not core.tem_permissao(v_emp, 'os.editar') then
    raise exception 'Orçamento não encontrado ou sem permissão para excluir' using errcode = '42501';
  end if;
  if exists (select 1 from public.ordens_servico where orcamento_id = p_orc and empresa_id = v_emp) then
    raise exception 'Este orçamento já gerou uma O.S. Exclua a O.S. primeiro.' using errcode = 'LEX02';
  end if;
  delete from public.portal_tokens where alvo_id = p_orc and empresa_id = v_emp;
  delete from public.orcamentos where id = p_orc and empresa_id = v_emp;
end $$;
revoke execute on function public.excluir_orcamento(uuid) from public, anon;
grant execute on function public.excluir_orcamento(uuid) to authenticated;
