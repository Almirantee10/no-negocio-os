create extension if not exists btree_gist with schema extensions;

create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null, tecnico_id uuid not null references auth.users(id),
  inicio timestamptz not null, fim timestamptz not null,
  endereco text, obs text, ativo boolean not null default true,
  periodo tstzrange generated always as (tstzrange(inicio, fim, '[)')) stored,
  criado_em timestamptz not null default now(),
  check (fim > inicio),
  foreign key (os_id, empresa_id) references public.ordens_servico(id, empresa_id) on delete cascade,
  exclude using gist (tecnico_id with =, periodo with &&) where (ativo)
);
create index agend_empresa_inicio_idx on public.agendamentos(empresa_id, inicio);

create or replace function core.agend_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ativo then
    update public.ordens_servico set previsto_em = new.inicio, tecnico_id = new.tecnico_id,
      status = case when status = 'aberta' then 'agendada' else status end
    where id = new.os_id;
  end if;
  return new;
end $$;
create trigger t_agend_after after insert or update of inicio, tecnico_id, ativo on public.agendamentos for each row execute function core.agend_after();

create or replace function public.agenda_ocupada(p_tecnico uuid, p_dia date) returns setof tstzrange
language sql stable security invoker set search_path = '' as $$
  select periodo from public.agendamentos
  where tecnico_id = p_tecnico and ativo
    and periodo && tstzrange((p_dia::timestamp at time zone 'America/Sao_Paulo'), ((p_dia + 1)::timestamp at time zone 'America/Sao_Paulo'), '[)')
  order by inicio
$$;
revoke execute on function public.agenda_ocupada(uuid, date) from public, anon;
grant execute on function public.agenda_ocupada(uuid, date) to authenticated;

alter table public.agendamentos enable row level security;
create policy agend_sel on public.agendamentos for select to authenticated
  using (empresa_id in (select core.empresa_ids()) and (core.tem_permissao(empresa_id, 'os.ver_todas') or tecnico_id = auth.uid()));
create policy agend_w on public.agendamentos for all to authenticated
  using (core.tem_permissao(empresa_id, 'os.criar')) with check (core.tem_permissao(empresa_id, 'os.criar'));
revoke all on public.agendamentos from anon;
grant select, insert, update, delete on public.agendamentos to authenticated;
revoke execute on all functions in schema core from public, anon;
grant execute on all functions in schema core to authenticated;
