create or replace function public.dashboard(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid default null, p_cliente uuid default null, p_categoria uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_fin boolean; v_todas boolean; r jsonb;
  abertas int; atrasadas int; concl int; hoje int; orc_pend int; fat numeric; rec numeric; arec numeric; venc numeric; desp numeric;
  v_meses jsonb; v_ids uuid[]; v_status jsonb; v_cat jsonb;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  v_fin := core.tem_permissao(p_empresa, 'financeiro.ver'); v_todas := core.tem_permissao(p_empresa, 'os.ver_todas');
  select coalesce(array_agg(o.id), '{}') into v_ids from public.ordens_servico o
   where o.empresa_id = p_empresa
     and (v_todas or o.tecnico_id = auth.uid() or o.auxiliar_id = auth.uid() or o.criado_por = auth.uid())
     and (p_tecnico is null or o.tecnico_id = p_tecnico) and (p_cliente is null or o.cliente_id = p_cliente) and (p_categoria is null or o.categoria_id = p_categoria);

  select count(*) filter (where o.status not in ('concluida','cancelada')),
         count(*) filter (where o.status not in ('concluida','cancelada') and o.previsto_em < now()),
         count(*) filter (where o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
         count(*) filter (where o.status not in ('concluida','cancelada') and (o.previsto_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date)
    into abertas, atrasadas, concl, hoje
    from public.ordens_servico o where o.id = any(v_ids);
  select count(*) into orc_pend from public.orcamentos q where v_todas and q.empresa_id = p_empresa and q.status in ('enviado','visualizado') and (p_cliente is null or q.cliente_id = p_cliente);
  select coalesce(jsonb_object_agg(status, n), '{}') into v_status from (select o.status, count(*) n from public.ordens_servico o where o.id = any(v_ids) group by o.status) s;

  r := jsonb_build_object('os_abertas', abertas, 'os_atrasadas', atrasadas, 'os_concluidas', concl, 'agendadas_hoje', hoje, 'orcamentos_pendentes', orc_pend, 'por_status', v_status);

  if v_fin then
    select coalesce(sum(t.total), 0) into fat from public.ordens_servico o join public.os_totais t on t.os_id = o.id
      where o.id = any(v_ids) and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
    select coalesce(sum(pg.valor), 0) into rec from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id join public.contas_receber c on c.id = pa.conta_id
      where pg.empresa_id = p_empresa and (pg.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
        and (c.os_id is null and p_tecnico is null and p_cliente is null and p_categoria is null or c.os_id = any(v_ids));
    select coalesce(sum(pa.valor - pa.pago), 0), coalesce(sum(pa.valor - pa.pago) filter (where pa.vencimento < current_date), 0) into arec, venc
      from public.parcelas pa join public.contas_receber c on c.id = pa.conta_id
      where pa.empresa_id = p_empresa and pa.status in ('aberta','parcial') and (c.os_id is null and p_tecnico is null and p_cliente is null and p_categoria is null or c.os_id = any(v_ids));
    select coalesce(sum(valor), 0) into desp from public.contas_pagar where empresa_id = p_empresa and status = 'paga' and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
    select coalesce(jsonb_agg(jsonb_build_object('mes', m, 'faturado', f, 'recebido', rc, 'despesas', dp) order by m), '[]') into v_meses from (
      select to_char(g, 'YYYY-MM') m,
        (select coalesce(sum(t.total),0) from public.ordens_servico o join public.os_totais t on t.os_id=o.id where o.id = any(v_ids) and o.status='concluida' and date_trunc('month', o.finalizado_em at time zone 'America/Sao_Paulo') = g) f,
        (select coalesce(sum(pg.valor),0) from public.pagamentos pg where pg.empresa_id=p_empresa and date_trunc('month', pg.pago_em at time zone 'America/Sao_Paulo') = g) rc,
        (select coalesce(sum(cp.valor),0) from public.contas_pagar cp where cp.empresa_id=p_empresa and cp.status='paga' and date_trunc('month', cp.pago_em at time zone 'America/Sao_Paulo') = g) dp
      from generate_series(date_trunc('month', (now() at time zone 'America/Sao_Paulo')) - interval '5 months', date_trunc('month', (now() at time zone 'America/Sao_Paulo')), interval '1 month') g) x;
    select coalesce(jsonb_agg(jsonb_build_object('categoria', nome, 'total', tot) order by tot desc), '[]') into v_cat from (
      select coalesce(cs.nome, 'Sem categoria') nome, sum(t.total) tot from public.ordens_servico o join public.os_totais t on t.os_id=o.id left join public.categorias_servico cs on cs.id=o.categoria_id
      where o.id = any(v_ids) and o.status='concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim group by 1) c;
    r := r || jsonb_build_object('faturado', fat, 'recebido', rec, 'a_receber', arec, 'vencido', venc, 'despesas', desp, 'lucro_estimado', rec - desp,
      'ticket_medio', case when concl > 0 then round(fat / concl, 2) else 0 end, 'por_mes', v_meses, 'por_categoria', v_cat);
  end if;
  return r;
end $$;
revoke execute on function public.dashboard(uuid, date, date, uuid, uuid, uuid) from public, anon;
grant execute on function public.dashboard(uuid, date, date, uuid, uuid, uuid) to authenticated;
