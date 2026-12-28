-- Publicação aceita CPF ou CNPJ (o campo continua chamado cnpj) e pede "nome ou razão social".
create or replace function public.admin_legal_publicar(p_tipo text, p_versao int) returns void language plpgsql security definer set search_path = public as $$
declare d record; c record;
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  select * into d from documentos_legais where tipo = p_tipo and versao = p_versao;
  if not found then raise exception 'versão não encontrada'; end if;
  if d.conteudo ~ '\[(DEFINIR|CONFIRMAR)' then raise exception 'O texto ainda tem pontos marcados com [DEFINIR] ou [CONFIRMAR]. Resolva-os e passe pela revisão jurídica antes de publicar.'; end if;
  select * into c from config_legal where id = 1;
  if coalesce(c.razao_social, '') = '' or coalesce(c.cnpj, '') = '' or coalesce(c.endereco, '') = '' or coalesce(c.email_atendimento, '') = '' then
    raise exception 'Preencha os dados oficiais (nome ou razão social, CPF ou CNPJ, endereço e e-mail de atendimento) antes de publicar.'; end if;
  update documentos_legais set status = 'arquivado' where tipo = p_tipo and status = 'publicado';
  update documentos_legais set status = 'publicado', publicado_em = now(), atualizado_em = now() where id = d.id;
end $$;
