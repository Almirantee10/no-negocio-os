-- Preço normal para todos; preço promocional do 1º mês SÓ com cupom do tipo 'primeiro_mes' (lançado no grupo de WhatsApp).
alter table public.planos add column if not exists preco_promo numeric(10,2);
update public.planos set preco_mensal = 99.99, preco_promo = 49.99 where codigo = 'pro';
update public.planos set preco_mensal = 189.99, preco_promo = 79.89 where codigo = 'master';
update public.planos set recursos = coalesce((select jsonb_agg(r) from jsonb_array_elements(recursos) r where r #>> '{}' not ilike '%teste grátis%'), '[]'::jsonb) where codigo in ('pro','master') and jsonb_typeof(recursos) = 'array';

alter table public.cupons add column if not exists tipo text not null default 'percentual';
alter table public.cupons drop constraint if exists cupons_tipo_check;
alter table public.cupons add constraint cupons_tipo_check check (tipo in ('percentual','primeiro_mes'));
alter table public.cupons drop constraint if exists cupons_desconto_pct_check;
alter table public.cupons add constraint cupons_desconto_pct_check check ((tipo = 'primeiro_mes' and desconto_pct = 0) or (tipo = 'percentual' and desconto_pct > 0 and desconto_pct <= 100));

alter table public.assinaturas add column if not exists promo_primeiro_mes boolean not null default false;
alter table public.assinaturas add column if not exists promo_encerrada boolean not null default false;

create or replace function public.admin_cupom_promo_criar(p_codigo text, p_valido_ate timestamptz, p_max_usos integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform core.exigir_admin('planos.gerenciar');
  if p_codigo !~ '^[A-Za-z0-9_-]{3,30}$' then raise exception 'Código inválido (3 a 30 letras, números, - ou _).'; end if;
  insert into public.cupons(codigo, desconto_pct, valido_ate, max_usos, tipo) values (upper(p_codigo), 0, p_valido_ate, p_max_usos, 'primeiro_mes');
  perform core.admin_log(null, 'cupom', 'Cupom de 1º mês promocional ' || upper(p_codigo) || ' criado');
end $$;
revoke all on function public.admin_cupom_promo_criar(text, timestamptz, integer) from public, anon;
grant execute on function public.admin_cupom_promo_criar(text, timestamptz, integer) to authenticated;

drop function if exists public.planos_publicos();
create function public.planos_publicos() returns table(codigo text, nome text, preco_mensal numeric, max_usuarios integer, max_fotos_os integer, recursos jsonb, preco_promo numeric)
language sql stable security definer set search_path = '' as $$
  select codigo, nome, preco_mensal, max_usuarios, max_fotos_os, recursos, preco_promo from public.planos where ativo order by preco_mensal;
$$;
grant execute on function public.planos_publicos() to anon, authenticated;

create or replace function public.admin_planos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return jsonb_build_object('plano', (select to_jsonb(p) from public.planos p where codigo = 'pro'),
    'trial_dias', (select trial_dias from public.configuracao_plataforma), 'tolerancia_dias', (select tolerancia_dias from public.configuracao_plataforma),
    'cupons', coalesce((select jsonb_agg(to_jsonb(c) order by c.criado_em desc) from public.cupons c), '[]'),
    'contratos_com_valor_diferente', (select count(*) from public.assinaturas a join public.planos p on p.id = a.plano_id where a.valor_contratado is not null and a.valor_contratado <> round(p.preco_mensal * (1 - a.desconto_pct / 100), 2)));
end $$;

-- Estado da assinatura: acrescenta o preço promocional do plano e a situação do cupom de 1º mês.
create or replace function core.assinatura_estado(p_empresa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.assinaturas; cfg public.configuracao_plataforma; pl public.planos;
  v_status text; v_acesso text := 'leitura'; v_tol int; v_dias int; v_fim timestamptz;
begin
  select * into a from public.assinaturas where empresa_id = p_empresa;
  if not found then return jsonb_build_object('status','sem_assinatura','acesso','total'); end if;
  select * into cfg from public.configuracao_plataforma limit 1;
  select * into pl from public.planos where id = a.plano_id;
  v_tol := coalesce(cfg.tolerancia_dias, 3); v_status := a.status;
  if a.status = 'em_teste' then
    v_fim := a.trial_fim;
    if now() < a.trial_fim then v_acesso := 'total'; else v_status := 'teste_expirado'; end if;
  elsif a.status = 'aguardando_pagamento' then
    v_fim := a.trial_fim;
    if a.trial_fim is not null and now() < a.trial_fim then v_acesso := 'total'; end if;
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
  return jsonb_build_object('status', v_status, 'status_gravado', a.status, 'acesso', v_acesso,
    'trial_inicio', a.trial_inicio, 'trial_fim', a.trial_fim, 'dias_restantes', v_dias, 'fim', v_fim,
    'proximo_vencimento', a.proximo_vencimento, 'acesso_ate', a.acesso_ate, 'periodo_fim', a.periodo_fim,
    'contratada_em', a.contratada_em, 'forma_pagamento', a.forma_pagamento, 'tolerancia_dias', v_tol,
    'desconto_pct', a.desconto_pct, 'cancelamento_solicitado_em', a.cancelamento_solicitado_em,
    'promo_primeiro_mes', a.promo_primeiro_mes, 'promo_encerrada', a.promo_encerrada, 'cupom', a.cupom,
    'plano', jsonb_build_object('codigo', pl.codigo, 'nome', pl.nome, 'preco_mensal', pl.preco_mensal, 'preco_promo', pl.preco_promo, 'max_usuarios', pl.max_usuarios, 'max_fotos_os', pl.max_fotos_os),
    'preco_final', coalesce(a.valor_contratado, round(pl.preco_mensal * (1 - a.desconto_pct / 100), 2)), 'agora', now());
end $$;
