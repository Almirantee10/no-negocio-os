-- Módulo financeiro: painel, drill-down e metas. Despesas são OPCIONAIS (empresas.usar_despesas).
alter table public.empresas add column if not exists usar_despesas boolean not null default false;

create table if not exists public.metas_financeiras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  tipo text not null check (tipo in ('faturamento','recebimento','lucro','qtd_servicos','limite_despesas','limite_inadimplencia')),
  valor numeric not null check (valor >= 0),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, tipo)
);
alter table public.metas_financeiras enable row level security;
create policy metas_sel on public.metas_financeiras for select using (core.tem_permissao(empresa_id, 'financeiro.ver'));
create policy metas_ins on public.metas_financeiras for insert with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy metas_upd on public.metas_financeiras for update using (core.tem_permissao(empresa_id, 'financeiro.editar')) with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy metas_del on public.metas_financeiras for delete using (core.tem_permissao(empresa_id, 'financeiro.editar'));

-- Situação financeira de cada O.S. (independente do status operacional).
create or replace function core.os_fin(p_os uuid)
returns table (valor numeric, pago numeric, saldo numeric, vencido numeric, tem_conta boolean, status text)
language sql stable security definer set search_path = '' as $$
  with c as (select cr.id from public.contas_receber cr where cr.os_id = p_os),
  p as (select coalesce(sum(pa.valor),0) v, coalesce(sum(pa.pago),0) pg,
               coalesce(sum(pa.valor - pa.pago) filter (where pa.status in ('aberta','parcial') and pa.vencimento < current_date),0) venc,
               count(*) n
          from public.parcelas pa where pa.conta_id in (select id from c))
  select p.v, p.pg, p.v - p.pg, p.venc, exists(select 1 from c),
    case when not exists(select 1 from c) then 'sem_cobranca'
         when p.v - p.pg <= 0 then 'recebido'
         when p.venc > 0 then 'vencido'
         when p.pg > 0 then 'parcial'
         else 'a_receber' end
  from p;
$$;

create or replace function public.fin_painel(p_empresa uuid, p_ini date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  usa boolean; r jsonb; bruto numeric; desc_ numeric; liq numeric; custo numeric; qtd int; rec numeric; desp numeric;
  arec numeric; venc numeric; avenc numeric; parc numeric; emitido numeric;
  os_sit jsonb; aging jsonb; formas jsonb; clientes jsonb; mensal jsonb; despcat jsonb; lucro numeric; ini_ant date; fim_ant date; liq_ant numeric; rec_ant numeric;
begin
  if not core.tem_permissao(p_empresa, 'financeiro.ver') then raise exception 'sem acesso' using errcode = '42501'; end if;
  select usar_despesas into usa from public.empresas where id = p_empresa;
  -- Competência: O.S. concluídas no período (O.S. abertas e orçamentos não aprovados não entram em faturamento).
  select coalesce(sum(t.subtotal),0), coalesce(sum(t.desconto),0), coalesce(sum(t.total),0), coalesce(sum(t.custo),0), count(*)
    into bruto, desc_, liq, custo, qtd
    from public.ordens_servico o join public.os_totais t on t.os_id = o.id
   where o.empresa_id = p_empresa and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
  select coalesce(sum(valor),0) into rec from public.pagamentos where empresa_id = p_empresa and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
  select coalesce(sum(valor - pago),0), coalesce(sum(valor - pago) filter (where vencimento < current_date),0),
         coalesce(sum(valor - pago) filter (where vencimento >= current_date),0), coalesce(sum(pago) filter (where status = 'parcial'),0)
    into arec, venc, avenc, parc from public.parcelas where empresa_id = p_empresa and status in ('aberta','parcial');
  select coalesce(sum(valor),0) into emitido from public.parcelas where empresa_id = p_empresa and vencimento <= current_date;
  if usa then select coalesce(sum(valor),0) into desp from public.contas_pagar where empresa_id = p_empresa and status = 'paga' and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim; end if;
  lucro := liq - custo - coalesce(desp,0);
  -- período anterior (mesma duração) para o comparativo
  ini_ant := p_ini - (p_fim - p_ini + 1); fim_ant := p_ini - 1;
  select coalesce(sum(t.total),0) into liq_ant from public.ordens_servico o join public.os_totais t on t.os_id = o.id
   where o.empresa_id = p_empresa and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between ini_ant and fim_ant;
  select coalesce(sum(valor),0) into rec_ant from public.pagamentos where empresa_id = p_empresa and (pago_em at time zone 'America/Sao_Paulo')::date between ini_ant and fim_ant;

  -- Situação das O.S.: quantidade e valor
  with base as (
    select o.id, o.status, coalesce(t.total,0) total, f.status fin, f.vencido
      from public.ordens_servico o join public.os_totais t on t.os_id = o.id
      left join lateral core.os_fin(o.id) f on true
     where o.empresa_id = p_empresa and (
       (o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim)
       or (o.status = 'cancelada' and (o.atualizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim)
       or o.status not in ('concluida','cancelada'))
  )
  select jsonb_build_object(
    'abertas', jsonb_build_object('qtd', count(*) filter (where status not in ('concluida','cancelada','em_atendimento','pausada')), 'valor', coalesce(sum(total) filter (where status not in ('concluida','cancelada','em_atendimento','pausada')),0)),
    'em_atendimento', jsonb_build_object('qtd', count(*) filter (where status in ('em_atendimento','pausada')), 'valor', coalesce(sum(total) filter (where status in ('em_atendimento','pausada')),0)),
    'finalizadas', jsonb_build_object('qtd', count(*) filter (where status = 'concluida'), 'valor', coalesce(sum(total) filter (where status = 'concluida'),0)),
    'recebidas', jsonb_build_object('qtd', count(*) filter (where status = 'concluida' and fin = 'recebido'), 'valor', coalesce(sum(total) filter (where status = 'concluida' and fin = 'recebido'),0)),
    'nao_recebidas', jsonb_build_object('qtd', count(*) filter (where status = 'concluida' and fin in ('a_receber','vencido','parcial')), 'valor', coalesce(sum(total) filter (where status = 'concluida' and fin in ('a_receber','vencido','parcial')),0)),
    'parciais', jsonb_build_object('qtd', count(*) filter (where status = 'concluida' and fin = 'parcial'), 'valor', coalesce(sum(total) filter (where status = 'concluida' and fin = 'parcial'),0)),
    'vencidas', jsonb_build_object('qtd', count(*) filter (where status = 'concluida' and fin = 'vencido'), 'valor', coalesce(sum(vencido) filter (where status = 'concluida' and fin = 'vencido'),0)),
    'canceladas', jsonb_build_object('qtd', count(*) filter (where status = 'cancelada'), 'valor', coalesce(sum(total) filter (where status = 'cancelada'),0))
  ) into os_sit from base;

  -- Envelhecimento da dívida (saldo vencido por faixa de atraso)
  select jsonb_build_object(
    'ate_7', coalesce(sum(valor-pago) filter (where current_date - vencimento between 1 and 7),0),
    'de_8_15', coalesce(sum(valor-pago) filter (where current_date - vencimento between 8 and 15),0),
    'de_16_30', coalesce(sum(valor-pago) filter (where current_date - vencimento between 16 and 30),0),
    'de_31_60', coalesce(sum(valor-pago) filter (where current_date - vencimento between 31 and 60),0),
    'acima_60', coalesce(sum(valor-pago) filter (where current_date - vencimento > 60),0))
  into aging from public.parcelas where empresa_id = p_empresa and status in ('aberta','parcial') and vencimento < current_date;

  select coalesce(jsonb_agg(jsonb_build_object('forma', forma, 'valor', v) order by v desc), '[]') into formas
    from (select forma, sum(valor) v from public.pagamentos where empresa_id = p_empresa and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim group by forma) x;

  select coalesce(jsonb_agg(jsonb_build_object('cliente', nome, 'valor', v, 'qtd', q) order by v desc), '[]') into clientes
    from (select c.nome, sum(t.total) v, count(*) q from public.ordens_servico o join public.os_totais t on t.os_id = o.id join public.clientes c on c.id = o.cliente_id
           where o.empresa_id = p_empresa and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
           group by c.nome order by 2 desc limit 5) x;

  -- Série dos últimos 12 meses (competência x caixa)
  select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
      'bruto', (select coalesce(sum(t.subtotal),0) from public.ordens_servico o join public.os_totais t on t.os_id = o.id where o.empresa_id = p_empresa and o.status = 'concluida' and date_trunc('month', o.finalizado_em at time zone 'America/Sao_Paulo') = m),
      'descontos', (select coalesce(sum(t.desconto),0) from public.ordens_servico o join public.os_totais t on t.os_id = o.id where o.empresa_id = p_empresa and o.status = 'concluida' and date_trunc('month', o.finalizado_em at time zone 'America/Sao_Paulo') = m),
      'liquido', (select coalesce(sum(t.total),0) from public.ordens_servico o join public.os_totais t on t.os_id = o.id where o.empresa_id = p_empresa and o.status = 'concluida' and date_trunc('month', o.finalizado_em at time zone 'America/Sao_Paulo') = m),
      'recebido', (select coalesce(sum(valor),0) from public.pagamentos where empresa_id = p_empresa and date_trunc('month', pago_em at time zone 'America/Sao_Paulo') = m),
      'despesas', case when usa then (select coalesce(sum(valor),0) from public.contas_pagar where empresa_id = p_empresa and status = 'paga' and date_trunc('month', pago_em at time zone 'America/Sao_Paulo') = m) end
    ) order by m), '[]') into mensal
    from generate_series(date_trunc('month', (now() at time zone 'America/Sao_Paulo')) - interval '11 months', date_trunc('month', (now() at time zone 'America/Sao_Paulo')), interval '1 month') m;

  if usa then
    select coalesce(jsonb_agg(jsonb_build_object('categoria', cat, 'valor', v) order by v desc), '[]') into despcat
      from (select coalesce(categoria,'Sem categoria') cat, sum(valor) v from public.contas_pagar where empresa_id = p_empresa and status = 'paga' and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim group by 1) x;
  end if;

  return jsonb_build_object(
    'usa_despesas', usa, 'periodo', jsonb_build_object('ini', p_ini, 'fim', p_fim),
    'faturamento_bruto', bruto, 'descontos', desc_, 'faturamento_liquido', liq,
    'recebido', rec, 'a_receber', arec, 'vencido', venc, 'a_vencer', avenc, 'parcialmente_recebido', parc,
    'despesas', desp, 'custo_pecas_materiais', custo, 'custo_mao_obra', null,
    'lucro_estimado', lucro, 'margem', case when liq > 0 then round(lucro / liq * 100, 1) end,
    'margem_estimada', true,
    'ticket_medio', case when qtd > 0 then round(liq / qtd, 2) else 0 end, 'os_concluidas', qtd,
    'inadimplencia', case when emitido > 0 then round(venc / emitido * 100, 1) else 0 end,
    'saldo_fluxo', rec - coalesce(desp,0),
    'anterior', jsonb_build_object('liquido', liq_ant, 'recebido', rec_ant),
    'os', os_sit, 'aging', aging, 'formas', formas, 'clientes', clientes, 'mensal', mensal, 'despesas_categoria', despcat);
end $$;

-- Detalhe: lista de O.S. que compõem cada indicador
create or replace function public.fin_os_lista(p_empresa uuid, p_ini date, p_fim date, p_grupo text)
returns table (os_id uuid, numero int, cliente text, status text, valor numeric, pago numeric, saldo numeric, status_fin text, finalizado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not core.tem_permissao(p_empresa, 'financeiro.ver') then raise exception 'sem acesso' using errcode = '42501'; end if;
  return query
  select o.id, o.numero::int, c.nome, o.status, coalesce(t.total,0), f.pago, f.saldo, f.status, o.finalizado_em
    from public.ordens_servico o join public.os_totais t on t.os_id = o.id join public.clientes c on c.id = o.cliente_id
    left join lateral core.os_fin(o.id) f on true
   where o.empresa_id = p_empresa and (
      case p_grupo
        when 'abertas' then o.status not in ('concluida','cancelada','em_atendimento','pausada')
        when 'em_atendimento' then o.status in ('em_atendimento','pausada')
        when 'canceladas' then o.status = 'cancelada' and (o.atualizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
        else o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim and (
          case p_grupo when 'finalizadas' then true when 'recebidas' then f.status = 'recebido'
            when 'nao_recebidas' then f.status in ('a_receber','vencido','parcial') when 'parciais' then f.status = 'parcial'
            when 'vencidas' then f.status = 'vencido' else false end) end)
   order by o.finalizado_em desc nulls last, o.numero desc limit 300;
end $$;

-- Metas do mês corrente: meta, realizado, % atingido, restante, dias restantes e projeção
create or replace function public.fin_metas(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ini date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date; fim date := (date_trunc('month', now() at time zone 'America/Sao_Paulo') + interval '1 month - 1 day')::date;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date; dec_ int; tot int; p jsonb; out jsonb := '[]'; m record; real numeric;
begin
  if not core.tem_permissao(p_empresa, 'financeiro.ver') then raise exception 'sem acesso' using errcode = '42501'; end if;
  tot := fim - ini + 1; dec_ := hoje - ini + 1; p := public.fin_painel(p_empresa, ini, fim);
  for m in select tipo, valor from public.metas_financeiras where empresa_id = p_empresa loop
    real := case m.tipo when 'faturamento' then (p->>'faturamento_liquido')::numeric when 'recebimento' then (p->>'recebido')::numeric
      when 'lucro' then (p->>'lucro_estimado')::numeric when 'qtd_servicos' then (p->>'os_concluidas')::numeric
      when 'limite_despesas' then coalesce((p->>'despesas')::numeric,0) when 'limite_inadimplencia' then (p->>'inadimplencia')::numeric end;
    out := out || jsonb_build_object('tipo', m.tipo, 'meta', m.valor, 'realizado', real,
      'percentual', case when m.valor > 0 then round(real / m.valor * 100, 1) end, 'restante', greatest(m.valor - real, 0),
      'dias_restantes', fim - hoje, 'projecao', case when m.tipo in ('limite_inadimplencia') then real else round(real / dec_ * tot, 2) end,
      'por_dia_necessario', case when fim - hoje > 0 and m.tipo in ('faturamento','recebimento','lucro','qtd_servicos') then round(greatest(m.valor - real, 0) / (fim - hoje), 2) end);
  end loop;
  return out;
end $$;

revoke all on function core.os_fin(uuid) from public, anon, authenticated;
grant execute on function public.fin_painel(uuid, date, date), public.fin_os_lista(uuid, date, date, text), public.fin_metas(uuid) to authenticated;
