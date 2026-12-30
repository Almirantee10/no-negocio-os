-- Detalhamento dos indicadores por técnico (só leitura): lista as O.S./registros que compõem cada número do painel,
-- com exatamente os mesmos critérios de desempenho_tecnicos (0105). Não altera dados nem regras de cálculo.
-- Quem não tem os.ver_todas só enxerga o próprio; valores financeiros exigem financeiro.ver.
create or replace function public.desempenho_detalhe(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid, p_indicador text)
returns table (os_id uuid, numero int, cliente text, quando timestamptz, valor numeric, mao_obra numeric, pecas_materiais numeric, deslocamento numeric)
language plpgsql stable security definer set search_path = public, core as $$
declare v_todas boolean; v_fin boolean;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_indicador not in ('finalizadas', 'horas', 'km', 'valor_total', 'recebido') then raise exception 'indicador inválido' using errcode = '22023'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); v_fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  if not v_todas then p_tecnico := auth.uid(); end if;
  if p_tecnico is null then raise exception 'técnico não informado' using errcode = '22023'; end if;
  if p_indicador in ('valor_total', 'recebido') and not v_fin then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_indicador = 'recebido' then
    return query
      select o.id, o.numero::int, c.nome, pg.pago_em, pg.valor, null::numeric, null::numeric, null::numeric
        from public.pagamentos pg join public.parcelas pa on pa.id = pg.parcela_id join public.contas_receber cr on cr.id = pa.conta_id
        join public.ordens_servico o on o.id = cr.os_id left join public.clientes c on c.id = o.cliente_id
       where pg.empresa_id = p_empresa and o.tecnico_id = p_tecnico and (pg.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
       order by pg.pago_em desc;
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
      case when v_fin and p_indicador in ('valor_total', 'finalizadas') then t.deslocamento end
      from public.ordens_servico o join public.os_totais t on t.os_id = o.id left join public.clientes c on c.id = o.cliente_id
     where o.empresa_id = p_empresa and o.tecnico_id = p_tecnico and o.status = 'concluida'
       and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
     order by o.finalizado_em desc;
end $$;
revoke all on function public.desempenho_detalhe(uuid, date, date, uuid, text) from public, anon;
grant execute on function public.desempenho_detalhe(uuid, date, date, uuid, text) to authenticated;
