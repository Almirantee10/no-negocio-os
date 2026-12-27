-- Sincronização financeira Asaas -> app -> Central Administrativa -> CRM, com histórico e novas tentativas automáticas.
alter table public.integracao_log add column if not exists meta jsonb;
drop function if exists public.integ_log(text, text, boolean, text, uuid, uuid, uuid);
create or replace function public.integ_log(p_origem text, p_evento text, p_ok boolean, p_detalhe text, p_contratacao uuid default null, p_empresa uuid default null, p_ator uuid default null, p_meta jsonb default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.integracao_log(origem, evento, ok, detalhe, contratacao_id, empresa_id, ator, meta)
  values (p_origem, p_evento, p_ok, left(p_detalhe, 500), p_contratacao, coalesce(p_empresa, (select empresa_id from public.contratacoes where id = p_contratacao)), p_ator, p_meta) $$;
revoke all on function public.integ_log(text, text, boolean, text, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

alter table public.contratacoes
  add column if not exists crm_sync_status text not null default 'pendente' check (crm_sync_status in ('pendente','ok','falhou')),
  add column if not exists crm_sync_tentativas int not null default 0, add column if not exists crm_sync_em timestamptz, add column if not exists crm_sync_erro text;

-- Venda confirmada no CRM. Falha aqui NUNCA bloqueia o acesso do cliente: fica registrada e é repetida pela reconciliação (a cada 10 min).
create or replace function public.sincronizar_crm_contratacao(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c record; v_plano text;
begin
  select * into c from public.contratacoes where id = p_id;
  if not found or c.status_pagamento <> 'confirmado' then return false; end if;
  select nome into v_plano from public.planos where codigo = c.plano_codigo;
  begin
    perform crm.jornada(c.email, c.nome, 'ctr-' || c.id || '-pago', 'Pagamento confirmado: venda realizada (plano ' || upper(coalesce(v_plano, c.plano_codigo)) || ', R$ ' || replace(to_char(c.valor, 'FM9990.00'), '.', ',') || '/mês).', 'assinatura_realizada');
    perform crm.jornada(c.email, c.nome, 'ctr-' || c.id || '-aguardando-ativacao', case when c.status_ativacao in ('conta_ativada','cadastro_concluido') then 'Conta ativada pelo cliente.' else 'Etapa de ativação: aguardando o cliente criar a senha.' end);
    perform crm.sync_os();
    update public.contratacoes set crm_sync_status = 'ok', crm_sync_tentativas = crm_sync_tentativas + 1, crm_sync_em = now(), crm_sync_erro = null where id = p_id;
    perform public.integ_log('crm', 'sincronizado', true, 'Venda, pagamento e assinatura atualizados no CRM.', p_id, null, null, jsonb_build_object('tentativa', c.crm_sync_tentativas + 1));
    return true;
  exception when others then
    update public.contratacoes set crm_sync_status = 'falhou', crm_sync_tentativas = crm_sync_tentativas + 1, crm_sync_em = now(), crm_sync_erro = left(sqlerrm, 300) where id = p_id;
    perform public.integ_log('crm', 'falha_sincronizacao', false, sqlerrm, p_id, null, null, jsonb_build_object('tentativa', c.crm_sync_tentativas + 1));
    return false;
  end;
end $$;
revoke all on function public.sincronizar_crm_contratacao(uuid) from public, anon, authenticated;

-- (ativar_assinatura_contratacao, reconciliar_contratacoes, admin_contratacao_ficha e admin_integracao_historico atualizados:
--  o livro de pagamentos da Central, o CRM e as novas tentativas de CRM entram na ativação e na reconciliação.)
create or replace function public.ativar_assinatura_contratacao(p_id uuid, p_vencimento timestamptz default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c record; n int; v_ant text;
begin
  select * into c from public.contratacoes where id = p_id;
  if not found or c.status_pagamento <> 'confirmado' or c.empresa_id is null then return false; end if;
  select status into v_ant from public.assinaturas where empresa_id = c.empresa_id;
  update public.assinaturas set status = 'ativa', contratada_em = coalesce(contratada_em, coalesce(c.pago_em, now())),
      proximo_vencimento = coalesce(p_vencimento, proximo_vencimento, coalesce(c.pago_em, now()) + interval '1 month'),
      forma_pagamento = coalesce(forma_pagamento, c.forma), periodo_fim = null, cancelamento_solicitado_em = null, avisos = '{}'::jsonb, atualizada_em = now()
    where empresa_id = c.empresa_id and status in ('aguardando_pagamento','vencida','teste_expirado');
  get diagnostics n = row_count;
  if n > 0 then perform public.integ_log('ativacao', 'assinatura_ativada', true, 'Assinatura ativada após confirmação do pagamento.', p_id, c.empresa_id, null, jsonb_build_object('status_anterior', v_ant, 'status_novo', 'ativa')); end if;
  if c.asaas_payment_id is not null then
    insert into public.assinatura_pagamentos(empresa_id, asaas_payment_id, asaas_subscription_id, valor, forma, status, vencimento, pago_em, fatura_url)
    values (c.empresa_id, c.asaas_payment_id, c.asaas_subscription_id, c.valor, c.forma, 'confirmado', (coalesce(c.pago_em, now()) at time zone 'America/Sao_Paulo')::date, coalesce(c.pago_em, now()), c.fatura_url)
    on conflict (asaas_payment_id) do update set status = case when public.assinatura_pagamentos.status = 'estornado' then 'estornado' else 'confirmado' end,
      pago_em = coalesce(public.assinatura_pagamentos.pago_em, excluded.pago_em), asaas_subscription_id = coalesce(public.assinatura_pagamentos.asaas_subscription_id, excluded.asaas_subscription_id);
  end if;
  perform public.sincronizar_crm_contratacao(p_id);
  return n > 0;
end $$;
revoke all on function public.ativar_assinatura_contratacao(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.reconciliar_contratacoes() returns int
language plpgsql security definer set search_path = '' as $$
declare c record; n int := 0; v_emp uuid;
begin
  for c in select * from public.contratacoes where status_pagamento = 'confirmado' and user_id is not null order by criado_em loop
    begin
      v_emp := c.empresa_id;
      if c.empresa_id is null then v_emp := public.provisionar_contratacao(c.id, c.user_id); n := n + 1; end if;
      if not exists (select 1 from public.assinatura_pagamentos ap where ap.empresa_id = v_emp and ap.status = 'estornado' and ap.asaas_payment_id = c.asaas_payment_id) then
        if public.ativar_assinatura_contratacao(c.id) then n := n + 1; end if;
      end if;
      if c.crm_sync_status <> 'ok' and c.crm_sync_tentativas < 30 then perform public.sincronizar_crm_contratacao(c.id); end if;
    exception when others then
      perform public.integ_log('reconciliacao', 'falha', false, sqlerrm, c.id);
      update public.contratacoes set ultimo_erro = left(sqlerrm, 300), atualizado_em = now() where id = c.id;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.reconciliar_contratacoes() from public, anon, authenticated;
-- admin_contratacao_ficha / admin_integracao_historico: ver a versão aplicada no banco (migração "sincronizacao_financeira_crm").
