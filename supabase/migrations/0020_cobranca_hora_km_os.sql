-- Cobrança automática por O.S.: null = segue o padrão da empresa (exceto O.S. vinda de orçamento aprovado, que nunca muda sem ação do usuário).
alter table public.ordens_servico add column if not exists cobrar_hora boolean, add column if not exists cobrar_km boolean;
