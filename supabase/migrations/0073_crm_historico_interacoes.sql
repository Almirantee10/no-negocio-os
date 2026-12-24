-- Histórico do CRM: eventos da página de vendas e do sistema (conta criada, assinatura, pagamentos) viram interações do cliente.
alter table crm.interacoes add column if not exists marca text, add column if not exists evento_id bigint;
create unique index if not exists interacoes_marca_uq on crm.interacoes (contato_id, marca) where marca is not null;
create unique index if not exists interacoes_evento_uq on crm.interacoes (evento_id) where evento_id is not null;

create or replace function crm.texto_evento(p_tipo text) returns text language sql immutable set search_path = '' as $$
  select case p_tipo
    when 'clique_grupo' then 'Clicou para entrar no grupo do WhatsApp.'
    when 'clique_sistema' then 'Clicou para acessar o sistema.'
    when 'clique_whatsapp' then 'Clicou para falar no WhatsApp.'
    when 'plano_pro' then 'Demonstrou interesse no plano PRO.'
    when 'plano_master' then 'Demonstrou interesse no plano MASTER.'
  end $$;

create or replace function crm.tg_evento_interacao() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.contato_id is not null and crm.texto_evento(new.tipo) is not null then
    insert into crm.interacoes(contato_id, tipo, texto, criado_em, produto_id, evento_id)
    values (new.contato_id, 'sistema', crm.texto_evento(new.tipo), new.criado_em, new.produto_id, new.id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists tg_evento_interacao on crm.eventos;
create trigger tg_evento_interacao after insert or update of contato_id on crm.eventos for each row execute function crm.tg_evento_interacao();

-- Preenche o histórico com os eventos que já existiam.
insert into crm.interacoes(contato_id, tipo, texto, criado_em, produto_id, evento_id)
select e.contato_id, 'sistema', crm.texto_evento(e.tipo), e.criado_em, e.produto_id, e.id from crm.eventos e
 where e.contato_id is not null and crm.texto_evento(e.tipo) is not null on conflict do nothing;

create or replace function crm.sync_os() returns void language plpgsql security definer set search_path = '' as $$
declare r record; p record; v_fone text; v_cid uuid; v_aid uuid; v_st text; v_mail text;
  v_os constant uuid := '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001';
begin
  for r in
    select a.id aid, a.empresa_id, a.status, a.contratada_em, a.proximo_vencimento, a.periodo_fim, a.cancelamento_solicitado_em, pl.codigo plano,
           coalesce(a.valor_contratado, round(pl.preco_mensal * (1 - a.desconto_pct / 100), 2)) valor, e.nome, e.whatsapp, e.telefone, e.doc,
           (select lower(u.email) from public.membros m join auth.users u on u.id = m.user_id where m.empresa_id = a.empresa_id and m.papel = 'proprietario' and m.ativo limit 1) email
      from public.assinaturas a join public.planos pl on pl.id = a.plano_id join public.empresas e on e.id = a.empresa_id
     where a.contratada_em is not null and a.status not in ('cortesia','liberada_manual')
  loop
    v_fone := regexp_replace(regexp_replace(coalesce(r.whatsapp, r.telefone, ''), '\D', '', 'g'), '^0+', '');
    if length(v_fone) in (10, 11) then v_fone := '55' || v_fone; end if;
    if v_fone !~ '^55[1-9][1-9]9[0-9]{8}$' then v_fone := null; end if;
    v_cid := null;
    if v_fone is not null then select id into v_cid from crm.contatos where whatsapp = v_fone; end if;
    if v_cid is null and r.email is not null then select id into v_cid from crm.contatos where lower(email) = r.email order by cadastrado_em limit 1; end if;
    if v_cid is null then
      -- Assinante sem WhatsApp cadastrado: entra no CRM identificado pelo e-mail (o WhatsApp pode ser completado depois).
      insert into crm.contatos(nome, whatsapp, email, empresa, cpf_cnpj, origem, status, manual, consentimento_comercial, produto_origem_id)
      values (left(r.nome, 120), v_fone, r.email, left(r.nome, 120), nullif(regexp_replace(coalesce(r.doc,''), '\D', '', 'g'), ''), 'sistema', 'assinatura_realizada', true, false, v_os) returning id into v_cid;
      insert into crm.interacoes(contato_id, tipo, texto, produto_id, marca) values (v_cid, 'sistema', 'Cliente criou a conta no sistema (' || coalesce(r.email, 'sem e-mail') || ').', v_os, 'cad-sistema') on conflict do nothing;
    else
      update crm.contatos set whatsapp = coalesce(whatsapp, v_fone), email = coalesce(email, r.email), atualizado_em = now() where id = v_cid;
    end if;
    update crm.oportunidades set etapa = 'assinatura_realizada', plano_codigo = r.plano, valor = r.valor, atualizado_em = now()
     where contato_id = v_cid and produto_id = v_os and etapa <> 'assinatura_realizada';
    v_st := case when r.status = 'ativa' then 'ativa' when r.status = 'cancelada' then 'cancelada' else 'vencida' end;
    insert into crm.assinaturas(contato_id, produto_id, plano_codigo, valor, periodicidade, status, inicio_em, vencimento_em, cancelada_em, ref_externa)
    values (v_cid, v_os, r.plano, r.valor, 'mensal', v_st, r.contratada_em, r.proximo_vencimento, case when v_st = 'cancelada' then coalesce(r.cancelamento_solicitado_em, now()) end, r.aid::text)
    on conflict (produto_id, ref_externa) do update set plano_codigo = excluded.plano_codigo, valor = excluded.valor, status = excluded.status,
      vencimento_em = excluded.vencimento_em, cancelada_em = excluded.cancelada_em, atualizado_em = now()
    returning id into v_aid;
    insert into crm.interacoes(contato_id, tipo, texto, criado_em, produto_id, marca)
    values (v_cid, 'sistema', 'Assinatura do plano ' || upper(r.plano) || ' contratada (R$ ' || replace(to_char(r.valor, 'FM9990.00'), '.', ',') || '/mês).', r.contratada_em, v_os, 'assin-' || r.aid::text) on conflict do nothing;
    if v_st <> 'ativa' then
      insert into crm.interacoes(contato_id, tipo, texto, produto_id, marca)
      values (v_cid, 'sistema', case v_st when 'cancelada' then 'Assinatura cancelada.' else 'Assinatura vencida (pagamento em atraso).' end, v_os, 'assin-' || r.aid::text || '-' || v_st) on conflict do nothing;
    end if;
    for p in select * from public.assinatura_pagamentos where empresa_id = r.empresa_id loop
      insert into crm.pagamentos(contato_id, produto_id, assinatura_id, tipo, valor, status, vencimento, pago_em, ref_externa)
      values (v_cid, v_os, v_aid, 'recorrente', p.valor,
        case p.status when 'confirmado' then 'recebido' when 'vencido' then 'vencido' when 'estornado' then 'estornado' when 'cancelado' then 'cancelado' else 'pendente' end,
        p.vencimento::date, p.pago_em, p.asaas_payment_id)
      on conflict (produto_id, ref_externa) do update set status = excluded.status, valor = excluded.valor, pago_em = excluded.pago_em, vencimento = excluded.vencimento;
      if p.status in ('confirmado', 'vencido', 'estornado') then
        insert into crm.interacoes(contato_id, tipo, texto, criado_em, produto_id, marca)
        values (v_cid, 'sistema', 'Pagamento de R$ ' || replace(to_char(p.valor, 'FM9990.00'), '.', ',') || case p.status when 'confirmado' then ' confirmado.' when 'vencido' then ' vencido.' else ' estornado.' end,
                case p.status when 'confirmado' then coalesce(p.pago_em, now()) else now() end, v_os, 'pag-' || p.asaas_payment_id || '-' || p.status) on conflict do nothing;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function crm.sync_os() from public, anon, authenticated;

-- A cada mudança de assinatura/pagamento, o CRM é atualizado na hora (sem depender de abrir uma tela). Falha aqui nunca derruba o webhook.
create or replace function public.tg_sync_crm() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin perform crm.sync_os(); exception when others then raise warning 'sync_os: %', sqlerrm; end;
  return null;
end $$;
revoke all on function public.tg_sync_crm() from public, anon, authenticated;
drop trigger if exists tg_sync_crm_assin on public.assinaturas;
create trigger tg_sync_crm_assin after insert or update on public.assinaturas for each statement execute function public.tg_sync_crm();
drop trigger if exists tg_sync_crm_pag on public.assinatura_pagamentos;
create trigger tg_sync_crm_pag after insert or update on public.assinatura_pagamentos for each statement execute function public.tg_sync_crm();
