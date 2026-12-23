# 0053 — cadastros personalizáveis (aplicada via MCP: cadastros_tipos_equipamento_acessorios)
- `tipos_equipamento` e `acessorios` por empresa (RLS: leitura por membros; escrita com `config.editar`), nome único por empresa, `ordem`, `ativo`, acessórios com `tipos_ids`.
- `os_recebimento.acessorios_itens` (jsonb: id, nome, qtd, obs).
- Trigger `bloqueia_exclusao_cadastro`: tipo/acessório já usado em O.S. não pode ser excluído (só desativado).
- `empresas.modelos_base_ocultos text[]` (migração empresas_modelos_base_ocultos): modelos prontos de checklist ocultados pela empresa (`finalidade:nome`).
- `checklist_modelos.itens_inativos jsonb` (migração checklist_modelos_itens_inativos): itens desativados do modelo; `itens` guarda só os ativos usados nas O.S.
