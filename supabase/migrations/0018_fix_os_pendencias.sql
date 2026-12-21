-- Corrige core.os_pendencias: concatenava texto em text[] (erro 22P02 quando havia pendência).
create or replace function core.os_pendencias(p_os uuid) returns text[]
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; f boolean; r text[] := '{}';
begin
  select * into o from public.ordens_servico where id = p_os;
  if not o.usa_fluxo then return r; end if;
  select fotos_obrigatorias into f from public.empresas where id = o.empresa_id;
  if o.encerrado_em is null then r := array_append(r, 'encerramento do atendimento'); end if;
  if coalesce(btrim(o.diagnostico), '') = '' then r := array_append(r, 'diagnóstico técnico'); end if;
  if coalesce(btrim(o.servico), '') = '' then r := array_append(r, 'serviços realizados'); end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'antes') then r := array_append(r, 'fotos antes do serviço'); end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'depois') then r := array_append(r, 'fotos depois do serviço'); end if;
  if o.assinatura_cliente_path is null then r := array_append(r, 'assinatura do cliente'); end if;
  if o.assinatura_tecnico_path is null then r := array_append(r, 'assinatura do técnico'); end if;
  return r;
end $$;
revoke execute on function core.os_pendencias(uuid) from public, anon, authenticated;
