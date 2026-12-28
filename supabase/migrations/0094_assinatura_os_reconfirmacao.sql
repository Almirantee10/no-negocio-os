-- 0094 — Assinatura da O.S. amarrada ao que foi apresentado (itens, valores e condições de pagamento).
-- Se algo mudar depois da assinatura, a verificação acusa "desatualizada" e o app pede nova confirmação; a assinatura anterior fica no histórico.
alter table public.ordens_servico add column if not exists assinatura_cliente_resumo text;

create table if not exists public.os_assinaturas_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  path text, nome text, doc text, assinado_em timestamptz, resumo text,
  substituida_em timestamptz not null default now()
);
create index if not exists os_assin_hist_os_idx on public.os_assinaturas_historico (os_id);
alter table public.os_assinaturas_historico enable row level security;
drop policy if exists os_assin_hist_sel on public.os_assinaturas_historico;
create policy os_assin_hist_sel on public.os_assinaturas_historico for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
revoke all on public.os_assinaturas_historico from anon, authenticated; grant select on public.os_assinaturas_historico to authenticated;

-- Impressão digital do que o responsável viu: itens, desconto/acréscimo/valor negociado e condições de pagamento.
create or replace function core.os_resumo_hash(p_os uuid, p_desc numeric, p_acr numeric, p_neg numeric, p_forma text, p_cond text, p_venc date, p_parc int, p_obs text) returns text language sql stable security invoker set search_path = '' as $$
  select md5(jsonb_build_object(
    'itens', coalesce((select jsonb_agg(jsonb_build_array(i.tipo, i.descricao, i.qtd, i.valor_unit) order by i.tipo, i.descricao, i.qtd, i.valor_unit) from public.os_itens i where i.os_id = p_os), '[]'::jsonb),
    'desc', coalesce(p_desc, 0), 'acr', coalesce(p_acr, 0), 'neg', p_neg, 'forma', p_forma, 'cond', p_cond, 'venc', p_venc, 'parc', p_parc, 'obs', coalesce(p_obs, ''))::text);
$$;
revoke all on function core.os_resumo_hash(uuid, numeric, numeric, numeric, text, text, date, int, text) from public, anon;
grant execute on function core.os_resumo_hash(uuid, numeric, numeric, numeric, text, text, date, int, text) to authenticated;

create or replace function core.os_assinatura_resumo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assinatura_cliente_path is not null and new.assinatura_cliente_path is distinct from old.assinatura_cliente_path then
    if old.assinatura_cliente_path is not null then
      insert into public.os_assinaturas_historico(empresa_id, os_id, path, nome, doc, assinado_em, resumo) values (old.empresa_id, old.id, old.assinatura_cliente_path, old.assinatura_cliente_nome, old.assinatura_cliente_doc, old.assinatura_cliente_em, old.assinatura_cliente_resumo);
    end if;
    new.assinatura_cliente_resumo := core.os_resumo_hash(new.id, new.desconto, new.acrescimo, new.valor_negociado, new.forma_pagamento, new.condicao_pagamento, new.venc_pagamento, new.parcelas_pagamento, new.obs_pagamento);
  elsif new.assinatura_cliente_path is null then
    new.assinatura_cliente_resumo := null;
  end if;
  return new;
end $$;
drop trigger if exists t_os_assinatura_resumo on public.ordens_servico;
create trigger t_os_assinatura_resumo before update on public.ordens_servico for each row execute function core.os_assinatura_resumo();

-- true = assinatura vale para o que está na O.S. agora (ou não há impressão digital: assinaturas antigas continuam válidas).
create or replace function public.os_assinatura_atual(p_os uuid) returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare o public.ordens_servico;
begin
  select * into o from public.ordens_servico where id = p_os;
  if not found or o.assinatura_cliente_path is null or o.assinatura_cliente_resumo is null then return true; end if;
  return o.assinatura_cliente_resumo = core.os_resumo_hash(o.id, o.desconto, o.acrescimo, o.valor_negociado, o.forma_pagamento, o.condicao_pagamento, o.venc_pagamento, o.parcelas_pagamento, o.obs_pagamento);
end $$;
revoke all on function public.os_assinatura_atual(uuid) from public, anon;
grant execute on function public.os_assinatura_atual(uuid) to authenticated;
