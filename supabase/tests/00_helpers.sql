-- Helpers dos testes SQL. Aplicar em um projeto de TESTE (nao em producao).
create schema if not exists tests;
grant usage on schema tests to authenticated;
create or replace function tests.as_admin() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
create or replace function tests.as_user(u uuid) returns void language plpgsql as $$ begin perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); execute 'set local role authenticated'; end $$;
create or replace function tests.mk_empresa(u uuid, nome text default 'Emp') returns uuid language plpgsql as $$ declare e uuid; begin perform tests.as_user(u); e := public.criar_empresa(json_build_object('nome',nome,'responsavel','R')::jsonb); perform tests.as_admin(); return e; end $$;
create or replace function tests.mk_user() returns uuid language sql as $$ insert into auth.users(id,email) values (gen_random_uuid(), gen_random_uuid()::text||'@t.com') returning id $$;
grant execute on all functions in schema tests to authenticated;
