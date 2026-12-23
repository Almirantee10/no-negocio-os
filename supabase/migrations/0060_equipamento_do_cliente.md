# 0060 — Equipamento do cliente na O.S. e remoção da categoria de serviço

- `servicos_catalogo.categoria_id` agora é opcional (dados antigos preservados; nenhum serviço foi apagado).
- `servicos_catalogo.tipos_equipamento_ids`: serviços vinculados a tipos de equipamento (vazio = serviço geral).
- `equipamentos.tipo_equipamento_id` e `categoria_equipamento_id`.
- Trigger `core.os_equip_cliente`: o equipamento da O.S. precisa pertencer ao cliente e à empresa da O.S.
