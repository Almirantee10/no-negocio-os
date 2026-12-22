-- Administrador também é técnico + Minha equipe (limite do plano no servidor), produtividade e notificações.
alter table public.planos add column if not exists max_tecnicos int not null default 0; -- técnicos ADICIONAIS (o administrador não consome vaga)
update public.planos set max_tecnicos = case codigo when 'profissional_ia' then 3 when 'empresa' then 9 else 0 end;

alter table public.membros
  add column if not exists nome text, add column if not exists telefone text, add column if not exists whatsapp text,
  add column if not exists cargo text, add column if not exists especialidade text, add column if not exists admissao date, add column if not exists cpf text;
update public.membros m set nome = e.responsavel from public.empresas e where e.id = m.empresa_id and m.papel = 'proprietario' and m.nome is null;

create or replace function core.membros_regras() returns trigger language plpgsql security definer set search_path = '' as $$
declare lim int; usados int;
begin
  if tg_op = 'UPDATE' and old.papel = 'proprietario' and (new.papel <> 'proprietario' or not new.ativo) then
    raise exception 'O proprietário não pode ser desativado nem ter o papel alterado.';
  end if;
  if new.papel = 'proprietario' and (tg_op = 'INSERT' or old.papel <> 'proprietario')
     and exists (select 1 from public.membros where empresa_id = new.empresa_id and papel = 'proprietario' and user_id <> new.user_id) then
    raise exception 'A empresa já possui um proprietário.';
  end if;
  if new.ativo and new.papel <> 'proprietario' and (tg_op = 'INSERT' or not old.ativo or old.papel = 'proprietario') then
    select coalesce(p.max_tecnicos, 0) into lim from public.assinaturas a join public.planos p on p.id = a.plano_id where a.empresa_id = new.empresa_id order by a.criado_em desc limit 1;
    select count(*) into usados from public.membros where empresa_id = new.empresa_id and ativo and papel <> 'proprietario' and user_id <> new.user_id;
    if usados >= coalesce(lim, 0) then raise exception 'Limite do plano atingido: % técnico(s) adicional(is) já ativo(s). Desative um técnico ou mude de plano.', coalesce(lim, 0); end if;
  end if;
  return new;
end $$;
drop trigger if exists t_membros_regras on public.membros;
create trigger t_membros_regras before insert or update on public.membros for each row execute function core.membros_regras();

create or replace function public.equipe_vagas(p_empresa uuid) returns table (plano text, limite int, usados int, restantes int)
language sql stable security definer set search_path = '' as $$
  with l as (select p.nome, coalesce(p.max_tecnicos,0) lim from public.assinaturas a join public.planos p on p.id = a.plano_id where a.empresa_id = p_empresa order by a.criado_em desc limit 1),
  u as (select count(*)::int n from public.membros where empresa_id = p_empresa and ativo and papel <> 'proprietario')
  select l.nome, l.lim, u.n, greatest(l.lim - u.n, 0) from l, u where p_empresa in (select core.empresa_ids());
$$;

-- Lista os profissionais (o administrador aparece automaticamente). Dados de contato só para quem gerencia a equipe.
create or replace function public.equipe_membros(p_empresa uuid)
returns table (user_id uuid, nome text, papel text, ativo boolean, eu boolean, email text, telefone text, whatsapp text, cargo text, especialidade text, admissao date, cpf text, permissoes_extra jsonb)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(nullif(trim(m.nome),''), split_part(u.email,'@',1)), m.papel, m.ativo, m.user_id = auth.uid(),
    case when g.ok then u.email end, case when g.ok then m.telefone end, case when g.ok then m.whatsapp end, m.cargo, m.especialidade,
    case when g.ok then m.admissao end, case when g.ok then m.cpf end, case when g.ok then m.permissoes_extra end
  from public.membros m join auth.users u on u.id = m.user_id, (select core.tem_permissao(p_empresa, 'equipe.gerenciar') ok) g
  where m.empresa_id = p_empresa and p_empresa in (select core.empresa_ids())
  order by (m.papel = 'proprietario') desc, m.ativo desc, 2;
$$;

create or replace function public.equipe_salvar(p_empresa uuid, p_user uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.membros; perm jsonb := '{}'::jsonb; k text; permitidas text[] := array['os.criar','os.ver_todas','os.editar','os.concluir','cliente.gerenciar','financeiro.ver','financeiro.editar','orcamento.aprovar','catalogo.gerenciar','relatorios.ver'];
begin
  select * into m from public.membros where empresa_id = p_empresa and user_id = p_user;
  if not found or p_empresa not in (select core.empresa_ids()) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if not (core.tem_permissao(p_empresa, 'equipe.gerenciar') or (p_user = auth.uid() and not (p ? 'papel') and not (p ? 'ativo') and not (p ? 'permissoes'))) then raise exception 'sem acesso' using errcode = '42501'; end if;
  if m.papel = 'proprietario' and auth.uid() <> p_user then raise exception 'Somente o próprio proprietário altera os seus dados.'; end if;
  if p ? 'permissoes' then
    for k in select jsonb_object_keys(p->'permissoes') loop
      if k = any(permitidas) then perm := perm || jsonb_build_object(k, (p->'permissoes'->>k)::boolean); end if;
    end loop;
  end if;
  if p ? 'nome' and length(trim(coalesce(p->>'nome',''))) < 2 then raise exception 'Informe o nome (mínimo 2 letras).'; end if;
  update public.membros set
    nome = case when p ? 'nome' then trim(p->>'nome') else nome end, telefone = case when p ? 'telefone' then nullif(trim(p->>'telefone'),'') else telefone end,
    whatsapp = case when p ? 'whatsapp' then nullif(trim(p->>'whatsapp'),'') else whatsapp end, cargo = case when p ? 'cargo' then nullif(trim(p->>'cargo'),'') else cargo end,
    especialidade = case when p ? 'especialidade' then nullif(trim(p->>'especialidade'),'') else especialidade end,
    admissao = case when p ? 'admissao' then nullif(p->>'admissao','')::date else admissao end, cpf = case when p ? 'cpf' then nullif(trim(p->>'cpf'),'') else cpf end,
    papel = case when m.papel <> 'proprietario' and p ? 'papel' and p->>'papel' in ('gestor','tecnico') then p->>'papel' else papel end,
    ativo = case when m.papel <> 'proprietario' and p ? 'ativo' then (p->>'ativo')::boolean else ativo end,
    permissoes_extra = case when m.papel <> 'proprietario' and p ? 'permissoes' then perm else permissoes_extra end
  where empresa_id = p_empresa and user_id = p_user;
  insert into public.auditoria(empresa_id, user_id, tabela, registro_id, acao, antes, depois) values (p_empresa, auth.uid(), 'membros', p_user::text, 'EQUIPE', to_jsonb(m) - 'cpf', p - 'cpf');
end $$;

-- Produtividade por profissional (administrador incluído, mesmos critérios).
create or replace function public.equipe_produtividade(p_empresa uuid, p_ini date, p_fim date)
returns table (user_id uuid, nome text, papel text, ativo boolean, atribuidas int, finalizadas int, pendentes int, horas numeric, km numeric, tempo_medio_min numeric, faturamento numeric, descontos numeric)
language plpgsql stable security definer set search_path = '' as $$
declare fin boolean;
begin
  if not (core.tem_permissao(p_empresa, 'relatorios.ver') or core.tem_permissao(p_empresa, 'equipe.gerenciar')) then raise exception 'sem acesso' using errcode = '42501'; end if;
  fin := core.tem_permissao(p_empresa, 'financeiro.ver');
  return query
  select m.user_id, coalesce(nullif(trim(m.nome),''), split_part(u.email,'@',1)), m.papel, m.ativo,
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and (o.criado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    (select count(*)::int from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status not in ('concluida','cancelada')),
    (select round(coalesce(sum(core.horas_seg(o)),0) / 3600.0, 2) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    (select coalesce(sum(d.km_total),0) from public.os_deslocamentos d join public.ordens_servico o on o.id = d.os_id where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    (select round(avg(core.horas_seg(o)) filter (where core.horas_seg(o) > 0) / 60.0, 1) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    case when fin then (select coalesce(sum(t.total),0) from public.os_totais t join public.ordens_servico o on o.id = t.os_id where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim) end,
    case when fin then (select coalesce(sum(t.desconto),0) from public.os_totais t join public.ordens_servico o on o.id = t.os_id where o.empresa_id = p_empresa and o.tecnico_id = m.user_id and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim) end
  from public.membros m join auth.users u on u.id = m.user_id where m.empresa_id = p_empresa order by m.ativo desc, 2;
end $$;

-- Painel "Meu trabalho": só o que é do próprio usuário.
create or replace function public.meu_trabalho(p_empresa uuid, p_ini date, p_fim date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if p_empresa not in (select core.empresa_ids()) then raise exception 'sem acesso' using errcode = '42501'; end if;
  select jsonb_build_object(
    'hoje', (select count(*) from public.agendamentos a where a.empresa_id = p_empresa and a.tecnico_id = me and a.ativo and (a.inicio at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date),
    'proximos', (select count(*) from public.agendamentos a where a.empresa_id = p_empresa and a.tecnico_id = me and a.ativo and a.inicio > now()),
    'abertas', (select count(*) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.status in ('aberta','agendada')),
    'em_atendimento', (select count(*) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.status in ('em_deslocamento','em_atendimento','em_execucao','pausada')),
    'pendentes', (select count(*) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.status in ('aguardando_orcamento','aguardando_aprovacao','aguardando_pecas','aguardando_pagamento','aguardando_finalizacao')),
    'atrasadas', (select count(*) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.previsto_em < now() and o.status not in ('concluida','cancelada')),
    'finalizadas', (select count(*) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    'horas', (select round(coalesce(sum(core.horas_seg(o)),0) / 3600.0, 2) from public.ordens_servico o where o.empresa_id = p_empresa and o.tecnico_id = me and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    'km', (select coalesce(sum(d.km_total),0) from public.os_deslocamentos d join public.ordens_servico o on o.id = d.os_id where o.empresa_id = p_empresa and o.tecnico_id = me and o.status = 'concluida' and (o.finalizado_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim),
    'orcamentos_meus', (select count(*) from public.orcamentos q where q.empresa_id = p_empresa and q.criado_por = me and q.status in ('rascunho','enviado','visualizado'))
  ) into r;
  return r;
end $$;

-- Notificações (nova O.S. atribuída a um técnico).
create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, titulo text not null, corpo text, os_id uuid references public.ordens_servico(id) on delete cascade,
  lida boolean not null default false, criado_em timestamptz not null default now());
create index if not exists notificacoes_user on public.notificacoes(user_id, lida, criado_em desc);
alter table public.notificacoes enable row level security;
create policy notif_sel on public.notificacoes for select using (user_id = auth.uid());
create policy notif_upd on public.notificacoes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create or replace function core.os_notificar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tecnico_id is not null and new.tecnico_id is distinct from coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
     and (tg_op = 'INSERT' or new.tecnico_id is distinct from old.tecnico_id) then
    insert into public.notificacoes(empresa_id, user_id, titulo, corpo, os_id) values (new.empresa_id, new.tecnico_id, 'Nova O.S. #' || new.numero, left(coalesce(new.descricao,''), 140), new.id);
  end if;
  return new;
end $$;
drop trigger if exists t_os_notificar on public.ordens_servico;
create trigger t_os_notificar after insert or update of tecnico_id on public.ordens_servico for each row execute function core.os_notificar();
alter publication supabase_realtime add table public.notificacoes;

-- criar_empresa passa a gravar o nome do administrador no perfil de profissional.
create or replace function public.criar_empresa(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_plano uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '28000'; end if;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, telefone, whatsapp, email, endereco, segmento, qtd_funcionarios, logo_path, chave_pix, garantia_padrao, horario_funcionamento, dados_comerciais)
  values (p->>'nome', p->>'responsavel', coalesce(p->>'doc_tipo','nenhum'), p->>'doc', p->>'telefone', p->>'whatsapp', p->>'email', coalesce(p->'endereco','{}'), p->>'segmento', nullif(p->>'qtd_funcionarios','')::int, p->>'logo_path', p->>'chave_pix', p->>'garantia_padrao', coalesce(p->'horario_funcionamento','{}'), coalesce(p->'dados_comerciais','{}'))
  returning id into v_id;
  insert into public.membros(empresa_id, user_id, papel, nome, telefone, whatsapp) values (v_id, auth.uid(), 'proprietario', p->>'responsavel', p->>'telefone', p->>'whatsapp');
  select id into v_plano from public.planos where codigo = 'profissional_ia';
  insert into public.assinaturas(empresa_id, plano_id, status, trial_fim) values (v_id, v_plano, 'trial', now() + interval '7 days');
  return v_id;
end $$;

revoke execute on function public.equipe_vagas(uuid), public.equipe_membros(uuid), public.equipe_salvar(uuid, uuid, jsonb), public.equipe_produtividade(uuid, date, date), public.meu_trabalho(uuid, date, date) from public, anon;
grant execute on function public.equipe_vagas(uuid), public.equipe_membros(uuid), public.equipe_salvar(uuid, uuid, jsonb), public.equipe_produtividade(uuid, date, date), public.meu_trabalho(uuid, date, date) to authenticated;
