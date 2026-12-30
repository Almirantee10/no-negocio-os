-- Planos: PRO até 2 usuários ativos, MASTER até 4. Fotos do KM passam a contar no limite de fotos por O.S.
-- Retenção: fotos são removidas 8 meses depois da finalização (ou cancelamento) da O.S.; a O.S., valores, assinaturas e PDFs seguem intactos.
update public.planos set max_usuarios = 2, max_tecnicos = 2, recursos = jsonb_set(recursos, '{0}', '"Até 2 usuários ativos no total"') where codigo = 'pro';
update public.planos set max_usuarios = 4, max_tecnicos = 4, recursos = jsonb_set(recursos, '{0}', '"Até 4 usuários ativos no total"') where codigo = 'master';

create or replace function core.os_total_fotos(p_os uuid, p_exceto_desl uuid default null::uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.os_midias where os_id = p_os and tipo = 'foto')::int
       + (select coalesce(sum((d.foto_ini_path is not null)::int + (d.foto_fim_path is not null)::int), 0) from public.os_deslocamentos d where d.os_id = p_os and (p_exceto_desl is null or d.id <> p_exceto_desl))::int;
$$;

create or replace function core.os_desl_fotos_limite()
returns trigger language plpgsql security definer set search_path = '' as $$
declare lim int; novas int;
begin
  novas := (case when new.foto_ini_path is not null and (tg_op = 'INSERT' or old.foto_ini_path is null) then 1 else 0 end)
         + (case when new.foto_fim_path is not null and (tg_op = 'INSERT' or old.foto_fim_path is null) then 1 else 0 end);
  if novas = 0 then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('os_fotos:' || new.os_id::text, 0));
  lim := core.os_limite_fotos(new.os_id);
  if core.os_total_fotos(new.os_id, new.id) + novas > lim then
    raise exception 'LOS81: Limite de % fotos por O.S. atingido (as fotos do KM contam no limite). Remova uma foto ou contrate o plano MASTER (20 fotos por O.S.).', lim;
  end if;
  return new;
end $$;
drop trigger if exists t_os_desl_fotos_limite on public.os_deslocamentos;
create trigger t_os_desl_fotos_limite before insert or update of foto_ini_path, foto_fim_path on public.os_deslocamentos for each row execute function core.os_desl_fotos_limite();

create table if not exists public.os_fotos_removidas (
  os_id uuid primary key references public.ordens_servico(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  removido_em timestamptz not null default now(),
  qtd int not null default 0
);
alter table public.os_fotos_removidas enable row level security;
create policy os_fotos_removidas_sel on public.os_fotos_removidas for select to authenticated using (empresa_id in (select core.empresa_ids()));
revoke all on public.os_fotos_removidas from anon;
revoke insert, update, delete on public.os_fotos_removidas from authenticated;

-- O.S. com fotos vencidas (8 meses) e ainda não limpas. Só o serviço de limpeza (service_role) executa.
create or replace function public.fotos_expiradas(p_lote int default 100)
returns table (os_id uuid, caminhos text[])
language sql stable security definer set search_path = public as $$
  select o.id, array_remove(
      coalesce((select array_agg(m.path) from public.os_midias m where m.os_id = o.id and m.tipo = 'foto'), '{}')
      || coalesce((select array_agg(d.foto_ini_path) from public.os_deslocamentos d where d.os_id = o.id), '{}')
      || coalesce((select array_agg(d.foto_fim_path) from public.os_deslocamentos d where d.os_id = o.id), '{}'), null)
  from public.ordens_servico o
  where o.status in ('concluida', 'cancelada') and coalesce(o.finalizado_em, o.atualizado_em) < now() - interval '8 months'
    and not exists (select 1 from public.os_fotos_removidas r where r.os_id = o.id)
    and (exists (select 1 from public.os_midias m where m.os_id = o.id and m.tipo = 'foto') or exists (select 1 from public.os_deslocamentos d where d.os_id = o.id and (d.foto_ini_path is not null or d.foto_fim_path is not null)))
  order by coalesce(o.finalizado_em, o.atualizado_em) limit greatest(1, least(p_lote, 500));
$$;
revoke all on function public.fotos_expiradas(int) from public, anon, authenticated;
grant execute on function public.fotos_expiradas(int) to service_role;

-- Depois de apagar os arquivos: remove os registros das fotos e marca a O.S.
create or replace function public.fotos_expiradas_confirmar(p_os uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int; k int; emp uuid;
begin
  select empresa_id into emp from public.ordens_servico where id = p_os and status in ('concluida', 'cancelada') and coalesce(finalizado_em, atualizado_em) < now() - interval '8 months';
  if emp is null then return 0; end if;
  perform set_config('app.reabrir', 'on', true);
  select count(*) into n from public.os_midias where os_id = p_os and tipo = 'foto';
  delete from public.os_midias where os_id = p_os and tipo = 'foto';
  select coalesce(sum((foto_ini_path is not null)::int + (foto_fim_path is not null)::int), 0) into k from public.os_deslocamentos where os_id = p_os;
  update public.os_deslocamentos set foto_ini_path = null, foto_ini_em = null, foto_fim_path = null, foto_fim_em = null where os_id = p_os and (foto_ini_path is not null or foto_fim_path is not null);
  insert into public.os_fotos_removidas (os_id, empresa_id, qtd) values (p_os, emp, n + k) on conflict do nothing;
  return n + k;
end $$;
revoke all on function public.fotos_expiradas_confirmar(uuid) from public, anon, authenticated;
grant execute on function public.fotos_expiradas_confirmar(uuid) to service_role;
