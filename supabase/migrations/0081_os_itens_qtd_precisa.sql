-- Horas trabalhadas sem arredondamento antes do cálculo financeiro: 00:02:03 × R$ 500/h = R$ 17,08 (com 4 casas dava R$ 17,10).
-- A quantidade passa a ter 8 casas; o valor de cada linha continua arredondado a 2 casas (round(qtd*valor_unit,2)) na view os_totais.
drop view if exists public.os_totais;
alter table public.os_itens alter column qtd type numeric(16,8);
create view public.os_totais with (security_invoker = true) as
 SELECT o.id AS os_id,
    o.empresa_id,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)) FILTER (WHERE i.tipo = 'servico'), 0) AS mao_obra,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)) FILTER (WHERE i.tipo = 'peca'), 0) AS pecas,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)) FILTER (WHERE i.tipo = 'material'), 0) AS materiais,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)) FILTER (WHERE i.tipo = 'deslocamento'), 0) AS deslocamento,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)) FILTER (WHERE i.tipo = 'despesa'), 0) AS despesas,
    COALESCE(sum(round(i.qtd * i.valor_unit, 2)), 0) AS subtotal,
    o.desconto,
    GREATEST(COALESCE(sum(round(i.qtd * i.valor_unit, 2)), 0) - o.desconto + o.acrescimo, 0) AS total,
    COALESCE(sum(round(i.qtd * i.custo_unit, 2)), 0) AS custo,
    GREATEST(COALESCE(sum(round(i.qtd * i.valor_unit, 2)), 0) - o.desconto + o.acrescimo, 0) - COALESCE(sum(round(i.qtd * i.custo_unit, 2)), 0) AS margem,
    o.acrescimo,
    o.valor_negociado
   FROM ordens_servico o
     LEFT JOIN os_itens i ON i.os_id = o.id
  GROUP BY o.id;
grant select on public.os_totais to anon, authenticated, service_role;
