-- Documentos legais versionados, aceite dos termos, garantia de 7 dias com reembolso (Asaas) e central de privacidade (LGPD).
-- Dados da empresa responsável ficam VAZIOS até o administrador informar (nada é inventado).

create table if not exists public.config_legal (
  id int primary key default 1 check (id = 1),
  razao_social text, nome_fantasia text, cnpj text, endereco text,
  email_atendimento text, email_privacidade text, encarregado text, whatsapp text,
  atualizado_em timestamptz not null default now()
);
insert into public.config_legal (id, nome_fantasia, whatsapp) values (1, 'NO NEGÓCIO O.S.', '5563992966374') on conflict (id) do nothing;

create table if not exists public.documentos_legais (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('termos','privacidade','cancelamento','cookies')),
  versao int not null,
  titulo text not null,
  conteudo text not null,
  status text not null default 'rascunho' check (status in ('rascunho','publicado','arquivado')),
  publicado_em timestamptz, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (tipo, versao)
);
create unique index if not exists documentos_legais_um_publicado on public.documentos_legais (tipo) where status = 'publicado';

create table if not exists public.aceites_legais (
  id uuid primary key default gen_random_uuid(),
  contratacao_id uuid references public.contratacoes(id) on delete set null,
  email text not null,
  termos_versao int, privacidade_versao int,
  versoes_publicadas boolean not null default false,
  texto_aceite text not null,
  ip_hash text, aceito_em timestamptz not null default now()
);
create index if not exists aceites_legais_ct on public.aceites_legais (contratacao_id);

create table if not exists public.reembolsos (
  id uuid primary key default gen_random_uuid(),
  protocolo text not null unique,
  tipo text not null check (tipo in ('reembolso_garantia','cancelamento')),
  origem text not null check (origem in ('app','publico','admin')),
  empresa_id uuid references public.empresas(id) on delete set null,
  contratacao_id uuid references public.contratacoes(id) on delete set null,
  email text, nome text, plano_codigo text, forma text,
  valor numeric(12,2), asaas_payment_id text, asaas_subscription_id text,
  motivo text,
  status text not null default 'recebida' check (status in ('recebida','assinatura_cancelada','reembolso_solicitado','reembolso_processando','reembolso_concluido','falha')),
  erro text, comprovante_url text,
  pago_em timestamptz, acesso_em timestamptz, solicitado_em timestamptz not null default now(), concluido_em timestamptz,
  historico jsonb not null default '[]'::jsonb
);
create unique index if not exists reembolsos_um_por_pagamento on public.reembolsos (asaas_payment_id) where tipo = 'reembolso_garantia' and status <> 'falha';
create index if not exists reembolsos_empresa on public.reembolsos (empresa_id);

create table if not exists public.cancelamento_tokens (
  hash text primary key, contratacao_id uuid not null references public.contratacoes(id) on delete cascade,
  expira_em timestamptz not null, usado_em timestamptz, criado_em timestamptz not null default now()
);

create table if not exists public.solicitacoes_lgpd (
  id uuid primary key default gen_random_uuid(),
  protocolo text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  empresa_id uuid references public.empresas(id) on delete set null,
  tipo text not null check (tipo in ('acesso','correcao','exportacao','consentimentos','exclusao_dados','exclusao_conta','contato')),
  detalhe text, status text not null default 'recebida' check (status in ('recebida','em_analise','concluida','recusada')),
  resposta text, criado_em timestamptz not null default now(), resolvido_em timestamptz
);

alter table public.config_legal enable row level security;
alter table public.documentos_legais enable row level security;
alter table public.aceites_legais enable row level security;
alter table public.reembolsos enable row level security;
alter table public.cancelamento_tokens enable row level security;
alter table public.solicitacoes_lgpd enable row level security;
create policy reembolsos_dono on public.reembolsos for select to authenticated using (empresa_id in (select empresa_id from public.membros where user_id = auth.uid() and ativo and papel = 'proprietario'));
create policy lgpd_proprias on public.solicitacoes_lgpd for select to authenticated using (user_id = auth.uid());
revoke all on public.config_legal, public.documentos_legais, public.aceites_legais, public.reembolsos, public.cancelamento_tokens, public.solicitacoes_lgpd from anon, authenticated;
grant select on public.reembolsos, public.solicitacoes_lgpd to authenticated;

create or replace function public.gerar_protocolo(p_prefixo text) returns text language sql volatile as
$$ select p_prefixo || '-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5)) $$;
revoke all on function public.gerar_protocolo(text) from public, anon, authenticated;

-- Leitura pública dos documentos: só a versão publicada (e os dados oficiais já preenchidos).
create or replace function public.legal_documento(p_tipo text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('tipo', d.tipo, 'versao', d.versao, 'titulo', d.titulo, 'conteudo', d.conteudo, 'publicado_em', d.publicado_em)
    from documentos_legais d where d.tipo = p_tipo and d.status = 'publicado'), 'null'::jsonb) $$;
create or replace function public.legal_empresa() returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(c) - 'id' from config_legal c where id = 1 $$;
grant execute on function public.legal_documento(text), public.legal_empresa() to anon, authenticated;

-- Garantia: referência = o que ocorrer por último entre a confirmação do pagamento e a disponibilização do acesso (e-mail de ativação enviado).
create or replace function public.garantia_calc(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record; ref timestamptz; fim timestamptz; r record;
begin
  select * into c from contratacoes where empresa_id = p_empresa and status_pagamento = 'confirmado' order by pago_em desc nulls last limit 1;
  if not found then return jsonb_build_object('elegivel', false, 'motivo', 'sem_pagamento_confirmado'); end if;
  ref := greatest(coalesce(c.pago_em, c.criado_em), coalesce(c.email_enviado_em, c.pago_em, c.criado_em));
  fim := ref + interval '7 days';
  select * into r from reembolsos where asaas_payment_id = c.asaas_payment_id and tipo = 'reembolso_garantia' and status <> 'falha' limit 1;
  return jsonb_build_object('elegivel', now() <= fim and r.id is null, 'ja_solicitado', r.id is not null, 'protocolo', r.protocolo, 'reembolso_status', r.status,
    'contratacao_id', c.id, 'plano', c.plano_codigo, 'valor', c.valor, 'forma', c.forma, 'pago_em', c.pago_em, 'acesso_em', coalesce(c.email_enviado_em, c.pago_em),
    'prazo_fim', fim, 'segundos_restantes', greatest(0, extract(epoch from (fim - now()))::bigint), 'payment_id', c.asaas_payment_id, 'subscription_id', c.asaas_subscription_id);
end $$;
revoke all on function public.garantia_calc(uuid) from public, anon, authenticated;

create or replace function public.garantia_estado() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare emp uuid;
begin
  select empresa_id into emp from membros where user_id = auth.uid() and ativo and papel = 'proprietario' limit 1;
  if emp is null then return jsonb_build_object('elegivel', false, 'motivo', 'nao_proprietario'); end if;
  return garantia_calc(emp) - 'payment_id' - 'subscription_id';
end $$;
grant execute on function public.garantia_estado() to authenticated;

create or replace function public.reembolso_historico(p_id uuid, p_texto text, p_status text default null) returns void language sql security definer set search_path = public as $$
  update reembolsos set historico = historico || jsonb_build_array(jsonb_build_object('em', now(), 'texto', p_texto)), status = coalesce(p_status, status),
    concluido_em = case when p_status = 'reembolso_concluido' then now() else concluido_em end where id = p_id $$;
revoke all on function public.reembolso_historico(uuid, text, text) from public, anon, authenticated;

-- Central de privacidade (cliente logado).
create or replace function public.lgpd_solicitar(p_tipo text, p_detalhe text) returns text language plpgsql security definer set search_path = public as $$
declare emp uuid; prot text;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if p_tipo not in ('acesso','correcao','exportacao','consentimentos','exclusao_dados','exclusao_conta','contato') then raise exception 'tipo inválido'; end if;
  if (select count(*) from solicitacoes_lgpd where user_id = auth.uid() and criado_em > now() - interval '1 hour') >= 10 then raise exception 'Muitas solicitações em pouco tempo. Tente mais tarde.'; end if;
  select empresa_id into emp from membros where user_id = auth.uid() and ativo limit 1;
  prot := gerar_protocolo('PRV');
  insert into solicitacoes_lgpd (protocolo, user_id, empresa_id, tipo, detalhe) values (prot, auth.uid(), emp, p_tipo, left(coalesce(p_detalhe, ''), 2000));
  return prot;
end $$;
grant execute on function public.lgpd_solicitar(text, text) to authenticated;

-- Administração (somente administradores da plataforma).
create or replace function public.admin_reembolsos() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k jsonb; l jsonb;
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  select jsonb_build_object(
    'recebidas', count(*), 'dentro_garantia', count(*) filter (where tipo = 'reembolso_garantia'), 'apos_garantia', count(*) filter (where tipo = 'cancelamento'),
    'pendentes', count(*) filter (where tipo = 'reembolso_garantia' and status in ('recebida','assinatura_cancelada','reembolso_solicitado','reembolso_processando')),
    'concluidos', count(*) filter (where status = 'reembolso_concluido'), 'falhas', count(*) filter (where status = 'falha'),
    'valor_reembolsado', coalesce(sum(valor) filter (where status = 'reembolso_concluido'), 0),
    'motivos', coalesce((select jsonb_agg(jsonb_build_object('motivo', m, 'n', n)) from (select motivo m, count(*) n from reembolsos where motivo is not null and motivo <> '' group by 1 order by 2 desc limit 10) x), '[]'::jsonb))
  into k from reembolsos;
  select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('empresa_nome', (select nome from empresas e where e.id = r.empresa_id)) order by r.solicitado_em desc), '[]'::jsonb) into l from (select * from reembolsos order by solicitado_em desc limit 200) r;
  return jsonb_build_object('kpis', k, 'itens', l, 'clientes_pagos', (select count(*) from contratacoes where status_pagamento = 'confirmado'));
end $$;
grant execute on function public.admin_reembolsos() to authenticated;

create or replace function public.admin_legal() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  return jsonb_build_object('empresa', (select to_jsonb(c) from config_legal c where id = 1),
    'documentos', coalesce((select jsonb_agg(to_jsonb(d) order by d.tipo, d.versao desc) from documentos_legais d), '[]'::jsonb),
    'aceites', coalesce((select jsonb_agg(to_jsonb(a) order by a.aceito_em desc) from (select * from aceites_legais order by aceito_em desc limit 100) a), '[]'::jsonb),
    'lgpd', coalesce((select jsonb_agg(to_jsonb(s) order by s.criado_em desc) from (select * from solicitacoes_lgpd order by criado_em desc limit 100) s), '[]'::jsonb));
end $$;
grant execute on function public.admin_legal() to authenticated;

create or replace function public.admin_legal_empresa_salvar(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  update config_legal set razao_social = nullif(trim(p->>'razao_social'), ''), nome_fantasia = nullif(trim(p->>'nome_fantasia'), ''), cnpj = nullif(trim(p->>'cnpj'), ''), endereco = nullif(trim(p->>'endereco'), ''),
    email_atendimento = nullif(trim(p->>'email_atendimento'), ''), email_privacidade = nullif(trim(p->>'email_privacidade'), ''), encarregado = nullif(trim(p->>'encarregado'), ''), whatsapp = nullif(trim(p->>'whatsapp'), ''), atualizado_em = now() where id = 1;
end $$;
grant execute on function public.admin_legal_empresa_salvar(jsonb) to authenticated;

-- Salva como NOVO rascunho (nunca altera versão publicada) e publica (arquiva a anterior sem apagá-la).
create or replace function public.admin_legal_salvar(p_tipo text, p_titulo text, p_conteudo text) returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  select max(versao) into v from documentos_legais where tipo = p_tipo and status = 'rascunho';
  if v is not null then update documentos_legais set titulo = p_titulo, conteudo = p_conteudo, atualizado_em = now() where tipo = p_tipo and versao = v; return v; end if;
  select coalesce(max(versao), 0) + 1 into v from documentos_legais where tipo = p_tipo;
  insert into documentos_legais (tipo, versao, titulo, conteudo) values (p_tipo, v, p_titulo, p_conteudo);
  return v;
end $$;
grant execute on function public.admin_legal_salvar(text, text, text) to authenticated;

create or replace function public.admin_legal_publicar(p_tipo text, p_versao int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  update documentos_legais set status = 'arquivado' where tipo = p_tipo and status = 'publicado';
  update documentos_legais set status = 'publicado', publicado_em = now(), atualizado_em = now() where tipo = p_tipo and versao = p_versao and status in ('rascunho','arquivado');
  if not found then raise exception 'versão não encontrada'; end if;
end $$;
grant execute on function public.admin_legal_publicar(text, int) to authenticated;

create or replace function public.admin_lgpd_status(p_id uuid, p_status text, p_resposta text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  update solicitacoes_lgpd set status = p_status, resposta = left(p_resposta, 2000), resolvido_em = case when p_status in ('concluida','recusada') then now() else null end where id = p_id;
end $$;
grant execute on function public.admin_lgpd_status(uuid, text, text) to authenticated;
