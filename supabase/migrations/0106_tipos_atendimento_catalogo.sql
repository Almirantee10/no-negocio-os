-- Tipos de atendimento passam a ser gerenciados por quem gerencia o catálogo (administradores), como a tela já informa; sem liberar dados da empresa nem bancários.
drop policy if exists tipos_atendimento_w on public.tipos_atendimento;
create policy tipos_atendimento_w on public.tipos_atendimento for all
  using (core.tem_permissao(empresa_id, 'config.editar') or core.tem_permissao(empresa_id, 'catalogo.gerenciar'))
  with check (core.tem_permissao(empresa_id, 'config.editar') or core.tem_permissao(empresa_id, 'catalogo.gerenciar'));
