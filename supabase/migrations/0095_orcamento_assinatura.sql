-- 0095 — Aprovação e assinatura do orçamento: canal de aprovação separado da forma de assinatura (eletrônica por link, presencial, manual anexada),
-- link vinculado à versão, registro/histórico de assinaturas, anexos do orçamento assinado e verificação de integridade.

alter table public.portal_tokens add column if not exists versao int;

alter table public.orcamentos
  add column if not exists aprovacao_canal text check (aprovacao_canal in ('presencial','whatsapp','telefone')),
  add column if not exists assinatura_forma text check (assinatura_forma in ('eletronica','presencial','manual')),
  add column if not exists assinatura_em timestamptz,
  add column if not exists assinatura_nome text,
  add column if not exists assinatura_doc text,
  add column if not exists assinatura_path text,
  add column if not exists assinatura_versao int,
  add column if not exists assinatura_hash text,
  add column if not exists assinatura_consentimento text,
  add column if not exists assinatura_ref text,
  add column if not exists assinatura_ip_hash text;

-- Histórico (trilha de auditoria) das assinaturas e links de cada orçamento.
create table if not exists public.orcamento_assinaturas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  orcamento_id uuid not null references public.orcamentos(id) on delete cascade,
  versao int not null,
  evento text not null check (evento in ('link_gerado','link_cancelado','assinado','recusado','anexo','invalidada')),
  forma text, nome text, doc text, path text, hash text, consentimento text, ref text, ip_hash text, detalhe text,
  criado_por uuid, criado_em timestamptz not null default now()
);
create index if not exists orc_assin_idx on public.orcamento_assinaturas (orcamento_id, criado_em);
alter table public.orcamento_assinaturas enable row level security;
drop policy if exists orc_assin_sel on public.orcamento_assinaturas;
create policy orc_assin_sel on public.orcamento_assinaturas for select to authenticated using (exists (select 1 from public.orcamentos o where o.id = orcamento_id));
revoke all on public.orcamento_assinaturas from anon, authenticated; grant select on public.orcamento_assinaturas to authenticated;

-- Comprovantes documentais (orçamento assinado em papel): não são fotos do serviço e têm limite próprio (5 por versão, 10 MB cada).
create table if not exists public.orcamento_anexos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  orcamento_id uuid not null references public.orcamentos(id) on delete cascade,
  versao int not null,
  path text not null, mime text not null, nome_original text, tamanho int not null check (tamanho > 0 and tamanho <= 10485760),
  enviado_por uuid, criado_em timestamptz not null default now()
);
create index if not exists orc_anexos_idx on public.orcamento_anexos (orcamento_id, versao);
alter table public.orcamento_anexos enable row level security;
drop policy if exists orc_anexos_sel on public.orcamento_anexos;
create policy orc_anexos_sel on public.orcamento_anexos for select to authenticated using (exists (select 1 from public.orcamentos o where o.id = orcamento_id));
revoke all on public.orcamento_anexos from anon, authenticated; grant select on public.orcamento_anexos to authenticated;

-- Impressão digital do conteúdo apresentado (versão, itens, valores e condições).
create or replace function core.orc_hash(p_orc uuid) returns text language sql stable security definer set search_path = '' as $$
  select encode(extensions.digest(jsonb_build_object('versao', o.versao, 'cliente', o.cliente_id, 'equip', o.equipamento_id, 'desc', coalesce(o.descricao,''), 'validade', o.validade, 'prazo', coalesce(o.prazo_execucao,''),
    'cond', coalesce(o.condicoes_pagamento,''), 'garantia', coalesce(o.garantia,''), 'obs', coalesce(o.obs,''), 'desconto', o.desconto,
    'itens', coalesce((select jsonb_agg(jsonb_build_array(i.tipo, i.descricao, i.qtd, i.valor_unit) order by i.tipo, i.descricao, i.qtd, i.valor_unit) from public.orcamento_itens i where i.orcamento_id = o.id), '[]'::jsonb))::text, 'sha256'), 'hex')
  from public.orcamentos o where o.id = p_orc
$$;
revoke all on function core.orc_hash(uuid) from public, anon, authenticated;

-- Link do orçamento: renova (revoga os anteriores), registra a versão e a trilha.
create or replace function public.criar_token_portal(p_escopo text, p_alvo uuid, p_dias int default 30) returns text language plpgsql security definer set search_path = '' as $$
declare v_emp uuid; v_tok text; v_ver int;
begin
  if p_escopo = 'orcamento' then select empresa_id, versao into v_emp, v_ver from public.orcamentos where id = p_alvo;
  elsif p_escopo in ('os','os_assinar','retirada_assinar') then select empresa_id into v_emp from public.ordens_servico where id = p_alvo;
  else raise exception 'escopo inválido'; end if;
  if v_emp is null or not core.tem_permissao(v_emp, 'os.criar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_dias < 1 or p_dias > 365 then raise exception 'validade inválida'; end if;
  if p_escopo in ('os_assinar','retirada_assinar','orcamento') then update public.portal_tokens set revogado_em = now() where escopo = p_escopo and alvo_id = p_alvo and revogado_em is null; end if;
  v_tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.portal_tokens(empresa_id, escopo, alvo_id, token_hash, expira_em, criado_por, versao)
  values (v_emp, p_escopo, p_alvo, encode(extensions.digest(v_tok, 'sha256'), 'hex'), now() + make_interval(days => p_dias), auth.uid(), v_ver);
  if p_escopo = 'orcamento' then insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, detalhe, criado_por) values (v_emp, p_alvo, v_ver, 'link_gerado', 'Link válido por ' || p_dias || ' dias', auth.uid()); end if;
  return v_tok;
end $$;

-- Token do orçamento só vale para a versão em que foi gerado (null = links antigos).
create or replace function core.portal_orc_alvo(p_token text) returns uuid language sql stable security definer set search_path = '' as $$
  select t.alvo_id from public.portal_tokens t join public.orcamentos o on o.id = t.alvo_id
  where t.token_hash = encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex') and t.escopo = 'orcamento' and t.revogado_em is null and t.expira_em > now() and (t.versao is null or t.versao = o.versao)
$$;

create or replace function public.orcamento_link_cancelar(p_orc uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orcamentos; n int;
begin
  select * into o from public.orcamentos where id = p_orc;
  if not found or not core.tem_permissao(o.empresa_id, 'os.criar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  update public.portal_tokens set revogado_em = now() where escopo = 'orcamento' and alvo_id = p_orc and revogado_em is null; get diagnostics n = row_count;
  if n > 0 then insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, criado_por) values (o.empresa_id, p_orc, o.versao, 'link_cancelado', auth.uid()); end if;
end $$;
revoke all on function public.orcamento_link_cancelar(uuid) from public, anon; grant execute on function public.orcamento_link_cancelar(uuid) to authenticated;

create or replace function public.orcamento_definir_canal(p_orc uuid, p_canal text) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orcamentos;
begin
  select * into o from public.orcamentos where id = p_orc;
  if not found or not core.tem_permissao(o.empresa_id, 'os.criar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_canal not in ('presencial','whatsapp','telefone') then raise exception 'canal inválido'; end if;
  if o.status in ('rascunho','enviado','visualizado') then update public.orcamentos set aprovacao_canal = p_canal where id = p_orc; end if;
end $$;
revoke all on function public.orcamento_definir_canal(uuid, text) from public, anon; grant execute on function public.orcamento_definir_canal(uuid, text) to authenticated;

-- JSON da página pública (sem dados internos).
create or replace function core.portal_orc_json(p_orc uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orcamento', to_jsonb(o) - 'criado_por' - 'empresa_id' - 'assinatura_path' - 'assinatura_ip_hash' - 'assinatura_hash' - 'aprovacao_assinatura_path' - 'aprovacao_registrada_por' - 'documento_empresa' || jsonb_build_object('total', t.total, 'subtotal', t.subtotal),
    'itens', coalesce((select jsonb_agg(jsonb_build_object('tipo', i.tipo, 'descricao', i.descricao, 'qtd', i.qtd, 'valor_unit', i.valor_unit)) from public.orcamento_itens i where i.orcamento_id = o.id), '[]'::jsonb),
    'empresa', (select jsonb_build_object('nome', e.nome, 'whatsapp', e.whatsapp, 'telefone', e.telefone, 'logo_path', e.logo_path, 'chave_pix', e.chave_pix) from public.empresas e where e.id = o.empresa_id),
    'cliente', (select jsonb_build_object('nome', c.nome) from public.clientes c where c.id = o.cliente_id),
    'equipamento', (select jsonb_build_object('nome', q.nome, 'marca', q.marca, 'modelo', q.modelo) from public.equipamentos q where q.id = o.equipamento_id),
    'pode_assinar', (o.status in ('enviado','visualizado') and (o.validade is null or o.validade >= current_date) and core.assinatura_estado(o.empresa_id)->>'acesso' = 'total'))
  from public.orcamentos o join public.orcamentos_totais t on t.orcamento_id = o.id where o.id = p_orc
$$;

create or replace function public.portal_orcamento(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := core.portal_orc_alvo(p_token);
begin
  if v is null then return null; end if;
  update public.orcamentos set status = 'visualizado', visualizado_em = now() where id = v and status = 'enviado';
  return core.portal_orc_json(v);
end $$;

-- Recusa pelo link (a aprovação passa a exigir assinatura: portal_orcamento_assinar).
create or replace function public.portal_decidir_orcamento(p_token text, p_aprovar boolean, p_nome text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := core.portal_orc_alvo(p_token); o public.orcamentos;
begin
  if v is null or p_aprovar then return null; end if;
  select * into o from public.orcamentos where id = v for update;
  if core.assinatura_estado(o.empresa_id)->>'acesso' = 'leitura' then return null; end if;
  if o.status not in ('enviado','visualizado') or (o.validade is not null and o.validade < current_date) then return null; end if;
  update public.orcamentos set status = 'recusado', aprovado_em = now(), aprovado_versao = o.versao, decidido_por_nome = nullif(btrim(coalesce(p_nome,'')),''), aprovacao_forma = null where id = v;
  insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, nome, detalhe) values (o.empresa_id, v, o.versao, 'recusado', nullif(btrim(coalesce(p_nome,'')),''), 'Recusado pelo link');
  return core.portal_orc_json(v);
end $$;

create or replace function public.portal_orcamento_assinar_alvo(p_token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := core.portal_orc_alvo(p_token); o public.orcamentos;
begin
  if v is null then return null; end if;
  select * into o from public.orcamentos where id = v;
  if o.status not in ('enviado','visualizado') or (o.validade is not null and o.validade < current_date) or core.assinatura_estado(o.empresa_id)->>'acesso' <> 'total' then return null; end if;
  return jsonb_build_object('orc_id', v, 'empresa_id', o.empresa_id);
end $$;

create or replace function core.orc_notificar_aprovacao(o public.orcamentos, p_quem text) returns void language plpgsql security definer set search_path = '' as $$
declare v_tec uuid; r uuid;
begin
  if o.os_id is not null then select tecnico_id into v_tec from public.ordens_servico where id = o.os_id; end if;
  for r in select distinct u from unnest(array[o.criado_por, v_tec]) u where u is not null loop
    insert into public.notificacoes(empresa_id, user_id, titulo, corpo, os_id) values (o.empresa_id, r, 'Orçamento nº ' || o.numero || ' aprovado e assinado pelo cliente.', p_quem, o.os_id);
  end loop;
  if o.os_id is not null then begin insert into public.os_historico(empresa_id, os_id, nota) values (o.empresa_id, o.os_id, 'Orçamento nº ' || o.numero || ' aprovado e assinado (' || p_quem || ').'); exception when others then null; end; end if;
end $$;
revoke all on function core.orc_notificar_aprovacao(public.orcamentos, text) from public, anon, authenticated;

create or replace function public.portal_orcamento_assinar(p_token text, p_nome text, p_doc text, p_path text, p_consent boolean, p_ip_hash text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := core.portal_orc_alvo(p_token); o public.orcamentos; n text := nullif(btrim(coalesce(p_nome,'')),''); d text := nullif(regexp_replace(coalesce(p_doc,''), '\D', '', 'g'), ''); h text; ref text;
begin
  if v is null then return null; end if;
  select * into o from public.orcamentos where id = v for update;
  if o.status not in ('enviado','visualizado') or (o.validade is not null and o.validade < current_date) or core.assinatura_estado(o.empresa_id)->>'acesso' <> 'total' then return null; end if;
  if n is null or length(n) < 3 then raise exception 'Informe o nome completo.' using errcode = 'LOS80'; end if;
  if d is not null and length(d) <> 11 then raise exception 'CPF inválido.' using errcode = 'LOS81'; end if;
  if not coalesce(p_consent, false) then raise exception 'Confirme a aprovação para continuar.' using errcode = 'LOS82'; end if;
  if p_path is null or p_path not like o.empresa_id::text || '/orcamentos/' || v::text || '/%' then raise exception 'caminho inválido'; end if;
  h := core.orc_hash(v); ref := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
  update public.orcamentos set status = 'aprovado', aprovado_em = now(), aprovado_versao = o.versao, decidido_por_nome = n, aprovacao_forma = 'portal',
    aprovado_valor = greatest((select coalesce(sum(qtd * valor_unit), 0) from public.orcamento_itens where orcamento_id = v) - coalesce(o.desconto, 0), 0),
    assinatura_forma = 'eletronica', assinatura_em = now(), assinatura_nome = n, assinatura_doc = d, assinatura_path = p_path, assinatura_versao = o.versao, assinatura_hash = h,
    assinatura_consentimento = 'Declaro que li e aprovo os serviços, valores e condições apresentados neste orçamento.', assinatura_ref = ref, assinatura_ip_hash = p_ip_hash
  where id = v;
  insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, forma, nome, doc, path, hash, consentimento, ref, ip_hash)
  values (o.empresa_id, v, o.versao, 'assinado', 'eletronica', n, d, p_path, h, 'Declaro que li e aprovo os serviços, valores e condições apresentados neste orçamento.', ref, p_ip_hash);
  select * into o from public.orcamentos where id = v;
  perform core.orc_notificar_aprovacao(o, n || ', pelo link');
  return core.portal_orc_json(v);
end $$;

-- Aprovação registrada no app (presencial com assinatura na tela; WhatsApp/telefone sem assinatura, como antes).
drop function if exists public.orcamento_aprovar(uuid, text, text, text, text);
create or replace function public.orcamento_aprovar(p_orc uuid, p_forma text, p_nome text, p_assinatura_path text default null, p_obs text default null, p_doc text default null) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orcamentos; v numeric; n text := nullif(btrim(coalesce(p_nome,'')),''); d text := nullif(regexp_replace(coalesce(p_doc,''), '\D', '', 'g'), ''); h text; ref text;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found or not core.tem_permissao(o.empresa_id, 'orcamento.aprovar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_forma not in ('presencial','whatsapp','telefone') then raise exception 'Forma de aprovação inválida.' using errcode = 'LOS71'; end if;
  if o.status not in ('rascunho','enviado','visualizado') then raise exception 'Este orçamento não está aguardando aprovação.' using errcode = 'LOS72'; end if;
  if p_assinatura_path is not null and p_assinatura_path not like o.empresa_id::text || '/%' then raise exception 'caminho de assinatura inválido' using errcode = '42501'; end if;
  if d is not null and length(d) <> 11 then raise exception 'CPF inválido.' using errcode = 'LOS81'; end if;
  select coalesce(sum(qtd * valor_unit), 0) - coalesce(o.desconto, 0) into v from public.orcamento_itens where orcamento_id = p_orc;
  update public.orcamentos set status = 'aprovado', aprovado_em = now(), aprovado_versao = o.versao, aprovado_valor = greatest(v, 0), decidido_por_nome = n,
    aprovacao_forma = p_forma, aprovacao_canal = p_forma, aprovacao_obs = nullif(btrim(coalesce(p_obs,'')),''), aprovacao_assinatura_path = p_assinatura_path, aprovacao_registrada_por = auth.uid()
  where id = p_orc;
  if p_assinatura_path is not null then
    h := core.orc_hash(p_orc); ref := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
    update public.orcamentos set assinatura_forma = 'presencial', assinatura_em = now(), assinatura_nome = n, assinatura_doc = d, assinatura_path = p_assinatura_path, assinatura_versao = o.versao, assinatura_hash = h,
      assinatura_consentimento = 'Assinatura presencial no dispositivo, com aprovação dos serviços e valores apresentados.', assinatura_ref = ref where id = p_orc;
    insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, forma, nome, doc, path, hash, ref, criado_por) values (o.empresa_id, p_orc, o.versao, 'assinado', 'presencial', n, d, p_assinatura_path, h, ref, auth.uid());
  end if;
end $$;
revoke all on function public.orcamento_aprovar(uuid, text, text, text, text, text) from public, anon; grant execute on function public.orcamento_aprovar(uuid, text, text, text, text, text) to authenticated;

-- Comprovante do orçamento assinado em papel.
create or replace function public.orcamento_anexo_registrar(p_orc uuid, p_path text, p_mime text, p_nome text, p_tamanho int) returns uuid language plpgsql security definer set search_path = '' as $$
declare o public.orcamentos; v_id uuid;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found or not core.tem_permissao(o.empresa_id, 'orcamento.criar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_path is null or p_path not like o.empresa_id::text || '/orcamentos/' || p_orc::text || '/%' then raise exception 'caminho inválido' using errcode = '42501'; end if;
  if p_mime not in ('application/pdf','image/jpeg','image/png','image/webp') then raise exception 'Envie uma foto (JPG, PNG, WEBP) ou um arquivo PDF.' using errcode = 'LOS83'; end if;
  if p_tamanho is null or p_tamanho <= 0 or p_tamanho > 10485760 then raise exception 'O arquivo deve ter até 10 MB.' using errcode = 'LOS84'; end if;
  if (select count(*) from public.orcamento_anexos where orcamento_id = p_orc and versao = o.versao) >= 5 then raise exception 'Limite de 5 documentos por versão do orçamento.' using errcode = 'LOS85'; end if;
  insert into public.orcamento_anexos(empresa_id, orcamento_id, versao, path, mime, nome_original, tamanho, enviado_por) values (o.empresa_id, p_orc, o.versao, p_path, p_mime, left(p_nome, 160), p_tamanho, auth.uid()) returning id into v_id;
  insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, forma, path, criado_por, detalhe) values (o.empresa_id, p_orc, o.versao, 'anexo', 'manual', p_path, auth.uid(), left(p_nome, 160));
  return v_id;
end $$;
revoke all on function public.orcamento_anexo_registrar(uuid, text, text, text, int) from public, anon; grant execute on function public.orcamento_anexo_registrar(uuid, text, text, text, int) to authenticated;

-- Confirma a aprovação manual (exige ao menos um comprovante da versão atual). Aprova se ainda estiver aguardando.
create or replace function public.orcamento_registrar_manual(p_orc uuid, p_nome text, p_doc text, p_obs text default null) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orcamentos; n text := nullif(btrim(coalesce(p_nome,'')),''); d text := nullif(regexp_replace(coalesce(p_doc,''), '\D', '', 'g'), ''); h text; ref text;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found or not core.tem_permissao(o.empresa_id, 'orcamento.aprovar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if not exists (select 1 from public.orcamento_anexos where orcamento_id = p_orc and versao = o.versao) then raise exception 'Anexe o orçamento assinado antes de confirmar.' using errcode = 'LOS86'; end if;
  if o.assinatura_forma is not null then raise exception 'Este orçamento já tem assinatura registrada.' using errcode = 'LOS87'; end if;
  if d is not null and length(d) <> 11 then raise exception 'CPF inválido.' using errcode = 'LOS81'; end if;
  if o.status in ('rascunho','enviado','visualizado') then
    perform public.orcamento_aprovar(p_orc, 'presencial', n, null, p_obs, d);
  elsif not (o.status = 'aprovado' and coalesce(o.aprovado_versao, o.versao) = o.versao) then
    raise exception 'Este orçamento não está aguardando aprovação.' using errcode = 'LOS72';
  end if;
  h := core.orc_hash(p_orc); ref := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
  update public.orcamentos set assinatura_forma = 'manual', assinatura_em = now(), assinatura_nome = n, assinatura_doc = d, assinatura_versao = o.versao, assinatura_hash = h, assinatura_ref = ref,
    assinatura_consentimento = 'Orçamento impresso, assinado manualmente e anexado como comprovante.' where id = p_orc;
  insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, forma, nome, doc, hash, ref, criado_por) values (o.empresa_id, p_orc, o.versao, 'assinado', 'manual', n, d, h, ref, auth.uid());
end $$;
revoke all on function public.orcamento_registrar_manual(uuid, text, text, text) from public, anon; grant execute on function public.orcamento_registrar_manual(uuid, text, text, text) to authenticated;

-- Situação da assinatura (separada da situação comercial) + integridade.
create or replace function public.orcamento_assinatura_situacao(p_orc uuid) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare o public.orcamentos; v_sit text; v_exp timestamptz; v_ativo boolean; v_algum boolean;
begin
  select * into o from public.orcamentos where id = p_orc;
  if not found then return null; end if;
  select max(expira_em) filter (where revogado_em is null and (versao is null or versao = o.versao)), bool_or(revogado_em is null), bool_or(revogado_em is null and expira_em > now() and (versao is null or versao = o.versao))
    into v_exp, v_algum, v_ativo from public.portal_tokens where escopo = 'orcamento' and alvo_id = p_orc;
  v_sit := case when o.assinatura_forma = 'eletronica' then 'eletronica' when o.assinatura_forma = 'presencial' then 'presencial' when o.assinatura_forma = 'manual' then 'manual'
    when coalesce(v_ativo, false) and o.status in ('enviado','visualizado') then 'aguardando' when coalesce(v_algum, false) and o.status in ('enviado','visualizado') then 'expirado' else 'nao_solicitada' end;
  return jsonb_build_object('situacao', v_sit, 'link_expira_em', case when v_ativo then v_exp end, 'forma', o.assinatura_forma, 'nome', o.assinatura_nome, 'em', o.assinatura_em, 'ref', o.assinatura_ref, 'versao_assinada', o.assinatura_versao,
    'integro', case when o.assinatura_forma is null then null else o.assinatura_hash = core.orc_hash(p_orc) end,
    'anexos', (select count(*) from public.orcamento_anexos where orcamento_id = p_orc and versao = o.versao), 'canal', o.aprovacao_canal);
end $$;
revoke all on function public.orcamento_assinatura_situacao(uuid) from public, anon; grant execute on function public.orcamento_assinatura_situacao(uuid) to authenticated;
grant execute on function core.orc_hash(uuid) to authenticated;

-- Reabrir um orçamento aprovado: guarda a assinatura no histórico, cria nova versão, invalida links pendentes e NÃO reaproveita a assinatura anterior.
create or replace function core.orc_reabre_assinatura() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'aprovado' and new.status = 'rascunho' then
    if old.assinatura_forma is not null then
      insert into public.orcamento_assinaturas(empresa_id, orcamento_id, versao, evento, forma, nome, doc, path, hash, consentimento, ref, ip_hash, detalhe, criado_por)
      values (old.empresa_id, old.id, coalesce(old.assinatura_versao, old.versao), 'invalidada', old.assinatura_forma, old.assinatura_nome, old.assinatura_doc, old.assinatura_path, old.assinatura_hash, old.assinatura_consentimento, old.assinatura_ref, old.assinatura_ip_hash, 'Orçamento reaberto para alteração: nova aprovação necessária', auth.uid());
    end if;
    new.assinatura_forma := null; new.assinatura_em := null; new.assinatura_nome := null; new.assinatura_doc := null; new.assinatura_path := null; new.assinatura_versao := null; new.assinatura_hash := null;
    new.assinatura_consentimento := null; new.assinatura_ref := null; new.assinatura_ip_hash := null; new.aprovacao_canal := null;
    if new.versao = old.versao then new.versao := old.versao + 1; end if;
    update public.portal_tokens set revogado_em = now() where escopo = 'orcamento' and alvo_id = old.id and revogado_em is null;
  end if;
  return new;
end $$;
drop trigger if exists t_orc_zz_reabre on public.orcamentos;
create trigger t_orc_zz_reabre before update on public.orcamentos for each row execute function core.orc_reabre_assinatura();
