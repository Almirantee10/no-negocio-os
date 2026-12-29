-- 0104 — Categorias principais escolhidas no cadastro (Agrícola, Celulares, Eletrodomésticos).
alter table public.empresas add column if not exists categorias_principais_iniciais text[];
comment on column public.empresas.categorias_principais_iniciais is 'Categorias principais (Agrícola, Celulares, Eletrodomésticos) escolhidas no cadastro. Aplicadas uma única vez na primeira abertura dos Cadastros; depois limpa (null).';
