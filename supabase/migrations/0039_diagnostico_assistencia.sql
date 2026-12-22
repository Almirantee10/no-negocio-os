-- Diagnóstico da assistência técnica interna + orçamento ligado à O.S. existente (inicial/complementar).
create table if not exists public.os_diagnostico (
  os_id uuid primary key references public.ordens_servico(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  defeito_constatado text, causa_provavel text, solucao_proposta text,
  prazo_dias int check (prazo_dias is null or prazo_dias >= 0),
  cobra_diagnostico boolean not null default false,
  valor_diagnostico numeric(12,2) not null default 0 check (valor_diagnostico >= 0),
  resultado text check (resultado in ('reparavel','sem_reparo','aguardando_pecas')),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);
create index if not exists os_diag_emp on public.os_diagnostico(empresa_id);
alter table public.os_diagnostico enable row level security;
create policy diag_sel on public.os_diagnostico for select to authenticated using (empresa_id in (select core.empresa_ids()));
create policy diag_ins on public.os_diagnostico for insert to authenticated with check (core.tem_permissao(empresa_id, 'os.editar'));
create policy diag_upd on public.os_diagnostico for update to authenticated using (core.tem_permissao(empresa_id, 'os.editar')) with check (core.tem_permissao(empresa_id, 'os.editar'));
create or replace function core.diag_regras() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_st text; v_tn text;
begin
  select status, tipo_negocio into v_st, v_tn from public.ordens_servico where id = new.os_id;
  if v_tn is distinct from 'interna' then raise exception 'Diagnóstico é só da assistência técnica interna.' using errcode = 'LOS40'; end if;
  if v_st in ('concluida','cancelada') then raise exception 'A O.S. está encerrada; o diagnóstico não pode mais mudar.' using errcode = 'LOS01'; end if;
  if not new.cobra_diagnostico then new.valor_diagnostico := 0; end if;
  new.atualizado_em := now(); new.atualizado_por := auth.uid();
  return new;
end $$;
create trigger t_diag_regras before insert or update on public.os_diagnostico for each row execute function core.diag_regras();
create trigger t_diag_aud after insert or update or delete on public.os_diagnostico for each row execute function core.auditar();

alter table public.orcamentos add column if not exists tipo text not null default 'inicial' check (tipo in ('inicial','complementar'));
alter table public.orcamentos add column if not exists motivo_recusa text;

-- Gera orçamento da assistência ligado à O.S. (não cria outra O.S.). Inicial: parte da taxa de diagnóstico, se houver.
create or replace function public.os_gerar_orcamento(p_os uuid, p_tipo text default 'inicial') returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.ordens_servico; d public.os_diagnostico; v_orc uuid := gen_random_uuid();
begin
  o := core.os_acesso_edicao(p_os);
  if not core.tem_permissao(o.empresa_id, 'orcamento.criar') then raise exception 'sem permissão para criar orçamento' using errcode = '42501'; end if;
  if o.tipo_negocio is distinct from 'interna' then raise exception 'Disponível só na assistência técnica interna.' using errcode = 'LOS40'; end if;
  if p_tipo not in ('inicial','complementar') then raise exception 'tipo inválido'; end if;
  if p_tipo = 'inicial' and exists (select 1 from public.orcamentos where os_id = p_os and tipo = 'inicial' and status not in ('recusado','vencido')) then
    raise exception 'Já existe um orçamento inicial para esta O.S.' using errcode = 'LOS41';
  end if;
  if p_tipo = 'complementar' and not exists (select 1 from public.orcamentos where os_id = p_os and tipo = 'inicial' and status = 'aprovado') then
    raise exception 'O orçamento complementar exige um orçamento inicial aprovado.' using errcode = 'LOS42';
  end if;
  select * into d from public.os_diagnostico where os_id = p_os;
  insert into public.orcamentos(id, empresa_id, cliente_id, equipamento_id, os_id, descricao, tipo, status)
  values (v_orc, o.empresa_id, o.cliente_id, o.equipamento_id, p_os,
    case when p_tipo = 'complementar' then 'Orçamento complementar da O.S. #' || o.numero else coalesce(nullif(d.solucao_proposta, ''), nullif(d.defeito_constatado, ''), o.descricao) end, p_tipo, 'rascunho');
  if p_tipo = 'inicial' and coalesce(d.cobra_diagnostico, false) and d.valor_diagnostico > 0 then
    insert into public.orcamento_itens(empresa_id, orcamento_id, tipo, descricao, qtd, valor_unit, custo_unit) values (o.empresa_id, v_orc, 'servico', 'Taxa de diagnóstico', 1, d.valor_diagnostico, 0);
  end if;
  update public.ordens_servico set status = 'aguardando_orcamento' where id = p_os and status not in ('aguardando_aprovacao','aguardando_pecas','em_execucao','aguardando_pagamento','aguardando_finalizacao');
  return v_orc;
end $$;
grant execute on function public.os_gerar_orcamento(uuid, text) to authenticated;
revoke execute on function public.os_gerar_orcamento(uuid, text) from anon, public;

-- Reflete o andamento do orçamento na O.S. e aplica os itens ao ser aprovado.
create or replace function core.orc_reflete_os() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_st text;
begin
  if new.os_id is null or new.status is not distinct from old.status then return new; end if;
  select status into v_st from public.ordens_servico where id = new.os_id;
  if v_st in ('concluida','cancelada') then return new; end if;
  if new.status in ('enviado','visualizado') and old.status = 'rascunho' then
    update public.ordens_servico set status = 'aguardando_aprovacao' where id = new.os_id;
  elsif new.status = 'aprovado' and old.status <> 'aprovado' then
    if new.tipo = 'inicial' then
      delete from public.os_itens where os_id = new.os_id and tipo in ('servico','peca','material','despesa');
      update public.ordens_servico set desconto = new.desconto where id = new.os_id;
    end if;
    insert into public.os_itens(empresa_id, os_id, tipo, produto_id, descricao, qtd, valor_unit, custo_unit)
    select empresa_id, new.os_id, tipo, produto_id, descricao, qtd, valor_unit, custo_unit from public.orcamento_itens where orcamento_id = new.id;
    update public.ordens_servico set status = 'em_execucao' where id = new.os_id;
  elsif new.status = 'recusado' then
    update public.ordens_servico set status = 'aguardando_orcamento' where id = new.os_id and new.tipo = 'inicial';
  end if;
  return new;
end $$;
create trigger t_orc_reflete_os after update of status on public.orcamentos for each row execute function core.orc_reflete_os();

-- Devolução sem reparo: mantém só a taxa de diagnóstico (se cobrada) e deixa a O.S. pronta para finalizar.
create or replace function public.os_sem_reparo(p_os uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.ordens_servico; d public.os_diagnostico;
begin
  o := core.os_acesso_edicao(p_os);
  if o.tipo_negocio is distinct from 'interna' then raise exception 'Disponível só na assistência técnica interna.' using errcode = 'LOS40'; end if;
  insert into public.os_diagnostico(os_id, empresa_id, resultado) values (p_os, o.empresa_id, 'sem_reparo')
    on conflict (os_id) do update set resultado = 'sem_reparo';
  select * into d from public.os_diagnostico where os_id = p_os;
  delete from public.os_itens where os_id = p_os and tipo in ('servico','peca','material','despesa');
  update public.ordens_servico set desconto = 0 where id = p_os;
  if d.cobra_diagnostico and d.valor_diagnostico > 0 then
    insert into public.os_itens(empresa_id, os_id, tipo, descricao, qtd, valor_unit, custo_unit) values (o.empresa_id, p_os, 'servico', 'Taxa de diagnóstico (sem reparo)', 1, d.valor_diagnostico, 0);
  end if;
  update public.orcamentos set status = 'recusado' where os_id = p_os and status in ('rascunho','enviado','visualizado');
  update public.ordens_servico set status = 'aguardando_finalizacao' where id = p_os;
end $$;
grant execute on function public.os_sem_reparo(uuid) to authenticated;
revoke execute on function public.os_sem_reparo(uuid) from anon, public;
