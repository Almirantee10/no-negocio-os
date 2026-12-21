alter table public.empresas add column campos_obrigatorios_conclusao jsonb not null default '[]';

create table public.contas_receber (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid, cliente_id uuid not null,
  valor_total numeric(12,2) not null check (valor_total >= 0), descricao text,
  criado_em timestamptz not null default now(),
  unique (id, empresa_id),
  foreign key (os_id, empresa_id) references public.ordens_servico(id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes(id, empresa_id)
);
create unique index cr_os_uq on public.contas_receber(os_id) where os_id is not null;

create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  conta_id uuid not null, numero int not null, valor numeric(12,2) not null check (valor > 0),
  vencimento date not null, pago numeric(12,2) not null default 0 check (pago >= 0),
  status text not null default 'aberta' check (status in ('aberta','parcial','paga','cancelada')),
  unique (conta_id, numero), unique (id, empresa_id),
  foreign key (conta_id, empresa_id) references public.contas_receber(id, empresa_id) on delete cascade
);
create index parcelas_venc_idx on public.parcelas(empresa_id, vencimento) where status in ('aberta','parcial');

create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  parcela_id uuid not null, valor numeric(12,2) not null check (valor > 0),
  forma text not null check (forma in ('pix','dinheiro','credito','debito','boleto','transferencia','outros')),
  pago_em timestamptz not null default now(), comprovante_path text, criado_por uuid default auth.uid(),
  foreign key (parcela_id, empresa_id) references public.parcelas(id, empresa_id)
);
create index pagamentos_em_idx on public.pagamentos(empresa_id, pago_em);

create table public.contas_pagar (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  fornecedor text, categoria text, descricao text not null, valor numeric(12,2) not null check (valor > 0),
  vencimento date not null, status text not null default 'aberta' check (status in ('aberta','paga','cancelada')),
  pago_em timestamptz, comprovante_path text, criado_em timestamptz not null default now()
);

create or replace function core.dividir(p_total numeric, p_n int) returns numeric[] language sql immutable as $$
  select array_agg((((round(p_total * 100)::bigint / p_n) + (case when i <= (round(p_total * 100)::bigint % p_n) then 1 else 0 end))::numeric / 100) order by i)
  from generate_series(1, p_n) i
$$;

create or replace function core.pagamento_before() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.parcelas;
begin
  select * into p from public.parcelas where id = new.parcela_id and empresa_id = new.empresa_id for update;
  if not found or p.status = 'cancelada' then raise exception 'parcela inválida'; end if;
  if new.valor > p.valor - p.pago then raise exception 'pagamento (%) maior que o saldo da parcela (%)', new.valor, p.valor - p.pago; end if;
  update public.parcelas set pago = p.pago + new.valor, status = case when p.pago + new.valor >= p.valor then 'paga' else 'parcial' end where id = p.id;
  return new;
end $$;
create trigger t_pagamento_before before insert on public.pagamentos for each row execute function core.pagamento_before();
create trigger t_cr_aud after insert or update or delete on public.contas_receber for each row execute function core.auditar();
create trigger t_pag_aud after insert or update or delete on public.pagamentos for each row execute function core.auditar();
create trigger t_cp_aud after insert or update or delete on public.contas_pagar for each row execute function core.auditar();

create or replace function public.registrar_pagamento(p_parcela uuid, p_valor numeric, p_forma text, p_pago_em timestamptz default now()) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_emp uuid; v_id uuid;
begin
  select empresa_id into v_emp from public.parcelas where id = p_parcela;
  if v_emp is null then raise exception 'parcela não encontrada' using errcode = '42501'; end if;
  insert into public.pagamentos(empresa_id, parcela_id, valor, forma, pago_em) values (v_emp, p_parcela, p_valor, p_forma, p_pago_em) returning id into v_id;
  return v_id;
end $$;

create or replace function public.finalizar_os(p_os uuid, p_vencimento date, p_parcelas int default 1) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.ordens_servico; t numeric; conta uuid; faltam text[] := '{}'; k text; pagos numeric; kept numeric; restante numeric; vals numeric[]; base int; i int;
begin
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not core.os_visivel(o.empresa_id, o.tecnico_id, o.auxiliar_id, o.criado_por) or not core.tem_permissao(o.empresa_id, 'os.concluir') then
    raise exception 'sem acesso à O.S.' using errcode = '42501';
  end if;
  if p_parcelas < 1 or p_parcelas > 24 then raise exception 'número de parcelas inválido'; end if;
  for k in select jsonb_array_elements_text(campos_obrigatorios_conclusao) from public.empresas where id = o.empresa_id loop
    if coalesce(to_jsonb(o) ->> k, '') = '' then faltam := faltam || k; end if;
  end loop;
  if array_length(faltam, 1) > 0 then raise exception 'campos obrigatórios ausentes: %', array_to_string(faltam, ', '); end if;
  if o.status <> 'concluida' then update public.ordens_servico set status = 'concluida' where id = p_os; end if;
  select total into t from public.os_totais where os_id = p_os;
  select id into conta from public.contas_receber where os_id = p_os for update;
  select coalesce(sum(pago), 0), coalesce(sum(valor) filter (where pago > 0), 0) into pagos, kept
    from public.parcelas where conta_id = conta and status <> 'cancelada';
  if t < pagos then raise exception 'valor da O.S. (%) menor que o já recebido (%)', t, pagos; end if;
  if conta is null then
    if t = 0 then return null; end if;
    insert into public.contas_receber(empresa_id, os_id, cliente_id, valor_total, descricao)
    values (o.empresa_id, p_os, o.cliente_id, t, 'O.S. #' || o.numero) returning id into conta;
  else
    update public.contas_receber set valor_total = t where id = conta;
  end if;
  delete from public.parcelas where conta_id = conta and pago = 0;
  restante := t - kept;
  if restante < 0 then raise exception 'ajuste manual necessário: parcelas pagas excedem o total'; end if;
  if restante > 0 then
    select coalesce(max(numero), 0) into base from public.parcelas where conta_id = conta;
    vals := core.dividir(restante, p_parcelas);
    for i in 1..p_parcelas loop
      insert into public.parcelas(empresa_id, conta_id, numero, valor, vencimento)
      values (o.empresa_id, conta, base + i, vals[i], (p_vencimento + ((i - 1) * interval '1 month'))::date);
    end loop;
  end if;
  return conta;
end $$;

create or replace function public.fin_resumo(p_empresa uuid, p_ini date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare fat numeric; qtd int; rec numeric; arec numeric; venc numeric; desp numeric;
begin
  if not core.tem_permissao(p_empresa, 'financeiro.ver') then raise exception 'sem acesso' using errcode = '42501'; end if;
  select coalesce(sum(t.total), 0), count(*) into fat, qtd from public.ordens_servico o join public.os_totais t on t.os_id = o.id
   where o.empresa_id = p_empresa and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
  select coalesce(sum(valor), 0) into rec from public.pagamentos where empresa_id = p_empresa and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
  select coalesce(sum(valor - pago), 0), coalesce(sum(valor - pago) filter (where vencimento < current_date), 0) into arec, venc
    from public.parcelas where empresa_id = p_empresa and status in ('aberta','parcial');
  select coalesce(sum(valor), 0) into desp from public.contas_pagar where empresa_id = p_empresa and status = 'paga' and (pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim;
  return jsonb_build_object('faturado', fat, 'recebido', rec, 'a_receber', arec, 'vencido', venc, 'despesas', desp,
    'lucro_estimado', rec - desp, 'ticket_medio', case when qtd > 0 then round(fat / qtd, 2) else 0 end, 'os_concluidas', qtd);
end $$;

alter table public.contas_receber enable row level security;
alter table public.parcelas enable row level security;
alter table public.pagamentos enable row level security;
alter table public.contas_pagar enable row level security;
do $$ declare t text; begin
  foreach t in array array['contas_receber','parcelas','pagamentos','contas_pagar'] loop
    execute format('create policy %I on public.%I for select to authenticated using (core.tem_permissao(empresa_id, ''financeiro.ver''))', t||'_sel', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
create policy cr_w on public.contas_receber for all to authenticated using (core.tem_permissao(empresa_id, 'financeiro.editar')) with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy parc_w on public.parcelas for all to authenticated using (core.tem_permissao(empresa_id, 'financeiro.editar')) with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy pag_ins on public.pagamentos for insert to authenticated with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
create policy cp_w on public.contas_pagar for all to authenticated using (core.tem_permissao(empresa_id, 'financeiro.editar')) with check (core.tem_permissao(empresa_id, 'financeiro.editar'));
grant select, insert, update, delete on public.contas_receber, public.parcelas, public.contas_pagar to authenticated;
grant select, insert on public.pagamentos to authenticated;

revoke execute on all functions in schema core from public, anon;
grant execute on all functions in schema core to authenticated;
revoke execute on function public.registrar_pagamento(uuid, numeric, text, timestamptz), public.finalizar_os(uuid, date, int), public.fin_resumo(uuid, date, date) from public, anon;
grant execute on function public.registrar_pagamento(uuid, numeric, text, timestamptz), public.finalizar_os(uuid, date, int), public.fin_resumo(uuid, date, date) to authenticated;
