-- Finalidade da foto do atendimento (separada do momento antes/durante/depois). Fotos antigas ficam sem finalidade (nulo): nada é reclassificado automaticamente.
alter table public.os_midias add column if not exists finalidade text;
alter table public.os_midias drop constraint if exists os_midias_finalidade_chk;
alter table public.os_midias add constraint os_midias_finalidade_chk check (finalidade is null or finalidade in ('diagnostico', 'servico'));

-- As fotos do KM (inicial e final, no máximo 1 de cada por deslocamento) não contam no limite de fotos do plano.
create or replace function core.os_total_fotos(p_os uuid, p_exceto_desl uuid default null::uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.os_midias where os_id = p_os and tipo = 'foto';
$$;
drop trigger if exists t_os_desl_fotos_limite on public.os_deslocamentos;
drop function if exists core.os_desl_fotos_limite();
