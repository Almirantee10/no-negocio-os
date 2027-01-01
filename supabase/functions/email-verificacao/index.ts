import { createClient } from 'jsr:@supabase/supabase-js@2';

// Confirmação de e-mail posterior ao cadastro (prazo de 30 dias). "enviar": exige login e manda o link; "confirmar": o link do e-mail (sem login).
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const APP = () => Deno.env.get('APP_URL') ?? 'https://app.nonegocioos.com.br';
const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((x) => x.toString(16).padStart(2, '0')).join('');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function html(nome: string, link: string) {
  return `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#18251D"><h2 style="color:#143D2C">Confirme seu e-mail</h2><p>Olá, ${esc(nome)}!</p><p>Toque no botão para confirmar o e-mail da sua conta no NO NEGÓCIO O.S.</p><p style="margin:24px 0"><a href="${link}" style="background:#143D2C;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Confirmar e-mail</a></p><p style="font-size:13px;color:#65736B">Se o botão não abrir, copie este endereço no navegador:<br>${esc(link)}</p><p style="font-size:13px;color:#65736B">Se você não criou esta conta, ignore esta mensagem.</p></div>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'metodo nao permitido' }, 405);
  let b: { acao?: string; token?: string }; try { b = await req.json(); } catch { return json({ erro: 'requisicao invalida' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  if (b.acao === 'confirmar') {
    if (!/^[0-9a-f]{64}$/.test(b.token ?? '')) return json({ erro: 'Link inválido.' }, 400);
    const { data: r } = await db.from('email_verificacao').select('user_id,verificado_em,token_expira_em').eq('token_hash', await sha256(b.token!)).maybeSingle();
    if (!r) return json({ erro: 'Este link não é mais válido. Peça um novo dentro do aplicativo.' }, 400);
    if (r.verificado_em) return json({ ok: true, ja: true });
    if (!r.token_expira_em || new Date(r.token_expira_em).getTime() < Date.now()) return json({ erro: 'Este link expirou. Peça um novo dentro do aplicativo.' }, 400);
    const { error } = await db.from('email_verificacao').update({ verificado_em: new Date().toISOString(), token_hash: null, token_expira_em: null }).eq('user_id', r.user_id);
    if (error) return json({ erro: 'Não foi possível confirmar agora. Tente novamente.' }, 500);
    return json({ ok: true });
  }

  if (b.acao === 'enviar') {
    const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'nao autenticado' }, 401);
    const { data: u } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, '')); if (!u?.user?.email) return json({ erro: 'nao autenticado' }, 401);
    const { data: r } = await db.from('email_verificacao').select('verificado_em,enviado_em,envios').eq('user_id', u.user.id).maybeSingle();
    if (r?.verificado_em) return json({ ok: true, ja: true });
    if (r?.enviado_em && Date.now() - new Date(r.enviado_em).getTime() < 60_000) return json({ erro: 'Aguarde um minuto para pedir outro e-mail.' }, 429);
    if ((r?.envios ?? 0) >= 10) return json({ erro: 'Limite de envios atingido. Fale com o suporte pelo WhatsApp.' }, 429);
    const chave = Deno.env.get('RESEND_API_KEY')?.trim(); if (!chave) return json({ erro: 'O envio de e-mail não está configurado.' }, 503);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) => x.toString(16).padStart(2, '0')).join('');
    const agora = new Date().toISOString();
    const { error: e1 } = await db.from('email_verificacao').upsert({ user_id: u.user.id, token_hash: await sha256(token), token_expira_em: new Date(Date.now() + 7 * 86400_000).toISOString(), enviado_em: agora, envios: (r?.envios ?? 0) + 1 }, { onConflict: 'user_id' });
    if (e1) return json({ erro: 'Não foi possível enviar agora. Tente novamente.' }, 500);
    const nome = String(u.user.user_metadata?.nome ?? '').split(' ')[0] || 'tudo bem';
    const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('EMAIL_REMETENTE') ?? 'No Negócio O.S. <ativacao@nonegocioos.com.br>', to: [u.user.email], subject: 'Confirme seu e-mail - NO NEGÓCIO O.S.', html: html(nome, `${APP()}/confirmar-email?t=${token}`) }) });
    if (!res.ok) { console.error('resend', res.status); return json({ erro: 'Não foi possível enviar o e-mail agora. Tente de novo em instantes.' }, 502); }
    return json({ ok: true });
  }
  return json({ erro: 'requisicao invalida' }, 400);
});
