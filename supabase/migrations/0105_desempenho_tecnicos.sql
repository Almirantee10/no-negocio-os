-- Desempenho por técnico: uma linha por técnico, sem duplicar valores (valor total fica com o responsável da O.S.).
-- Quem só tem permissão de técnico enxerga apenas a própria linha; nunca cruza empresas.
create or replace function public.desempenho_tecnicos(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid default null)
returns table (
  user_id uuid, nome text, ativo boolean,
  abertas_por int, responsavel int, em_andamento int, aguardando_aprovacao int, atrasadas int, finalizadas int,
  horas numeric, km numeric, mao_obra numeric, pecas_materiais numeric, deslocamento numeric, valor_total numeric,
  recebido numeric, pendente numeric, ticket_medio numeric, tempo_medio_h numeric)
language plpgsql stable security definer set search_path = public, core as $$
declare v_todas boolean; v_fin boolean;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); v_fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  if not v_todas then p_tecnico := auth.uid(); end if;
  return query
  with alvo as (
    select m.user_id, m.nome, m.ativo from public.membros m
     where m.empresa_id = p_empresa and (p_tecnico is null or m.user_id = p_tecnico)
       and (m.atende or exists (select 1 from public.ordens_servico x where x.empresa_id = p_empresa and (x.tecnico_id = m.user_id or x.criado_por = m.user_id)))
  ), fin as (
    select o.id, o.tecnico_id, t.total, t.mao_obra, t.pecas + t.materiais pm, t.deslocamento,
           coalesce(core.horas_seg(o), 0) hs,
           coalesce((select sum(d.km_total) from public.os_deslocamentos d where d.os_id = o.id), 0) km
      from public.ordens_servico o join public.os_totais t on t.os_id = o.id
     where o.empresa_id = p_empresa and o.status = 'concluida'
       and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
  )
  select a.user_id, a.nome, a.ativo,
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.criado_por = a.user_id and (o.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = a.user_id and o.status not in ('concluida','cancelada')),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = a.user_id and o.status in ('em_deslocamento','em_atendimento','em_execucao','pausada')),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = a.user_id and o.status = 'aguardando_aprovacao'),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = a.user_id and o.status not in ('concluida','cancelada') and o.previsto_em < now()),
    (select count(*)::int from fin f where f.tecnico_id = a.user_id),
    (select round(coalesce(sum(f.hs),0) / 3600.0, 2) from fin f where f.tecnico_id = a.user_id),
    (select round(coalesce(sum(f.km),0), 1) from fin f where f.tecnico_id = a.user_id),
    case when v_fin then (select coalesce(sum(f.mao_obra),0) from fin f where f.tecnico_id = a.user_id) end,
    case when v_fin then (select coalesce(sum(f.pm),0) from fin f where f.tecnico_id = a.user_id) end,
    case when v_fin then (select coalesce(sum(f.deslocamento),0) from fin f where f.tecnico_id = a.user_id) end,
    case when v_fin then (select coalesce(sum(f.total),0) from fin f where f.tecnico_id = a.user_id) end,
    case when v_fin then (select coalesce(sum(pg.valor),0) from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id join public.contas_receber c on c.id = pa.conta_id join public.ordens_servico o on o.id = c.os_id
        where pg.empresa_id = p_empresa and o.tecnico_id = a.user_id and (pg.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim) end,
    case when v_fin then (select coalesce(sum(pa.valor - pa.pago),0) from public.parcelas pa join public.contas_receber c on c.id = pa.conta_id join public.ordens_servico o on o.id = c.os_id
        where pa.empresa_id = p_empresa and o.tecnico_id = a.user_id and pa.status in ('aberta','parcial')) end,
    case when v_fin then (select coalesce(round(avg(f.total),2),0) from fin f where f.tecnico_id = a.user_id) end,
    (select coalesce(round(avg(f.hs) / 3600.0, 2),0) from fin f where f.tecnico_id = a.user_id)
  from alvo a order by a.ativo desc, a.nome;
end $$;
revoke all on function public.desempenho_tecnicos(uuid, date, date, uuid) from public, anon;
grant execute on function public.desempenho_tecnicos(uuid, date, date, uuid) to authenticated;
