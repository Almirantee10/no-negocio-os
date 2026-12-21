create or replace function core.orc_item_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare v uuid := coalesce(new.orcamento_id, old.orcamento_id); k text := 'app.orc_bump_' || replace(v::text, '-', '_');
begin
  if coalesce(current_setting(k, true), '') = '' then
    update public.orcamentos set versao = versao + 1, status = 'enviado' where id = v and status in ('enviado','visualizado');
    if found then perform set_config(k, '1', true); end if;
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.salvar_itens_orcamento(p_orc uuid, p_itens jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare e uuid;
begin
  select empresa_id into e from public.orcamentos where id = p_orc;
  if e is null then raise exception 'orçamento não encontrado' using errcode = '42501'; end if;
  delete from public.orcamento_itens where orcamento_id = p_orc;
  insert into public.orcamento_itens(empresa_id, orcamento_id, tipo, produto_id, descricao, qtd, valor_unit, custo_unit)
  select e, p_orc, x.tipo, x.produto_id, x.descricao, x.qtd, x.valor_unit, coalesce(x.custo_unit, 0)
  from jsonb_to_recordset(p_itens) as x(tipo text, produto_id uuid, descricao text, qtd numeric, valor_unit numeric, custo_unit numeric);
end $$;

create or replace function public.salvar_itens_os(p_os uuid, p_itens jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare e uuid;
begin
  select empresa_id into e from public.ordens_servico where id = p_os;
  if e is null then raise exception 'O.S. não encontrada' using errcode = '42501'; end if;
  delete from public.os_itens where os_id = p_os;
  insert into public.os_itens(empresa_id, os_id, tipo, produto_id, descricao, qtd, valor_unit, custo_unit)
  select e, p_os, x.tipo, x.produto_id, x.descricao, x.qtd, x.valor_unit, coalesce(x.custo_unit, 0)
  from jsonb_to_recordset(p_itens) as x(tipo text, produto_id uuid, descricao text, qtd numeric, valor_unit numeric, custo_unit numeric);
end $$;

revoke execute on function public.salvar_itens_orcamento(uuid, jsonb), public.salvar_itens_os(uuid, jsonb) from public, anon;
grant execute on function public.salvar_itens_orcamento(uuid, jsonb), public.salvar_itens_os(uuid, jsonb) to authenticated;
