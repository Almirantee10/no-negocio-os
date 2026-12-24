-- Sem teste grátis: toda empresa nova nasce "aguardando_pagamento" (somente leitura) até o pagamento ser confirmado pelo Asaas.
create or replace function public.criar_empresa(p jsonb)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_plano uuid;
begin
  if auth.uid() is null then raise exception 'não autenticado' using errcode = '28000'; end if;
  insert into public.empresas(nome, responsavel, doc_tipo, doc, telefone, whatsapp, email, endereco, segmento, qtd_funcionarios, logo_path, chave_pix, garantia_padrao, horario_funcionamento, dados_comerciais)
  values (p->>'nome', p->>'responsavel', coalesce(p->>'doc_tipo','nenhum'), p->>'doc', p->>'telefone', p->>'whatsapp', p->>'email', coalesce(p->'endereco','{}'), p->>'segmento', nullif(p->>'qtd_funcionarios','')::int, p->>'logo_path', p->>'chave_pix', p->>'garantia_padrao', coalesce(p->'horario_funcionamento','{}'), coalesce(p->'dados_comerciais','{}'))
  returning id into v_id;
  insert into public.membros(empresa_id, user_id, papel, nome, telefone, whatsapp) values (v_id, auth.uid(), 'proprietario', p->>'responsavel', p->>'telefone', p->>'whatsapp');
  select id into v_plano from public.planos where codigo = 'pro';
  insert into public.assinaturas(empresa_id, plano_id, status, trial_inicio, trial_fim) values (v_id, v_plano, 'aguardando_pagamento', null, null);
  return v_id;
end $function$;
update public.configuracao_plataforma set trial_dias = 0;
