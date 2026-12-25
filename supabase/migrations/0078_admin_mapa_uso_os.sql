-- Central administrativa: mapa de clientes (geocodificação da cidade/endereço da empresa) e uso de O.S. na plataforma (só números agregados).
create table if not exists public.empresa_geo (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  lat double precision not null, lng double precision not null,
  precisao text not null check (precisao in ('endereco','cep','cidade','estado')),
  chave text, atualizado_em timestamptz not null default now()
);
alter table public.empresa_geo enable row level security; -- sem políticas: só as funções administrativas acessam

create or replace function public.admin_geo_pendentes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'cidade', e.endereco->>'cidade', 'uf', e.endereco->>'uf', 'cep', e.endereco->>'cep',
      'rua', e.endereco->>'logradouro', 'numero', e.endereco->>'numero', 'bairro', e.endereco->>'bairro'))
    from public.empresas e left join public.empresa_geo g on g.empresa_id = e.id
    where g.empresa_id is null or g.chave is distinct from md5(coalesce(e.endereco->>'cidade','')||'|'||coalesce(e.endereco->>'uf','')||'|'||coalesce(e.endereco->>'cep',''))), '[]'::jsonb);
end $$;

create or replace function public.admin_geo_salvar(p_empresa uuid, p_lat double precision, p_lng double precision, p_precisao text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_chave text;
begin
  perform core.exigir_admin('empresas.ver');
  if p_lat is null or p_lng is null or p_lat not between -35 and 6 or p_lng not between -75 and -30 then raise exception 'coordenadas fora do Brasil'; end if;
  select md5(coalesce(e.endereco->>'cidade','')||'|'||coalesce(e.endereco->>'uf','')||'|'||coalesce(e.endereco->>'cep','')) into v_chave from public.empresas e where e.id = p_empresa;
  if v_chave is null then raise exception 'empresa não encontrada'; end if;
  insert into public.empresa_geo(empresa_id, lat, lng, precisao, chave) values (p_empresa, p_lat, p_lng, p_precisao, v_chave)
  on conflict (empresa_id) do update set lat = excluded.lat, lng = excluded.lng, precisao = excluded.precisao, chave = excluded.chave, atualizado_em = now();
end $$;

-- Pontos do mapa: só localização aproximada da empresa e contagens; nada do conteúdo das O.S.
create or replace function public.admin_mapa_clientes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.empresa_id, 'lat', g.lat, 'lng', g.lng, 'precisao', g.precisao,
      'os', (select count(*) from public.ordens_servico o where o.empresa_id = g.empresa_id),
      'ultima_os', (select max(o.criado_em) from public.ordens_servico o where o.empresa_id = g.empresa_id)))
    from public.empresa_geo g), '[]'::jsonb);
end $$;

-- Uso das ordens de serviço em toda a plataforma (agregado; sem descrição, fotos, assinaturas ou dados dos clientes finais).
create or replace function public.admin_uso_os() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return jsonb_build_object(
    'totais', (select jsonb_build_object('total', count(*), 'hoje', count(*) filter (where criado_em >= date_trunc('day', now())),
        'semana', count(*) filter (where criado_em >= date_trunc('week', now())), 'mes', count(*) filter (where criado_em >= date_trunc('month', now())),
        'finalizadas', count(*) filter (where status = 'concluida'), 'canceladas', count(*) filter (where status = 'cancelada'),
        'abertas', count(*) filter (where status not in ('concluida','cancelada')),
        'tempo_medio_h', round((avg(extract(epoch from (finalizado_em - criado_em)) / 3600) filter (where status = 'concluida' and finalizado_em is not null))::numeric, 1)) from public.ordens_servico),
    'status', coalesce((select jsonb_agg(jsonb_build_object('status', s, 'n', n) order by n desc) from (select status s, count(*) n from public.ordens_servico group by 1) x), '[]'::jsonb),
    'meses', coalesce((select jsonb_agg(jsonb_build_object('mes', m, 'n', n) order by m) from (select to_char(date_trunc('month', criado_em), 'YYYY-MM') m, count(*) n from public.ordens_servico where criado_em >= date_trunc('month', now()) - interval '11 months' group by 1) x), '[]'::jsonb),
    'empresas', coalesce((select jsonb_agg(jsonb_build_object('id', empresa_id, 'total', t, 'mes', mes, 'finalizadas', f, 'canceladas', c, 'ultima', u) order by t desc)
        from (select empresa_id, count(*) t, count(*) filter (where criado_em >= date_trunc('month', now())) mes, count(*) filter (where status = 'concluida') f,
              count(*) filter (where status = 'cancelada') c, max(criado_em) u from public.ordens_servico group by 1) x), '[]'::jsonb));
end $$;
revoke all on function public.admin_geo_pendentes(), public.admin_geo_salvar(uuid,double precision,double precision,text), public.admin_mapa_clientes(), public.admin_uso_os() from public, anon;
grant execute on function public.admin_geo_pendentes(), public.admin_geo_salvar(uuid,double precision,double precision,text), public.admin_mapa_clientes(), public.admin_uso_os() to authenticated;
