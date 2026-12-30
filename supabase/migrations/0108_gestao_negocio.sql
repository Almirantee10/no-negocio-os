-- Gestão do negócio: séries temporais por técnico, situação das O.S. e detalhamento ampliado. Somente leitura; mesmos critérios de desempenho_tecnicos (0105)
-- (valor/horas/finalizadas por tecnico_id na data de finalização; recebido pela O.S. do pagamento; abertas pela data de criação).
-- Quem não tem os.ver_todas só enxerga o próprio; valores financeiros exigem financeiro.ver.

create or replace function public.gestao_serie(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid default null, p_gran text default 'dia')
returns table (b text, user_id uuid, abertas int, finalizadas int, horas numeric, faturado numeric, recebido numeric)
language plpgsql stable security definer set search_path = public, core as $$
declare v_todas boolean; v_fin boolean; v_fmt text;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_gran not in ('hora', 'dia', 'mes') then raise exception 'agrupamento inválido' using errcode = '22023'; end if;
  if p_fim < p_ini or p_fim - p_ini > 1100 then raise exception 'período inválido' using errcode = '22023'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); v_fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  if not v_todas then p_tecnico := auth.uid(); end if;
  v_fmt := case p_gran when 'hora' then 'YYYY-MM-DD HH24' when 'dia' then 'YYYY-MM-DD' else 'YYYY-MM' end;
  return query
  with base as (
    select to_char(o.criado_em at time zone 'America/Sao_Paulo', v_fmt) bb, o.tecnico_id tt, 1 a, 0 f, 0::numeric h, 0::numeric fa, 0::numeric r
      from public.ordens_servico o
     where o.empresa_id = p_empresa and (o.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico)
    union all
    select to_char(o.finalizado_em at time zone 'America/Sao_Paulo', v_fmt), o.tecnico_id, 0, 1, coalesce(core.horas_seg(o), 0) / 3600.0, case when v_fin then t.total else 0 end, 0
      from public.ordens_servico o left join public.os_totais t on t.os_id = o.id
     where o.empresa_id = p_empresa and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico)
    union all
    select to_char(pg.pago_em at time zone 'America/Sao_Paulo', v_fmt), o.tecnico_id, 0, 0, 0, 0, pg.valor
      from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id join public.contas_receber cr on cr.id = pa.conta_id left join public.ordens_servico o on o.id = cr.os_id
     where v_fin and pg.empresa_id = p_empresa and (pg.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico)
  )
  select x.bb, x.tt, sum(x.a)::int, sum(x.f)::int, round(sum(x.h), 2), sum(x.fa), sum(x.r) from base x group by x.bb, x.tt order by x.bb;
end $$;
revoke all on function public.gestao_serie(uuid, date, date, uuid, text) from public, anon;
grant execute on function public.gestao_serie(uuid, date, date, uuid, text) to authenticated;

-- Situação das O.S.: categorias mutuamente exclusivas (cada O.S. conta uma vez, pelo status atual):
-- abertas agora (todos os status em curso) + concluídas e canceladas dentro do período.
create or replace function public.gestao_situacao(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid default null)
returns table (status text, n int)
language plpgsql stable security definer set search_path = public, core as $$
declare v_todas boolean;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); if not v_todas then p_tecnico := auth.uid(); end if;
  return query
  select o.status::text, count(*)::int from public.ordens_servico o
   where o.empresa_id = p_empresa and (p_tecnico is null or o.tecnico_id = p_tecnico)
     and (o.status not in ('concluida', 'cancelada')
          or (o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim)
          or (o.status = 'cancelada' and (o.atualizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim))
   group by o.status;
end $$;
revoke all on function public.gestao_situacao(uuid, date, date, uuid) from public, anon;
grant execute on function public.gestao_situacao(uuid, date, date, uuid) to authenticated;

-- Detalhamento ampliado: técnico opcional (null = equipe toda, só para quem vê todas), indicador "abertas" e nome do técnico.
drop function if exists public.desempenho_detalhe(uuid, date, date, uuid, text);
create or replace function public.desempenho_detalhe(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid, p_indicador text)
returns table (os_id uuid, numero int, cliente text, quando timestamptz, valor numeric, mao_obra numeric, pecas_materiais numeric, deslocamento numeric, tecnico text)
language plpgsql stable security definer set search_path = public, core as $$
declare v_todas boolean; v_fin boolean;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_indicador not in ('abertas', 'finalizadas', 'horas', 'km', 'valor_total', 'recebido') then raise exception 'indicador inválido' using errcode = '22023'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); v_fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  if not v_todas then p_tecnico := auth.uid(); end if;
  if p_indicador in ('valor_total', 'recebido') and not v_fin then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_indicador = 'recebido' then
    return query
      select o.id, o.numero::int, c.nome, pg.pago_em, pg.valor, null::numeric, null::numeric, null::numeric, m.nome
        from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id join public.contas_receber cr on cr.id = pa.conta_id
        left join public.ordens_servico o on o.id = cr.os_id left join public.clientes c on c.id = o.cliente_id
        left join public.membros m on m.empresa_id = p_empresa and m.user_id = o.tecnico_id
       where pg.empresa_id = p_empresa and (pg.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico or (p_tecnico = '00000000-0000-0000-0000-000000000000' and o.tecnico_id is null))
       order by pg.pago_em desc;
    return;
  end if;
  if p_indicador = 'abertas' then
    return query
      select o.id, o.numero::int, c.nome, o.criado_em, null::numeric, null::numeric, null::numeric, null::numeric, m.nome
        from public.ordens_servico o left join public.clientes c on c.id = o.cliente_id left join public.membros m on m.empresa_id = p_empresa and m.user_id = o.tecnico_id
       where o.empresa_id = p_empresa and (o.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (p_tecnico is null or o.tecnico_id = p_tecnico or (p_tecnico = '00000000-0000-0000-0000-000000000000' and o.tecnico_id is null))
       order by o.criado_em desc;
    return;
  end if;
  return query
    select o.id, o.numero::int, c.nome, o.finalizado_em,
      case p_indicador when 'horas' then round(coalesce(core.horas_seg(o), 0) / 3600.0, 2)
                       when 'km' then round(coalesce((select sum(d.km_total) from public.os_deslocamentos d where d.os_id = o.id), 0), 1)
                       when 'valor_total' then t.total
                       else case when v_fin then t.total end end,
      case when v_fin and p_indicador in ('valor_total', 'finalizadas') then t.mao_obra end,
      case when v_fin and p_indicador in ('valor_total', 'finalizadas') then t.pecas + t.materiais end,
      case when v_fin and p_indicador in ('valor_total', 'finalizadas') then t.deslocamento end,
      m.nome
      from public.ordens_servico o join public.os_totais t on t.os_id = o.id left join public.clientes c on c.id = o.cliente_id
      left join public.membros m on m.empresa_id = p_empresa and m.user_id = o.tecnico_id
     where o.empresa_id = p_empresa and (p_tecnico is null or o.tecnico_id = p_tecnico or (p_tecnico = '00000000-0000-0000-0000-000000000000' and o.tecnico_id is null)) and o.status = 'concluida'
       and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
     order by o.finalizado_em desc;
end $$;
revoke all on function public.desempenho_detalhe(uuid, date, date, uuid, text) from public, anon;
grant execute on function public.desempenho_detalhe(uuid, date, date, uuid, text) to authenticated;
