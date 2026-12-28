-- Etapa de Orçamento (assistência técnica interna): dispensa com motivo, reprovação, valor aprovado,
-- sincronização do status da O.S. com o orçamento e trava do Kanban enquanto aguarda aprovação.
alter table public.ordens_servico add column if not exists orcamento_dispensado_em timestamptz, add column if not exists orcamento_dispensado_motivo text, add column if not exists orcamento_dispensado_por uuid;
alter table public.orcamentos add column if not exists aprovado_valor numeric(12,2);

create or replace function public.orcamento_aprovar(p_orc uuid, p_forma text, p_nome text, p_assinatura_path text default null, p_obs text default null)
returns void language plpgsql security definer set search_path to '' as $f$
declare o public.orcamentos; v numeric;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found or not core.tem_permissao(o.empresa_id, 'orcamento.aprovar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if p_forma not in ('presencial','whatsapp','telefone') then raise exception 'Forma de aprovação inválida.' using errcode = 'LOS71'; end if;
  if o.status not in ('rascunho','enviado','visualizado') then raise exception 'Este orçamento não está aguardando aprovação.' using errcode = 'LOS72'; end if;
  if p_assinatura_path is not null and p_assinatura_path not like o.empresa_id::text || '/%' then raise exception 'caminho de assinatura inválido' using errcode = '42501'; end if;
  select coalesce(sum(qtd * valor_unit), 0) - coalesce(o.desconto, 0) into v from public.orcamento_itens where orcamento_id = p_orc;
  update public.orcamentos set status = 'aprovado', aprovado_em = now(), aprovado_versao = o.versao, aprovado_valor = greatest(v, 0), decidido_por_nome = nullif(btrim(coalesce(p_nome,'')),''),
    aprovacao_forma = p_forma, aprovacao_obs = nullif(btrim(coalesce(p_obs,'')),''), aprovacao_assinatura_path = p_assinatura_path, aprovacao_registrada_por = auth.uid()
  where id = p_orc;
end $f$;

create or replace function public.orcamento_recusar(p_orc uuid, p_motivo text default null)
returns void language plpgsql security definer set search_path to '' as $f$
declare o public.orcamentos;
begin
  select * into o from public.orcamentos where id = p_orc for update;
  if not found or not core.tem_permissao(o.empresa_id, 'orcamento.aprovar') then raise exception 'sem acesso' using errcode = '42501'; end if;
  if o.status not in ('rascunho','enviado','visualizado') then raise exception 'Este orçamento não está aguardando aprovação.' using errcode = 'LOS72'; end if;
  update public.orcamentos set status = 'recusado', motivo_recusa = nullif(btrim(coalesce(p_motivo,'')),'') where id = p_orc;
end $f$;

create or replace function public.os_orcamento_dispensar(p_os uuid, p_motivo text)
returns void language plpgsql security definer set search_path to '' as $f$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  if o.tipo_negocio is distinct from 'interna' then raise exception 'Disponível apenas para assistência técnica interna.' using errcode = 'LOS41'; end if;
  if length(btrim(coalesce(p_motivo,''))) < 3 then raise exception 'Informe o motivo.' using errcode = 'LOS42'; end if;
  update public.ordens_servico set orcamento_dispensado_em = now(), orcamento_dispensado_motivo = btrim(p_motivo), orcamento_dispensado_por = auth.uid() where id = p_os;
end $f$;

create or replace function public.os_orcamento_reativar(p_os uuid)
returns void language plpgsql security definer set search_path to '' as $f$
declare o public.ordens_servico;
begin
  o := core.os_acesso_edicao(p_os);
  update public.ordens_servico set orcamento_dispensado_em = null, orcamento_dispensado_motivo = null, orcamento_dispensado_por = null where id = p_os;
end $f$;

-- O.S. interna acompanha o orçamento: enviado => aguardando aprovação; aprovado => volta à execução.
create or replace function public.trg_orcamento_sync_os() returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  if new.os_id is null or new.tipo is distinct from 'inicial' or new.status is not distinct from old.status then return new; end if;
  begin
    if new.status in ('enviado','visualizado') then
      update public.ordens_servico set status = 'aguardando_aprovacao' where id = new.os_id and tipo_negocio = 'interna' and status in ('aberta','agendada','em_atendimento','em_execucao','pausada','aguardando_orcamento');
    elsif new.status = 'aprovado' then
      update public.ordens_servico set status = 'em_execucao' where id = new.os_id and tipo_negocio = 'interna' and status in ('aguardando_aprovacao','aguardando_orcamento');
    end if;
  exception when others then null;
  end;
  return new;
end $f$;
drop trigger if exists orcamento_sync_os on public.orcamentos;
create trigger orcamento_sync_os after update of status on public.orcamentos for each row execute function public.trg_orcamento_sync_os();

grant execute on function public.orcamento_recusar(uuid, text), public.os_orcamento_dispensar(uuid, text), public.os_orcamento_reativar(uuid) to authenticated;
revoke execute on function public.orcamento_recusar(uuid, text), public.os_orcamento_dispensar(uuid, text), public.os_orcamento_reativar(uuid) from anon, public;

-- Kanban: não pula a aprovação obrigatória do orçamento da assistência interna.
create or replace function public.os_mover(p_os uuid, p_coluna text)
returns jsonb language plpgsql set search_path to '' as $f$
declare o public.ordens_servico; alvo text; timer_rodando boolean; pausa_aberta boolean; auto boolean;
begin
  select * into o from public.ordens_servico where id = p_os;
  if not found then raise exception 'sem acesso' using errcode = '42501'; end if;
  if o.status in ('concluida','cancelada') then return jsonb_build_object('ok', false, 'erro', 'O.S. finalizada ou cancelada não pode ser movida no quadro.'); end if;
  auto := o.modalidade = 'hora_corrida' and o.modo_horas = 'automatico';
  timer_rodando := auto and o.iniciado_em is not null and o.encerrado_em is null and o.status <> 'pausada';
  select exists(select 1 from public.os_pausas where os_id = p_os and fim is null) into pausa_aberta;
  if p_coluna = 'finalizadas' then
    return jsonb_build_object('ok', false, 'finalizar', true, 'erro', 'Para finalizar, conclua as etapas obrigatórias dentro da O.S.');
  end if;
  if p_coluna = 'em_atendimento' and o.tipo_negocio = 'interna' and o.orcamento_dispensado_em is null
     and exists (select 1 from public.orcamentos q where q.os_id = p_os and q.tipo = 'inicial' and q.status in ('enviado','visualizado')) then
    return jsonb_build_object('ok', false, 'erro', 'Orçamento aguardando aprovação do cliente. Registre a aprovação (ou marque o serviço como previamente autorizado) antes de iniciar a execução.');
  end if;
  begin
    if p_coluna = 'pausadas' then
      if o.status = 'pausada' then return jsonb_build_object('ok', true); end if;
      if auto then
        if o.iniciado_em is null or o.encerrado_em is not null then return jsonb_build_object('ok', false, 'erro', 'Inicie o atendimento antes de pausar.'); end if;
        perform public.os_pausar(p_os, 'Movida no quadro');
      else perform public.mudar_status(p_os, 'pausada', 'Movida no quadro'); end if;
    elsif p_coluna = 'em_atendimento' then
      if o.status in ('em_atendimento','em_execucao','em_deslocamento') then return jsonb_build_object('ok', true); end if;
      if o.status = 'pausada' then
        if pausa_aberta then perform public.os_retomar(p_os); else perform public.mudar_status(p_os, 'em_atendimento', 'Movida no quadro'); end if;
      elsif auto and o.iniciado_em is null then perform public.os_iniciar(p_os, null, null);
      else perform public.mudar_status(p_os, 'em_atendimento', 'Movida no quadro'); end if;
    else
      if timer_rodando then return jsonb_build_object('ok', false, 'erro', 'O cronômetro está rodando: pause o atendimento antes de mover para esta coluna.'); end if;
      alvo := case p_coluna when 'abertas' then 'aberta' when 'agendadas' then 'agendada' when 'aguardando_pecas' then 'aguardando_pecas'
        when 'aguardando_aprovacao' then 'aguardando_aprovacao' when 'aguardando_assinatura' then 'aguardando_finalizacao' when 'canceladas' then 'cancelada' end;
      if alvo is null then return jsonb_build_object('ok', false, 'erro', 'Coluna inválida.'); end if;
      if o.status = alvo then return jsonb_build_object('ok', true); end if;
      perform public.mudar_status(p_os, alvo, 'Movida no quadro');
    end if;
  exception when others then
    return jsonb_build_object('ok', false, 'erro', case when sqlerrm ilike '%inválida%' or sqlerrm ilike '%permitida%' then 'Mudança de status não permitida a partir da situação atual.' when sqlerrm ilike '%sem acesso%' or sqlerrm ilike '%permiss%' then 'Você não tem permissão para mover esta O.S.' else 'Não foi possível mover a O.S.' end);
  end;
  return jsonb_build_object('ok', true);
end $f$;

revoke execute on function public.trg_orcamento_sync_os() from anon, authenticated, public;
