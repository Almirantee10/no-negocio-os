-- CRM exclusivo da página de vendas (landing). Independente do sistema principal: schema próprio, NÃO exposto pela API REST.
-- Todo acesso passa pela Edge Function `crm` (conexão direta ao banco), que valida permissões no servidor.
create schema if not exists crm;
revoke all on schema crm from public, anon, authenticated;

create table if not exists crm.usuarios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 120),
  email text not null,
  papel text not null default 'atendente' check (papel in ('admin','atendente')),
  permissoes text[] not null default '{ver}' check (permissoes <@ array['ver','editar','atender','movimentar','exportar','relatorios','usuarios']),
  ativo boolean not null default true,
  criada_pelo_crm boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid
);

create table if not exists crm.contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 120),
  whatsapp text not null unique check (whatsapp ~ '^55[1-9][1-9]9[0-9]{8}$'),
  status text not null default 'novo' check (status in ('novo','aguardando_contato','contato_realizado','interessado','no_grupo','aguardando_lancamento','em_negociacao','assinatura_realizada','sem_interesse')),
  ordem double precision not null default extract(epoch from now()),
  origem text, campanha text, utm jsonb not null default '{}',
  plano_interesse text check (plano_interesse in ('pro','master')),
  responsavel_id uuid references crm.usuarios(user_id) on delete set null,
  observacoes text, proximo_contato timestamptz,
  consentimento_comercial boolean not null default false, consentimento_em timestamptz, politica_versao text,
  token_hash text unique, visitante_id uuid,
  primeira_visita_em timestamptz, ultima_visita_em timestamptz, cadastrado_em timestamptz not null default now(),
  clique_grupo_em timestamptz, cliques_grupo int not null default 0, clique_sistema_em timestamptz, clique_whatsapp_em timestamptz,
  grupo_confirmado boolean not null default false, assinatura_confirmada boolean not null default false,
  manual boolean not null default false,
  descadastrado_em timestamptz, solicitou_exclusao_em timestamptz,
  atualizado_em timestamptz not null default now()
);
create index if not exists contatos_status_idx on crm.contatos(status, ordem);
create index if not exists contatos_cad_idx on crm.contatos(cadastrado_em desc);

create table if not exists crm.visitantes (
  id uuid primary key, primeira_visita_em timestamptz not null default now(), ultima_visita_em timestamptz not null default now(),
  visitas int not null default 1, utm jsonb not null default '{}', origem text,
  contato_id uuid references crm.contatos(id) on delete set null, ip_hash text
);
create index if not exists visitantes_pv_idx on crm.visitantes(primeira_visita_em);

create table if not exists crm.eventos (
  id bigint generated always as identity primary key, visitante_id uuid,
  contato_id uuid references crm.contatos(id) on delete cascade,
  tipo text not null, detalhes jsonb not null default '{}', criado_em timestamptz not null default now()
);
create index if not exists eventos_contato_idx on crm.eventos(contato_id, criado_em desc);
create index if not exists eventos_visitante_idx on crm.eventos(visitante_id);
create index if not exists eventos_tipo_idx on crm.eventos(tipo, criado_em);

create table if not exists crm.interacoes (
  id uuid primary key default gen_random_uuid(), contato_id uuid not null references crm.contatos(id) on delete cascade,
  usuario_id uuid, usuario_nome text, tipo text not null check (tipo in ('nota','contato','status','sistema')),
  texto text not null check (char_length(texto) <= 4000), criado_em timestamptz not null default now()
);
create index if not exists interacoes_contato_idx on crm.interacoes(contato_id, criado_em desc);

create table if not exists crm.tarefas (
  id uuid primary key default gen_random_uuid(), contato_id uuid not null references crm.contatos(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 2 and 200), descricao text,
  vencimento timestamptz, concluida_em timestamptz, responsavel_id uuid references crm.usuarios(user_id) on delete set null,
  criado_por uuid, criado_em timestamptz not null default now()
);
create index if not exists tarefas_venc_idx on crm.tarefas(vencimento) where concluida_em is null;

create table if not exists crm.auditoria (
  id bigint generated always as identity primary key, usuario_id uuid, usuario_nome text,
  acao text not null, entidade text not null, entidade_id text, antes jsonb, depois jsonb, criado_em timestamptz not null default now()
);
create index if not exists auditoria_idx on crm.auditoria(criado_em desc);

create table if not exists crm.limites (chave text not null, janela timestamptz not null, qtd int not null default 1, primary key (chave, janela));

alter table crm.usuarios enable row level security;
alter table crm.contatos enable row level security;
alter table crm.visitantes enable row level security;
alter table crm.eventos enable row level security;
alter table crm.interacoes enable row level security;
alter table crm.tarefas enable row level security;
alter table crm.auditoria enable row level security;
alter table crm.limites enable row level security;
revoke all on all tables in schema crm from public, anon, authenticated;
revoke all on all sequences in schema crm from public, anon, authenticated;
