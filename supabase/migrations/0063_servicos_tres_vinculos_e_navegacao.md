# 0063 — Serviços com três vínculos, semente v3 e navegação por etapas

- Serviços de assistência que misturavam categorias foram separados (o original fica com a primeira categoria; as demais ganharam cópia "Nome (Categoria)"); nada foi excluído. Cada serviço mantém só equipamentos e atendimentos da(s) sua(s) categoria(s).
- Gatilho `core.os_equip_cliente`: o tipo de atendimento e o serviço precisam ser compatíveis com categoria + equipamento (+ atendimento no caso do serviço) — LOS62/LOS63.
- `empresas.cadastros_v3_em` e RPC `cadastros_semear_v3` (aditiva, uma vez por empresa): atendimento "Revisão" e serviços de revisão específicos por equipamento nas 3 categorias.
- O.S. (app): botões Voltar / Salvar e avançar por etapa, indicadores verde/amarelo/cinza; agronegócio não pergunta mais modalidade na abertura (hora corrida por padrão; KM e mão de obra definem o modo ao apontar).
