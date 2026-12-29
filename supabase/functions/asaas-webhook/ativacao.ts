// Ativação de conta após pagamento confirmado: e-mail em português + link seguro (individual, com prazo e uso único, gerado pelo Supabase Auth).
// Cópia idêntica em asaas-webhook/, contratar/ e admin-acao/ (as funções são publicadas separadamente).
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

export const ASSUNTO = 'Pagamento confirmado! Ative sua conta no No Negócio O.S.';
export const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const APP = () => Deno.env.get('APP_URL') ?? 'https://app.nonegocioos.com.br';

export function emailAtivacaoHtml(o: { nome: string; plano: string; valor: number; email: string; link: string; suporte: string }): string {
  const verde = '#166534';
  const linha = (r: string, v: string) => `<tr><td style="padding:6px 0;color:#52525b;font-size:14px">${r}</td><td style="padding:6px 0;text-align:right;font-weight:700;font-size:14px;color:#0a0a0a">${v}</td></tr>`;
  const passo = (n: number, t: string) => `<tr><td style="width:30px;vertical-align:top;padding:5px 0"><div style="width:24px;height:24px;border-radius:12px;background:${verde};color:#fff;font-weight:700;font-size:13px;line-height:24px;text-align:center">${n}</div></td><td style="padding:5px 0 5px 8px;font-size:15px;color:#0a0a0a">${t}</td></tr>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(ASSUNTO)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="padding:24px 28px 8px"><img src="https://nonegocioos.com.br/logo-horizontal.png" alt="No Negócio O.S." width="190" style="display:block;border:0;height:auto"></td></tr>
<tr><td style="background:${verde};padding:22px 28px;color:#ffffff"><div style="font-size:24px;font-weight:800">Seu pagamento foi confirmado!</div><div style="font-size:15px;margin-top:4px">Seja bem-vindo ao No Negócio O.S.</div></td></tr>
<tr><td style="padding:24px 28px 0;font-size:15px;line-height:22px;color:#0a0a0a">Olá, ${esc(o.nome.split(' ')[0])}!<br><br>Sua assinatura foi confirmada e você está a poucos passos de começar a organizar seus atendimentos e ter uma gestão mais eficiente.</td></tr>
<tr><td style="padding:20px 28px 0"><div style="font-size:16px;font-weight:800;margin-bottom:6px">Informações da sua assinatura</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e4e4e7;border-bottom:1px solid #e4e4e7">${linha('Plano contratado', esc(o.plano))}${linha('Valor da assinatura', esc(brl(o.valor)) + ' por mês')}${linha('E-mail de acesso', esc(o.email))}${linha('Situação do pagamento', '<span style="color:' + verde + '">Confirmado</span>')}</table></td></tr>
<tr><td style="padding:22px 28px 0"><div style="font-size:16px;font-weight:800;margin-bottom:6px">Como começar a utilizar o aplicativo?</div>
<table role="presentation" cellpadding="0" cellspacing="0">${passo(1, 'Clique no botão abaixo para ativar sua conta.')}${passo(2, 'Crie sua senha de acesso.')}${passo(3, 'Complete o cadastro da sua empresa.')}${passo(4, 'Pronto! Comece a utilizar todas as funcionalidades do seu plano.')}</table></td></tr>
<tr><td align="center" style="padding:26px 28px 6px"><a href="${esc(o.link)}" style="display:inline-block;background:${verde};color:#ffffff;text-decoration:none;font-weight:800;font-size:16px;padding:15px 34px;border-radius:12px">ATIVAR MINHA CONTA</a></td></tr>
<tr><td style="padding:10px 28px 0;font-size:13px;color:#52525b;text-align:center">Utilize o mesmo e-mail informado no momento da contratação. Este link é pessoal, tem prazo de validade e só pode ser usado uma vez.</td></tr>
<tr><td style="padding:22px 28px 0;font-size:14px;line-height:21px;color:#0a0a0a">Caso tenha alguma dificuldade durante a ativação ou configuração inicial, nossa equipe está disponível para ajudar.</td></tr>
<tr><td align="center" style="padding:14px 28px 4px"><a href="${esc(o.suporte)}" style="display:inline-block;border:2px solid ${verde};color:${verde};text-decoration:none;font-weight:800;font-size:14px;padding:11px 26px;border-radius:12px">FALAR COM O SUPORTE</a></td></tr>
<tr><td style="padding:24px 28px 28px;font-size:14px;color:#0a0a0a;text-align:center;border-top:1px solid #e4e4e7;margin-top:20px"><div style="font-weight:800">Obrigado por escolher o No Negócio O.S.</div><div style="color:#52525b;margin-top:4px">Seu serviço organizado, seu negócio no controle.</div><div style="color:#a1a1aa;font-size:12px;margin-top:10px">No Negócio | Gestão mais eficiente</div></td></tr>
</table></td></tr></table></body></html>`;
}

type Ct = { id: string; email: string; nome: string; plano_codigo: string; valor: number | string; user_id: string | null; reenvios?: number };
const RESEND = 'https://api.resend.com/emails';

/** Garante o usuário (sem enviar e-mail) e devolve seu id. Conta existente nunca tem a senha alterada. */
export async function garantirUsuario(db: SupabaseClient, ct: Ct): Promise<{ uid: string; existente: boolean }> {
  if (ct.user_id) return { uid: ct.user_id, existente: true };
  const { data: ex } = await db.rpc('usuario_por_email', { p_email: ct.email });
  if (ex) return { uid: ex as string, existente: true };
  const { data, error } = await db.auth.admin.generateLink({ type: 'invite', email: ct.email, options: { redirectTo: APP(), data: { precisa_senha: true, nome: ct.nome } } });
  if (error || !data?.user) throw new Error('usuário: ' + (error?.message ?? 'falhou'));
  return { uid: data.user.id, existente: false };
}

/** Envia o e-mail de ativação. Com RESEND_API_KEY usa o modelo próprio em português; sem ela, usa o convite do Supabase Auth (modelo configurado no painel). */
export async function enviarAtivacao(db: SupabaseClient, ct: Ct): Promise<{ ok: boolean; via: string; erro?: string }> {
  const agora = new Date().toISOString();
  const { data: pl } = await db.from('planos').select('nome').eq('codigo', ct.plano_codigo).maybeSingle();
  const plano = (pl?.nome ?? ct.plano_codigo).toString().toUpperCase(); const valor = Number(ct.valor);
  const dadosConvite = { precisa_senha: true, nome: ct.nome, plano, valor: brl(valor), email_acesso: ct.email };
  try {
    const { data: au } = await db.auth.admin.getUserById(ct.user_id!);
    const confirmado = !!au?.user?.email_confirmed_at && au.user.user_metadata?.precisa_senha !== true;
    let via = 'supabase';
    const chave = Deno.env.get('RESEND_API_KEY')?.trim();
    if (chave) {
      let link: string | undefined;
      if (!confirmado) { const r = await db.auth.admin.generateLink({ type: 'invite', email: ct.email, options: { redirectTo: APP(), data: dadosConvite } }); link = r.data?.properties?.action_link; }
      if (!link) { const r = await db.auth.admin.generateLink({ type: 'recovery', email: ct.email, options: { redirectTo: APP() } }); link = r.data?.properties?.action_link; }
      if (!link) throw new Error('não foi possível gerar o link de ativação');
      const html = emailAtivacaoHtml({ nome: ct.nome, plano, valor, email: ct.email, link, suporte: Deno.env.get('SUPORTE_URL') ?? 'https://wa.me/5563992966374?text=Ol%C3%A1%21%20Preciso%20de%20ajuda%20com%20a%20ativa%C3%A7%C3%A3o%20da%20minha%20conta%20no%20No%20Neg%C3%B3cio%20O.S.' });
      const res = await fetch(RESEND, { method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('EMAIL_REMETENTE') ?? 'No Negócio O.S. <ativacao@nonegocioos.com.br>', to: [ct.email], subject: ASSUNTO, html }) });
      if (!res.ok) throw new Error(`envio ${res.status}: ${(await res.text()).slice(0, 160)}`);
      via = 'resend';
    } else if (!confirmado) {
      const { error } = await db.auth.admin.inviteUserByEmail(ct.email, { redirectTo: APP(), data: dadosConvite }); if (error) throw new Error(error.message);
    } else {
      const { createClient } = await import('jsr:@supabase/supabase-js@2');
      const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
      const { error } = await anon.auth.resetPasswordForEmail(ct.email, { redirectTo: APP() }); if (error) throw new Error(error.message);
    }
    await db.from('contratacoes').update({ email_status: 'enviado', email_erro: null, email_enviado_em: agora, atualizado_em: agora }).eq('id', ct.id);
    await db.rpc('integ_log', { p_origem: 'email', p_evento: 'ativacao_enviada', p_ok: true, p_detalhe: `E-mail de ativação enviado (${via}).`, p_contratacao: ct.id });
    return { ok: true, via };
  } catch (x) {
    const msg = (x as Error).message.replace(/re_[A-Za-z0-9_]{16,}/g, '[chave oculta]').slice(0, 300);
    await db.from('contratacoes').update({ email_status: 'falhou', email_erro: msg, atualizado_em: agora }).eq('id', ct.id);
    await db.rpc('integ_log', { p_origem: 'email', p_evento: 'ativacao_falhou', p_ok: false, p_detalhe: msg, p_contratacao: ct.id });
    return { ok: false, via: 'erro', erro: msg };
  }
}
