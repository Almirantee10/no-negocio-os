-- Condições de pagamento da O.S. (definidas antes da assinatura e editáveis depois da finalização) + histórico de alterações.
alter table public.ordens_servico
  add column if not exists condicao_pagamento text check (condicao_pagamento in ('a_vista','a_prazo','parcelado','a_definir')),
  add column if not exists venc_pagamento date,
  add column if not exists parcelas_pagamento int check (parcelas_pagamento between 1 and 24),
  add column if not exists obs_pagamento text;

create table if not exists public.os_pagamento_hist (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  user_id uuid,
  em timestamptz not null default now(),
  anterior jsonb not null,
  novo jsonb not null,
  saldo_renegociado numeric
);
create index if not exists os_pag_hist_os_idx on public.os_pagamento_hist(os_id, em desc);
alter table public.os_pagamento_hist enable row level security;
drop policy if exists os_pag_hist_sel on public.os_pagamento_hist;
create policy os_pag_hist_sel on public.os_pagamento_hist for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
revoke all on public.os_pagamento_hist from anon;
grant select on public.os_pagamento_hist to authenticated;

-- Altera as condições. Não reabre a O.S., não muda status nem valor total e não apaga recebimentos:
-- só as parcelas ainda sem nenhum recebimento são refeitas (saldo pendente). Parcelas pagas ou parciais ficam como estão.
create or replace function public.os_definir_pagamento(p_os uuid, p_forma text, p_condicao text, p_venc date, p_parcelas int, p_obs text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.ordens_servico; conta uuid; t numeric; pagos numeric; kept numeric; restante numeric; vals numeric[]; base int; i int; n int; refeito boolean := false;
        ant jsonb; nov jsonb;
begin
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not core.os_visivel(o.empresa_id, o.tecnico_id, o.auxiliar_id, o.criado_por) then raise exception 'sem acesso à O.S.' using errcode = '42501'; end if;
  if o.status = 'cancelada' then raise exception 'O.S. cancelada não pode ter condições de pagamento alteradas.'; end if;
  if o.status = 'concluida' then
    if not core.tem_permissao(o.empresa_id, 'financeiro.editar') then raise exception 'sem permissão para alterar condições de pagamento' using errcode = '42501'; end if;
  elsif not core.tem_permissao(o.empresa_id, 'os.editar') then raise exception 'sem acesso à O.S.' using errcode = '42501'; end if;
  if p_forma not in ('pix','dinheiro','credito','debito','boleto','transferencia','outros','a_definir') then raise exception 'forma de pagamento inválida'; end if;
  if p_condicao not in ('a_vista','a_prazo','parcelado','a_definir') then raise exception 'condição de pagamento inválida'; end if;
  n := case p_condicao when 'parcelado' then coalesce(p_parcelas, 0) else 1 end;
  if p_condicao = 'parcelado' and (n < 2 or n > 24) then raise exception 'Parcelado: informe de 2 a 24 parcelas.'; end if;
  if p_condicao in ('a_prazo','parcelado') and p_venc is null then raise exception 'Informe a data de vencimento.'; end if;
  ant := jsonb_build_object('forma', o.forma_pagamento, 'condicao', o.condicao_pagamento, 'vencimento', o.venc_pagamento, 'parcelas', o.parcelas_pagamento, 'obs', o.obs_pagamento);
  nov := jsonb_build_object('forma', p_forma, 'condicao', p_condicao, 'vencimento', p_venc, 'parcelas', n, 'obs', nullif(trim(coalesce(p_obs, '')), ''));
  update public.ordens_servico set forma_pagamento = p_forma, condicao_pagamento = p_condicao, venc_pagamento = p_venc, parcelas_pagamento = n, obs_pagamento = nullif(trim(coalesce(p_obs, '')), '') where id = p_os;
  if o.status = 'concluida' and p_venc is not null then
    select id into conta from public.contas_receber where os_id = p_os for update;
    if conta is not null then
      select total into t from public.os_totais where os_id = p_os;
      select coalesce(sum(pago), 0), coalesce(sum(valor) filter (where pago > 0), 0) into pagos, kept from public.parcelas where conta_id = conta and status <> 'cancelada';
      restante := t - kept;
      if restante > 0 and exists (select 1 from public.parcelas where conta_id = conta and pago = 0 and status <> 'cancelada') then
        delete from public.parcelas where conta_id = conta and pago = 0 and status <> 'cancelada';
        select coalesce(max(numero), 0) into base from public.parcelas where conta_id = conta;
        vals := core.dividir(restante, n);
        for i in 1..n loop
          insert into public.parcelas(empresa_id, conta_id, numero, valor, vencimento) values (o.empresa_id, conta, base + i, vals[i], (p_venc + ((i - 1) * interval '1 month'))::date);
        end loop;
        refeito := true;
      end if;
    end if;
  end if;
  if ant is distinct from nov and o.status = 'concluida' then
    insert into public.os_pagamento_hist(empresa_id, os_id, user_id, anterior, novo, saldo_renegociado) values (o.empresa_id, p_os, auth.uid(), ant, nov, case when refeito then restante end);
  end if;
  return jsonb_build_object('parcelas_refeitas', refeito);
end $$;
revoke execute on function public.os_definir_pagamento(uuid, text, text, date, int, text) from public, anon;
grant execute on function public.os_definir_pagamento(uuid, text, text, date, int, text) to authenticated;
