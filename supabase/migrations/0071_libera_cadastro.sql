-- Contratação liberada (decisão do dono do produto): o bloqueio de cadastro passa a valer só para datas futuras já vencidas, ou seja, não bloqueia mais.
create or replace function public.bloquear_cadastro_pre_lancamento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if now() < timestamptz '2026-12-24 00:00:00-03' and coalesce(new.raw_user_meta_data->>'crm','') <> 'true' then
    raise exception 'Cadastro indisponível no momento.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.bloquear_cadastro_pre_lancamento() from public, anon, authenticated;
