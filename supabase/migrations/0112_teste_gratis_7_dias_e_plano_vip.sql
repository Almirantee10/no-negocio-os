-- Teste grátis de 7 dias (controlado pelo servidor), planos PRO 4 / MASTER 11 e Plano VIP (condições por cliente).
-- Reaproveita: assinaturas, core.assinatura_estado, core.exigir_assinatura (somente leitura), trials_usados, rotina_assinaturas (cron), admin_acao_acesso.

-- 1) Estrutura -------------------------------------------------------------------------------------------------------
alter table public.assinaturas add column if not exists limite_usuarios int, add column if not exists limite_fotos_os int,
  add column if not exists condicoes_comerciais text, add column if not exists teste_negado text;
alter table public.trials_usados add column if not exists whatsapp_norm text;
alter table public.configuracao_plataforma add column if not exists teste_plano text not null default 'pro';
update public.configuracao_plataforma set trial_dias = 7, teste_plano = 'pro';

-- 2) Planos: PRO 4 usuários / MASTER 11 / VIP (inativo para venda pública; limites e valor ficam na assinatura de cada cliente)
update public.planos set max_usuarios = 4, max_tecnicos = 4, recursos = jsonb_set(recursos, '{0}', '"Até 4 usuários ativos no total"') where codigo = 'pro';
update public.planos set max_usuarios = 11, max_tecnicos = 11, recursos = jsonb_set(recursos, '{0}', '"Até 11 usuários ativos no total"') where codigo = 'master';
insert into public.planos(codigo, nome, preco_mensal, max_usuarios, max_tecnicos, max_fotos_os, ia_limite_mes, recursos, ativo)
select 'vip', 'Plano VIP', 0, 1, 1, 10, p.ia_limite_mes, '[]'::jsonb, false from public.planos p where p.codigo = 'pro'
on conflict (codigo) do nothing;

-- 3) Limites passam a considerar o ajuste individual da assinatura (VIP)
create or replace function core.os_limite_fotos(p_os uuid) returns integer language sql stable security definer set search_path to '' as $$
  select coalesce((select coalesce(a.limite_fotos_os, p.max_fotos_os) from public.ordens_servico o join public.assinaturas a on a.empresa_id = o.empresa_id join public.planos p on p.id = a.plano_id where o.id = p_os order by a.criado_em desc limit 1), 10);
$$;
create or replace function public.equipe_vagas(p_empresa uuid) returns table(plano text, limite integer, usados integer, restantes integer) language sql stable security definer set search_path to '' as $$
  with l as (select p.nome, coalesce(a.limite_usuarios, p.max_usuarios, 1) lim, p.codigo from public.assinaturas a join public.planos p on p.id = a.plano_id where a.empresa_id = p_empresa order by a.criado_em desc limit 1),
  u as (select count(*)::int n from public.membros where empresa_id = p_empresa and ativo)
  select l.nome, l.lim, u.n, greatest(l.lim - u.n, 0) from l, u where p_empresa in (select core.empresa_ids());
$$;
create or replace function core.membros_regras() returns trigger language plpgsql security definer set search_path to '' as $$
declare lim int; usados int;
begin
  if tg_op = 'UPDATE' and old.papel = 'proprietario' and (new.papel <> 'proprietario' or not new.ativo) then
    raise exception 'O proprietário não pode ser desativado nem ter o papel alterado.';
  end if;
  if new.papel = 'proprietario' and (tg_op = 'INSERT' or old.papel <> 'proprietario')
     and exists (select 1 from public.membros where empresa_id = new.empresa_id and papel = 'proprietario' and user_id <> new.user_id) then
    raise exception 'A empresa já possui um proprietário.';
  end if;
  if new.ativo and (tg_op = 'INSERT' or not old.ativo) then
    select coalesce(a.limite_usuarios, p.max_usuarios, 1) into lim from public.assinaturas a join public.planos p on p.id = a.plano_id where a.empresa_id = new.empresa_id order by a.criado_em desc limit 1;
    select count(*) into usados from public.membros where empresa_id = new.empresa_id and ativo and user_id <> new.user_id;
    if usados >= coalesce(lim, 1) then raise exception 'Limite do plano atingido: % usuário(s) ativo(s). Desative um usuário ou contrate o plano MASTER.', coalesce(lim, 1); end if;
  end if;
  return new;
end $$;

-- 4) Estado da assinatura: limites individuais, valor do VIP e marcação de teste ativo / negado
create or replace function core.assinatura_estado(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare a public.assinaturas; cfg public.configuracao_plataforma; pl public.planos;
  v_status text; v_acesso text := 'leitura'; v_tol int; v_dias int; v_fim timestamptz; v_teste boolean := false;
begin
  select * into a from public.assinaturas where empresa_id = p_empresa;
  if not found then return jsonb_build_object('status','sem_assinatura','acesso','total'); end if;
  select * into cfg from public.configuracao_plataforma limit 1;
  select * into pl from public.planos where id = a.plano_id;
  v_tol := coalesce(cfg.tolerancia_dias, 3); v_status := a.status;
  if a.status = 'em_teste' then
    v_fim := a.trial_fim;
    if now() < a.trial_fim then v_acesso := 'total'; v_teste := a.contratada_em is null; else v_status := 'teste_expirado'; end if;
  elsif a.status = 'aguardando_pagamento' then
    v_fim := a.trial_fim;
    if a.trial_fim is not null and now() < a.trial_fim then v_acesso := 'total'; v_teste := a.contratada_em is null and a.trial_inicio is not null;
    elsif a.trial_inicio is not null and a.contratada_em is null then v_status := 'teste_expirado'; end if;
  elsif a.status in ('ativa','vencida') then
    v_fim := a.proximo_vencimento;
    if a.proximo_vencimento is null or now() <= a.proximo_vencimento + make_interval(days => v_tol) then
      v_acesso := 'total'; v_status := case when a.proximo_vencimento is not null and now() > a.proximo_vencimento then 'vencida' else 'ativa' end;
    else v_status := 'vencida'; end if;
  elsif a.status = 'cancelada' then
    v_fim := a.periodo_fim;
    if a.periodo_fim is not null and now() <= a.periodo_fim then v_acesso := 'total'; end if;
  elsif a.status in ('liberada_manual','cortesia') then
    v_fim := a.acesso_ate;
    if a.acesso_ate is null or now() <= a.acesso_ate then v_acesso := 'total'; end if;
  end if;
  v_dias := case when v_fim is null then null else greatest(0, ceil(extract(epoch from (v_fim - now())) / 86400.0))::int end;
  return jsonb_build_object('status', v_status, 'status_gravado', a.status, 'acesso', v_acesso, 'teste_ativo', v_teste, 'teste_negado', a.teste_negado,
    'trial_inicio', a.trial_inicio, 'trial_fim', a.trial_fim, 'dias_restantes', v_dias, 'fim', v_fim,
    'proximo_vencimento', a.proximo_vencimento, 'acesso_ate', a.acesso_ate, 'periodo_fim', a.periodo_fim,
    'contratada_em', a.contratada_em, 'forma_pagamento', a.forma_pagamento, 'tolerancia_dias', v_tol,
    'desconto_pct', a.desconto_pct, 'cancelamento_solicitado_em', a.cancelamento_solicitado_em,
    'promo_primeiro_mes', a.promo_primeiro_mes, 'promo_encerrada', a.promo_encerrada, 'cupom', a.cupom,
    'plano', jsonb_build_object('codigo', pl.codigo, 'nome', pl.nome, 'preco_mensal', case when pl.codigo = 'vip' then coalesce(a.valor_contratado, pl.preco_mensal) else pl.preco_mensal end, 'preco_promo', pl.preco_promo,
      'max_usuarios', coalesce(a.limite_usuarios, pl.max_usuarios), 'max_fotos_os', coalesce(a.limite_fotos_os, pl.max_fotos_os)),
    'preco_final', coalesce(a.valor_contratado, round(pl.preco_mensal * (1 - a.desconto_pct / 100), 2)), 'agora', now());
end $$;

-- 5) Somente leitura também nos apontamentos de técnicos, cadastros de equipamento e documentos de orçamento
do $$ declare t text; begin
  foreach t in array array['os_tempos_tecnico','os_pausas_tecnico','os_apontamentos','os_ajustes_financeiros','orcamento_anexos','orcamento_assinaturas','orcamento_versoes','acessorios','tipo_acessorios','tipos_equipamento','categorias_equipamento','marcas_equipamento','modelos_equipamento'] loop
    execute format('drop trigger if exists t_exigir_assinatura on public.%I', t);
    execute format('create trigger t_exigir_assinatura before insert or update or delete on public.%I for each row execute function core.exigir_assinatura()', t);
  end loop;
end $$;

-- 6) Normalização para impedir testes repetidos (sem prejudicar empresas legítimas)
create or replace function core.email_norm(e text) returns text language sql immutable as $$
  select case when split_part(lower(trim(e)), '@', 2) in ('gmail.com', 'googlemail.com')
    then replace(split_part(split_part(lower(trim(e)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(lower(trim(e)), '@', 1), '+', 1) || '@' || split_part(lower(trim(e)), '@', 2) end
$$;

-- Evento comercial no CRM (um por empresa e tipo; nunca quebra o fluxo principal)
create or replace function core.crm_evento_empresa(p_empresa uuid, p_marca text, p_texto text) returns void language plpgsql security definer set search_path to '' as $$
declare v_mail text; v_nome text;
begin
  select u.email, m.nome into v_mail, v_nome from public.membros m join auth.users u on u.id = m.user_id where m.empresa_id = p_empresa and m.papel = 'proprietario' limit 1;
  if v_mail is not null then perform crm.jornada(v_mail, v_nome, p_marca || '-' || p_empresa, p_texto); end if;
exception when others then null;
end $$;

-- 7) Cronômetros abertos quando o teste termina: o tempo até o fim é preservado e nada fica correndo
create or replace function core.encerrar_cronometros(p_empresa uuid, p_em timestamptz) returns void language plpgsql security definer set search_path to '' as $$
declare r record; v_pausa int; v_trab int; v_prev text := coalesce(current_setting('app.admin_acao', true), '');
begin
  perform set_config('app.admin_acao', 'on', true); perform set_config('app.tempo', 'on', true);
  update public.os_pausas_tecnico set fim = p_em where empresa_id = p_empresa and fim is null;
  for r in select * from public.os_tempos_tecnico where empresa_id = p_empresa and encerrado_em is null loop
    v_pausa := r.pausa_total_seg + case when r.pausado_em is not null then greatest(0, extract(epoch from p_em - r.pausado_em)::int) else 0 end;
    v_trab := greatest(0, extract(epoch from p_em - r.iniciado_em)::int - v_pausa);
    update public.os_tempos_tecnico set encerrado_em = p_em, pausado_em = null, pausa_total_seg = v_pausa, trabalhado_seg = v_trab,
      valor_hora = coalesce(valor_hora, (select coalesce(o.valor_hora, e.valor_hora_padrao) from public.ordens_servico o join public.empresas e on e.id = o.empresa_id where o.id = r.os_id)) where id = r.id;
  end loop;
  for r in select * from public.ordens_servico where empresa_id = p_empresa and usa_fluxo and iniciado_em is not null and encerrado_em is null loop
    v_pausa := r.pausa_total_seg + case when r.pausado_em is not null then greatest(0, extract(epoch from p_em - r.pausado_em)::int) else 0 end;
    update public.os_pausas set fim = p_em where os_id = r.id and fim is null;
    update public.ordens_servico set encerrado_em = p_em, pausado_em = null, pausa_total_seg = v_pausa, etapa_atual = greatest(etapa_atual, 7), status = 'aguardando_finalizacao' where id = r.id;
  end loop;
  perform set_config('app.tempo', '', true); perform set_config('app.admin_acao', v_prev, true);
end $$;

-- 8) Cadastro: nova empresa nasce em teste grátis (uma vez por e-mail, WhatsApp e documento)
create or replace function public.criar_empresa(p jsonb) returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_plano uuid; v_ex uuid; v_mail text; v_ct uuid; v_dias int; v_cod text; v_en text; v_wa text; v_doc text; v_neg text; v_email_real text;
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

  select coalesce(trial_dias, 0), coalesce(teste_plano, 'pro') into v_dias, v_cod from public.configuracao_plataforma limit 1;
  select id into v_plano from public.planos where codigo = v_cod and ativo; if v_plano is null then select id into v_plano from public.planos where codigo = 'pro'; end if;
  select email into v_email_real from auth.users where id = auth.uid();
  v_en := core.email_norm(v_email_real);
  v_wa := right(regexp_replace(coalesce(p->>'whatsapp', p->>'telefone', ''), '\D', '', 'g'), 11); if length(v_wa) < 10 then v_wa := null; end if;
  v_doc := regexp_replace(coalesce(p->>'doc', ''), '\D', '', 'g'); if length(v_doc) not in (11, 14) then v_doc := null; end if;
  perform pg_advisory_xact_lock(hashtext('teste:' || v_en));
  if v_dias > 0 and exists (select 1 from public.trials_usados t where t.email_norm = v_en or (v_wa is not null and t.whatsapp_norm = v_wa) or (v_doc is not null and t.doc_norm = v_doc)) then
    v_neg := 'O teste grátis já foi utilizado com este e-mail, WhatsApp ou documento. Escolha um plano para continuar.';
  end if;
  if v_dias > 0 and v_neg is null then
    insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim) values (v_id, v_plano, 'em_teste', now(), now() + make_interval(days => v_dias));
    insert into public.trials_usados(email_norm, doc_norm, whatsapp_norm, empresa_id) values (v_en, v_doc, v_wa, v_id);
    perform core.crm_evento_empresa(v_id, 'teste-cadastro', 'Novo cadastro para teste grátis.');
    perform core.crm_evento_empresa(v_id, 'teste-iniciado', 'Teste grátis de ' || v_dias || ' dias iniciado.');
  else
    insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim, teste_negado) values (v_id, v_plano, 'aguardando_pagamento', null, null, v_neg);
  end if;
  return v_id;
end $function$;

-- 9) Rotina (a cada 30 min): avisos de 2 dias, 1 dia e encerramento; no encerramento fecha cronômetros e registra no CRM
create or replace function core.rotina_assinaturas() returns void language plpgsql security definer set search_path to '' as $$
declare a public.assinaturas; v_dias int; v_tol int; v_av jsonb;
begin
  select tolerancia_dias into v_tol from public.configuracao_plataforma limit 1;
  for a in select * from public.assinaturas loop
    v_av := a.avisos;
    if a.contratada_em is null and a.trial_inicio is not null and a.trial_fim is not null and a.status in ('em_teste','aguardando_pagamento','teste_expirado') then
      if now() >= a.trial_fim then
        if a.status <> 'teste_expirado' then update public.assinaturas set status = 'teste_expirado', atualizada_em = now() where id = a.id; end if;
        if not coalesce((v_av->>'encerrado')::boolean, false) then
          update public.assinaturas set avisos = v_av || '{"encerrado":true}' where id = a.id;
          perform core.encerrar_cronometros(a.empresa_id, a.trial_fim);
          perform core.notificar_empresa(a.empresa_id, 'Seu período de teste grátis terminou', 'Seus dados continuam disponíveis para consulta. Escolha um plano para continuar criando e gerenciando seus atendimentos.');
          perform core.crm_evento_empresa(a.empresa_id, 'teste-encerrado', 'Teste grátis encerrado.');
        end if;
      else
        v_dias := ceil(extract(epoch from (a.trial_fim - now())) / 86400.0);
        if v_dias <= 1 and not coalesce((v_av->>'d1')::boolean, false) then
          update public.assinaturas set avisos = v_av || '{"d1":true,"d2":true}' where id = a.id;
          perform core.notificar_empresa(a.empresa_id, 'Seu teste grátis termina amanhã', 'Seu teste grátis termina amanhã. Contrate um plano para continuar utilizando todas as funcionalidades.');
          perform core.crm_evento_empresa(a.empresa_id, 'teste-d1', 'Teste grátis termina amanhã.');
        elsif v_dias <= 2 and not coalesce((v_av->>'d2')::boolean, false) then
          update public.assinaturas set avisos = v_av || '{"d2":true}' where id = a.id;
          perform core.notificar_empresa(a.empresa_id, 'Seu teste grátis termina em 2 dias', 'Seu teste grátis termina em 2 dias. Escolha seu plano e continue utilizando o NO NEGÓCIO O.S.');
          perform core.crm_evento_empresa(a.empresa_id, 'teste-d2', 'Teste grátis próximo do encerramento (2 dias).');
        end if;
      end if;
    elsif a.status in ('ativa','vencida') and a.proximo_vencimento is not null then
      if now() > a.proximo_vencimento and (v_av->>'vencido') is distinct from a.proximo_vencimento::date::text then
        update public.assinaturas set avisos = v_av || jsonb_build_object('vencido', a.proximo_vencimento::date::text) where id = a.id;
        perform core.notificar_empresa(a.empresa_id, 'Pagamento vencido', 'Regularize sua assinatura em até ' || coalesce(v_tol,3) || ' dias para evitar o modo somente leitura.');
      elsif now() <= a.proximo_vencimento and a.proximo_vencimento - now() <= interval '3 days' and (v_av->>'prox') is distinct from a.proximo_vencimento::date::text then
        update public.assinaturas set avisos = v_av || jsonb_build_object('prox', a.proximo_vencimento::date::text) where id = a.id;
        perform core.notificar_empresa(a.empresa_id, 'Sua assinatura vence em breve', 'O próximo vencimento é em ' || to_char(a.proximo_vencimento, 'DD/MM/YYYY') || '.');
      end if;
    end if;
  end loop;
end $$;

-- 10) Ativação por pagamento também encerra o teste em andamento (mesma conta, mesmos dados)
create or replace function public.ativar_assinatura_contratacao(p_id uuid, p_vencimento timestamptz default null) returns boolean language plpgsql security definer set search_path to '' as $function$
declare c record; n int; v_ant text;
begin
  select * into c from public.contratacoes where id = p_id;
  if not found or c.status_pagamento <> 'confirmado' or c.empresa_id is null then return false; end if;
  select status into v_ant from public.assinaturas where empresa_id = c.empresa_id;
  update public.assinaturas set status = 'ativa', contratada_em = coalesce(contratada_em, coalesce(c.pago_em, now())),
      proximo_vencimento = coalesce(p_vencimento, proximo_vencimento, coalesce(c.pago_em, now()) + interval '1 month'),
      forma_pagamento = coalesce(forma_pagamento, c.forma), periodo_fim = null, cancelamento_solicitado_em = null, avisos = '{}'::jsonb, atualizada_em = now()
    where empresa_id = c.empresa_id and status in ('aguardando_pagamento','vencida','teste_expirado','em_teste');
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
end $function$;

-- 11) Administração: encerrar teste antecipadamente + configuração do Plano VIP por cliente
create or replace function public.admin_acao_acesso(p_empresa uuid, p_tipo text, p_motivo text, p_valido_ate timestamptz default null, p_dias integer default null) returns jsonb language plpgsql security definer set search_path to '' as $function$
declare a public.assinaturas; v_novo text; v_desc text;
begin
  perform core.exigir_admin('acesso.gerenciar');
  if p_tipo not in ('liberar','cortesia','bloquear','reativar','prorrogar','dias_extras','cancelar','encerrar_teste') then raise exception 'tipo inválido'; end if;
  if length(trim(coalesce(p_motivo,''))) < 3 then raise exception 'Informe o motivo (mínimo 3 caracteres).'; end if;
  select * into a from public.assinaturas where empresa_id = p_empresa; if not found then raise exception 'empresa sem assinatura'; end if;
  if p_valido_ate is not null and p_valido_ate <= now() and p_tipo in ('liberar','cortesia') then raise exception 'A data de validade deve ser futura.'; end if;
  perform set_config('app.admin_acao', 'on', true);
  if p_tipo = 'liberar' then update public.assinaturas set status = 'liberada_manual', acesso_ate = p_valido_ate, status_anterior = case when a.status in ('liberada_manual','cortesia') then a.status_anterior else a.status end, atualizada_em = now() where id = a.id; v_desc := 'Acesso liberado' || coalesce(' até ' || to_char(p_valido_ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'), ' sem prazo');
  elsif p_tipo = 'cortesia' then update public.assinaturas set status = 'cortesia', acesso_ate = p_valido_ate, status_anterior = case when a.status in ('liberada_manual','cortesia') then a.status_anterior else a.status end, atualizada_em = now() where id = a.id; v_desc := 'Cortesia concedida' || coalesce(' até ' || to_char(p_valido_ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'), ' sem prazo');
  elsif p_tipo = 'bloquear' then update public.assinaturas set status = 'suspensa', status_anterior = case when a.status = 'suspensa' then a.status_anterior else a.status end, atualizada_em = now() where id = a.id; v_desc := 'Acesso suspenso';
  elsif p_tipo = 'reativar' then
    if a.status in ('suspensa','liberada_manual','cortesia') then v_novo := coalesce(nullif(a.status_anterior, a.status), case when a.contratada_em is not null then 'ativa' else 'teste_expirado' end);
    elsif a.status = 'cancelada' and a.periodo_fim is not null and a.periodo_fim > now() then v_novo := case when a.contratada_em is not null then 'ativa' else 'em_teste' end;
    else raise exception 'Esta assinatura não pode ser reativada manualmente. Gere uma nova cobrança.'; end if;
    update public.assinaturas set status = v_novo, status_anterior = null, periodo_fim = null, cancelamento_solicitado_em = null, atualizada_em = now() where id = a.id; v_desc := 'Assinatura reativada (' || v_novo || ')';
  elsif p_tipo = 'prorrogar' then
    if coalesce(p_dias, 0) < 1 or p_dias > 365 then raise exception 'Informe de 1 a 365 dias.'; end if;
    update public.assinaturas set status = 'em_teste', trial_inicio = coalesce(trial_inicio, now()), trial_fim = greatest(coalesce(trial_fim, now()), now()) + make_interval(days => p_dias), avisos = '{}', atualizada_em = now() where id = a.id; v_desc := 'Teste prorrogado em ' || p_dias || ' dia(s)';
  elsif p_tipo = 'encerrar_teste' then
    if a.contratada_em is not null or a.status not in ('em_teste','aguardando_pagamento') or a.trial_inicio is null then raise exception 'Esta empresa não está em período de teste.'; end if;
    update public.assinaturas set status = 'teste_expirado', trial_fim = least(coalesce(trial_fim, now()), now()), avisos = coalesce(avisos, '{}'::jsonb) || '{"encerrado":true}', atualizada_em = now() where id = a.id;
    perform core.encerrar_cronometros(p_empresa, now());
    perform core.notificar_empresa(p_empresa, 'Seu período de teste grátis terminou', 'Seus dados continuam disponíveis para consulta. Escolha um plano para continuar criando e gerenciando seus atendimentos.');
    perform core.crm_evento_empresa(p_empresa, 'teste-encerrado', 'Teste grátis encerrado pela administração.');
    v_desc := 'Teste encerrado antecipadamente';
  elsif p_tipo = 'dias_extras' then
    if coalesce(p_dias, 0) < 1 or p_dias > 365 then raise exception 'Informe de 1 a 365 dias.'; end if;
    if a.status in ('ativa','vencida') then update public.assinaturas set proximo_vencimento = greatest(coalesce(proximo_vencimento, now()), now()) + make_interval(days => p_dias), atualizada_em = now() where id = a.id;
    elsif a.status in ('liberada_manual','cortesia') then update public.assinaturas set acesso_ate = greatest(coalesce(acesso_ate, now()), now()) + make_interval(days => p_dias), atualizada_em = now() where id = a.id;
    else raise exception 'Dias adicionais valem para assinaturas ativas ou liberações; para teste use Prorrogar.'; end if;
    v_desc := 'Concedidos ' || p_dias || ' dia(s) adicionais';
  elsif p_tipo = 'cancelar' then
    update public.assinaturas set status = 'cancelada', cancelamento_solicitado_em = now(), periodo_fim = case when a.status = 'ativa' and a.proximo_vencimento > now() then a.proximo_vencimento else now() end, atualizada_em = now() where id = a.id; v_desc := 'Assinatura cancelada pelo administrador';
  end if;
  insert into public.assinatura_liberacoes(empresa_id, tipo, motivo, valido_ate, dias, admin_id) values (p_empresa, p_tipo, trim(p_motivo), p_valido_ate, p_dias, auth.uid());
  perform core.admin_log(p_empresa, case p_tipo when 'liberar' then 'liberacao' when 'cortesia' then 'liberacao' when 'bloquear' then 'bloqueio' when 'reativar' then 'reativacao' when 'prorrogar' then 'prorrogacao' when 'dias_extras' then 'prorrogacao' when 'encerrar_teste' then 'bloqueio' else 'cancelamento' end, v_desc || ' — ' || trim(p_motivo), jsonb_build_object('tipo', p_tipo, 'valido_ate', p_valido_ate, 'dias', p_dias));
  if p_tipo in ('liberar','cortesia','reativar','prorrogar') then perform core.notificar_empresa(p_empresa, 'Acesso reativado', 'Seu acesso ao NO NEGÓCIO O.S. foi liberado.'); end if;
  return core.assinatura_estado(p_empresa);
end $function$;

create or replace function public.admin_vip_configurar(p_empresa uuid, p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare a public.assinaturas; v_plano uuid; v_valor numeric; v_us int; v_fo int; v_venc timestamptz; v_st text; v_usados int;
begin
  perform core.exigir_admin('planos.gerenciar');
  select * into a from public.assinaturas where empresa_id = p_empresa; if not found then raise exception 'empresa sem assinatura'; end if;
  v_valor := nullif(p->>'valor','')::numeric; v_us := nullif(p->>'usuarios','')::int; v_fo := nullif(p->>'fotos','')::int;
  v_venc := nullif(p->>'vencimento','')::timestamptz; v_st := nullif(p->>'status','');
  if v_valor is null or v_valor < 1 or v_valor > 100000 then raise exception 'Informe o valor da mensalidade.'; end if;
  if v_us is null or v_us < 1 or v_us > 1000 then raise exception 'Informe o limite de usuários (1 a 1000).'; end if;
  if v_fo is null or v_fo < 1 or v_fo > 200 then raise exception 'Informe o limite de fotos por O.S. (1 a 200).'; end if;
  if v_st is not null and v_st not in ('aguardando_pagamento','ativa','suspensa') then raise exception 'Status inválido.'; end if;
  select count(*) into v_usados from public.membros where empresa_id = p_empresa and ativo;
  if v_usados > v_us then raise exception 'A empresa tem % usuários ativos; o limite não pode ser menor.', v_usados; end if;
  select id into v_plano from public.planos where codigo = 'vip';
  perform set_config('app.admin_acao', 'on', true);
  update public.assinaturas set plano_id = v_plano, valor_contratado = v_valor, limite_usuarios = v_us, limite_fotos_os = v_fo,
    condicoes_comerciais = nullif(trim(coalesce(p->>'condicoes','')), ''), proximo_vencimento = coalesce(v_venc, proximo_vencimento),
    status = coalesce(v_st, status), contratada_em = case when v_st = 'ativa' then coalesce(contratada_em, now()) else contratada_em end,
    status_anterior = case when v_st is not null and v_st <> status then status else status_anterior end, atualizada_em = now()
   where id = a.id;
  perform core.admin_log(p_empresa, 'plano', 'Plano VIP configurado: R$ ' || v_valor || ', ' || v_us || ' usuário(s), ' || v_fo || ' foto(s) por O.S.', jsonb_build_object('valor', v_valor, 'usuarios', v_us, 'fotos', v_fo, 'status', v_st));
  perform core.crm_evento_empresa(p_empresa, 'vip-' || to_char(now(), 'YYYYMMDDHH24MISS'), 'Plano VIP configurado pela administração.');
  return core.assinatura_estado(p_empresa);
end $$;

create or replace function public.admin_teste_plano(p_plano text) returns void language plpgsql security definer set search_path to '' as $$
begin
  perform core.exigir_admin('planos.gerenciar');
  if p_plano not in ('pro','master') then raise exception 'Plano inválido.'; end if;
  update public.configuracao_plataforma set teste_plano = p_plano;
  perform core.admin_log(null, 'plano', 'Plano usado no teste grátis alterado para ' || p_plano, '{}'::jsonb);
end $$;

grant execute on function public.admin_vip_configurar(uuid, jsonb), public.admin_teste_plano(text), public.criar_empresa(jsonb), public.admin_acao_acesso(uuid, text, text, timestamptz, integer) to authenticated;
revoke execute on function public.admin_vip_configurar(uuid, jsonb), public.admin_teste_plano(text) from anon, public;
