-- Painéis por segmento: filtro por categoria nas consultas de gestão e uma análise única (tempos, orçamentos, serviços e equipamentos mais atendidos, faturamento por tipo).
-- Nenhum dado é alterado; só funções de leitura. As versões antigas são substituídas (sem sobrecarga) para não gerar ambiguidade no PostgREST.
do $$
declare v text; r record;
begin
  for r in select * from (values ('gestao_serie', 'p_gran text DEFAULT ''dia''::text', 'p_gran text DEFAULT ''dia''::text, p_categoria uuid DEFAULT NULL::uuid'),
                                 ('gestao_situacao', 'p_tecnico uuid DEFAULT NULL::uuid)', 'p_tecnico uuid DEFAULT NULL::uuid, p_categoria uuid DEFAULT NULL::uuid)'),
                                 ('desempenho_tecnicos', 'p_tecnico uuid DEFAULT NULL::uuid)', 'p_tecnico uuid DEFAULT NULL::uuid, p_categoria uuid DEFAULT NULL::uuid)')) t(f, de, para) loop
    select pg_get_functiondef(p.oid) into v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    if v is null then raise exception 'função % não encontrada', r.f; end if;
    execute format('drop function public.%I(%s)', r.f, (select pg_get_function_identity_arguments(p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f));
    v := replace(v, r.de, r.para);
    v := replace(v, 'o.empresa_id = p_empresa and', 'o.empresa_id = p_empresa and (p_categoria is null or o.categoria_equipamento_id = p_categoria) and');
    v := replace(v, 'where v_fin and pg.empresa_id = p_empresa and', 'where v_fin and pg.empresa_id = p_empresa and (p_categoria is null or o.categoria_equipamento_id = p_categoria) and');
    v := replace(v, 'pg.empresa_id = p_empresa and o.tecnico_id = a.user_id', 'pg.empresa_id = p_empresa and (p_categoria is null or o.categoria_equipamento_id = p_categoria) and o.tecnico_id = a.user_id');
    v := replace(v, 'pa.empresa_id = p_empresa and o.tecnico_id = a.user_id', 'pa.empresa_id = p_empresa and (p_categoria is null or o.categoria_equipamento_id = p_categoria) and o.tecnico_id = a.user_id');
    execute v;
  end loop;
end $$;

create or replace function public.gestao_analise(p_empresa uuid, p_ini date, p_fim date, p_tecnico uuid default null, p_categoria uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'core' as $$
declare v_todas boolean; v_fin boolean; v jsonb;
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_fim < p_ini or p_fim - p_ini > 1100 then raise exception 'período inválido' using errcode = '22023'; end if;
  v_todas := core.tem_permissao(p_empresa, 'os.ver_todas'); v_fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  if not v_todas then p_tecnico := auth.uid(); end if;
  with os as (
    select o.* from public.ordens_servico o
     where o.empresa_id = p_empresa and (p_tecnico is null or o.tecnico_id = p_tecnico) and (p_categoria is null or o.categoria_equipamento_id = p_categoria)
  ), criadas as (select * from os where (criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
     fin as (select * from os where status = 'concluida' and (finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
     orc as (
       select q.status, qt.total from public.orcamentos q left join public.orcamentos_totais qt on qt.orcamento_id = q.id left join os o on o.id = q.os_id
        where q.empresa_id = p_empresa and (q.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
          and (p_tecnico is null or o.tecnico_id = p_tecnico) and (p_categoria is null or o.id is not null)
     )
  select jsonb_build_object(
    'recebidos', (select count(*) from criadas),
    'entregues', (select count(*) from fin),
    'dias_recebimento_finalizacao', (select round(avg(extract(epoch from (finalizado_em - criado_em)) / 86400.0)::numeric, 1) from fin where finalizado_em is not null),
    'dias_pronto_retirada', (select round(avg(extract(epoch from (r.retirado_em - r.pronto_em)) / 86400.0)::numeric, 1) from fin f join public.os_retirada r on r.os_id = f.id where r.retirado_em is not null and r.pronto_em is not null),
    'orcamentos', jsonb_build_object(
      'total', (select count(*) from orc where status <> 'rascunho'),
      'aprovados', (select count(*) from orc where status = 'aprovado'),
      'recusados', (select count(*) from orc where status = 'recusado'),
      'pendentes', (select count(*) from orc where status = 'enviado'),
      'valor_aprovado', case when v_fin then (select coalesce(sum(total), 0) from orc where status = 'aprovado') end,
      'valor_pendente', case when v_fin then (select coalesce(sum(total), 0) from orc where status = 'enviado') end),
    'servicos_top', (select coalesce(jsonb_agg(jsonb_build_object('nome', d, 'n', n) order by n desc), '[]'::jsonb) from (
        select lower(trim(i.descricao)) d, count(*)::int n from public.os_itens i join criadas c on c.id = i.os_id where i.tipo = 'servico' and trim(coalesce(i.descricao, '')) <> '' group by 1 order by 2 desc limit 8) s),
    'equipamentos_top', (select coalesce(jsonb_agg(jsonb_build_object('nome', d, 'n', n) order by n desc), '[]'::jsonb) from (
        select coalesce(nullif(trim(concat_ws(' ', c.equip_marca, c.equip_modelo)), ''), e.nome) d, count(*)::int n from criadas c left join public.equipamentos e on e.id = c.equipamento_id
         where coalesce(nullif(trim(concat_ws(' ', c.equip_marca, c.equip_modelo)), ''), e.nome) is not null group by 1 order by 2 desc limit 8) s),
    'por_tipo', case when v_fin then (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n, 'valor', valor) order by valor desc), '[]'::jsonb) from (
        select coalesce(ta.nome, 'Sem tipo') nome, count(*)::int n, coalesce(sum(t.total), 0) valor from fin f left join public.tipos_atendimento ta on ta.id = f.tipo_id left join public.os_totais t on t.os_id = f.id group by 1) s) end
  ) into v;
  return v;
end $$;
revoke all on function public.gestao_analise(uuid, date, date, uuid, uuid) from public, anon;
grant execute on function public.gestao_analise(uuid, date, date, uuid, uuid) to authenticated;

do $$ declare r record; begin
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('gestao_serie', 'gestao_situacao', 'desempenho_tecnicos') loop
    execute format('revoke all on function %s from public, anon', r.f); execute format('grant execute on function %s to authenticated', r.f);
  end loop;
end $$;
