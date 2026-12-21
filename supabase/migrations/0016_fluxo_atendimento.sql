-- Fluxo de atendimento por etapas: tempos (iniciar/pausar/retomar/encerrar), campos de execução,
-- legenda de fotos, fotos obrigatórias por empresa e novo status 'aguardando_finalizacao'.
-- Tudo aditivo: O.S. existentes continuam válidas (colunas novas nulas/com padrão).

alter table public.ordens_servico
  add column if not exists usa_fluxo boolean not null default false,
  add column if not exists encerrado_em timestamptz, add column if not exists pausado_em timestamptz,
  add column if not exists pausa_total_seg int not null default 0 check (pausa_total_seg >= 0),
  add column if not exists etapa_atual int not null default 1 check (etapa_atual between 1 and 9),
  add column if not exists loc_inicio jsonb,
  add column if not exists obs_iniciais text, add column if not exists defeito text, add column if not exists pecas_trocadas text, add column if not exists materiais_usados text,
  add column if not exists obs_tecnicas text, add column if not exists servicos_adicionais text,
  add column if not exists assinatura_cliente_em timestamptz, add column if not exists assinatura_tecnico_em timestamptz,
  add column if not exists versao int not null default 1;
alter table public.os_midias add column if not exists legenda text;
alter table public.empresas add column if not exists fotos_obrigatorias boolean not null default false;

alter table public.ordens_servico drop constraint ordens_servico_status_check;
alter table public.ordens_servico add constraint ordens_servico_status_check check (status in
  ('aberta','agendada','em_deslocamento','em_atendimento','aguardando_orcamento','aguardando_aprovacao','aguardando_pecas','em_execucao','aguardando_pagamento','aguardando_finalizacao','concluida','cancelada'));

create or replace function core.transicao_ok(de text, para text) returns boolean language sql immutable as $$
  select case
    when de = para then false
    when de in ('concluida','cancelada') then false
    when para = 'cancelada' then true
    when para = 'concluida' then de in ('em_execucao','em_atendimento','aguardando_pagamento','aguardando_finalizacao')
    when para = 'aguardando_pagamento' then de in ('em_execucao','em_atendimento','aguardando_pecas','aguardando_finalizacao')
    when para = 'aguardando_finalizacao' then de in ('em_execucao','em_atendimento','aguardando_pecas')
    else true end
$$;

create table public.os_pausas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  inicio timestamptz not null default now(), fim timestamptz, user_id uuid default auth.uid()
);
create index os_pausas_os_idx on public.os_pausas(os_id);
create table public.os_ajustes_tempo (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  campo text not null check (campo in ('iniciado_em','encerrado_em')),
  antes timestamptz, depois timestamptz not null, justificativa text not null check (length(btrim(justificativa)) >= 5),
  user_id uuid default auth.uid(), em timestamptz not null default now()
);
create index os_ajustes_os_idx on public.os_ajustes_tempo(os_id);
alter table public.os_pausas enable row level security;
alter table public.os_ajustes_tempo enable row level security;
create policy os_pausas_sel on public.os_pausas for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
create policy os_ajustes_sel on public.os_ajustes_tempo for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
revoke all on public.os_pausas, public.os_ajustes_tempo from anon;
grant select on public.os_pausas, public.os_ajustes_tempo to authenticated;

-- Os campos de tempo só mudam pelas funções abaixo (que ligam app.tempo); o cliente não os altera direto.
create or replace function core.os_tempo_guard() returns trigger language plpgsql as $$
begin
  if old.usa_fluxo and (new.iniciado_em, new.encerrado_em, new.pausado_em, new.pausa_total_seg, new.usa_fluxo)
     is distinct from (old.iniciado_em, old.encerrado_em, old.pausado_em, old.pausa_total_seg, old.usa_fluxo)
     and coalesce(current_setting('app.tempo', true), '') <> 'on' then
    raise exception 'Os horários do atendimento só mudam pelos botões do atendimento.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger t_os_tempo_guard before update on public.ordens_servico for each row execute function core.os_tempo_guard();

create or replace function core.os_acesso_edicao(p_os uuid) returns public.ordens_servico
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico;
begin
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not core.os_visivel(o.empresa_id, o.tecnico_id, o.auxiliar_id, o.criado_por) or not core.tem_permissao(o.empresa_id, 'os.editar') then
    raise exception 'O.S. não encontrada ou sem acesso' using errcode = '42501';
  end if;
  if o.status in ('concluida','cancelada') then raise exception 'Esta O.S. já está encerrada.' using errcode = 'LOS01'; end if;
  return o;
end $$;
revoke execute on function core.os_acesso_edicao(uuid) from public, anon, authenticated;

create or replace function public.os_iniciar(p_os uuid, p_lat double precision default null, p_lng double precision default null) returns timestamptz
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; v_now timestamptz := now();
begin
  o := core.os_acesso_edicao(p_os);
  if o.usa_fluxo then return o.iniciado_em; end if; -- idempotente
  perform set_config('app.tempo', 'on', true);
  update public.ordens_servico set usa_fluxo = true, iniciado_em = v_now, etapa_atual = greatest(etapa_atual, 3),
    loc_inicio = case when p_lat is not null and p_lng is not null then jsonb_build_object('lat', p_lat, 'lng', p_lng, 'em', v_now) end,
    status = case when status = 'em_atendimento' then status else 'em_atendimento' end where id = p_os;
  perform set_config('app.tempo', '', true);
  return v_now;
end $$;

create or replace function public.os_pausar(p_os uuid) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  if not o.usa_fluxo or o.encerrado_em is not null then raise exception 'O atendimento não está em andamento.' using errcode = 'LOS02'; end if;
  if o.pausado_em is not null then return; end if;
  perform set_config('app.tempo', 'on', true);
  update public.ordens_servico set pausado_em = now() where id = p_os;
  insert into public.os_pausas(empresa_id, os_id, inicio) values (o.empresa_id, p_os, now());
  perform set_config('app.tempo', '', true);
end $$;

create or replace function public.os_retomar(p_os uuid) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  if o.pausado_em is null then return; end if;
  perform set_config('app.tempo', 'on', true);
  update public.os_pausas set fim = now() where os_id = p_os and fim is null;
  update public.ordens_servico set pausa_total_seg = pausa_total_seg + greatest(0, extract(epoch from now() - o.pausado_em)::int), pausado_em = null where id = p_os;
  perform set_config('app.tempo', '', true);
end $$;

create or replace function public.os_encerrar(p_os uuid) returns jsonb
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; v_now timestamptz := now(); v_pausa int; v_total int;
begin
  o := core.os_acesso_edicao(p_os);
  if not o.usa_fluxo then raise exception 'Inicie o atendimento antes de encerrar.' using errcode = 'LOS02'; end if;
  if o.encerrado_em is not null then
    return jsonb_build_object('encerrado_em', o.encerrado_em, 'pausa_seg', o.pausa_total_seg, 'trabalhado_seg', greatest(0, extract(epoch from o.encerrado_em - o.iniciado_em)::int - o.pausa_total_seg));
  end if;
  v_pausa := o.pausa_total_seg + case when o.pausado_em is not null then greatest(0, extract(epoch from v_now - o.pausado_em)::int) else 0 end;
  v_total := greatest(0, extract(epoch from v_now - o.iniciado_em)::int - v_pausa);
  perform set_config('app.tempo', 'on', true);
  update public.os_pausas set fim = v_now where os_id = p_os and fim is null;
  update public.ordens_servico set encerrado_em = v_now, pausado_em = null, pausa_total_seg = v_pausa, etapa_atual = greatest(etapa_atual, 7),
    status = 'aguardando_finalizacao' where id = p_os;
  perform set_config('app.tempo', '', true);
  return jsonb_build_object('encerrado_em', v_now, 'pausa_seg', v_pausa, 'trabalhado_seg', v_total);
end $$;

-- Correção manual de horário, sempre com justificativa e histórico.
create or replace function public.os_ajustar_tempo(p_os uuid, p_campo text, p_novo timestamptz, p_justificativa text) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; v_ant timestamptz;
begin
  o := core.os_acesso_edicao(p_os);
  if p_campo not in ('iniciado_em','encerrado_em') then raise exception 'campo inválido'; end if;
  if length(btrim(coalesce(p_justificativa, ''))) < 5 then raise exception 'Informe a justificativa da correção (mínimo 5 caracteres).' using errcode = 'LOS03'; end if;
  if not o.usa_fluxo then raise exception 'O atendimento ainda não foi iniciado.' using errcode = 'LOS02'; end if;
  if p_novo > now() + interval '5 minutes' then raise exception 'O horário não pode estar no futuro.' using errcode = 'LOS03'; end if;
  v_ant := case p_campo when 'iniciado_em' then o.iniciado_em else o.encerrado_em end;
  if p_campo = 'encerrado_em' and o.encerrado_em is null then raise exception 'O atendimento ainda não foi encerrado.' using errcode = 'LOS02'; end if;
  if p_campo = 'iniciado_em' and o.encerrado_em is not null and p_novo >= o.encerrado_em then raise exception 'O início deve ser antes do término.' using errcode = 'LOS03'; end if;
  if p_campo = 'encerrado_em' and p_novo <= o.iniciado_em then raise exception 'O término deve ser depois do início.' using errcode = 'LOS03'; end if;
  if p_campo = 'encerrado_em' and extract(epoch from p_novo - o.iniciado_em) < o.pausa_total_seg then raise exception 'O tempo de pausas excede o período informado.' using errcode = 'LOS03'; end if;
  perform set_config('app.tempo', 'on', true);
  if p_campo = 'iniciado_em' then update public.ordens_servico set iniciado_em = p_novo where id = p_os;
  else update public.ordens_servico set encerrado_em = p_novo where id = p_os; end if;
  perform set_config('app.tempo', '', true);
  insert into public.os_ajustes_tempo(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, p_campo, v_ant, p_novo, btrim(p_justificativa));
end $$;

-- Pendências obrigatórias (só para O.S. que usam o fluxo, isto é, já iniciadas). O.S. antigas não mudam de regra.
create or replace function core.os_pendencias(p_os uuid) returns text[]
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; f boolean; r text[] := '{}';
begin
  select * into o from public.ordens_servico where id = p_os;
  if not o.usa_fluxo then return r; end if;
  select fotos_obrigatorias into f from public.empresas where id = o.empresa_id;
  if o.encerrado_em is null then r := r || 'encerramento do atendimento'; end if;
  if coalesce(btrim(o.diagnostico), '') = '' then r := r || 'diagnóstico técnico'; end if;
  if coalesce(btrim(o.servico), '') = '' then r := r || 'serviços realizados'; end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'antes') then r := r || 'fotos antes do serviço'; end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'depois') then r := r || 'fotos depois do serviço'; end if;
  if o.assinatura_cliente_path is null then r := r || 'assinatura do cliente'; end if;
  if o.assinatura_tecnico_path is null then r := r || 'assinatura do técnico'; end if;
  return r;
end $$;
revoke execute on function core.os_pendencias(uuid) from public, anon, authenticated;

do $$ declare d text; begin
  select pg_get_functiondef('public.finalizar_os(uuid,date,integer)'::regprocedure) into d;
  if position('os_pendencias' in d) = 0 then
    d := replace(d, '  if array_length(faltam, 1) > 0 then', '  faltam := faltam || core.os_pendencias(p_os);' || chr(10) || '  if array_length(faltam, 1) > 0 then');
    execute d;
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['os_iniciar(uuid,double precision,double precision)','os_pausar(uuid)','os_retomar(uuid)','os_encerrar(uuid)','os_ajustar_tempo(uuid,text,timestamptz,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
