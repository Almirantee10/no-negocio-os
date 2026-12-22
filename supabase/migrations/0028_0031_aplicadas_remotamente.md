Aplicadas no projeto remoto via MCP (SQL completo no histórico de migrações do Supabase):
- 0028_permissoes_restantes_equipe_filtros: orcamento.criar, cliente.ver_todos (RLS de clientes: vinculados ao técnico), preco.alterar e estoque.ver (chaves),
  equipe_salvar com as novas chaves, equipe_produtividade com filtros cliente/tipo, equipe_atividades (histórico).
- 0029_equipe_atividades_fix: coluna pago_em em equipe_atividades.
- 0030_financeiro_rentabilidade_fluxo_limites: membros.custo_hora/comissao_pct (equipe_custos), empresas.desconto_max_valor (limite aplicado em core.os_permissoes_finas),
  fin_rentabilidade, fin_fluxo_contas, fin_projetado.
- 0031_fin_rentabilidade_tipo: numero bigint em fin_rentabilidade.
