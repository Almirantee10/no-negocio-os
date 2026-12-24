-- Jornada "pagar primeiro": contratação sem conta -> pagamento -> e-mail de ativação -> senha -> cadastro da empresa.
alter table public.empresas add column if not exists cadastro_pendente boolean not null default false;

create table if not exists public.contratacoes (
  id uuid primary key default gen_random_uuid(),
  email text not null, nome text not null, doc text not null,
  plano_codigo text not null check (plano_codigo in ('pro','master')),
  valor numeric(12,2) not null, forma text not null check (forma in ('PIX','CREDIT_CARD')),
  asaas_customer_id text, asaas_subscription_id text unique, asaas_payment_id text, fatura_url text,
  status_pagamento text not null default 'aguardando_pagamento' check (status_pagamento in ('aguardando_pagamento','pendente','confirmado','recusado','estornado','cancelado')),
  status_ativacao text not null default 'aguardando_pagamento' check (status_ativacao in ('aguardando_pagamento','pago_provisionando','email_enviado','conta_ativada','cadastro_concluido','revisao_manual')),
  acompanhar_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  user_id uuid, empresa_id uuid references public.empresas(id) on delete set null,
  email_enviado_em timestamptz, reenvios int not null default 0, ultimo_reenvio_em timestamptz,
  pago_em timestamptz, utm jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create index if not exists contratacoes_email_idx on public.contratacoes (lower(email));
alter table public.contratacoes enable row level security;   -- sem políticas: só funções do servidor acessam

-- Limite de tentativas para endpoints públicos (por chave e janela de tempo).
create or replace function public.limite_pub(p_chave text, p_max int, p_janela_seg int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_j timestamptz := to_timestamp(floor(extract(epoch from now()) / p_janela_seg) * p_janela_seg); v_q int;
begin
  insert into crm.limites(chave, janela, qtd) values (p_chave, v_j, 1) on conflict (chave, janela) do update set qtd = crm.limites.qtd + 1 returning qtd into v_q;
  return v_q <= p_max;
end $$;

create or replace function public.usuario_por_email(p_email text) returns uuid
language sql security definer set search_path = '' as $$ select id from auth.users where lower(email) = lower(p_email) limit 1 $$;

-- Registra uma etapa da jornada comercial no CRM (idempotente por marca).
create or replace function crm.jornada(p_email text, p_nome text, p_marca text, p_texto text, p_status text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_cid uuid; v_os constant uuid := '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001'; v_nome text;
begin
  if p_email is null or p_email = '' then return; end if;
  select id into v_cid from crm.contatos where lower(email) = lower(p_email) order by cadastrado_em limit 1;
  if v_cid is null then
    v_nome := left(coalesce(nullif(trim(p_nome), ''), split_part(p_email, '@', 1)), 120);
    if char_length(v_nome) < 2 then v_nome := 'Cliente'; end if;
    insert into crm.contatos(nome, email, origem, status, manual, consentimento_comercial, produto_origem_id)
    values (v_nome, lower(p_email), 'site', coalesce(p_status, 'novo'), true, false, v_os) returning id into v_cid;
  elsif p_status is not null then
    update crm.contatos set status = p_status, atualizado_em = now() where id = v_cid and status <> 'assinatura_realizada';
  end if;
  insert into crm.interacoes(contato_id, tipo, texto, produto_id, marca) values (v_cid, 'sistema', p_texto, v_os, p_marca) on conflict do nothing;
end $$;
revoke all on function crm.jornada(text, text, text, text, text) from public, anon, authenticated;

-- Pagamento confirmado: cria a empresa provisória (cadastro pendente), o vínculo do dono e a assinatura já ligada à cobrança.
create or replace function public.provisionar_contratacao(p_id uuid, p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c record; v_emp uuid; v_plano uuid;
begin
  select * into c from public.contratacoes where id = p_id for update;
  if not found then raise exception 'contratacao inexistente'; end if;
  if c.empresa_id is not null then return c.empresa_id; end if;
  select id into v_plano from public.planos where codigo = c.plano_codigo;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, email, cadastro_pendente)
  values (c.nome, c.nome, case when length(c.doc) = 14 then 'cnpj' else 'cpf' end, c.doc, c.email, true) returning id into v_emp;
  insert into public.membros(empresa_id, user_id, papel, nome) values (v_emp, p_user, 'proprietario', c.nome);
  insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim, asaas_customer_id, asaas_subscription_id, forma_pagamento)
  values (v_emp, v_plano, 'aguardando_pagamento', null, null, c.asaas_customer_id, c.asaas_subscription_id, c.forma);
  update public.contratacoes set empresa_id = v_emp, user_id = p_user, status_ativacao = 'pago_provisionando', atualizado_em = now() where id = p_id;
  return v_emp;
end $$;
revoke all on function public.provisionar_contratacao(uuid, uuid), public.usuario_por_email(text), public.limite_pub(text, int, int) from public, anon, authenticated;

-- A pessoa logada (já com senha criada ou em criação) informa que ativou a conta.
create or replace function public.marcar_conta_ativada() returns void
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if auth.uid() is null then return; end if;
  select * into c from public.contratacoes where user_id = auth.uid() and status_ativacao in ('pago_provisionando','email_enviado') order by criado_em desc limit 1;
  if not found then return; end if;
  update public.contratacoes set status_ativacao = 'conta_ativada', atualizado_em = now() where id = c.id;
  perform crm.jornada(c.email, c.nome, 'ctr-' || c.id || '-ativada', 'Conta ativada: o cliente criou a senha e entrou no sistema.');
  perform crm.jornada(c.email, c.nome, 'ctr-' || c.id || '-primeiro-acesso', 'Primeiro acesso realizado.');
  perform crm.jornada(c.email, c.nome, 'ctr-' || c.id || '-cadastro-pendente', 'Cadastro da empresa pendente.');
end $$;
grant execute on function public.marcar_conta_ativada() to authenticated;

create or replace function public.minha_contratacao() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('plano', pl.nome, 'email', c.email) from public.contratacoes c join public.planos pl on pl.codigo = c.plano_codigo
   where c.user_id = auth.uid() order by c.criado_em desc limit 1 $$;
grant execute on function public.minha_contratacao() to authenticated;

-- Cadastro da empresa no primeiro acesso: completa a empresa provisória (já paga) em vez de criar outra.
create or replace function public.criar_empresa(p jsonb)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_plano uuid; v_ex uuid; v_mail text;
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '28000'; end if;
  select m.empresa_id into v_ex from public.membros m join public.empresas e on e.id = m.empresa_id
   where m.user_id = auth.uid() and m.papel = 'proprietario' and e.cadastro_pendente limit 1;
  if v_ex is not null then
    update public.empresas set nome = p->>'nome', responsavel = p->>'responsavel',
      doc_tipo = coalesce(nullif(p->>'doc_tipo',''), doc_tipo), doc = coalesce(nullif(p->>'doc',''), doc),
      telefone = p->>'telefone', whatsapp = p->>'whatsapp', email = coalesce(nullif(p->>'email',''), email),
      endereco = coalesce(p->'endereco','{}'), segmento = p->>'segmento', qtd_funcionarios = nullif(p->>'qtd_funcionarios','')::int,
      logo_path = p->>'logo_path', chave_pix = p->>'chave_pix', garantia_padrao = p->>'garantia_padrao',
      horario_funcionamento = coalesce(p->'horario_funcionamento','{}'), dados_comerciais = coalesce(p->'dados_comerciais','{}'),
      cadastro_pendente = false, atualizado_em = now()
     where id = v_ex;
    update public.membros set nome = p->>'responsavel', telefone = p->>'telefone', whatsapp = p->>'whatsapp' where empresa_id = v_ex and user_id = auth.uid();
    update public.contratacoes set status_ativacao = 'cadastro_concluido', atualizado_em = now() where empresa_id = v_ex;
    select lower(email) into v_mail from auth.users where id = auth.uid();
    perform crm.jornada(v_mail, p->>'responsavel', 'cad-empresa-' || v_ex, 'Cadastro da empresa concluído.');
    return v_ex;
  end if;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, telefone, whatsapp, email, endereco, segmento, qtd_funcionarios, logo_path, chave_pix, garantia_padrao, horario_funcionamento, dados_comerciais)
  values (p->>'nome', p->>'responsavel', coalesce(p->>'doc_tipo','nenhum'), p->>'doc', p->>'telefone', p->>'whatsapp', p->>'email', coalesce(p->'endereco','{}'), p->>'segmento', nullif(p->>'qtd_funcionarios','')::int, p->>'logo_path', p->>'chave_pix', p->>'garantia_padrao', coalesce(p->'horario_funcionamento','{}'), coalesce(p->'dados_comerciais','{}'))
  returning id into v_id;
  insert into public.membros(empresa_id, user_id, papel, nome, telefone, whatsapp) values (v_id, auth.uid(), 'proprietario', p->>'responsavel', p->>'telefone', p->>'whatsapp');
  select id into v_plano from public.planos where codigo = 'pro';
  insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim) values (v_id, v_plano, 'aguardando_pagamento', null, null);
  return v_id;
end $function$;
