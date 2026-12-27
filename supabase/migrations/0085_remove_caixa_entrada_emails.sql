-- Atendimento passa a ser só por WhatsApp: remove a caixa de entrada de e-mails.
drop function if exists public.admin_emails(text);
drop function if exists public.admin_email_status(uuid, text);
drop function if exists public.registrar_email_recebido(text, text, text, text, text, text, int, text);
drop table if exists public.emails_recebidos;
