create schema if not exists core;
grant usage on schema core to authenticated;

create or replace function core.toca_atualizado() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  responsavel text not null check (length(trim(responsavel)) > 0),
  doc_tipo text not null default 'nenhum' check (doc_tipo in ('cpf','cnpj','nenhum')),
  doc text, telefone text, whatsapp text, email text,
  endereco jsonb not null default '{}', segmento text, qtd_funcionarios int,
  logo_path text, chave_pix text, garantia_padrao text,
  horario_funcionamento jsonb not null default '{}', dados_comerciais jsonb not null default '{}',
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create trigger t_empresas_upd before update on public.empresas for each row execute function core.toca_atualizado();

create table public.membros (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('proprietario','gestor','tecnico')),
  ativo boolean not null default true,
  permissoes_extra jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);
create index membros_user_idx on public.membros(user_id) where ativo;

create table public.permissoes_papel (
  papel text not null check (papel in ('proprietario','gestor','tecnico')),
  chave text not null,
  primary key (papel, chave)
);
insert into public.permissoes_papel(papel, chave)
select 'proprietario', k from unnest(array['os.ver_todas','os.criar','os.editar','os.concluir','orcamento.aprovar','cliente.gerenciar','financeiro.ver','financeiro.editar','equipe.gerenciar','config.editar','relatorios.ver']) k
union all select 'gestor', k from unnest(array['os.ver_todas','os.criar','os.editar','os.concluir','orcamento.aprovar','cliente.gerenciar','financeiro.ver','relatorios.ver']) k
union all select 'tecnico', k from unnest(array['os.editar','os.concluir']) k;

create table public.planos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique, nome text not null,
  preco_mensal numeric(10,2) not null default 0,
  max_usuarios int not null, max_os_mes int, ia_limite_mes int not null default 0,
  recursos jsonb not null default '{}', ativo boolean not null default true
);
insert into public.planos(codigo,nome,preco_mensal,max_usuarios,max_os_mes,ia_limite_mes) values
 ('gratuito','Gratuito',0,1,5,0),
 ('autonomo','Autônomo',39.90,1,null,0),
 ('profissional_ia','Profissional IA',69.90,3,null,300),
 ('empresa','Empresa',149.90,10,null,1000);

create table public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null unique references public.empresas(id) on delete cascade,
  plano_id uuid not null references public.planos(id),
  status text not null default 'trial' check (status in ('trial','ativa','bloqueada','cancelada')),
  trial_fim timestamptz, periodo_fim timestamptz,
  criado_em timestamptz not null default now()
);

create table public.auditoria (
  id bigserial primary key,
  empresa_id uuid, user_id uuid, tabela text not null, registro_id text, acao text not null,
  antes jsonb, depois jsonb, em timestamptz not null default now()
);
create index auditoria_empresa_idx on public.auditoria(empresa_id, em desc);

create table public.admins_plataforma (user_id uuid primary key references auth.users(id) on delete cascade);

create or replace function core.empresa_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select empresa_id from public.membros where user_id = auth.uid() and ativo
$$;

create or replace function core.tem_permissao(p_empresa uuid, p_chave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when m.permissoes_extra ? p_chave then (m.permissoes_extra ->> p_chave)::boolean
      else exists (select 1 from public.permissoes_papel pp where pp.papel = m.papel and pp.chave = p_chave)
    end
    from public.membros m
    where m.empresa_id = p_empresa and m.user_id = auth.uid() and m.ativo
  ), false)
$$;

create or replace function core.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins_plataforma where user_id = auth.uid())
$$;

create or replace function core.auditar() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.auditoria(empresa_id, user_id, tabela, registro_id, acao, antes, depois)
  values ((r->>'empresa_id')::uuid, auth.uid(), tg_table_name, coalesce(r->>'id', ''), tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create or replace function public.criar_empresa(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_plano uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '28000'; end if;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, telefone, whatsapp, email, endereco, segmento,
      qtd_funcionarios, logo_path, chave_pix, garantia_padrao, horario_funcionamento, dados_comerciais)
  values (p->>'nome', p->>'responsavel', coalesce(p->>'doc_tipo','nenhum'), p->>'doc', p->>'telefone', p->>'whatsapp',
      p->>'email', coalesce(p->'endereco','{}'), p->>'segmento', nullif(p->>'qtd_funcionarios','')::int, p->>'logo_path',
      p->>'chave_pix', p->>'garantia_padrao', coalesce(p->'horario_funcionamento','{}'), coalesce(p->'dados_comerciais','{}'))
  returning id into v_id;
  insert into public.membros(empresa_id, user_id, papel) values (v_id, auth.uid(), 'proprietario');
  select id into v_plano from public.planos where codigo = 'profissional_ia';
  insert into public.assinaturas(empresa_id, plano_id, status, trial_fim) values (v_id, v_plano, 'trial', now() + interval '7 days');
  return v_id;
end $$;

alter table public.empresas enable row level security;
alter table public.membros enable row level security;
alter table public.permissoes_papel enable row level security;
alter table public.planos enable row level security;
alter table public.assinaturas enable row level security;
alter table public.auditoria enable row level security;
alter table public.admins_plataforma enable row level security;

create policy empresas_sel on public.empresas for select to authenticated using (id in (select core.empresa_ids()));
create policy empresas_upd on public.empresas for update to authenticated using (core.tem_permissao(id,'config.editar')) with check (core.tem_permissao(id,'config.editar'));
create policy membros_sel on public.membros for select to authenticated using (empresa_id in (select core.empresa_ids()));
create policy membros_ins on public.membros for insert to authenticated with check (core.tem_permissao(empresa_id,'equipe.gerenciar'));
create policy membros_upd on public.membros for update to authenticated using (core.tem_permissao(empresa_id,'equipe.gerenciar')) with check (core.tem_permissao(empresa_id,'equipe.gerenciar'));
create policy membros_del on public.membros for delete to authenticated using (core.tem_permissao(empresa_id,'equipe.gerenciar'));
create policy perm_sel on public.permissoes_papel for select to authenticated using (true);
create policy planos_sel on public.planos for select to authenticated using (ativo or core.eh_admin());
create policy planos_adm on public.planos for all to authenticated using (core.eh_admin()) with check (core.eh_admin());
create policy assin_sel on public.assinaturas for select to authenticated using (empresa_id in (select core.empresa_ids()) or core.eh_admin());
create policy assin_adm on public.assinaturas for all to authenticated using (core.eh_admin()) with check (core.eh_admin());
create policy audit_sel on public.auditoria for select to authenticated using (core.tem_permissao(empresa_id,'relatorios.ver'));

revoke all on public.empresas, public.membros, public.permissoes_papel, public.planos, public.assinaturas, public.auditoria, public.admins_plataforma from anon;
revoke all on public.admins_plataforma from authenticated;
grant select, update on public.empresas to authenticated;
grant select, insert, update, delete on public.membros to authenticated;
grant select on public.permissoes_papel, public.planos, public.assinaturas, public.auditoria to authenticated;
grant insert, update, delete on public.planos, public.assinaturas to authenticated;
grant usage, select on sequence public.auditoria_id_seq to authenticated;

revoke execute on all functions in schema core from public, anon;
grant execute on all functions in schema core to authenticated;
revoke execute on function public.criar_empresa(jsonb) from public, anon;
grant execute on function public.criar_empresa(jsonb) to authenticated;
alter function core.toca_atualizado() set search_path = '';
