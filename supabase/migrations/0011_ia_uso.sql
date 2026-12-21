create table public.uso_ia (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null default auth.uid(), tipo text not null default 'os_audio',
  criado_em timestamptz not null default now()
);
create index uso_ia_emp_mes on public.uso_ia(empresa_id, criado_em);
alter table public.uso_ia enable row level security;
create policy uso_ia_sel on public.uso_ia for select to authenticated using (core.tem_permissao(empresa_id, 'config.editar'));
revoke all on public.uso_ia from anon, authenticated; grant select on public.uso_ia to authenticated;

create or replace function public.reservar_uso_ia(p_empresa uuid, p_tipo text default 'os_audio') returns int
language plpgsql security definer set search_path = '' as $$
declare lim int; usado int; st text; ini timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if not (p_empresa in (select core.empresa_ids())) then raise exception 'sem acesso' using errcode = '42501'; end if;
  select p.ia_limite_mes, a.status into lim, st from public.assinaturas a join public.planos p on p.id = a.plano_id where a.empresa_id = p_empresa;
  if st is null or st not in ('trial','ativa') then raise exception 'assinatura inativa' using errcode = 'LIA01'; end if;
  if coalesce(lim, 0) <= 0 then raise exception 'seu plano não inclui o assistente de IA' using errcode = 'LIA01'; end if;
  perform pg_advisory_xact_lock(hashtext(p_empresa::text));
  select count(*) into usado from public.uso_ia where empresa_id = p_empresa and criado_em >= ini;
  if usado >= lim then raise exception 'limite mensal de IA atingido (%/%)' , usado, lim using errcode = 'LIA01'; end if;
  insert into public.uso_ia(empresa_id, tipo) values (p_empresa, p_tipo);
  return lim - usado - 1;
end $$;
revoke execute on function public.reservar_uso_ia(uuid, text) from public, anon;
grant execute on function public.reservar_uso_ia(uuid, text) to authenticated;
