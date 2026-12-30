-- Pausas dos técnicos adicionais com motivo (já aplicada no banco).
create table if not exists public.os_pausas_tecnico (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null, os_id uuid not null, tecnico_id uuid not null,
  inicio timestamptz not null default now(), fim timestamptz, motivo text
);
alter table public.os_pausas_tecnico enable row level security;
drop function if exists public.os_tec_pausar(uuid);
create or replace function public.os_tec_pausar(p_os uuid, p_motivo text default null) returns void language plpgsql security definer set search_path to 'public','core','pg_temp' as $$
declare o public.ordens_servico; n int;
begin
  o := core.os_acesso_edicao(p_os);
  update public.os_tempos_tecnico set pausado_em = now() where os_id = p_os and tecnico_id = auth.uid() and encerrado_em is null and pausado_em is null;
  get diagnostics n = row_count;
  if n > 0 then insert into public.os_pausas_tecnico (empresa_id, os_id, tecnico_id, inicio, motivo) values (o.empresa_id, p_os, auth.uid(), now(), nullif(left(btrim(coalesce(p_motivo, '')), 200), '')); end if;
end $$;
