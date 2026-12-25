-- Central administrativa: implantação, usuários, atividades, funcionalidades, chamados e saúde do sistema (somente metadados e contagens).
create or replace function public.admin_implantacao() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'etapas', jsonb_build_array(
      (a.status in ('ativa','cortesia','liberada_manual') or exists (select 1 from public.assinatura_pagamentos p where p.empresa_id = e.id and p.status = 'confirmado')),
      (o.id is not null and (u.invited_at is not null or u.confirmation_sent_at is not null or u.email_confirmed_at is not null)),
      (u.email_confirmed_at is not null),
      (u.encrypted_password is not null and u.encrypted_password <> ''),
      (u.last_sign_in_at is not null),
      (e.doc is not null and coalesce(e.endereco->>'cidade','') <> ''),
      exists (select 1 from public.clientes c where c.empresa_id = e.id),
      exists (select 1 from public.equipamentos q where q.empresa_id = e.id),
      exists (select 1 from public.ordens_servico s where s.empresa_id = e.id),
      exists (select 1 from public.ordens_servico s where s.empresa_id = e.id and s.status = 'concluida'))))
    from public.empresas e
    left join public.assinaturas a on a.empresa_id = e.id
    left join lateral (select m.user_id id from public.membros m where m.empresa_id = e.id and m.papel = 'proprietario' order by m.criado_em limit 1) o on true
    left join auth.users u on u.id = o.id), '[]'::jsonb);
end $$;

create or replace function public.admin_usuarios() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'empresa_id', m.empresa_id, 'nome', m.nome, 'email', coalesce(m.email_contato, u.email), 'papel', m.papel, 'atende', m.atende,
      'ativo', m.ativo, 'cargo', m.cargo, 'criado_em', m.criado_em, 'primeiro_acesso', u.created_at, 'ultimo_acesso', u.last_sign_in_at,
      'os_criadas', (select count(*) from public.auditoria x where x.user_id = m.user_id and x.empresa_id = m.empresa_id and x.tabela = 'ordens_servico' and x.acao = 'INSERT'))
      order by u.last_sign_in_at desc nulls last)
    from public.membros m join auth.users u on u.id = m.user_id), '[]'::jsonb);
end $$;

create or replace function public.admin_atividades(p_limite integer default 200, p_empresa uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('historico.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('em', x.em, 'empresa_id', x.empresa_id, 'user_id', x.user_id, 'nome', m.nome, 'tabela', x.tabela, 'acao', x.acao) order by x.em desc)
    from (select * from public.auditoria where (p_empresa is null or empresa_id = p_empresa) order by em desc limit least(coalesce(p_limite, 200), 500)) x
    left join public.membros m on m.user_id = x.user_id and m.empresa_id = x.empresa_id), '[]'::jsonb);
end $$;

create or replace function public.admin_funcionalidades() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return jsonb_build_object('empresas_total', (select count(*) from public.empresas), 'itens', coalesce((select jsonb_agg(jsonb_build_object('chave', chave, 'empresas', emp, 'usuarios', usr, 'registros', n, 'ultimo', ult, 'registros_30d', n30, 'registros_7d', n7) order by n desc)
    from (select chave, count(distinct empresa_id) emp, count(distinct usr) usr, count(*) n, max(em) ult, count(*) filter (where em >= now() - interval '30 days') n30, count(*) filter (where em >= now() - interval '7 days') n7
      from (
        select 'os' chave, empresa_id, null::uuid usr, criado_em em from public.ordens_servico
        union all select 'orcamentos', empresa_id, criado_por, criado_em from public.orcamentos
        union all select 'agenda', empresa_id, tecnico_id, criado_em from public.agendamentos
        union all select 'clientes', empresa_id, null, criado_em from public.clientes
        union all select 'equipamentos', empresa_id, null, criado_em from public.equipamentos
        union all select 'horas', empresa_id, user_id, criado_em from public.os_apontamentos
        union all select 'km', empresa_id, user_id, criado_em from public.os_deslocamentos
        union all select 'fotos', empresa_id, criado_por, criado_em from public.os_midias
        union all select 'financeiro', empresa_id, null, criado_em from public.contas_receber
        union all select 'preventiva', empresa_id, criado_por, criado_em from public.manutencoes_preventivas
        union all select 'catalogo', empresa_id, null, criado_em from public.servicos_catalogo) t group by chave) z), '[]'::jsonb));
end $$;

create or replace function public.admin_chamados() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'empresa_id', c.empresa_id, 'empresa', e.nome, 'whatsapp', e.whatsapp, 'solicitante', m.nome, 'assunto', c.assunto, 'mensagem', c.mensagem, 'status', c.status, 'criado_em', c.criado_em) order by c.criado_em desc)
    from public.suporte_chamados c join public.empresas e on e.id = c.empresa_id left join public.membros m on m.user_id = c.user_id and m.empresa_id = c.empresa_id), '[]'::jsonb);
end $$;
create or replace function public.admin_chamado_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare v_emp uuid;
begin
  perform core.exigir_admin('empresas.ver');
  if p_status not in ('aberto','em_andamento','resolvido') then raise exception 'status inválido'; end if;
  update public.suporte_chamados set status = p_status where id = p_id returning empresa_id into v_emp;
  if v_emp is null then raise exception 'chamado não encontrado'; end if;
  perform public.admin_log(v_emp, 'chamado_status', 'Chamado de suporte marcado como ' || p_status, jsonb_build_object('chamado', p_id, 'status', p_status));
end $$;

create or replace function public.admin_saude() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform core.exigir_admin('empresas.ver');
  return jsonb_build_object('agora', now(), 'banco_ok', true,
    'armazenamento_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'arquivos', (select count(*) from storage.objects),
    'falhas_7d', (select count(*) from public.integracao_falhas where criado_em > now() - interval '7 days'),
    'falhas_por_origem', coalesce((select jsonb_agg(jsonb_build_object('origem', origem, 'n', n)) from (select origem, count(*) n from public.integracao_falhas where criado_em > now() - interval '7 days' group by 1) x), '[]'::jsonb),
    'ultima_falha', (select max(criado_em) from public.integracao_falhas),
    'ultimo_pagamento_asaas', (select max(criado_em) from public.assinatura_pagamentos),
    'pagamentos_pendentes', (select count(*) from public.assinatura_pagamentos where status in ('pendente','vencido')));
end $$;
revoke all on function public.admin_implantacao(), public.admin_usuarios(), public.admin_atividades(integer,uuid), public.admin_funcionalidades(), public.admin_chamados(), public.admin_chamado_status(uuid,text), public.admin_saude() from public, anon;
grant execute on function public.admin_implantacao(), public.admin_usuarios(), public.admin_atividades(integer,uuid), public.admin_funcionalidades(), public.admin_chamados(), public.admin_chamado_status(uuid,text), public.admin_saude() to authenticated;
