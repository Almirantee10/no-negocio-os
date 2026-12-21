-- Contato principal = WhatsApp. Outros contatos (nome + numero) ficam em jsonb. A coluna telefone permanece por compatibilidade, sem uso nos formularios.
alter table public.clientes add column if not exists contatos jsonb not null default '[]'::jsonb;
alter table public.empresas add column if not exists contatos jsonb not null default '[]'::jsonb;
alter table public.clientes add constraint clientes_contatos_array check (jsonb_typeof(contatos) = 'array' and jsonb_array_length(contatos) <= 10);
alter table public.empresas add constraint empresas_contatos_array check (jsonb_typeof(contatos) = 'array' and jsonb_array_length(contatos) <= 10);
