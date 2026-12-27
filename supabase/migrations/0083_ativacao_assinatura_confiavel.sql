-- Correção do fluxo "pagar primeiro": pagamento confirmado sem empresa/assinatura (CPF/CNPJ já em uso com máscara),
-- primeiro acesso criando uma 2ª assinatura pendente, reconciliação automática e histórico de integração.

-- 1) CPF/CNPJ em uso: compara só os dígitos (igual ao índice empresas_doc_uq). A checagem antiga comparava o texto cru e deixava passar.
create or replace function public.doc_em_uso(p_doc text) returns boolean
language sql stable security definer set search_path = '' as $$
  select regexp_replace(coalesce(p_doc,''),'\D','','g') <> '' and exists (select 1 from public.empresas e where regexp_replace(coalesce(e.doc,''),'\D','','g') = regexp_replace(p_doc,'\D','','g')) $$;
revoke all on function public.doc_em_uso(text) from public, anon, authenticated;

-- 2) Histórico de integração (webhook, sincronização, e-mail, reconciliação, ações administrativas).
create table if not exists public.integracao_log (
  id bigint generated always as identity primary key, em timestamptz not null default now(),
  origem text not null, evento text not null, ok boolean not null default true, detalhe text,
  contratacao_id uuid references public.contratacoes(id) on delete set null,
  empresa_id uuid references public.empresas(id) on delete set null, ator uuid
);
create index if not exists integracao_log_ct_idx on public.integracao_log (contratacao_id, em desc);
create index if not exists integracao_log_emp_idx on public.integracao_log (empresa_id, em desc);
alter table public.integracao_log enable row level security;   -- sem políticas: só funções do servidor
create or replace function public.integ_log(p_origem text, p_evento text, p_ok boolean, p_detalhe text, p_contratacao uuid default null, p_empresa uuid default null, p_ator uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.integracao_log(origem, evento, ok, detalhe, contratacao_id, empresa_id, ator)
  values (p_origem, p_evento, p_ok, left(p_detalhe, 500), p_contratacao, coalesce(p_empresa, (select empresa_id from public.contratacoes where id = p_contratacao)), p_ator) $$;
revoke all on function public.integ_log(text, text, boolean, text, uuid, uuid, uuid) from public, anon, authenticated;

alter table public.contratacoes
  add column if not exists email_status text not null default 'pendente' check (email_status in ('pendente','enviado','falhou')),
  add column if not exists email_erro text, add column if not exists ultima_sync_em timestamptz,
  add column if not exists asaas_status text, add column if not exists ultimo_erro text;
-- E-mails já enviados antes desta versão
update public.contratacoes set email_status = 'enviado' where email_enviado_em is not null and email_status = 'pendente';

-- 3) Provisionamento: nunca falha por CPF/CNPJ repetido (cria a empresa provisória sem o documento; o cadastro completa depois).
create or replace function public.provisionar_contratacao(p_id uuid, p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c record; v_emp uuid; v_plano uuid; v_doc text; v_ass uuid;
begin
  select * into c from public.contratacoes where id = p_id for update;
  if not found then raise exception 'contratacao inexistente'; end if;
  if c.empresa_id is not null then
    -- já provisionada: só garante que a assinatura exista e esteja ligada à cobrança
    select id into v_ass from public.assinaturas where empresa_id = c.empresa_id;
    if v_ass is null then
      select id into v_plano from public.planos where codigo = c.plano_codigo;
      insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim, asaas_customer_id, asaas_subscription_id, forma_pagamento)
      values (c.empresa_id, v_plano, 'aguardando_pagamento', null, null, c.asaas_customer_id, c.asaas_subscription_id, c.forma);
    else
      update public.assinaturas set asaas_customer_id = coalesce(asaas_customer_id, c.asaas_customer_id), asaas_subscription_id = coalesce(asaas_subscription_id, c.asaas_subscription_id) where id = v_ass;
    end if;
    return c.empresa_id;
  end if;
  select id into v_plano from public.planos where codigo = c.plano_codigo;
  v_doc := case when public.doc_em_uso(c.doc) then null else c.doc end;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, email, cadastro_pendente)
  values (c.nome, c.nome, case when v_doc is null then 'nenhum' when length(v_doc) = 14 then 'cnpj' else 'cpf' end, v_doc, c.email, true) returning id into v_emp;
  insert into public.membros(empresa_id, user_id, papel, nome) values (v_emp, p_user, 'proprietario', c.nome);
  insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim, asaas_customer_id, asaas_subscription_id, forma_pagamento)
  values (v_emp, v_plano, 'aguardando_pagamento', null, null, c.asaas_customer_id, c.asaas_subscription_id, c.forma);
  update public.contratacoes set empresa_id = v_emp, user_id = p_user, status_ativacao = case when status_ativacao in ('aguardando_pagamento','revisao_manual') then 'pago_provisionando' else status_ativacao end, atualizado_em = now() where id = p_id;
  perform public.integ_log('provisionamento', 'empresa_criada', true, case when v_doc is null then 'CPF/CNPJ já cadastrado em outra empresa: empresa provisória criada sem o documento.' else 'Empresa provisória criada e vinculada à assinatura.' end, p_id, v_emp);
  return v_emp;
end $$;
revoke all on function public.provisionar_contratacao(uuid, uuid) from public, anon, authenticated;

-- 4) Ativa a assinatura contratada (idempotente). Só a partir de pagamento já confirmado no servidor; nunca reativa suspensa/cancelada.
create or replace function public.ativar_assinatura_contratacao(p_id uuid, p_vencimento timestamptz default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c record; n int;
begin
  select * into c from public.contratacoes where id = p_id;
  if not found or c.status_pagamento <> 'confirmado' or c.empresa_id is null then return false; end if;
  update public.assinaturas set status = 'ativa', contratada_em = coalesce(contratada_em, coalesce(c.pago_em, now())),
      proximo_vencimento = coalesce(p_vencimento, proximo_vencimento, coalesce(c.pago_em, now()) + interval '1 month'),
      forma_pagamento = coalesce(forma_pagamento, c.forma), periodo_fim = null, cancelamento_solicitado_em = null, avisos = '{}'::jsonb, atualizada_em = now()
    where empresa_id = c.empresa_id and status in ('aguardando_pagamento','vencida','teste_expirado');
  get diagnostics n = row_count;
  if n > 0 then perform public.integ_log('ativacao', 'assinatura_ativada', true, 'Assinatura ativada após confirmação do pagamento.', p_id, c.empresa_id); end if;
  return n > 0;
end $$;
revoke all on function public.ativar_assinatura_contratacao(uuid, timestamptz) from public, anon, authenticated;

-- 5) Primeiro acesso: se há contratação paga ainda sem empresa, vincula e conclui o cadastro nela (nunca cria 2ª assinatura pendente).
create or replace function public.criar_empresa(p jsonb)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_plano uuid; v_ex uuid; v_mail text; v_ct uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '28000'; end if;
  select m.empresa_id into v_ex from public.membros m join public.empresas e on e.id = m.empresa_id
   where m.user_id = auth.uid() and m.papel = 'proprietario' and e.cadastro_pendente limit 1;
  if v_ex is null then
    select lower(email) into v_mail from auth.users where id = auth.uid();
    select c.id into v_ct from public.contratacoes c where c.status_pagamento = 'confirmado' and c.empresa_id is null and (c.user_id = auth.uid() or lower(c.email) = v_mail) order by c.criado_em desc limit 1;
    if v_ct is not null then
      v_ex := public.provisionar_contratacao(v_ct, auth.uid()); perform public.ativar_assinatura_contratacao(v_ct);
    end if;
  end if;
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
    perform public.integ_log('cadastro', 'cadastro_concluido', true, 'Cadastro da empresa concluído; assinatura preservada.', null, v_ex, auth.uid());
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

-- 6) Reconciliação local (sem rede): pagamento confirmado no banco => empresa + assinatura ativa. Roda a cada 10 min e sob demanda.
create or replace function public.reconciliar_contratacoes() returns int
language plpgsql security definer set search_path = '' as $$
declare c record; n int := 0; v_emp uuid;
begin
  for c in select * from public.contratacoes where status_pagamento = 'confirmado' and user_id is not null order by criado_em loop
    begin
      if c.empresa_id is null then v_emp := public.provisionar_contratacao(c.id, c.user_id); n := n + 1; end if;
      -- não reativa se o pagamento foi estornado depois
      if not exists (select 1 from public.assinatura_pagamentos ap where ap.empresa_id = coalesce(c.empresa_id, v_emp) and ap.status = 'estornado' and ap.asaas_payment_id = c.asaas_payment_id) then
        if public.ativar_assinatura_contratacao(c.id) then n := n + 1; end if;
      end if;
    exception when others then
      perform public.integ_log('reconciliacao', 'falha', false, sqlerrm, c.id);
      update public.contratacoes set ultimo_erro = left(sqlerrm, 300), atualizado_em = now() where id = c.id;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.reconciliar_contratacoes() from public, anon, authenticated;
select cron.schedule('reconciliar_contratacoes', '*/10 * * * *', 'select public.reconciliar_contratacoes()');

-- 7) Ficha administrativa da contratação (status separados + divergências) e histórico de integração.
create or replace function public.admin_contratacao_ficha(p_empresa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c record; a record; e record; au record; v_div jsonb := '[]'::jsonb; v_cad text; v_conta text;
begin
  perform core.exigir_admin('empresas.ver');
  select * into c from public.contratacoes where empresa_id = p_empresa order by criado_em desc limit 1;
  select * into a from public.assinaturas where empresa_id = p_empresa;
  select cadastro_pendente into e from public.empresas where id = p_empresa;
  if c.id is null then return jsonb_build_object('contratacao', false, 'assinatura_app', a.status); end if;
  select email_confirmed_at, last_sign_in_at into au from auth.users where id = c.user_id;
  v_conta := case when au.last_sign_in_at is not null or c.status_ativacao in ('conta_ativada','cadastro_concluido') then 'ativada' else 'aguardando_ativacao' end;
  v_cad := case when e.cadastro_pendente is false then 'concluido' when v_conta = 'ativada' then 'em_preenchimento' else 'pendente' end;
  if c.status_pagamento = 'confirmado' and coalesce(a.status,'') <> 'ativa' and coalesce(a.status,'') not in ('suspensa','cancelada') then v_div := v_div || to_jsonb('Pagamento confirmado, mas a assinatura no aplicativo não está ativa.'::text); end if;
  if c.status_pagamento = 'confirmado' and a.id is null then v_div := v_div || to_jsonb('Pagamento confirmado sem assinatura vinculada.'::text); end if;
  if c.asaas_status in ('INACTIVE','EXPIRED') and a.status = 'ativa' then v_div := v_div || to_jsonb('Assinatura inativa no Asaas e ativa no aplicativo.'::text); end if;
  if c.asaas_status = 'ACTIVE' and coalesce(a.status,'') in ('aguardando_pagamento','vencida','teste_expirado') and c.status_pagamento <> 'confirmado' then v_div := v_div || to_jsonb('Assinatura ativa no Asaas e não ativa no aplicativo.'::text); end if;
  if c.status_pagamento = 'confirmado' and c.email_status = 'falhou' then v_div := v_div || to_jsonb('O e-mail de ativação falhou. Reenvie.'::text); end if;
  return jsonb_build_object('contratacao', true, 'id', c.id, 'plano', c.plano_codigo, 'valor', c.valor, 'forma', c.forma,
    'status_pagamento', c.status_pagamento, 'status_assinatura_app', a.status, 'status_assinatura_asaas', c.asaas_status,
    'status_conta', v_conta, 'status_cadastro', v_cad, 'status_ativacao', c.status_ativacao,
    'cobranca_id', c.asaas_payment_id, 'assinatura_id', c.asaas_subscription_id, 'pago_em', c.pago_em, 'ultima_sync_em', c.ultima_sync_em,
    'email_status', c.email_status, 'email_enviado_em', c.email_enviado_em, 'email_erro', c.email_erro, 'reenvios', c.reenvios,
    'ultimo_erro', c.ultimo_erro, 'divergencias', v_div);
end $$;
grant execute on function public.admin_contratacao_ficha(uuid) to authenticated;

create or replace function public.admin_integracao_historico(p_empresa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('em', l.em, 'origem', l.origem, 'evento', l.evento, 'ok', l.ok, 'detalhe', l.detalhe) order by l.em desc)
    from (select * from public.integracao_log where empresa_id = p_empresa order by em desc limit 100) l), '[]'::jsonb);
end $$;
grant execute on function public.admin_integracao_historico(uuid) to authenticated;
