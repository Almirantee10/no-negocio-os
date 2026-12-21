# Testes SQL
Aplicar `00_helpers.sql` e depois cada arquivo em um projeto de TESTE (nunca producao), rodar `run_all.sql`.
Cada teste termina com `RAISE EXCEPTION 'TESTES_OK'` (rollback); qualquer outra mensagem e falha.
