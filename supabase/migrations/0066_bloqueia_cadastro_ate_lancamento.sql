-- Cadastros de novas contas só abrem no lançamento: 15/01/2027 às 18h (Brasília). Contas criadas pelo CRM (metadata crm=true) são exceção.
create or replace function public.bloquear_cadastro_pre_lancamento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if now() < timestamptz '2027-01-15 18:00:00-03' and coalesce(new.raw_user_meta_data->>'crm','') <> 'true' then
    raise exception 'Cadastro disponível a partir de 15/01/2027, às 18h.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.bloquear_cadastro_pre_lancamento() from public, anon, authenticated;
drop trigger if exists bloquear_cadastro_pre_lancamento on auth.users;
create trigger bloquear_cadastro_pre_lancamento before insert on auth.users for each row execute function public.bloquear_cadastro_pre_lancamento();
