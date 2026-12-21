create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  doc text, telefone text, whatsapp text, email text, contato text, obs text,
  localizacao jsonb,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (id, empresa_id)
);
create unique index clientes_doc_uq on public.clientes(empresa_id, doc) where doc is not null and doc <> '';
create unique index clientes_whats_uq on public.clientes(empresa_id, whatsapp) where whatsapp is not null and whatsapp <> '';
create index clientes_nome_idx on public.clientes(empresa_id, lower(nome));

create table public.enderecos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  cliente_id uuid not null,
  rotulo text, cep text, logradouro text, numero text, complemento text, bairro text, cidade text, uf text,
  lat double precision, lng double precision,
  criado_em timestamptz not null default now(),
  unique (id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes(id, empresa_id) on delete cascade
);
create index enderecos_cliente_idx on public.enderecos(cliente_id);

create table public.equipamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  cliente_id uuid not null,
  categoria text, nome text not null check (length(trim(nome)) > 0), marca text, modelo text, serie text,
  ano_fabricacao int, instalado_em date, local_instalacao text, medidor numeric, medidor_tipo text,
  obs text, campos jsonb not null default '{}',
  qr_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes(id, empresa_id) on delete cascade
);
create index equipamentos_cliente_idx on public.equipamentos(cliente_id);

create trigger t_clientes_upd before update on public.clientes for each row execute function core.toca_atualizado();
create trigger t_equip_upd before update on public.equipamentos for each row execute function core.toca_atualizado();
create trigger t_clientes_aud after insert or update or delete on public.clientes for each row execute function core.auditar();

do $$ declare t text; begin
  foreach t in array array['clientes','enderecos','equipamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (empresa_id in (select core.empresa_ids()))', t||'_sel', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (core.tem_permissao(empresa_id, ''cliente.gerenciar''))', t||'_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (core.tem_permissao(empresa_id, ''cliente.gerenciar'')) with check (core.tem_permissao(empresa_id, ''cliente.gerenciar''))', t||'_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (core.tem_permissao(empresa_id, ''cliente.gerenciar''))', t||'_del', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
