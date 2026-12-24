-- Um CPF/CNPJ só pode estar em uma empresa (comparando só os números).
create unique index if not exists empresas_doc_uq on public.empresas ((regexp_replace(doc, '\D', '', 'g'))) where doc is not null and regexp_replace(doc, '\D', '', 'g') <> '';
