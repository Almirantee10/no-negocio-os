-- Fase 2 (aditiva): catálogo de produtos + produto por empresa/plano/contratação. Nada existente muda (default 'os').
-- Já aplicada no projeto via apply_migration. Reversão: drop function core.meus_produtos, core.tem_produto; alter table empresas/planos/contratacoes drop column produto; drop table produtos_plataforma.
create table if not exists public.produtos_plataforma (
  codigo text primary key check (codigo ~ '^[a-z_]+$'),
  nome text not null, descricao text,
  status text not null default 'em_desenvolvimento' check (status in ('ativo','em_desenvolvimento','inativo')),
  venda_aberta boolean not null default false, cadastro_aberto boolean not null default false,
  teste_gratis boolean not null default false, teste_dias int not null default 7 check (teste_dias between 0 and 90),
  recursos jsonb not null default '{}'::jsonb, criado_em timestamptz not null default now(),
  constraint venda_so_ativo check (not venda_aberta or status = 'ativo')
);
alter table public.produtos_plataforma enable row level security;
create policy produtos_plataforma_leitura on public.produtos_plataforma for select to authenticated using (true);
insert into public.produtos_plataforma (codigo, nome, descricao, status, venda_aberta, cadastro_aberto, teste_gratis, teste_dias) values
 ('os','NO NEGÓCIO O.S.','Gestão de ordens de serviço: agrícola, atendimento urbano e assistência técnica.','ativo',true,true,true,7),
 ('automotivo','NO NEGÓCIO Automotivo','Gestão de oficinas mecânicas e centros automotivos.','em_desenvolvimento',false,false,false,7),
 ('transportadora','NO NEGÓCIO Transportadora','Gestão de transportadoras e frotas.','em_desenvolvimento',false,false,false,7),
 ('aluguel','NO NEGÓCIO Aluguel','Gestão de locação de máquinas, veículos e equipamentos.','em_desenvolvimento',false,false,false,7)
on conflict (codigo) do nothing;
alter table public.empresas add column if not exists produto text not null default 'os' references public.produtos_plataforma(codigo);
alter table public.planos add column if not exists produto text not null default 'os' references public.produtos_plataforma(codigo);
alter table public.contratacoes add column if not exists produto text not null default 'os' references public.produtos_plataforma(codigo);
create index if not exists empresas_produto_idx on public.empresas(produto);
create index if not exists planos_produto_idx on public.planos(produto);
create or replace function core.tem_produto(p_empresa uuid, p_produto text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.empresas e where e.id = p_empresa and e.produto = p_produto) $$;
revoke all on function core.tem_produto(uuid, text) from public;
grant execute on function core.tem_produto(uuid, text) to authenticated, service_role;
create or replace function core.meus_produtos()
returns table (empresa_id uuid, produto text) language sql stable security definer set search_path = '' as $$
  select e.id, e.produto from public.empresas e where e.id in (select core.empresa_ids()) $$;
revoke all on function core.meus_produtos() from public;
grant execute on function core.meus_produtos() to authenticated;
