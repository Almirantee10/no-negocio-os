alter table public.ordens_servico add column if not exists modalidade text not null default 'valor_fechado' check (modalidade in ('hora_corrida','valor_fechado'));

create table if not exists public.preferencias_usuario (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null,
  valor jsonb not null,
  primary key (user_id, chave)
);
alter table public.preferencias_usuario enable row level security;
create policy pref_sel on public.preferencias_usuario for select to authenticated using (user_id = auth.uid());
create policy pref_ins on public.preferencias_usuario for insert to authenticated with check (user_id = auth.uid());
create policy pref_upd on public.preferencias_usuario for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Mover O.S. entre colunas do quadro: reutiliza as mesmas regras e RPCs do atendimento (histórico incluído). SECURITY INVOKER: a RLS vale.
-- "Finalizadas" nunca é alcançada por arrastar: a O.S. precisa cumprir as etapas obrigatórias dentro dela.
create or replace function public.os_mover(p_os uuid, p_coluna text)
returns jsonb language plpgsql set search_path = '' as $$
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
end $$;
revoke execute on function public.os_mover(uuid, text) from public, anon;
grant execute on function public.os_mover(uuid, text) to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ordens_servico') then
    alter publication supabase_realtime add table public.ordens_servico;
  end if;
end $$;
