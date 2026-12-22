-- Recebimento completo: desconto, juros/multa, conta bancária, comprovante, estorno com histórico, parcelar e alterar vencimento.
create table if not exists public.contas_bancarias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  saldo_inicial numeric not null default 0,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (empresa_id, nome)
);
alter table public.contas_bancarias enable row level security;
create policy cb_sel on public.contas_bancarias for select using (core.tem_permissao(empresa_id, 'financeiro.ver'));
create policy cb_ins on public.contas_bancarias for insert with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy cb_upd on public.contas_bancarias for update using (core.tem_permissao(empresa_id, 'financeiro.editar')) with check (core.tem_permissao(empresa_id, 'financeiro.editar'));

alter table public.pagamentos
  add column if not exists desconto numeric not null default 0,
  add column if not exists juros numeric not null default 0,
  add column if not exists obs text,
  add column if not exists conta_id uuid references public.contas_bancarias(id),
  add column if not exists estorno_de uuid references public.pagamentos(id),
  add column if not exists estorno_motivo text;
alter table public.pagamentos drop constraint if exists pagamentos_valor_check;
alter table public.pagamentos add constraint pagamentos_valor_check check (estorno_de is not null or valor > 0 or (valor = 0 and desconto > 0));
alter table public.pagamentos add constraint pagamentos_dj_check check (estorno_de is not null or (desconto >= 0 and juros >= 0));
create unique index if not exists pag_estorno_unico on public.pagamentos(estorno_de) where estorno_de is not null;

create or replace function core.pagamento_before() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.parcelas; ab numeric;
begin
  select * into p from public.parcelas where id = new.parcela_id and empresa_id = new.empresa_id for update;
  if not found or p.status = 'cancelada' then raise exception 'parcela inválida'; end if;
  ab := new.valor - new.juros + new.desconto; -- quanto da dívida este lançamento abate
  if new.estorno_de is null then
    if new.juros > new.valor then raise exception 'juros maior que o valor recebido'; end if;
    if ab > p.valor - p.pago + 0.004 then raise exception 'pagamento (%) maior que o saldo da parcela (%)', ab, p.valor - p.pago; end if;
  elsif p.pago + ab < -0.004 then raise exception 'estorno inválido'; end if;
  update public.parcelas set pago = greatest(p.pago + ab, 0),
    status = case when p.pago + ab >= p.valor - 0.004 then 'paga' when p.pago + ab > 0.004 then 'parcial' else 'aberta' end where id = p.id;
  return new;
end $$;

create or replace function public.registrar_recebimento(p_parcela uuid, p_valor numeric, p_forma text, p_pago_em timestamptz default now(), p_desconto numeric default 0,
  p_juros numeric default 0, p_conta uuid default null, p_obs text default null, p_comprovante text default null)
returns uuid language plpgsql set search_path = '' as $$
declare v_emp uuid; v_id uuid;
begin
  select empresa_id into v_emp from public.parcelas where id = p_parcela;
  if v_emp is null then raise exception 'parcela não encontrada' using errcode = '42501'; end if;
  if p_pago_em > now() + interval '1 day' then raise exception 'data do recebimento no futuro'; end if;
  if p_conta is not null and not exists (select 1 from public.contas_bancarias where id = p_conta and empresa_id = v_emp) then raise exception 'conta inválida'; end if;
  insert into public.pagamentos(empresa_id, parcela_id, valor, forma, pago_em, desconto, juros, conta_id, obs, comprovante_path, criado_por)
  values (v_emp, p_parcela, p_valor, p_forma, p_pago_em, coalesce(p_desconto,0), coalesce(p_juros,0), p_conta, nullif(trim(p_obs),''), p_comprovante, auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- Estorno: lançamento compensatório; o original e o histórico permanecem.
create or replace function public.estornar_pagamento(p_pagamento uuid, p_motivo text) returns uuid
language plpgsql set search_path = '' as $$
declare g public.pagamentos; v_id uuid;
begin
  if length(trim(coalesce(p_motivo,''))) < 5 then raise exception 'Informe o motivo do estorno (mínimo 5 caracteres).'; end if;
  select * into g from public.pagamentos where id = p_pagamento;
  if not found then raise exception 'sem acesso' using errcode = '42501'; end if;
  if g.estorno_de is not null then raise exception 'um estorno não pode ser estornado'; end if;
  insert into public.pagamentos(empresa_id, parcela_id, valor, forma, pago_em, desconto, juros, conta_id, estorno_de, estorno_motivo, criado_por)
  values (g.empresa_id, g.parcela_id, -g.valor, g.forma, now(), -g.desconto, -g.juros, g.conta_id, g.id, trim(p_motivo), auth.uid()) returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'Este recebimento já foi estornado.';
end $$;

create or replace function public.parcela_alterar_vencimento(p_parcela uuid, p_novo date, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.parcelas;
begin
  select * into p from public.parcelas where id = p_parcela;
  if not found or not core.tem_permissao(p.empresa_id, 'financeiro.editar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p.status not in ('aberta','parcial') then raise exception 'Só parcelas em aberto podem mudar de vencimento.'; end if;
  if length(trim(coalesce(p_motivo,''))) < 5 then raise exception 'Informe o motivo (mínimo 5 caracteres).'; end if;
  update public.parcelas set vencimento = p_novo where id = p_parcela;
  insert into public.auditoria(empresa_id, user_id, tabela, registro_id, acao, antes, depois)
  values (p.empresa_id, auth.uid(), 'parcelas', p.id::text, 'VENCIMENTO', jsonb_build_object('vencimento', p.vencimento), jsonb_build_object('vencimento', p_novo, 'motivo', trim(p_motivo)));
end $$;

-- Parcela o saldo restante de uma parcela em n vezes mensais (a parcela original fica preservada: paga pelo que já recebeu, ou cancelada se nada foi recebido).
create or replace function public.parcela_parcelar(p_parcela uuid, p_n int, p_primeiro date) returns int
language plpgsql security definer set search_path = '' as $$
declare p public.parcelas; saldo numeric; base numeric; acum numeric := 0; i int; prox int; val numeric;
begin
  select * into p from public.parcelas where id = p_parcela for update;
  if not found or not core.tem_permissao(p.empresa_id, 'financeiro.editar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p.status not in ('aberta','parcial') then raise exception 'Só parcelas em aberto podem ser parceladas.'; end if;
  if p_n < 2 or p_n > 24 then raise exception 'Informe de 2 a 24 parcelas.'; end if;
  saldo := p.valor - p.pago; if saldo <= 0 then raise exception 'Parcela sem saldo.'; end if;
  base := round(saldo / p_n, 2); select coalesce(max(numero), 0) into prox from public.parcelas where conta_id = p.conta_id;
  if p.pago > 0 then update public.parcelas set valor = p.pago, status = 'paga' where id = p.id; else update public.parcelas set status = 'cancelada' where id = p.id; end if;
  for i in 1..p_n loop
    val := case when i = p_n then saldo - acum else base end; acum := acum + val;
    insert into public.parcelas(empresa_id, conta_id, numero, valor, vencimento, pago, status) values (p.empresa_id, p.conta_id, prox + i, val, (p_primeiro + ((i - 1) || ' months')::interval)::date, 0, 'aberta');
  end loop;
  insert into public.auditoria(empresa_id, user_id, tabela, registro_id, acao, antes, depois)
  values (p.empresa_id, auth.uid(), 'parcelas', p.id::text, 'PARCELAR', jsonb_build_object('saldo', saldo), jsonb_build_object('parcelas', p_n, 'primeiro_vencimento', p_primeiro));
  return p_n;
end $$;

-- Parcelas canceladas não contam na situação financeira da O.S.
create or replace function core.os_fin(p_os uuid)
returns table (valor numeric, pago numeric, saldo numeric, vencido numeric, tem_conta boolean, status text)
language sql stable security definer set search_path = '' as $$
  with c as (select cr.id from public.contas_receber cr where cr.os_id = p_os),
  p as (select coalesce(sum(pa.valor),0) v, coalesce(sum(pa.pago),0) pg,
               coalesce(sum(pa.valor - pa.pago) filter (where pa.status in ('aberta','parcial') and pa.vencimento < current_date),0) venc
          from public.parcelas pa where pa.conta_id in (select id from c) and pa.status <> 'cancelada')
  select p.v, p.pg, p.v - p.pg, p.venc, exists(select 1 from c),
    case when not exists(select 1 from c) then 'sem_cobranca' when p.v - p.pg <= 0.004 then 'recebido' when p.venc > 0 then 'vencido' when p.pg > 0 then 'parcial' else 'a_receber' end
  from p;
$$;

-- Situação financeira (independente da operacional) de várias O.S. de uma vez.
create or replace function public.os_status_fin(p_ids uuid[]) returns table (os_id uuid, status_fin text, saldo numeric)
language sql stable security definer set search_path = '' as $$
  select o.id,
    case when not f.tem_conta then case when o.status = 'concluida' then 'sem_cobranca' when o.status = 'cancelada' then 'sem_cobranca' else 'pendente' end
         when f.pago <= 0 and exists (select 1 from public.pagamentos g join public.parcelas pa on pa.id = g.parcela_id join public.contas_receber cr on cr.id = pa.conta_id where cr.os_id = o.id and g.estorno_de is not null) then 'estornado'
         else f.status end,
    coalesce(f.saldo, 0)
  from public.ordens_servico o left join lateral core.os_fin(o.id) f on true
  where o.id = any(p_ids) and core.tem_permissao(o.empresa_id, 'financeiro.ver');
$$;
revoke execute on function public.registrar_recebimento(uuid, numeric, text, timestamptz, numeric, numeric, uuid, text, text), public.estornar_pagamento(uuid, text), public.parcela_alterar_vencimento(uuid, date, text), public.parcela_parcelar(uuid, int, date), public.os_status_fin(uuid[]) from public, anon;
grant execute on function public.registrar_recebimento(uuid, numeric, text, timestamptz, numeric, numeric, uuid, text, text), public.estornar_pagamento(uuid, text), public.parcela_alterar_vencimento(uuid, date, text), public.parcela_parcelar(uuid, int, date), public.os_status_fin(uuid[]) to authenticated;
