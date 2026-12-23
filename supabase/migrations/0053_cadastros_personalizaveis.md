# 0053 — cadastros personalizáveis (aplicada via MCP: cadastros_tipos_equipamento_acessorios)
- `tipos_equipamento` e `acessorios` por empresa (RLS: leitura por membros; escrita com `config.editar`), nome único por empresa, `ordem`, `ativo`, acessórios com `tipos_ids`.
- `os_recebimento.acessorios_itens` (jsonb: id, nome, qtd, obs).
- Trigger `bloqueia_exclusao_cadastro`: tipo/acessório já usado em O.S. não pode ser excluído (só desativado).
- `empresas.modelos_base_ocultos text[]` (migração empresas_modelos_base_ocultos): modelos prontos de checklist ocultados pela empresa (`finalidade:nome`).
- `checklist_modelos.itens_inativos jsonb` (migração checklist_modelos_itens_inativos): itens desativados do modelo; `itens` guarda só os ativos usados nas O.S.

# 0054 — categorias, marcas/modelos, semente (migrações: cadastros_categorias_marcas_modelos_semente, cadastros_semear_fix_json_null)
- `categorias_equipamento`, `marcas_equipamento` (por categoria), `modelos_equipamento` (por marca); `tipos_equipamento.categoria_id`, `acessorios.categoria_id` (nome único por categoria).
- `checklist_modelos.finalidade`: entrada, diagnostico, reparo, qualidade (Testes e qualidade), entrega.
- `os_recebimento.marca/modelo` (opcionais). `empresas.cadastros_semeados_em`.
- RPC `cadastros_semear(p_empresa, p_dados)`: copia o catálogo padrão (src/lib/catalogoPadrao.ts) UMA vez por empresa; nunca restaura itens excluídos/desativados.

# 0055 — vínculo individual tipo ↔ acessório (migração tipo_acessorios_vinculo_individual)
- `tipo_acessorios (tipo_id, acessorio_id, ordem)` N:N por empresa (RLS config.editar). Migrou os vínculos antigos (`acessorios.tipos_ids`; sem vínculo = todos os tipos da categoria). `acessorios.tipos_ids` ficou obsoleto.
- `cadastros_semear` agora cria os vínculos (listas próprias para Receptor GPS, Monitor de plantio e Chicote elétrico).
