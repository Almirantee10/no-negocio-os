-- Defesa em profundidade: o visitante anônimo não precisa de direito direto em tabelas (a página pública usa funções do servidor).
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
