import { createClient } from 'jsr:@supabase/supabase-js@2';

// Recebe do Resend o aviso "email.received" (e-mail chegando em suporte@nonegocioos.com.br), confere a assinatura do aviso,
// busca o texto da mensagem e grava na caixa de entrada da Central Administrativa. Só texto é guardado (nunca HTML de terceiros).
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
function igual(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function assinaturaValida(corpo: string, h: Headers, segredo: string) {
  const id = h.get('svix-id'), ts = h.get('svix-timestamp'), sig = h.get('svix-signature');
  if (!id || !ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 600) return false;
  const chave = Uint8Array.from(atob(segredo.replace(/^whsec_/, '')), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${id}.${ts}.${corpo}`)));
  const esperado = btoa(String.fromCharCode(...mac));
  return sig.split(' ').some((p) => igual(p.split(',')[1] ?? '', esperado));
}
const semHtml = (h: string) => h.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/tr>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\n{3,}/g, '\n\n').trim();
const parte = (s: string) => { const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/); return m ? { nome: m[1].trim() || null, email: m[2].trim() } : { nome: null, email: s.trim() }; };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const segredo = Deno.env.get('RESEND_WEBHOOK_SECRET');
  if (!segredo) return json({ erro: 'não configurado' }, 503);
  const corpo = await req.text();
  if (!(await assinaturaValida(corpo, req.headers, segredo).catch(() => false))) return json({ erro: 'não autorizado' }, 401);
  let ev: any; try { ev = JSON.parse(corpo); } catch { return json({ erro: 'requisição inválida' }, 400); }
  if (ev.type !== 'email.received') return json({ ok: true, ignorado: ev.type });
  const d = ev.data ?? {};
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let texto: string | null = null; let erro: string | null = null;
  const chave = Deno.env.get('RESEND_API_KEY');
  if (!chave) erro = 'RESEND_API_KEY não configurada no Supabase: só o cabeçalho foi salvo.';
  else {
    try {
      const r = await fetch(`https://api.resend.com/emails/receiving/${d.email_id}`, { headers: { Authorization: `Bearer ${chave}`, 'User-Agent': 'no-negocio-os' } });
      if (!r.ok) throw new Error(`Resend ${r.status}`);
      const m = await r.json(); texto = (m.text && String(m.text).trim()) || (m.html ? semHtml(String(m.html)) : null);
    } catch (x) { erro = 'Não foi possível buscar o texto: ' + (x as Error).message; }
  }
  const de = parte(String(d.from ?? ''));
  const { error } = await db.rpc('registrar_email_recebido', { p_resend_id: String(d.email_id ?? ev.created_at ?? crypto.randomUUID()), p_de: de.email, p_de_nome: de.nome, p_para: Array.isArray(d.to) ? d.to.join(', ') : String(d.to ?? ''), p_assunto: String(d.subject ?? '(sem assunto)'), p_texto: texto, p_anexos: Array.isArray(d.attachments) ? d.attachments.length : 0, p_erro: erro });
  if (error) { console.error('email-entrada', error.message); return json({ erro: 'tente novamente' }, 500); }
  return json({ ok: true });
});
