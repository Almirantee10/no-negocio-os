-- O cadastro entra direto no app (teste grátis); a confirmação do e-mail passa a ser uma etapa posterior, com prazo de 30 dias.
-- Quem já tinha e-mail confirmado no Supabase Auth fica como verificado. Nada é apagado.
create table if not exists public.email_verificacao (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verificado_em timestamptz,
  token_hash text,
  token_expira_em timestamptz,
  enviado_em timestamptz,
  envios int not null default 0,
  criado_em timestamptz not null default now()
);
alter table public.email_verificacao enable row level security; -- sem políticas: só funções (SECURITY DEFINER) e Edge Functions com service role acessam
revoke all on public.email_verificacao from anon, authenticated;

insert into public.email_verificacao (user_id, verificado_em)
select u.id, u.email_confirmed_at from auth.users u where u.email_confirmed_at is not null
on conflict (user_id) do nothing;

-- Estado para o aviso do app. "exigido" só para quem criou a conta pelo cadastro (com empresa_nome); equipe convidada não vê o aviso.
create or replace function public.email_verificacao_estado() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'exigido', coalesce(u.raw_user_meta_data ? 'empresa_nome', false),
    'verificado', ev.verificado_em is not null,
    'prazo_em', u.created_at + interval '30 days',
    'email', u.email)
  from auth.users u left join public.email_verificacao ev on ev.user_id = u.id
  where u.id = auth.uid();
$$;
revoke all on function public.email_verificacao_estado() from public, anon;
grant execute on function public.email_verificacao_estado() to authenticated;
