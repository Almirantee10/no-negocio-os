-- Assinatura do responsável pela retirada (nome e CPF opcionais) e vínculo da assinatura do técnico a quem registrou.
alter table public.ordens_servico
  add column if not exists assinatura_cliente_nome text,
  add column if not exists assinatura_cliente_doc text,
  add column if not exists assinatura_tecnico_por uuid;
