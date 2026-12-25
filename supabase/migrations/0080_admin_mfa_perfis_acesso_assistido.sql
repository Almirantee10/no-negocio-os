-- Central administrativa: novos perfis, MFA obrigatório para quem já cadastrou o segundo fator, e acesso assistido (autorizado pela empresa, limitado, somente leitura e auditado).
alter table public.admins_plataforma drop constraint if exists admins_plataforma_papel_check;
alter table public.admins_plataforma add constraint admins_plataforma_papel_check check (papel in ('super','comercial','financeiro','suporte','analista','tecnico'));

create or replace function core.admin_pode_uid(p_uid uuid, p_chave text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins_plataforma a where a.user_id = p_uid and a.ativo and (
    a.papel = 'super'
    or (a.papel = 'comercial' and p_chave = any(array['empresas.ver','empresas.contato','empresas.editar','acesso.gerenciar','crm.gerenciar','comunicacao.enviar','relatorios.ver','historico.ver','cobranca']))
    or (a.papel = 'financeiro' and p_chave = any(array['empresas.ver','financeiro.ver','financeiro.editar','planos.gerenciar','relatorios.ver','historico.ver','cobranca']))
    or (a.papel = 'suporte' and p_chave = any(array['empresas.ver','empresas.contato','suporte']))
    or (a.papel = 'analista' and p_chave = any(array['empresas.ver','relatorios.ver','historico.ver']))
    or (a.papel = 'tecnico' and p_chave = any(array['empresas.ver','historico.ver','relatorios.ver','suporte']))))
$$;

-- Quem já cadastrou e verificou um segundo fator (TOTP) só passa com sessão de nível 2 (aal2).
create or replace function core.mfa_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified' and f.factor_type = 'totp') or coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
$$;
create or replace function core.admin_pode(p_chave text) returns boolean language sql stable security definer set search_path = '' as $$ select core.mfa_ok() and core.admin_pode_uid(auth.uid(), p_chave) $$;
create or replace function core.eh_admin() returns boolean language sql stable security definer set search_path = '' as $$ select core.mfa_ok() and exists (select 1 from public.admins_plataforma where user_id = auth.uid() and ativo) $$;

create or replace function public.admin_admin_salvar(p_email text, p_papel text, p_nome text, p_ativo boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid; v_supers int;
begin
  perform core.exigir_admin('admins.gerenciar');
  if p_papel not in ('super','comercial','financeiro','suporte','analista','tecnico') then raise exception 'Papel inválido.'; end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email));
  if v_uid is null then raise exception 'Este e-mail ainda não tem conta. A pessoa precisa se cadastrar primeiro.'; end if;
  insert into public.admins_plataforma(user_id, papel, nome, ativo) values (v_uid, p_papel, nullif(trim(p_nome),''), p_ativo)
    on conflict (user_id) do update set papel = excluded.papel, nome = coalesce(excluded.nome, public.admins_plataforma.nome), ativo = excluded.ativo;
  select count(*) into v_supers from public.admins_plataforma where papel = 'super' and ativo;
  if v_supers < 1 then raise exception 'Deve existir pelo menos um administrador geral ativo.'; end if;
  perform core.admin_log(null, 'administrador', 'Administrador ' || lower(trim(p_email)) || ': papel ' || p_papel || case when p_ativo then '' else ' (desativado)' end);
end $$;

-- Acesso assistido
create table if not exists public.acessos_assistidos (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.empresas(id) on delete cascade,
  admin_user_id uuid not null, admin_nome text, motivo text not null check (length(btrim(motivo)) >= 10),
  status text not null default 'solicitado' check (status in ('solicitado','autorizado','recusado','encerrado','expirado')),
  modo text not null default 'leitura' check (modo = 'leitura'),
  solicitado_em timestamptz not null default now(), autorizado_em timestamptz, autorizado_por uuid, expira_em timestamptz, encerrado_em timestamptz
);
create table if not exists public.acessos_assistidos_log (id bigserial primary key, acesso_id uuid not null references public.acessos_assistidos(id) on delete cascade, em timestamptz not null default now(), acao text not null);
alter table public.acessos_assistidos enable row level security; alter table public.acessos_assistidos_log enable row level security;

create or replace function public.admin_acesso_solicitar(p_empresa uuid, p_motivo text, p_minutos integer default 30) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_nome text;
begin
  perform core.exigir_admin('suporte');
  if length(btrim(coalesce(p_motivo,''))) < 10 then raise exception 'Descreva o motivo do acesso (mínimo 10 caracteres).'; end if;
  if exists (select 1 from public.acessos_assistidos where empresa_id = p_empresa and admin_user_id = auth.uid() and status = 'solicitado') then raise exception 'Já existe uma solicitação aguardando a autorização da empresa.'; end if;
  select nome into v_nome from public.admins_plataforma where user_id = auth.uid();
  insert into public.acessos_assistidos(empresa_id, admin_user_id, admin_nome, motivo, expira_em) values (p_empresa, auth.uid(), v_nome, btrim(p_motivo), now() + make_interval(mins => least(greatest(coalesce(p_minutos,30),10),120))) returning id into v_id;
  perform core.admin_log(p_empresa, 'acesso_assistido', 'Acesso assistido solicitado: ' || btrim(p_motivo), jsonb_build_object('acesso', v_id));
  return v_id;
end $$;
create or replace function public.admin_acesso_listar(p_empresa uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('suporte');
  update public.acessos_assistidos set status = 'expirado' where status = 'autorizado' and expira_em < now();
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.solicitado_em desc) from (select * from public.acessos_assistidos where p_empresa is null or empresa_id = p_empresa order by solicitado_em desc limit 100) a), '[]'::jsonb);
end $$;
create or replace function public.admin_acesso_encerrar(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_emp uuid;
begin
  perform core.exigir_admin('suporte');
  update public.acessos_assistidos set status = 'encerrado', encerrado_em = now() where id = p_id and status in ('solicitado','autorizado') and admin_user_id = auth.uid() returning empresa_id into v_emp;
  if v_emp is null then raise exception 'Sessão não encontrada.'; end if;
  insert into public.acessos_assistidos_log(acesso_id, acao) values (p_id, 'sessão encerrada pelo administrador');
  perform core.admin_log(v_emp, 'acesso_assistido', 'Acesso assistido encerrado', jsonb_build_object('acesso', p_id));
end $$;
-- Visão somente leitura e mínima: números e situação das O.S.; sem nomes de clientes finais, valores, fotos, assinaturas ou documentos.
create or replace function public.admin_assistido_resumo(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.acessos_assistidos;
begin
  perform core.exigir_admin('suporte');
  select * into a from public.acessos_assistidos where id = p_id and admin_user_id = auth.uid();
  if a.id is null or a.status <> 'autorizado' or a.expira_em < now() then raise exception 'Sessão de suporte não autorizada ou expirada.'; end if;
  insert into public.acessos_assistidos_log(acesso_id, acao) values (p_id, 'consultou o resumo da empresa (somente leitura)');
  return jsonb_build_object('expira_em', a.expira_em, 'motivo', a.motivo,
    'os_status', coalesce((select jsonb_agg(jsonb_build_object('status', s, 'n', n)) from (select status s, count(*) n from public.ordens_servico where empresa_id = a.empresa_id group by 1) x), '[]'::jsonb),
    'os_recentes', coalesce((select jsonb_agg(jsonb_build_object('numero', numero, 'status', status, 'criado_em', criado_em, 'finalizado_em', finalizado_em) order by criado_em desc) from (select numero, status, criado_em, finalizado_em from public.ordens_servico where empresa_id = a.empresa_id order by criado_em desc limit 30) y), '[]'::jsonb),
    'usuarios', (select count(*) from public.membros where empresa_id = a.empresa_id and ativo), 'clientes', (select count(*) from public.clientes where empresa_id = a.empresa_id),
    'equipamentos', (select count(*) from public.equipamentos where empresa_id = a.empresa_id), 'orcamentos', (select count(*) from public.orcamentos where empresa_id = a.empresa_id));
end $$;

-- Lado da empresa: só o proprietário vê e responde
create or replace function public.empresa_acessos_suporte() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.acessos_assistidos set status = 'expirado' where status = 'autorizado' and expira_em < now();
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'admin', coalesce(a.admin_nome, 'Equipe NO NEGÓCIO O.S.'), 'motivo', a.motivo, 'status', a.status, 'expira_em', a.expira_em, 'solicitado_em', a.solicitado_em) order by a.solicitado_em desc)
    from public.acessos_assistidos a where a.status in ('solicitado','autorizado') and exists (select 1 from public.membros m where m.empresa_id = a.empresa_id and m.user_id = auth.uid() and m.papel = 'proprietario' and m.ativo)), '[]'::jsonb);
end $$;
create or replace function public.empresa_acesso_responder(p_id uuid, p_aceita boolean, p_minutos integer default 30) returns void language plpgsql security definer set search_path = '' as $$
declare v_emp uuid;
begin
  select a.empresa_id into v_emp from public.acessos_assistidos a where a.id = p_id and a.status in ('solicitado','autorizado') and exists (select 1 from public.membros m where m.empresa_id = a.empresa_id and m.user_id = auth.uid() and m.papel = 'proprietario' and m.ativo);
  if v_emp is null then raise exception 'Solicitação não encontrada.'; end if;
  if p_aceita then update public.acessos_assistidos set status = 'autorizado', autorizado_em = now(), autorizado_por = auth.uid(), expira_em = now() + make_interval(mins => least(greatest(coalesce(p_minutos,30),10),120)) where id = p_id and status = 'solicitado';
  else update public.acessos_assistidos set status = case when status = 'autorizado' then 'encerrado' else 'recusado' end, encerrado_em = now() where id = p_id; end if;
  insert into public.acessos_assistidos_log(acesso_id, acao) values (p_id, case when p_aceita then 'empresa autorizou o acesso' else 'empresa recusou/encerrou o acesso' end);
end $$;
revoke all on function public.admin_acesso_solicitar(uuid,text,integer), public.admin_acesso_listar(uuid), public.admin_acesso_encerrar(uuid), public.admin_assistido_resumo(uuid), public.empresa_acessos_suporte(), public.empresa_acesso_responder(uuid,boolean,integer), public.admin_admin_salvar(text,text,text,boolean) from public, anon;
grant execute on function public.admin_acesso_solicitar(uuid,text,integer), public.admin_acesso_listar(uuid), public.admin_acesso_encerrar(uuid), public.admin_assistido_resumo(uuid), public.empresa_acessos_suporte(), public.empresa_acesso_responder(uuid,boolean,integer), public.admin_admin_salvar(text,text,text,boolean) to authenticated;

-- Correção: o registro administrativo fica em core.admin_log.
create or replace function public.admin_chamado_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare v_emp uuid;
begin
  perform core.exigir_admin('empresas.ver');
  if p_status not in ('aberto','em_andamento','resolvido') then raise exception 'status inválido'; end if;
  update public.suporte_chamados set status = p_status where id = p_id returning empresa_id into v_emp;
  if v_emp is null then raise exception 'chamado não encontrado'; end if;
  perform core.admin_log(v_emp, 'chamado_status', 'Chamado de suporte marcado como ' || p_status, jsonb_build_object('chamado', p_id, 'status', p_status));
end $$;
