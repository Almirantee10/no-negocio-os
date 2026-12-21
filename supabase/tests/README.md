# Testes SQL
Aplicar `00_helpers.sql` e depois cada arquivo em um projeto de TESTE (nunca producao), rodar `run_all.sql`.
Cada teste termina com `RAISE EXCEPTION 'TESTES_OK'` (rollback); qualquer outra mensagem e falha.
Resultado esperado: todos `=TESTES_OK`. Migracoes adicionais aplicadas no projeto remoto: 0008b/0008c (patches de 0008) nao exportadas separadamente.
