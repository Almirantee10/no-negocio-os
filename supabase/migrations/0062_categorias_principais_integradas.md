# 0062 — Categorias principais integradas

- Colunas-lista de vínculo: `marcas_equipamento.tipos_ids`, `tipos_atendimento.categorias_ids/tipos_equipamento_ids`, `servicos_catalogo.categorias_ids` (+ `tipos_equipamento_ids` e `tipos_ids` já existentes), `empresas.cadastros_v2_em`.
- RPC `cadastros_semear_v2` (uma vez por empresa, aditiva, nunca restaura o que o cliente removeu): cria/vincula Agrícola, Celulares e Eletrodomésticos; migra Televisores para Eletrodomésticos; empresa nova começa só com as 3 categorias ativas.
- Gatilho `core.os_equip_cliente`: equipamento pertence ao cliente; atendimento e serviço compatíveis com o equipamento (LOS60/62/63).
- Gatilho `core.categoria_minimo_ativa`: sempre ao menos uma categoria principal ativa (LOS61).
