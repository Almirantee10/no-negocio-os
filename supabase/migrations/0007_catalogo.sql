insert into public.permissoes_papel(papel, chave) values ('proprietario','catalogo.gerenciar'),('gestor','catalogo.gerenciar');

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  codigo text, descricao text not null check (length(trim(descricao)) > 0),
  tipo text not null default 'produto' check (tipo in ('produto','servico')),
  categoria text, unidade text not null default 'un',
  custo numeric(12,2) not null default 0 check (custo >= 0), venda numeric(12,2) not null default 0 check (venda >= 0),
  fornecedor text, estoque_atual numeric(12,3) not null default 0, estoque_minimo numeric(12,3) not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (empresa_id, codigo), unique (id, empresa_id)
);
create index produtos_desc_idx on public.produtos(empresa_id, lower(descricao));
create trigger t_prod_upd before update on public.produtos for each row execute function core.toca_atualizado();
alter table public.os_itens add constraint os_itens_prod_fk foreign key (produto_id, empresa_id) references public.produtos(id, empresa_id);
alter table public.orcamento_itens add constraint orc_itens_prod_fk foreign key (produto_id, empresa_id) references public.produtos(id, empresa_id);

alter table public.produtos enable row level security;
create policy prod_sel on public.produtos for select to authenticated using (empresa_id in (select core.empresa_ids()));
create policy prod_w on public.produtos for all to authenticated using (core.tem_permissao(empresa_id, 'catalogo.gerenciar')) with check (core.tem_permissao(empresa_id, 'catalogo.gerenciar'));
revoke all on public.produtos from anon;
grant select, insert, update, delete on public.produtos to authenticated;
