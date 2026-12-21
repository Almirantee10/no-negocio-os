create table public.contadores (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  tipo text not null, ultimo bigint not null default 0,
  primary key (empresa_id, tipo)
);
alter table public.contadores enable row level security;
revoke all on public.contadores from anon, authenticated;

create or replace function core.proximo_numero(p_empresa uuid, p_tipo text) returns bigint
language sql security definer set search_path = '' as $$
  insert into public.contadores(empresa_id, tipo, ultimo) values (p_empresa, p_tipo, 1)
  on conflict (empresa_id, tipo) do update set ultimo = public.contadores.ultimo + 1
  returning ultimo
$$;

create table public.tipos_atendimento (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null, ativo boolean not null default true,
  unique (empresa_id, nome), unique (id, empresa_id)
);
create table public.categorias_servico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null, ativo boolean not null default true,
  unique (empresa_id, nome), unique (id, empresa_id)
);

create or replace function core.semear_empresa() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tipos_atendimento(empresa_id, nome)
  select new.id, n from unnest(array['Instalação','Manutenção preventiva','Manutenção corretiva','Diagnóstico','Garantia','Visita técnica','Revisão','Outros']) n;
  return new;
end $$;
create trigger t_empresas_seed after insert on public.empresas for each row execute function core.semear_empresa();

create table public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  numero bigint not null,
  cliente_id uuid not null, endereco_id uuid, equipamento_id uuid,
  tecnico_id uuid references auth.users(id), auxiliar_id uuid references auth.users(id),
  tipo_id uuid, categoria_id uuid, orcamento_id uuid,
  status text not null default 'aberta' check (status in ('aberta','agendada','em_deslocamento','em_atendimento','aguardando_orcamento','aguardando_aprovacao','aguardando_pecas','em_execucao','aguardando_pagamento','concluida','cancelada')),
  prioridade text not null default 'normal' check (prioridade in ('baixa','normal','alta','urgente')),
  descricao text, defeito text, diagnostico text, servico text, previsto_em timestamptz,
  iniciado_em timestamptz, finalizado_em timestamptz, relatorio text, recomendacoes text,
  garantia_dias int check (garantia_dias is null or garantia_dias >= 0),
  desconto numeric(12,2) not null default 0 check (desconto >= 0),
  forma_pagamento text, condicoes_pagamento text,
  km numeric, deslocamento_min int, campos jsonb not null default '{}',
  assinatura_cliente_path text, assinatura_tecnico_path text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (empresa_id, numero), unique (id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes(id, empresa_id),
  foreign key (endereco_id, empresa_id) references public.enderecos(id, empresa_id),
  foreign key (equipamento_id, empresa_id) references public.equipamentos(id, empresa_id),
  foreign key (tipo_id, empresa_id) references public.tipos_atendimento(id, empresa_id),
  foreign key (categoria_id, empresa_id) references public.categorias_servico(id, empresa_id)
);
create index os_empresa_status_idx on public.ordens_servico(empresa_id, status);
create index os_tecnico_idx on public.ordens_servico(tecnico_id);
create index os_cliente_idx on public.ordens_servico(cliente_id);

create table public.os_itens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null,
  tipo text not null check (tipo in ('servico','peca','material','deslocamento','despesa')),
  produto_id uuid, descricao text not null, qtd numeric(12,3) not null check (qtd > 0),
  valor_unit numeric(12,2) not null check (valor_unit >= 0), custo_unit numeric(12,2) not null default 0 check (custo_unit >= 0),
  criado_em timestamptz not null default now(),
  foreign key (os_id, empresa_id) references public.ordens_servico(id, empresa_id) on delete cascade
);
create index os_itens_os_idx on public.os_itens(os_id);

create table public.os_historico (
  id bigserial primary key,
  empresa_id uuid not null, os_id uuid not null references public.ordens_servico(id) on delete cascade,
  de_status text, para_status text not null, user_id uuid, nota text, em timestamptz not null default now()
);
create index os_hist_os_idx on public.os_historico(os_id, em);

create table public.os_midias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null, os_id uuid not null references public.ordens_servico(id) on delete cascade,
  tipo text not null check (tipo in ('foto','audio','video')),
  fase text not null default 'outro' check (fase in ('antes','depois','outro')),
  path text not null, visivel_cliente boolean not null default false,
  criado_em timestamptz not null default now()
);

create or replace function core.transicao_ok(de text, para text) returns boolean language sql immutable as $$
  select case
    when de = para then false
    when de in ('concluida','cancelada') then false
    when para = 'cancelada' then true
    when para = 'concluida' then de in ('em_execucao','em_atendimento','aguardando_pagamento')
    when para = 'aguardando_pagamento' then de in ('em_execucao','em_atendimento','aguardando_pecas')
    else true end
$$;

create or replace function core.os_before() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.numero := core.proximo_numero(new.empresa_id, 'os');
    new.criado_por := coalesce(auth.uid(), new.criado_por);
  else
    new.atualizado_em := now();
    new.numero := old.numero; new.empresa_id := old.empresa_id;
    if new.status is distinct from old.status then
      if not core.transicao_ok(old.status, new.status) then
        raise exception 'transição de status inválida: % -> %', old.status, new.status;
      end if;
      if new.status = 'concluida' and auth.uid() is not null and not core.tem_permissao(new.empresa_id, 'os.concluir') then
        raise exception 'sem permissão para concluir' using errcode = '42501';
      end if;
      if new.status = 'concluida' and new.finalizado_em is null then new.finalizado_em := now(); end if;
    end if;
  end if;
  return new;
end $$;
create trigger t_os_before before insert or update on public.ordens_servico for each row execute function core.os_before();

create or replace function core.os_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.os_historico(empresa_id, os_id, de_status, para_status, user_id, nota)
    values (new.empresa_id, new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid(), nullif(current_setting('app.nota', true), ''));
  end if;
  return new;
end $$;
create trigger t_os_after after insert or update on public.ordens_servico for each row execute function core.os_after();
create trigger t_os_aud after insert or update or delete on public.ordens_servico for each row execute function core.auditar();

create or replace function public.mudar_status(p_os uuid, p_para text, p_nota text default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform set_config('app.nota', coalesce(p_nota, ''), true);
  update public.ordens_servico set status = p_para where id = p_os;
  if not found then raise exception 'O.S. não encontrada ou sem acesso' using errcode = '42501'; end if;
  perform set_config('app.nota', '', true);
end $$;
revoke execute on function public.mudar_status(uuid, text, text) from public, anon;
grant execute on function public.mudar_status(uuid, text, text) to authenticated;

create view public.os_totais with (security_invoker = true) as
select o.id as os_id, o.empresa_id,
  coalesce(sum(i.qtd * i.valor_unit) filter (where i.tipo = 'servico'), 0) as mao_obra,
  coalesce(sum(i.qtd * i.valor_unit) filter (where i.tipo = 'peca'), 0) as pecas,
  coalesce(sum(i.qtd * i.valor_unit) filter (where i.tipo = 'material'), 0) as materiais,
  coalesce(sum(i.qtd * i.valor_unit) filter (where i.tipo = 'deslocamento'), 0) as deslocamento,
  coalesce(sum(i.qtd * i.valor_unit) filter (where i.tipo = 'despesa'), 0) as despesas,
  coalesce(sum(i.qtd * i.valor_unit), 0) as subtotal,
  o.desconto,
  greatest(coalesce(sum(i.qtd * i.valor_unit), 0) - o.desconto, 0) as total,
  coalesce(sum(i.qtd * i.custo_unit), 0) as custo,
  greatest(coalesce(sum(i.qtd * i.valor_unit), 0) - o.desconto, 0) - coalesce(sum(i.qtd * i.custo_unit), 0) as margem
from public.ordens_servico o left join public.os_itens i on i.os_id = o.id
group by o.id;

create or replace function core.os_visivel(p_empresa uuid, p_tecnico uuid, p_aux uuid, p_criador uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_empresa in (select core.empresa_ids()) and (
    core.tem_permissao(p_empresa, 'os.ver_todas') or p_tecnico = auth.uid() or p_aux = auth.uid() or p_criador = auth.uid())
$$;

alter table public.tipos_atendimento enable row level security;
alter table public.categorias_servico enable row level security;
alter table public.ordens_servico enable row level security;
alter table public.os_itens enable row level security;
alter table public.os_historico enable row level security;
alter table public.os_midias enable row level security;

do $$ declare t text; begin
  foreach t in array array['tipos_atendimento','categorias_servico'] loop
    execute format('create policy %I on public.%I for select to authenticated using (empresa_id in (select core.empresa_ids()))', t||'_sel', t);
    execute format('create policy %I on public.%I for all to authenticated using (core.tem_permissao(empresa_id, ''config.editar'')) with check (core.tem_permissao(empresa_id, ''config.editar''))', t||'_w', t);
  end loop;
end $$;

create policy os_sel on public.ordens_servico for select to authenticated using (core.os_visivel(empresa_id, tecnico_id, auxiliar_id, criado_por));
create policy os_ins on public.ordens_servico for insert to authenticated with check (core.tem_permissao(empresa_id, 'os.criar'));
create policy os_upd on public.ordens_servico for update to authenticated
  using (core.os_visivel(empresa_id, tecnico_id, auxiliar_id, criado_por) and core.tem_permissao(empresa_id, 'os.editar'))
  with check (core.tem_permissao(empresa_id, 'os.editar'));

do $$ declare t text; begin
  foreach t in array array['os_itens','os_midias'] loop
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id))', t||'_sel', t);
    execute format('create policy %I on public.%I for all to authenticated using (core.tem_permissao(empresa_id, ''os.editar'') and exists (select 1 from public.ordens_servico o where o.id = os_id)) with check (core.tem_permissao(empresa_id, ''os.editar'') and exists (select 1 from public.ordens_servico o where o.id = os_id))', t||'_w', t);
  end loop;
end $$;
create policy os_hist_sel on public.os_historico for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));

revoke all on public.tipos_atendimento, public.categorias_servico, public.ordens_servico, public.os_itens, public.os_historico, public.os_midias from anon;
grant select, insert, update, delete on public.tipos_atendimento, public.categorias_servico, public.os_itens, public.os_midias to authenticated;
grant select, insert, update on public.ordens_servico to authenticated;
grant select on public.os_historico, public.os_totais to authenticated;
revoke execute on all functions in schema core from public, anon;
grant execute on all functions in schema core to authenticated;
