-- Quais informações de horas/quilometragem aparecem para o cliente no PDF.
alter table public.empresas add column if not exists pdf_mostrar_horas boolean not null default true, add column if not exists pdf_mostrar_km boolean not null default true;
