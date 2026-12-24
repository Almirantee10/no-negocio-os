-- No Negócio CRM (central): produtos, funis, oportunidades, integrações, assinaturas, financeiro, lançamentos, marketing.
-- Aproveita o schema crm existente. Nada é apagado: o contato continua sendo o cliente central e cada
-- produto ganha sua própria oportunidade (negociação). Backup do estado anterior em crm_bkp_20261224.

-- 0) Backup (reversível: basta copiar de volta as tabelas de crm_bkp_20261224)
create schema if not exists crm_bkp_20261224;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'crm' loop
    execute format('create table if not exists crm_bkp_20261224.%I as table crm.%I', t, t);
    execute format('alter table crm_bkp_20261224.%I enable row level security', t);
  end loop;
end $$;
revoke all on schema crm_bkp_20261224 from public, anon, authenticated;
revoke all on all tables in schema crm_bkp_20261224 from public, anon, authenticated;

-- 1) Produtos e planos
create table crm.produtos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  nome text not null check (char_length(nome) between 2 and 120),
  logo_url text, descricao text, categoria text,
  url_vendas text, url_sistema text,
  modelo text not null default 'assinatura_mensal' check (modelo in ('assinatura_mensal','assinatura_anual','venda_avulsa','desenvolvimento_personalizado','prestacao_servicos','valor_negociavel')),
  ativo boolean not null default true,
  lancamento_em timestamptz, responsavel_id uuid, whatsapp text, grupo_url text,
  config jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table crm.planos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references crm.produtos(id) on delete cascade,
  codigo text not null check (codigo ~ '^[a-z0-9_-]{1,40}$'), nome text not null,
  valor numeric(12,2) check (valor is null or valor >= 0),
  periodicidade text not null default 'mensal' check (periodicidade in ('mensal','anual','unico','negociavel')),
  ativo boolean not null default true, ordem int not null default 0,
  unique (produto_id, codigo)
);

-- 2) Funis e etapas (um funil por produto)
create table crm.funis (id uuid primary key default gen_random_uuid(), produto_id uuid not null unique references crm.produtos(id) on delete cascade, nome text not null default 'Funil comercial');
create table crm.etapas (
  id uuid primary key default gen_random_uuid(),
  funil_id uuid not null references crm.funis(id) on delete cascade,
  chave text not null check (chave ~ '^[a-z0-9_]{2,40}$'), nome text not null,
  tipo text not null default 'aberta' check (tipo in ('aberta','ganha','perdida')),
  marca text check (marca in ('convidado','grupo_confirmado','espera')),
  cor text default '#e5e7eb', ordem int not null default 0,
  unique (funil_id, chave)
);

-- 3) Cliente central (contatos) ganha campos e a origem de produto
alter table crm.contatos add column if not exists email text, add column if not exists cpf_cnpj text, add column if not exists empresa text,
  add column if not exists cidade text, add column if not exists uf text,
  add column if not exists produto_origem_id uuid not null default '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001';

-- 4) Oportunidades (negociações): cliente x produto
create table crm.oportunidades (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references crm.contatos(id) on delete cascade,
  produto_id uuid not null references crm.produtos(id) on delete restrict,
  etapa text not null, plano_codigo text, valor numeric(12,2) check (valor is null or valor >= 0),
  ordem double precision not null default extract(epoch from now()),
  responsavel_id uuid, origem text, campanha text, utm jsonb not null default '{}'::jsonb,
  ultimo_contato_em timestamptz, lista_espera_em timestamptz,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (contato_id, produto_id)
);
create index on crm.oportunidades (produto_id, etapa);
create index on crm.oportunidades (responsavel_id);

alter table crm.eventos add column if not exists produto_id uuid default '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001';
alter table crm.tarefas add column if not exists produto_id uuid default '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001',
  add column if not exists oportunidade_id uuid references crm.oportunidades(id) on delete set null,
  add column if not exists prioridade text not null default 'media' check (prioridade in ('baixa','media','alta'));
alter table crm.interacoes add column if not exists produto_id uuid, add column if not exists oportunidade_id uuid;

-- 5) Integrações (API central)
create table crm.integracoes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique, nome text not null check (char_length(nome) between 2 and 120),
  produto_id uuid not null references crm.produtos(id) on delete cascade,
  dominio text, tipo text not null default 'pagina_vendas' check (tipo in ('pagina_vendas','sistema','aplicativo','outro')),
  descricao text, ativo boolean not null default true, interna boolean not null default false,
  chave_hash text unique, chave_prefixo text, chave_gerada_em timestamptz, chave_revogada_em timestamptz, ultimo_uso_em timestamptz,
  criado_em timestamptz not null default now()
);
create table crm.integracao_log (
  id bigserial primary key, integracao_id uuid references crm.integracoes(id) on delete cascade,
  id_externo text, evento text, status text not null check (status in ('ok','erro','duplicado','recusado')), erro text, payload jsonb,
  criado_em timestamptz not null default now()
);
create unique index integracao_log_dedup on crm.integracao_log (integracao_id, id_externo) where status = 'ok' and id_externo is not null;
create index on crm.integracao_log (integracao_id, criado_em desc);

-- 6) Assinaturas e pagamentos (recebidos por API ou sincronizados do próprio sistema O.S.)
create table crm.assinaturas (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references crm.contatos(id) on delete cascade,
  produto_id uuid not null references crm.produtos(id) on delete restrict,
  plano_codigo text, valor numeric(12,2) not null default 0, periodicidade text not null default 'mensal' check (periodicidade in ('mensal','anual')),
  status text not null default 'ativa' check (status in ('ativa','vencida','cancelada')),
  inicio_em timestamptz not null default now(), vencimento_em timestamptz, cancelada_em timestamptz,
  ref_externa text not null, atualizado_em timestamptz not null default now(),
  unique (produto_id, ref_externa)
);
create table crm.pagamentos (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid references crm.contatos(id) on delete set null,
  produto_id uuid not null references crm.produtos(id) on delete restrict,
  assinatura_id uuid references crm.assinaturas(id) on delete set null,
  tipo text not null default 'recorrente' check (tipo in ('recorrente','avulso','servico')),
  valor numeric(12,2) not null check (valor >= 0),
  status text not null default 'pendente' check (status in ('pendente','recebido','vencido','estornado','cancelado')),
  vencimento date, pago_em timestamptz, ref_externa text not null, criado_em timestamptz not null default now(),
  unique (produto_id, ref_externa)
);

-- 7) Lançamentos e marketing
create table crm.lancamentos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references crm.produtos(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 120), data_hora timestamptz, vagas int not null default 0 check (vagas >= 0),
  grupo_url text, status text not null default 'planejado' check (status in ('planejado','aberto','encerrado','cancelado')),
  criado_em timestamptz not null default now()
);
create table crm.investimentos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references crm.produtos(id) on delete cascade,
  campanha text not null check (char_length(campanha) between 1 and 120), valor numeric(12,2) not null check (valor >= 0),
  inicio date, fim date, observacao text, criado_por uuid, criado_em timestamptz not null default now()
);

-- 8) Equipe: permissões novas e escopo por produto
alter table crm.usuarios drop constraint usuarios_permissoes_check;
alter table crm.usuarios add constraint usuarios_permissoes_check check (permissoes <@ array['ver','editar','atender','movimentar','exportar','relatorios','usuarios','financeiro','marketing','integracoes','produtos','lancamentos']);
alter table crm.usuarios add column if not exists produtos uuid[] not null default '{}', add column if not exists so_proprias boolean not null default false;

-- 9) Segurança: nada exposto pela API REST; só as Edge Functions (conexão direta) acessam
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'crm' loop
    execute format('alter table crm.%I enable row level security', t);
    execute format('revoke all on crm.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on all sequences in schema crm from public, anon, authenticated;

-- 10) Funil padrão
create or replace function crm.criar_funil_padrao(p_produto uuid, p_lancamento boolean, p_legado boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_f uuid;
begin
  insert into crm.funis(produto_id) values (p_produto) returning id into v_f;
  insert into crm.etapas(funil_id, chave, nome, tipo, marca, cor, ordem)
  select v_f, chave, nome, tipo, marca, cor, ordem from (values
    ('novo','Novo interessado','aberta',null,'#dbeafe',10,true),
    ('aguardando_contato','Aguardando contato','aberta',null,'#fef3c7',20,true),
    ('contato_realizado','Contato realizado','aberta',null,'#e0e7ff',30,true),
    ('interessado','Interessado','aberta',null,'#dcfce7',40,true),
    ('convidado_grupo','Convidado para o grupo','aberta','convidado','#cffafe',50,p_lancamento),
    (case when p_legado then 'no_grupo' else 'grupo_confirmado' end,'Participação no grupo confirmada','aberta','grupo_confirmado','#ccfbf1',60,p_lancamento),
    ('aguardando_lancamento','Aguardando lançamento','aberta',null,'#fae8ff',70,p_lancamento),
    ('lista_espera','Lista de espera','aberta','espera','#f1f5f9',75,p_lancamento),
    ('em_negociacao','Em negociação','aberta',null,'#ffedd5',80,true),
    ('aguardando_pagamento','Aguardando pagamento','aberta',null,'#fde68a',90,true),
    (case when p_legado then 'assinatura_realizada' else 'venda_realizada' end,'Venda realizada','ganha',null,'#bbf7d0',100,true),
    ('sem_interesse','Sem interesse','perdida',null,'#e5e7eb',110,true)
  ) v(chave, nome, tipo, marca, cor, ordem, incluir) where incluir;
  return v_f;
end $$;

-- 11) Produto oficial NO NEGÓCIO O.S. (dados reais) e migração dos registros existentes
insert into crm.produtos(id, slug, nome, logo_url, descricao, categoria, url_vendas, url_sistema, modelo, ativo, lancamento_em, whatsapp, grupo_url)
values ('5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001','no-negocio-os','NO NEGÓCIO O.S.','/logo-icone.png',
  'Sistema de ordens de serviço para profissionais autônomos e micro e pequenas empresas de serviços.','Sistema de gestão',
  'https://nonegocioos.com.br','https://app.nonegocioos.com.br','assinatura_mensal',true,'2027-01-15T18:00:00-03:00','5563992966374',
  'https://chat.whatsapp.com/BejzbLhqeMoAGZvX8gt7xx?s=cl&p=i&iam=2');
insert into crm.planos(produto_id, codigo, nome, valor, periodicidade, ordem) values
  ('5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001','pro','PRO',99.99,'mensal',1),
  ('5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001','master','MASTER',189.99,'mensal',2);
select crm.criar_funil_padrao('5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001', true, true);
insert into crm.lancamentos(produto_id, nome, data_hora, vagas, grupo_url, status)
values ('5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001','Lançamento NO NEGÓCIO O.S.','2027-01-15T18:00:00-03:00',50,
  'https://chat.whatsapp.com/BejzbLhqeMoAGZvX8gt7xx?s=cl&p=i&iam=2','planejado');
insert into crm.integracoes(slug, nome, produto_id, dominio, tipo, descricao, ativo, interna)
values ('pagina-vendas-os','Página de vendas NO NEGÓCIO O.S.','5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001','nonegocioos.com.br','pagina_vendas',
  'Integração interna: o formulário e o rastreamento da página de vendas gravam direto no CRM (sem chave de API).',true,true);

insert into crm.oportunidades(contato_id, produto_id, etapa, plano_codigo, ordem, responsavel_id, origem, campanha, utm, ultimo_contato_em, lista_espera_em, criado_em)
select id, produto_origem_id, status, plano_interesse, ordem, responsavel_id, origem, campanha, utm, ultima_visita_em, lista_espera_em, cadastrado_em from crm.contatos;

-- 12) Gatilhos: todo contato novo nasce com a oportunidade do seu produto; o legado (status do contato) segue sincronizado para o O.S.
create or replace function crm.tg_contato_oportunidade() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_etapa text;
begin
  select e.chave into v_etapa from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = new.produto_origem_id and e.tipo = 'aberta' order by e.ordem limit 1;
  insert into crm.oportunidades(contato_id, produto_id, etapa, plano_codigo, ordem, responsavel_id, origem, campanha, utm)
  values (new.id, new.produto_origem_id,
    case when new.produto_origem_id = '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001' then new.status else coalesce(v_etapa, 'novo') end,
    new.plano_interesse, new.ordem, new.responsavel_id, new.origem, new.campanha, new.utm)
  on conflict (contato_id, produto_id) do nothing;
  return new;
end $$;
create trigger contato_oportunidade after insert on crm.contatos for each row execute function crm.tg_contato_oportunidade();

create or replace function crm.tg_contato_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update crm.oportunidades set etapa = new.status, ordem = new.ordem, atualizado_em = now()
   where contato_id = new.id and produto_id = '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001' and etapa is distinct from new.status;
  return new;
end $$;
create trigger contato_status after update of status on crm.contatos for each row when (old.status is distinct from new.status) execute function crm.tg_contato_status();

create or replace function crm.tg_contato_extras() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update crm.oportunidades set lista_espera_em = new.lista_espera_em, atualizado_em = now()
   where contato_id = new.id and produto_id = '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001' and lista_espera_em is distinct from new.lista_espera_em;
  return new;
end $$;
create trigger contato_extras after update of lista_espera_em on crm.contatos for each row when (old.lista_espera_em is distinct from new.lista_espera_em) execute function crm.tg_contato_extras();

create or replace function crm.tg_oportunidade_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.produto_id = '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001' and new.etapa in ('novo','aguardando_contato','contato_realizado','interessado','no_grupo','aguardando_lancamento','em_negociacao','assinatura_realizada','sem_interesse') then
    update crm.contatos set status = new.etapa, ordem = new.ordem, atualizado_em = now(),
      grupo_confirmado = grupo_confirmado or new.etapa = 'no_grupo', assinatura_confirmada = assinatura_confirmada or new.etapa = 'assinatura_realizada'
     where id = new.contato_id and status is distinct from new.etapa;
  end if;
  return new;
end $$;
create trigger oportunidade_status after update of etapa on crm.oportunidades for each row when (old.etapa is distinct from new.etapa) execute function crm.tg_oportunidade_status();

-- 13) Sincroniza as assinaturas REAIS do sistema O.S. (public.assinaturas) com o CRM. Cortesia e liberação manual não contam.
create or replace function crm.sync_os() returns void language plpgsql security definer set search_path = '' as $$
declare r record; p record; v_fone text; v_cid uuid; v_aid uuid; v_st text;
  v_os constant uuid := '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001';
begin
  for r in
    select a.id aid, a.empresa_id, a.status, a.contratada_em, a.proximo_vencimento, a.periodo_fim, a.cancelamento_solicitado_em, pl.codigo plano,
           coalesce(a.valor_contratado, round(pl.preco_mensal * (1 - a.desconto_pct / 100), 2)) valor, e.nome, e.whatsapp, e.telefone
      from public.assinaturas a join public.planos pl on pl.id = a.plano_id join public.empresas e on e.id = a.empresa_id
     where a.contratada_em is not null and a.status not in ('cortesia','liberada_manual')
  loop
    v_fone := regexp_replace(regexp_replace(coalesce(r.whatsapp, r.telefone, ''), '\D', '', 'g'), '^0+', '');
    if length(v_fone) in (10, 11) then v_fone := '55' || v_fone; end if;
    if v_fone !~ '^55[1-9][1-9]9[0-9]{8}$' then continue; end if;   -- sem WhatsApp válido não há como vincular a um cliente
    select id into v_cid from crm.contatos where whatsapp = v_fone;
    if v_cid is null then
      insert into crm.contatos(nome, whatsapp, origem, status, manual, consentimento_comercial, produto_origem_id)
      values (left(r.nome, 120), v_fone, 'sistema', 'assinatura_realizada', true, false, v_os) returning id into v_cid;
    end if;
    update crm.oportunidades set etapa = 'assinatura_realizada', plano_codigo = r.plano, valor = r.valor, atualizado_em = now()
     where contato_id = v_cid and produto_id = v_os and etapa <> 'assinatura_realizada';
    v_st := case when r.status = 'ativa' then 'ativa' when r.status = 'cancelada' then 'cancelada' else 'vencida' end;
    insert into crm.assinaturas(contato_id, produto_id, plano_codigo, valor, periodicidade, status, inicio_em, vencimento_em, cancelada_em, ref_externa)
    values (v_cid, v_os, r.plano, r.valor, 'mensal', v_st, r.contratada_em, r.proximo_vencimento, case when v_st = 'cancelada' then coalesce(r.cancelamento_solicitado_em, now()) end, r.aid::text)
    on conflict (produto_id, ref_externa) do update set plano_codigo = excluded.plano_codigo, valor = excluded.valor, status = excluded.status,
      vencimento_em = excluded.vencimento_em, cancelada_em = excluded.cancelada_em, atualizado_em = now()
    returning id into v_aid;
    for p in select * from public.assinatura_pagamentos where empresa_id = r.empresa_id loop
      insert into crm.pagamentos(contato_id, produto_id, assinatura_id, tipo, valor, status, vencimento, pago_em, ref_externa)
      values (v_cid, v_os, v_aid, 'recorrente', p.valor,
        case p.status when 'confirmado' then 'recebido' when 'vencido' then 'vencido' when 'estornado' then 'estornado' when 'cancelado' then 'cancelado' else 'pendente' end,
        p.vencimento::date, p.pago_em, p.asaas_payment_id)
      on conflict (produto_id, ref_externa) do update set status = excluded.status, valor = excluded.valor, pago_em = excluded.pago_em, vencimento = excluded.vencimento;
    end loop;
  end loop;
end $$;
revoke all on function crm.sync_os(), crm.criar_funil_padrao(uuid, boolean, boolean) from public, anon, authenticated;
