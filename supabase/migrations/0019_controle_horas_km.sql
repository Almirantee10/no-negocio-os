-- Controle de horas (automático / manual por horário / manual por total / sem controle), pausas com motivo e status "pausada",
-- quilometragem opcional (km inicial/final, km direto ou nenhuma), tarifas e preferências da empresa, histórico de alterações.

-- ===== Preferências da empresa =====
alter table public.empresas
  add column if not exists modo_horas_padrao text not null default 'automatico' check (modo_horas_padrao in ('automatico','manual_horarios','manual_total','sem')),
  add column if not exists modo_km_padrao text not null default 'sem' check (modo_km_padrao in ('inicial_final','total','sem')),
  add column if not exists permite_editar_horas boolean not null default true,
  add column if not exists exigir_justificativa boolean not null default true,
  add column if not exists cobranca_hora_auto boolean not null default false,
  add column if not exists cobranca_km_auto boolean not null default false,
  add column if not exists valor_hora_padrao numeric(12,2) check (valor_hora_padrao is null or valor_hora_padrao >= 0),
  add column if not exists valor_km_padrao numeric(12,2) check (valor_km_padrao is null or valor_km_padrao >= 0);

-- ===== Campos da O.S. =====
alter table public.ordens_servico
  add column if not exists modo_horas text not null default 'automatico' check (modo_horas in ('automatico','manual_horarios','manual_total','sem')),
  add column if not exists horas_manual_seg int check (horas_manual_seg is null or horas_manual_seg >= 0),
  add column if not exists modo_km text not null default 'sem' check (modo_km in ('inicial_final','total','sem')),
  add column if not exists valor_hora numeric(12,2) check (valor_hora is null or valor_hora >= 0),
  add column if not exists valor_km numeric(12,2) check (valor_km is null or valor_km >= 0);

alter table public.ordens_servico drop constraint ordens_servico_status_check;
alter table public.ordens_servico add constraint ordens_servico_status_check check (status in
  ('aberta','agendada','em_deslocamento','em_atendimento','pausada','aguardando_orcamento','aguardando_aprovacao','aguardando_pecas','em_execucao','aguardando_pagamento','aguardando_finalizacao','concluida','cancelada'));

create or replace function core.transicao_ok(de text, para text) returns boolean language sql immutable set search_path = public, core, pg_temp as $$
  select case
    when de = para then false
    when de in ('concluida','cancelada') then false
    when para = 'cancelada' then true
    when para = 'concluida' then de in ('em_execucao','em_atendimento','pausada','aguardando_pagamento','aguardando_finalizacao')
    when para = 'aguardando_pagamento' then de in ('em_execucao','em_atendimento','pausada','aguardando_pecas','aguardando_finalizacao')
    when para = 'aguardando_finalizacao' then de in ('em_execucao','em_atendimento','pausada','aguardando_pecas')
    else true end
$$;

-- Novas O.S. nascem com as preferências da empresa.
create or replace function core.os_defaults() returns trigger language plpgsql security definer set search_path = public, core, pg_temp as $$
declare e public.empresas;
begin
  select * into e from public.empresas where id = new.empresa_id;
  if found then
    new.modo_horas := e.modo_horas_padrao; new.modo_km := e.modo_km_padrao;
    new.valor_hora := coalesce(new.valor_hora, e.valor_hora_padrao); new.valor_km := coalesce(new.valor_km, e.valor_km_padrao);
  end if;
  return new;
end $$;
drop trigger if exists t_os_defaults on public.ordens_servico;
create trigger t_os_defaults before insert on public.ordens_servico for each row execute function core.os_defaults();

-- Modo e total manual só mudam pelas funções (protegidos como os horários).
create or replace function core.os_tempo_guard() returns trigger language plpgsql set search_path = public, core, pg_temp as $$
begin
  if old.usa_fluxo and (new.iniciado_em, new.encerrado_em, new.pausado_em, new.pausa_total_seg, new.usa_fluxo, new.modo_horas, new.horas_manual_seg)
     is distinct from (old.iniciado_em, old.encerrado_em, old.pausado_em, old.pausa_total_seg, old.usa_fluxo, old.modo_horas, old.horas_manual_seg)
     and coalesce(current_setting('app.tempo', true), '') <> 'on' then
    raise exception 'Os horários do atendimento só mudam pelos botões do atendimento.' using errcode = '42501';
  end if;
  return new;
end $$;

-- ===== Pausas com motivo e status Pausada =====
alter table public.os_pausas add column if not exists motivo text;
drop function if exists public.os_pausar(uuid);
create or replace function public.os_pausar(p_os uuid, p_motivo text default null) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  if not o.usa_fluxo or o.modo_horas <> 'automatico' or o.encerrado_em is not null then raise exception 'O atendimento não está em andamento.' using errcode = 'LOS02'; end if;
  if o.pausado_em is not null then return; end if; -- clique repetido: sem duplicar
  perform set_config('app.tempo', 'on', true);
  update public.ordens_servico set pausado_em = now(), status = 'pausada' where id = p_os;
  insert into public.os_pausas(empresa_id, os_id, inicio, motivo) values (o.empresa_id, p_os, now(), nullif(btrim(coalesce(p_motivo, '')), ''));
  perform set_config('app.tempo', '', true);
end $$;
revoke execute on function public.os_pausar(uuid, text) from public, anon; grant execute on function public.os_pausar(uuid, text) to authenticated;

create or replace function public.os_retomar(p_os uuid) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  if o.pausado_em is null then return; end if;
  perform set_config('app.tempo', 'on', true);
  update public.os_pausas set fim = now() where os_id = p_os and fim is null;
  update public.ordens_servico set pausa_total_seg = pausa_total_seg + greatest(0, extract(epoch from now() - o.pausado_em)::int), pausado_em = null,
    status = case when status = 'pausada' then 'em_atendimento' else status end where id = p_os;
  perform set_config('app.tempo', '', true);
end $$;

-- ===== Histórico de alterações manuais =====
create table public.os_alteracoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  campo text not null, antes text, depois text, justificativa text,
  user_id uuid default auth.uid(), em timestamptz not null default now()
);
create index os_alteracoes_os_idx on public.os_alteracoes(os_id);
alter table public.os_alteracoes enable row level security;
create policy os_alteracoes_sel on public.os_alteracoes for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
revoke all on public.os_alteracoes from anon; grant select on public.os_alteracoes to authenticated;

-- Quem pode editar horas: config.editar sempre; os.editar só se a empresa permitir.
create or replace function core.pode_editar_horas(p_empresa uuid) returns boolean language sql stable security definer set search_path = public, core, pg_temp as $$
  select core.tem_permissao(p_empresa, 'config.editar') or (core.tem_permissao(p_empresa, 'os.editar') and coalesce((select permite_editar_horas from public.empresas where id = p_empresa), true))
$$;
revoke execute on function core.pode_editar_horas(uuid) from public, anon, authenticated;

create or replace function core.exige_just(p_empresa uuid, p_just text, p_houve_registro boolean) returns void language plpgsql security definer set search_path = public, core, pg_temp as $$
begin
  if p_houve_registro and coalesce((select exigir_justificativa from public.empresas where id = p_empresa), true) and length(btrim(coalesce(p_just, ''))) < 5 then
    raise exception 'Informe a justificativa da alteração (mínimo 5 caracteres).' using errcode = 'LOS03';
  end if;
end $$;
revoke execute on function core.exige_just(uuid, text, boolean) from public, anon, authenticated;

-- Horas efetivas segundo o modo (nunca soma manual com automático).
create or replace function core.horas_seg(o public.ordens_servico) returns int language sql stable set search_path = public, core, pg_temp as $$
  select case
    when o.modo_horas = 'sem' then null
    when o.modo_horas = 'manual_total' then o.horas_manual_seg
    when o.iniciado_em is null then null
    else greatest(0, extract(epoch from coalesce(o.encerrado_em, now()) - o.iniciado_em)::int - o.pausa_total_seg
         - case when o.pausado_em is not null and o.encerrado_em is null then greatest(0, extract(epoch from now() - o.pausado_em)::int) else 0 end)
  end
$$;

-- Define/edita o controle de horas da O.S. p_modo: automatico | manual_horarios | manual_total | sem.
create or replace function public.os_definir_horas(p_os uuid, p_modo text, p_inicio timestamptz default null, p_fim timestamptz default null,
  p_pausa_seg int default null, p_total_seg int default null, p_justificativa text default null) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; antes_seg int; depois_seg int; j text := nullif(btrim(coalesce(p_justificativa, '')), '');
  tinha_reg boolean; pausa int;
begin
  if p_modo not in ('automatico','manual_horarios','manual_total','sem') then raise exception 'Modalidade inválida.' using errcode = 'LOS05'; end if;
  o := core.os_acesso_edicao(p_os);
  tinha_reg := o.iniciado_em is not null or o.horas_manual_seg is not null;
  if tinha_reg and not core.pode_editar_horas(o.empresa_id) then
    raise exception 'Você não tem permissão para editar as horas.' using errcode = '42501';
  end if;
  antes_seg := core.horas_seg(o);
  perform set_config('app.tempo', 'on', true);

  if p_modo = 'sem' or (p_modo = 'automatico' and p_inicio is null and p_fim is null and p_pausa_seg is null) then
    -- só troca a modalidade: os registros automáticos ficam preservados
    update public.ordens_servico set modo_horas = p_modo, horas_manual_seg = case when p_modo = 'sem' then horas_manual_seg else null end, usa_fluxo = true,
      status = case when p_modo = 'sem' and status in ('aberta','agendada','em_deslocamento') then 'em_atendimento' else status end,
      etapa_atual = greatest(etapa_atual, case when p_modo = 'sem' then 3 else etapa_atual end) where id = p_os;
    if o.modo_horas <> p_modo then insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, 'modo_horas', o.modo_horas, p_modo, j); end if;

  elsif p_modo = 'manual_total' then
    if p_total_seg is null or p_total_seg < 0 or p_total_seg > 30*24*3600 then raise exception 'Informe horas e minutos válidos.' using errcode = 'LOS05'; end if;
    perform core.exige_just(o.empresa_id, j, o.horas_manual_seg is not null or o.iniciado_em is not null);
    update public.ordens_servico set modo_horas = 'manual_total', horas_manual_seg = p_total_seg, usa_fluxo = true,
      status = case when status in ('aberta','agendada','em_deslocamento','em_atendimento','pausada') then 'aguardando_finalizacao' else status end,
      etapa_atual = greatest(etapa_atual, 6) where id = p_os;
    insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, 'horas_trabalhadas_seg', antes_seg::text, p_total_seg::text, j);

  else -- automatico (edição de horários) ou manual_horarios
    pausa := coalesce(p_pausa_seg, o.pausa_total_seg);
    if p_inicio is null and o.iniciado_em is null then raise exception 'Informe o início.' using errcode = 'LOS05'; end if;
    if p_modo = 'manual_horarios' and (p_inicio is null or p_fim is null) then raise exception 'Informe início e término.' using errcode = 'LOS05'; end if;
    declare v_ini timestamptz := coalesce(p_inicio, o.iniciado_em); v_fim timestamptz := coalesce(p_fim, o.encerrado_em);
    begin
      if p_inicio is not null and p_inicio > now() + interval '5 minutes' then raise exception 'O início não pode estar no futuro.' using errcode = 'LOS05'; end if;
      if v_fim is not null and v_fim <= v_ini then raise exception 'O término deve ser depois do início.' using errcode = 'LOS05'; end if;
      if pausa < 0 or (v_fim is not null and pausa > extract(epoch from v_fim - v_ini)::int) then raise exception 'A pausa não pode ser maior que o período trabalhado.' using errcode = 'LOS05'; end if;
      perform core.exige_just(o.empresa_id, j, o.iniciado_em is not null);
      if o.iniciado_em is distinct from v_ini then insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, 'iniciado_em', o.iniciado_em::text, v_ini::text, j); end if;
      if o.encerrado_em is distinct from v_fim then insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, 'encerrado_em', o.encerrado_em::text, v_fim::text, j); end if;
      if o.pausa_total_seg is distinct from pausa then insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa) values (o.empresa_id, p_os, 'pausa_total_seg', o.pausa_total_seg::text, pausa::text, j); end if;
      update public.os_pausas set fim = now() where os_id = p_os and fim is null and o.pausado_em is not null and p_modo = 'manual_horarios';
      update public.ordens_servico set modo_horas = p_modo, horas_manual_seg = null, usa_fluxo = true, iniciado_em = v_ini, encerrado_em = v_fim, pausa_total_seg = pausa,
        pausado_em = case when p_modo = 'manual_horarios' or v_fim is not null then null else pausado_em end,
        status = case when v_fim is not null and status in ('aberta','agendada','em_deslocamento','em_atendimento','pausada') then 'aguardando_finalizacao'
                      when v_fim is null and status in ('aberta','agendada','em_deslocamento') then 'em_atendimento' else status end,
        etapa_atual = greatest(etapa_atual, case when v_fim is not null then 6 else 3 end) where id = p_os;
    end;
  end if;
  perform set_config('app.tempo', '', true);
end $$;
revoke execute on function public.os_definir_horas(uuid, text, timestamptz, timestamptz, int, int, text) from public, anon;
grant execute on function public.os_definir_horas(uuid, text, timestamptz, timestamptz, int, int, text) to authenticated;

-- Edita uma pausa registrada (início/fim) e recalcula o total de pausas.
create or replace function public.os_editar_pausa(p_pausa uuid, p_inicio timestamptz, p_fim timestamptz, p_justificativa text default null) returns void
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare pa public.os_pausas; o public.ordens_servico; j text := nullif(btrim(coalesce(p_justificativa, '')), ''); novo int;
begin
  select * into pa from public.os_pausas where id = p_pausa; if not found then raise exception 'Pausa não encontrada.' using errcode = '42501'; end if;
  o := core.os_acesso_edicao(pa.os_id);
  if not core.pode_editar_horas(o.empresa_id) then raise exception 'Você não tem permissão para editar as horas.' using errcode = '42501'; end if;
  if p_fim is null or p_fim <= p_inicio then raise exception 'O fim da pausa deve ser depois do início.' using errcode = 'LOS05'; end if;
  if p_inicio < o.iniciado_em or (o.encerrado_em is not null and p_fim > o.encerrado_em) then raise exception 'A pausa deve estar dentro do período do atendimento.' using errcode = 'LOS05'; end if;
  perform core.exige_just(o.empresa_id, j, true);
  perform set_config('app.tempo', 'on', true);
  insert into public.os_alteracoes(empresa_id, os_id, campo, antes, depois, justificativa)
  values (o.empresa_id, o.id, 'pausa', pa.inicio::text || ' → ' || coalesce(pa.fim::text, 'em andamento'), p_inicio::text || ' → ' || p_fim::text, j);
  update public.os_pausas set inicio = p_inicio, fim = p_fim where id = p_pausa;
  select coalesce(sum(extract(epoch from fim - inicio))::int, 0) into novo from public.os_pausas where os_id = o.id and fim is not null;
  update public.ordens_servico set pausa_total_seg = novo where id = o.id;
  perform set_config('app.tempo', '', true);
end $$;
revoke execute on function public.os_editar_pausa(uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.os_editar_pausa(uuid, timestamptz, timestamptz, text) to authenticated;

-- ===== Deslocamentos / quilometragem =====
create table public.os_deslocamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  veiculo text, km_ini numeric(10,1) check (km_ini is null or km_ini >= 0), km_fim numeric(10,1) check (km_fim is null or km_fim >= 0),
  km_total numeric(10,1) not null check (km_total >= 0),
  criado_em timestamptz not null default now(), user_id uuid default auth.uid(),
  constraint km_ordem check (km_ini is null or km_fim is null or km_fim >= km_ini),
  constraint km_coerente check ((km_ini is null and km_fim is null) or (km_ini is not null and km_fim is not null and km_total = km_fim - km_ini))
);
create index os_deslocamentos_os_idx on public.os_deslocamentos(os_id);
alter table public.os_deslocamentos enable row level security;
create policy desl_sel on public.os_deslocamentos for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
create policy desl_ins on public.os_deslocamentos for insert to authenticated with check (core.tem_permissao(empresa_id, 'os.editar') and exists (select 1 from public.ordens_servico o where o.id = os_id and o.empresa_id = os_deslocamentos.empresa_id and o.status not in ('concluida','cancelada')));
create policy desl_upd on public.os_deslocamentos for update to authenticated using (core.tem_permissao(empresa_id, 'os.editar') and exists (select 1 from public.ordens_servico o where o.id = os_id and o.status not in ('concluida','cancelada')))
  with check (core.tem_permissao(empresa_id, 'os.editar') and exists (select 1 from public.ordens_servico o where o.id = os_id and o.empresa_id = os_deslocamentos.empresa_id));
create policy desl_del on public.os_deslocamentos for delete to authenticated using (core.tem_permissao(empresa_id, 'os.editar') and exists (select 1 from public.ordens_servico o where o.id = os_id and o.status not in ('concluida','cancelada')));
revoke all on public.os_deslocamentos from anon; grant select, insert, update, delete on public.os_deslocamentos to authenticated;

-- Deslocamentos de O.S. concluída não mudam sem reabrir (mesma regra dos itens).
create or replace function core.os_desl_imutavel() returns trigger language plpgsql security definer set search_path = public, core, pg_temp as $$
declare v_st text;
begin
  select status into v_st from public.ordens_servico where id = coalesce(new.os_id, old.os_id);
  if v_st = 'concluida' and coalesce(current_setting('app.reabrir', true), '') <> 'on' then raise exception 'O.S. concluída não pode ser alterada. Reabra para gerar uma nova versão.' using errcode = 'LOS04'; end if;
  return coalesce(new, old);
end $$;
create trigger t_os_desl_imutavel before insert or update or delete on public.os_deslocamentos for each row execute function core.os_desl_imutavel();

-- ===== Pendências: horas e km nunca impedem a finalização (só um cronômetro ainda correndo) =====
create or replace function core.os_pendencias(p_os uuid) returns text[]
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; f boolean; r text[] := '{}';
begin
  select * into o from public.ordens_servico where id = p_os;
  if not o.usa_fluxo then return r; end if;
  select fotos_obrigatorias into f from public.empresas where id = o.empresa_id;
  if o.modo_horas = 'automatico' and o.iniciado_em is not null and o.encerrado_em is null then r := array_append(r, 'encerramento do atendimento (cronômetro em andamento)'); end if;
  if coalesce(btrim(o.diagnostico), '') = '' then r := array_append(r, 'diagnóstico técnico'); end if;
  if coalesce(btrim(o.servico), '') = '' then r := array_append(r, 'serviços realizados'); end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'antes') then r := array_append(r, 'fotos antes do serviço'); end if;
  if f and not exists (select 1 from public.os_midias where os_id = p_os and tipo = 'foto' and fase = 'depois') then r := array_append(r, 'fotos depois do serviço'); end if;
  if o.assinatura_cliente_path is null then r := array_append(r, 'assinatura do cliente'); end if;
  if o.assinatura_tecnico_path is null then r := array_append(r, 'assinatura do técnico'); end if;
  return r;
end $$;
revoke execute on function core.os_pendencias(uuid) from public, anon, authenticated;

-- Iniciar: só é idempotente se o cronômetro já foi iniciado (permite voltar de "sem controle"/manual para automático).
create or replace function public.os_iniciar(p_os uuid, p_lat double precision default null, p_lng double precision default null) returns timestamptz
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; v_now timestamptz := now();
begin
  o := core.os_acesso_edicao(p_os);
  if o.iniciado_em is not null and o.modo_horas = 'automatico' and o.usa_fluxo then return o.iniciado_em; end if;
  if o.iniciado_em is not null then
    perform set_config('app.tempo', 'on', true);
    update public.ordens_servico set modo_horas = 'automatico', horas_manual_seg = null, usa_fluxo = true where id = p_os;
    perform set_config('app.tempo', '', true);
    return o.iniciado_em;
  end if;
  perform set_config('app.tempo', 'on', true);
  update public.ordens_servico set usa_fluxo = true, modo_horas = 'automatico', horas_manual_seg = null, iniciado_em = v_now, etapa_atual = greatest(etapa_atual, 3),
    loc_inicio = case when p_lat is not null and p_lng is not null then jsonb_build_object('lat', p_lat, 'lng', p_lng, 'em', v_now) end,
    status = 'em_atendimento' where id = p_os;
  perform set_config('app.tempo', '', true);
  return v_now;
end $$;
