-- O.S. concluída é imutável. Para corrigir: reabrir (gera nova versão, guarda a anterior com assinaturas e itens,
-- limpa as assinaturas e exige nova assinatura + nova finalização).
create table public.os_versoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  versao int not null, motivo text not null, dados jsonb not null, itens jsonb not null default '[]',
  user_id uuid default auth.uid(), em timestamptz not null default now(),
  unique (os_id, versao)
);
alter table public.os_versoes enable row level security;
create policy os_versoes_sel on public.os_versoes for select to authenticated using (exists (select 1 from public.ordens_servico o where o.id = os_id));
revoke all on public.os_versoes from anon; grant select on public.os_versoes to authenticated;

do $$ declare d text; begin
  select pg_get_functiondef('core.os_before()'::regprocedure) into d;
  if position('app.reabrir' in d) = 0 then
    d := replace(d, 'if not core.transicao_ok(old.status, new.status) then', 'if not core.transicao_ok(old.status, new.status) and coalesce(current_setting(''app.reabrir'', true), '''') <> ''on'' then');
    execute d;
  end if;
end $$;

create or replace function core.os_imutavel() returns trigger language plpgsql as $$
begin
  if old.status = 'concluida' and new.status = 'concluida' and coalesce(current_setting('app.reabrir', true), '') <> 'on' and
     (new.diagnostico, new.servico, new.relatorio, new.recomendacoes, new.defeito, new.pecas_trocadas, new.materiais_usados, new.obs_tecnicas, new.servicos_adicionais, new.obs_iniciais, new.garantia_dias, new.desconto, new.assinatura_cliente_path, new.assinatura_tecnico_path)
     is distinct from
     (old.diagnostico, old.servico, old.relatorio, old.recomendacoes, old.defeito, old.pecas_trocadas, old.materiais_usados, old.obs_tecnicas, old.servicos_adicionais, old.obs_iniciais, old.garantia_dias, old.desconto, old.assinatura_cliente_path, old.assinatura_tecnico_path) then
    raise exception 'O.S. concluída não pode ser alterada. Reabra para gerar uma nova versão.' using errcode = 'LOS04';
  end if;
  return new;
end $$;
create trigger t_os_imutavel before update on public.ordens_servico for each row execute function core.os_imutavel();

create or replace function core.os_itens_imutavel() returns trigger language plpgsql security definer set search_path = public, core, pg_temp as $$
declare v_os uuid := coalesce(new.os_id, old.os_id); v_st text;
begin
  select status into v_st from public.ordens_servico where id = v_os;
  if v_st = 'concluida' and coalesce(current_setting('app.reabrir', true), '') <> 'on' then
    raise exception 'O.S. concluída não pode ser alterada. Reabra para gerar uma nova versão.' using errcode = 'LOS04';
  end if;
  return coalesce(new, old);
end $$;
create trigger t_os_itens_imutavel before insert or update or delete on public.os_itens for each row execute function core.os_itens_imutavel();

create or replace function public.os_reabrir(p_os uuid, p_motivo text) returns int
language plpgsql security definer set search_path = public, core, pg_temp as $$
declare o public.ordens_servico; v_nova int;
begin
  select * into o from public.ordens_servico where id = p_os for update;
  if not found or not core.os_visivel(o.empresa_id, o.tecnico_id, o.auxiliar_id, o.criado_por)
     or not core.tem_permissao(o.empresa_id, 'os.editar') or not core.tem_permissao(o.empresa_id, 'os.concluir') then
    raise exception 'O.S. não encontrada ou sem permissão' using errcode = '42501';
  end if;
  if o.status <> 'concluida' then raise exception 'Só é possível reabrir uma O.S. concluída.' using errcode = 'LOS01'; end if;
  if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo da reabertura (mínimo 5 caracteres).' using errcode = 'LOS03'; end if;
  insert into public.os_versoes(empresa_id, os_id, versao, motivo, dados, itens)
  values (o.empresa_id, p_os, o.versao, btrim(p_motivo), to_jsonb(o), coalesce((select jsonb_agg(to_jsonb(i)) from public.os_itens i where i.os_id = p_os), '[]'));
  v_nova := o.versao + 1;
  perform set_config('app.reabrir', 'on', true); perform set_config('app.tempo', 'on', true); perform set_config('app.nota', 'Reaberta: ' || btrim(p_motivo), true);
  update public.ordens_servico set status = 'aguardando_finalizacao', versao = v_nova, finalizado_em = null,
    assinatura_cliente_path = null, assinatura_tecnico_path = null, assinatura_cliente_em = null, assinatura_tecnico_em = null,
    etapa_atual = 7 where id = p_os;
  perform set_config('app.reabrir', '', true); perform set_config('app.tempo', '', true); perform set_config('app.nota', '', true);
  return v_nova;
end $$;
revoke execute on function public.os_reabrir(uuid, text) from public, anon;
grant execute on function public.os_reabrir(uuid, text) to authenticated;
