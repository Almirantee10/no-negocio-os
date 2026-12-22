-- Meu negócio: dados cadastrais, identidade visual, dados para pagamento (várias contas) e personalização de documentos.
alter table public.empresas
  add column if not exists razao_social text, add column if not exists nome_fantasia text, add column if not exists nome_comercial text,
  add column if not exists tipo_cadastro text check (tipo_cadastro in ('pf','mei','pj')), add column if not exists inscricao_estadual text,
  add column if not exists site text, add column if not exists instagram text,
  add column if not exists cor_primaria text check (cor_primaria is null or cor_primaria ~ '^#[0-9A-Fa-f]{6}$'),
  add column if not exists cor_secundaria text check (cor_secundaria is null or cor_secundaria ~ '^#[0-9A-Fa-f]{6}$'),
  add column if not exists tema_preferido text check (tema_preferido is null or tema_preferido in ('claro','escuro')),
  add column if not exists mensagem_agradecimento text, add column if not exists condicoes_pagamento_padrao text, add column if not exists info_adicional text,
  add column if not exists doc_mostrar jsonb not null default '{}'::jsonb;
alter table public.membros add column if not exists foto_path text;

create table if not exists public.dados_pagamento (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.empresas(id) on delete cascade,
  apelido text not null check (length(trim(apelido)) > 0), beneficiario text, doc text, banco text, codigo_banco text, agencia text, conta text,
  tipo_conta text check (tipo_conta is null or tipo_conta in ('corrente','poupanca','pagamento')),
  pix_tipo text check (pix_tipo is null or pix_tipo in ('cpf','cnpj','email','telefone','aleatoria')), pix_chave text,
  pix_qr boolean not null default true, padrao boolean not null default false, ativa boolean not null default true, criado_em timestamptz not null default now());
create unique index if not exists dados_pagamento_padrao on public.dados_pagamento(empresa_id) where padrao and ativa;
alter table public.dados_pagamento enable row level security;
create policy dp_sel on public.dados_pagamento for select using (core.tem_permissao(empresa_id, 'config.editar') or core.tem_permissao(empresa_id, 'financeiro.ver'));
create policy dp_ins on public.dados_pagamento for insert with check (core.tem_permissao(empresa_id, 'config.editar'));
create policy dp_upd on public.dados_pagamento for update using (core.tem_permissao(empresa_id, 'config.editar')) with check (core.tem_permissao(empresa_id, 'config.editar'));
create policy dp_del on public.dados_pagamento for delete using (core.tem_permissao(empresa_id, 'config.editar'));

alter table public.ordens_servico add column if not exists dados_pagamento_id uuid references public.dados_pagamento(id) on delete set null, add column if not exists documento_empresa jsonb;
alter table public.orcamentos add column if not exists dados_pagamento_id uuid references public.dados_pagamento(id) on delete set null, add column if not exists documento_empresa jsonb;

-- Só uma conta padrão por vez (marcar uma desmarca as outras).
create or replace function core.dp_padrao() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.padrao and new.ativa then update public.dados_pagamento set padrao = false where empresa_id = new.empresa_id and id <> new.id and padrao; end if;
  return new;
end $$;
drop trigger if exists t_dp_padrao on public.dados_pagamento;
create trigger t_dp_padrao before insert or update on public.dados_pagamento for each row execute function core.dp_padrao();

-- "Foto" congelada do cabeçalho/rodapé quando o documento é concluído/aprovado: mudanças cadastrais futuras não alteram documentos antigos.
create or replace function core.empresa_snapshot(p_emp uuid, p_conta uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('empresa', to_jsonb(e) - 'dados_comerciais' - 'horario_funcionamento' - 'contatos',
    'pagamento', (select to_jsonb(d) from public.dados_pagamento d where d.empresa_id = e.id and d.ativa and (d.id = p_conta or (p_conta is null and d.padrao)) order by (d.id = p_conta) desc limit 1))
  from public.empresas e where e.id = p_emp;
$$;
create or replace function core.snapshot_os() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'concluida' and old.status <> 'concluida' and new.documento_empresa is null then new.documento_empresa := core.empresa_snapshot(new.empresa_id, new.dados_pagamento_id); end if;
  return new;
end $$;
drop trigger if exists t_snapshot_os on public.ordens_servico;
create trigger t_snapshot_os before update of status on public.ordens_servico for each row execute function core.snapshot_os();
create or replace function core.snapshot_orc() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.aprovado_em is not null and old.aprovado_em is null and new.documento_empresa is null then new.documento_empresa := core.empresa_snapshot(new.empresa_id, new.dados_pagamento_id); end if;
  return new;
end $$;
drop trigger if exists t_snapshot_orc on public.orcamentos;
create trigger t_snapshot_orc before update on public.orcamentos for each row execute function core.snapshot_orc();

create or replace function public.meu_perfil_foto(p_empresa uuid, p_path text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_path is not null and p_path not like p_empresa::text || '/%' then raise exception 'caminho inválido'; end if;
  update public.membros set foto_path = p_path where empresa_id = p_empresa and user_id = auth.uid();
  if not found then raise exception 'sem acesso' using errcode = '42501'; end if;
end $$;
revoke execute on function public.meu_perfil_foto(uuid, text) from public, anon; grant execute on function public.meu_perfil_foto(uuid, text) to authenticated;
