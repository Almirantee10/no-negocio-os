create table public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  numero bigint not null,
  cliente_id uuid not null, equipamento_id uuid, os_id uuid,
  status text not null default 'rascunho' check (status in ('rascunho','enviado','visualizado','aprovado','recusado','vencido','convertido')),
  descricao text, validade date, prazo_execucao text, condicoes_pagamento text, garantia text, obs text,
  desconto numeric(12,2) not null default 0 check (desconto >= 0),
  versao int not null default 1,
  visualizado_em timestamptz, aprovado_em timestamptz, aprovado_versao int, decidido_por_nome text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (empresa_id, numero), unique (id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes(id, empresa_id),
  foreign key (equipamento_id, empresa_id) references public.equipamentos(id, empresa_id)
);
create index orc_empresa_status_idx on public.orcamentos(empresa_id, status);
alter table public.ordens_servico add constraint os_orcamento_fk foreign key (orcamento_id, empresa_id) references public.orcamentos(id, empresa_id);

create table public.orcamento_itens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  orcamento_id uuid not null,
  tipo text not null check (tipo in ('servico','peca','material','deslocamento','despesa')),
  produto_id uuid, descricao text not null, qtd numeric(12,3) not null check (qtd > 0),
  valor_unit numeric(12,2) not null check (valor_unit >= 0), custo_unit numeric(12,2) not null default 0 check (custo_unit >= 0),
  foreign key (orcamento_id, empresa_id) references public.orcamentos(id, empresa_id) on delete cascade
);
create index orc_itens_idx on public.orcamento_itens(orcamento_id);

create view public.orcamentos_totais with (security_invoker = true) as
select o.id as orcamento_id, o.empresa_id,
  coalesce(sum(i.qtd * i.valor_unit), 0) as subtotal, o.desconto,
  greatest(coalesce(sum(i.qtd * i.valor_unit), 0) - o.desconto, 0) as total
from public.orcamentos o left join public.orcamento_itens i on i.orcamento_id = o.id group by o.id;

create or replace function core.orc_before() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.numero := core.proximo_numero(new.empresa_id, 'orcamento');
    new.versao := 1; new.criado_por := coalesce(auth.uid(), new.criado_por);
  else
    new.numero := old.numero; new.empresa_id := old.empresa_id; new.atualizado_em := now();
    if new.status is distinct from old.status and new.status in ('aprovado','recusado')
       and auth.uid() is not null and not core.tem_permissao(new.empresa_id, 'orcamento.aprovar') then
      raise exception 'sem permissão para aprovar/recusar' using errcode = '42501';
    end if;
    if new.status = old.status and old.status in ('enviado','visualizado')
       and (new.descricao, new.desconto, new.validade, new.prazo_execucao, new.condicoes_pagamento, new.garantia, new.obs, new.equipamento_id)
           is distinct from (old.descricao, old.desconto, old.validade, old.prazo_execucao, old.condicoes_pagamento, old.garantia, old.obs, old.equipamento_id) then
      new.versao := old.versao + 1; new.status := 'enviado';
    end if;
  end if;
  return new;
end $$;
create trigger t_orc_before before insert or update on public.orcamentos for each row execute function core.orc_before();
create trigger t_orc_aud after insert or update or delete on public.orcamentos for each row execute function core.auditar();

create or replace function core.orc_item_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare v uuid := coalesce(new.orcamento_id, old.orcamento_id);
begin
  update public.orcamentos set versao = versao + 1, status = 'enviado' where id = v and status in ('enviado','visualizado');
  return coalesce(new, old);
end $$;
create trigger t_orc_item_after after insert or update or delete on public.orcamento_itens for each row execute function core.orc_item_after();

create table public.portal_tokens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  escopo text not null check (escopo in ('orcamento','os')),
  alvo_id uuid not null, token_hash text not null unique,
  expira_em timestamptz not null, revogado_em timestamptz,
  criado_por uuid default auth.uid(), criado_em timestamptz not null default now()
);
create index portal_tokens_alvo_idx on public.portal_tokens(escopo, alvo_id);
alter table public.portal_tokens enable row level security;
revoke all on public.portal_tokens from anon, authenticated;

create or replace function public.criar_token_portal(p_escopo text, p_alvo uuid, p_dias int default 30) returns text
language plpgsql security definer set search_path = '' as $$
declare v_emp uuid; v_tok text;
begin
  if p_escopo = 'orcamento' then select empresa_id into v_emp from public.orcamentos where id = p_alvo;
  elsif p_escopo = 'os' then select empresa_id into v_emp from public.ordens_servico where id = p_alvo;
  else raise exception 'escopo inválido'; end if;
  if v_emp is null or not core.tem_permissao(v_emp, 'os.criar') then
    raise exception 'sem acesso' using errcode = '42501';
  end if;
  if p_dias < 1 or p_dias > 365 then raise exception 'validade inválida'; end if;
  v_tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.portal_tokens(empresa_id, escopo, alvo_id, token_hash, expira_em)
  values (v_emp, p_escopo, p_alvo, encode(extensions.digest(v_tok, 'sha256'), 'hex'), now() + make_interval(days => p_dias));
  return v_tok;
end $$;

create or replace function core.portal_alvo(p_token text, p_escopo text) returns uuid
language sql stable security definer set search_path = '' as $$
  select alvo_id from public.portal_tokens
  where token_hash = encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex')
    and escopo = p_escopo and revogado_em is null and expira_em > now()
$$;

create or replace function core.portal_orc_json(p_orc uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orcamento', to_jsonb(o) - 'criado_por' - 'empresa_id' || jsonb_build_object('total', t.total, 'subtotal', t.subtotal),
    'itens', coalesce((select jsonb_agg(jsonb_build_object('tipo', i.tipo, 'descricao', i.descricao, 'qtd', i.qtd, 'valor_unit', i.valor_unit)) from public.orcamento_itens i where i.orcamento_id = o.id), '[]'::jsonb),
    'empresa', (select jsonb_build_object('nome', e.nome, 'whatsapp', e.whatsapp, 'telefone', e.telefone, 'logo_path', e.logo_path) from public.empresas e where e.id = o.empresa_id),
    'cliente', (select jsonb_build_object('nome', c.nome) from public.clientes c where c.id = o.cliente_id))
  from public.orcamentos o join public.orcamentos_totais t on t.orcamento_id = o.id where o.id = p_orc
$$;

create or replace function public.portal_orcamento(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := core.portal_alvo(p_token, 'orcamento');
begin
  if v is null then return null; end if;
  update public.orcamentos set status = 'visualizado', visualizado_em = now() where id = v and status = 'enviado';
  return core.portal_orc_json(v);
end $$;

create or replace function public.portal_decidir_orcamento(p_token text, p_aprovar boolean, p_nome text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := core.portal_alvo(p_token, 'orcamento'); o public.orcamentos;
begin
  if v is null then return null; end if;
  select * into o from public.orcamentos where id = v for update;
  if o.status not in ('enviado','visualizado') or (o.validade is not null and o.validade < current_date) then return null; end if;
  update public.orcamentos set status = case when p_aprovar then 'aprovado' else 'recusado' end,
    aprovado_em = now(), aprovado_versao = o.versao, decidido_por_nome = p_nome where id = v;
  return core.portal_orc_json(v);
end $$;

create or replace function public.converter_orcamento(p_orc uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare o public.orcamentos; v_os uuid;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found then raise exception 'orçamento não encontrado' using errcode = '42501'; end if;
  if o.os_id is not null then return o.os_id; end if;
  if o.status <> 'aprovado' then raise exception 'orçamento precisa estar aprovado'; end if;
  insert into public.ordens_servico(empresa_id, cliente_id, equipamento_id, descricao, desconto, condicoes_pagamento, orcamento_id)
  values (o.empresa_id, o.cliente_id, o.equipamento_id, o.descricao, o.desconto, o.condicoes_pagamento, o.id) returning id into v_os;
  insert into public.os_itens(empresa_id, os_id, tipo, produto_id, descricao, qtd, valor_unit, custo_unit)
  select empresa_id, v_os, tipo, produto_id, descricao, qtd, valor_unit, custo_unit from public.orcamento_itens where orcamento_id = o.id;
  update public.orcamentos set status = 'convertido', os_id = v_os where id = o.id;
  return v_os;
end $$;

alter table public.orcamentos enable row level security;
alter table public.orcamento_itens enable row level security;
create policy orc_sel on public.orcamentos for select to authenticated using (core.tem_permissao(empresa_id, 'os.ver_todas') or criado_por = auth.uid());
create policy orc_ins on public.orcamentos for insert to authenticated with check (core.tem_permissao(empresa_id, 'os.criar'));
create policy orc_upd on public.orcamentos for update to authenticated using (core.tem_permissao(empresa_id, 'os.criar')) with check (core.tem_permissao(empresa_id, 'os.criar'));
create policy orci_sel on public.orcamento_itens for select to authenticated using (exists (select 1 from public.orcamentos o where o.id = orcamento_id));
create policy orci_w on public.orcamento_itens for all to authenticated using (core.tem_permissao(empresa_id, 'os.criar') and exists (select 1 from public.orcamentos o where o.id = orcamento_id)) with check (core.tem_permissao(empresa_id, 'os.criar') and exists (select 1 from public.orcamentos o where o.id = orcamento_id));

revoke all on public.orcamentos, public.orcamento_itens from anon;
grant select, insert, update on public.orcamentos to authenticated;
grant select, insert, update, delete on public.orcamento_itens to authenticated;
grant select on public.orcamentos_totais to authenticated;

revoke execute on all functions in schema core from public, anon;
grant execute on all functions in schema core to authenticated;
revoke execute on function public.criar_token_portal(text, uuid, int), public.converter_orcamento(uuid) from public, anon;
grant execute on function public.criar_token_portal(text, uuid, int), public.converter_orcamento(uuid) to authenticated;
revoke execute on function public.portal_orcamento(text), public.portal_decidir_orcamento(text, boolean, text) from public, anon, authenticated;
grant execute on function public.portal_orcamento(text), public.portal_decidir_orcamento(text, boolean, text) to service_role;
revoke execute on function core.portal_alvo(text, text), core.portal_orc_json(uuid) from authenticated;
