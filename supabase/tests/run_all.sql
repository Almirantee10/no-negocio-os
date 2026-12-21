-- Executa todos os testes. Cada teste termina com RAISE 'TESTES_OK' (rollback); qualquer outra mensagem e falha.
do $$ declare t text; res text := ''; begin
 foreach t in array array['clientes','os','orcamentos','agenda','financeiro','catalogo','itens','storage','dashboard','ia'] loop
  begin execute format('select tests.%I()', t); res := res || t || '=NAO_TERMINOU; ';
  exception when others then res := res || t || '=' || sqlerrm || '; '; end;
 end loop;
 raise exception 'RESULTADO: %', res; end $$;
