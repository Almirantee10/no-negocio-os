import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

// limite simples por IP (por instância): 30 req/min
const hits = new Map<string, { n: number; t: number }>();
function limitado(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) { hits.set(ip, { n: 1, t: now }); return false; }
  h.n++; return h.n > 30;
}

// SVG vindo do navegador do cliente: só traços simples; rejeita qualquer coisa executável.
function svgSeguro(s: string) {
  if (typeof s !== 'string' || s.length < 40 || s.length > 200_000) return false;
  if (!/^\s*<svg[\s>]/i.test(s)) return false;
  return !/<script|<foreignObject|<iframe|<image|<use|javascript:|\bon\w+\s*=|<!ENTITY|<!DOCTYPE/i.test(s);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'x';
  if (limitado(ip)) return json({ erro: 'muitas tentativas' }, 429);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // Limite compartilhado entre instâncias (banco): por IP e por token. Se o banco falhar, o limite em memória acima continua valendo.
  const livre = async (chave: string, max: number, seg: number) => { const r = await db.rpc('limite_pub', { p_chave: chave, p_max: max, p_janela_seg: seg }); return r.error ? true : r.data === true; };
  if (!(await livre(`portal-ip:${ip}`, 120, 600))) return json({ erro: 'muitas tentativas' }, 429);

  let body: { token?: string; acao?: string; nome?: string; svg?: string; doc?: string; consent?: boolean };
  try { body = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const token = typeof body.token === 'string' ? body.token : '';
  if (token.length < 32 || token.length > 128) return json({ erro: 'não encontrado' }, 404);
  if (!(await livre(`portal-tk:${token.slice(0, 40)}`, 200, 600))) return json({ erro: 'muitas tentativas' }, 429);

  let res;
  if (body.acao === 'ver') res = await db.rpc('portal_orcamento', { p_token: token });
  else if (body.acao === 'acompanhar') res = await db.rpc('portal_acompanhar', { p_token: token });
  else if (body.acao === 'os_ver') res = await db.rpc('portal_os_final', { p_token: token });
  else if (body.acao === 'os_assinar') {
    if (!svgSeguro(body.svg ?? '')) return json({ erro: 'assinatura inválida' }, 400);
    const alvo = await db.rpc('portal_os_assinar_alvo', { p_token: token });
    if (alvo.error) return json({ erro: 'falha ao processar' }, 500);
    if (!alvo.data) return json({ erro: 'não encontrado' }, 404);
    const path = `${alvo.data.empresa_id}/${alvo.data.os_id}/assinatura-cliente-remota-${Date.now()}.svg`;
    const up = await db.storage.from('midias').upload(path, new Blob([body.svg!], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' });
    if (up.error) return json({ erro: 'falha ao processar' }, 500);
    res = await db.rpc('portal_os_assinar', { p_token: token, p_nome: (body.nome ?? '').slice(0, 120), p_path: path });
    if (res.error || !res.data) await db.storage.from('midias').remove([path]);
  }
  else if (body.acao === 'ret_ver') res = await db.rpc('portal_retirada_ver', { p_token: token });
  else if (body.acao === 'ret_assinar') {
    if (!svgSeguro(body.svg ?? '')) return json({ erro: 'assinatura inválida' }, 400);
    const alvo = await db.rpc('portal_retirada_alvo', { p_token: token });
    if (alvo.error) return json({ erro: 'falha ao processar' }, 500);
    if (!alvo.data) return json({ erro: 'não encontrado' }, 404);
    const path = `${alvo.data.empresa_id}/${alvo.data.os_id}/assinatura-retirada-remota-${Date.now()}.svg`;
    const up = await db.storage.from('midias').upload(path, new Blob([body.svg!], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' });
    if (up.error) return json({ erro: 'falha ao processar' }, 500);
    res = await db.rpc('portal_retirada_assinar', { p_token: token, p_nome: (body.nome ?? '').slice(0, 120), p_path: path });
    if (res.error || !res.data) await db.storage.from('midias').remove([path]);
  }
  else if (body.acao === 'orc_assinar') {
    // Aprovação do orçamento com assinatura (nome, CPF opcional, consentimento). O desenho é validado e guardado em arquivo privado.
    if (!svgSeguro(body.svg ?? '')) return json({ erro: 'assinatura inválida' }, 400);
    const alvo = await db.rpc('portal_orcamento_assinar_alvo', { p_token: token });
    if (alvo.error) return json({ erro: 'falha ao processar' }, 500);
    if (!alvo.data) return json({ erro: 'não encontrado' }, 404);
    const path = `${alvo.data.empresa_id}/orcamentos/${alvo.data.orc_id}/assinatura-cliente-${Date.now()}.svg`;
    const up = await db.storage.from('midias').upload(path, new Blob([body.svg!], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' });
    if (up.error) return json({ erro: 'falha ao processar' }, 500);
    const ipHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)))).map((x) => x.toString(16).padStart(2, '0')).join('');
    res = await db.rpc('portal_orcamento_assinar', { p_token: token, p_nome: (body.nome ?? '').slice(0, 120), p_doc: (body.doc ?? '').slice(0, 20), p_path: path, p_consent: body.consent === true, p_ip_hash: ipHash });
    if (res.error || !res.data) await db.storage.from('midias').remove([path]);
    if (res.error) { const m = String(res.error.message ?? ''); if (/Informe o nome|CPF inválido|Confirme a aprovação/.test(m)) return json({ erro: m.replace(/^.*?: /, '') }, 422); }
  }
  else if (body.acao === 'orc_pdf') {
    // PDF do orçamento para o cliente (inclusive o assinado): o link é validado aqui e a geração usa a função "pdf" internamente.
    const alvo = await db.rpc('portal_orcamento', { p_token: token });
    if (alvo.error) return json({ erro: 'falha ao processar' }, 500);
    if (!alvo.data) return json({ erro: 'não encontrado' }, 404);
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/pdf`, { method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' }, body: JSON.stringify({ tipo: 'orcamento', id: alvo.data.orcamento.id }) });
    if (!r.ok) return json({ erro: 'falha ao processar' }, 500);
    return json(await r.json());
  }
  else if (body.acao === 'recusar')
    res = await db.rpc('portal_decidir_orcamento', { p_token: token, p_aprovar: false, p_nome: (body.nome ?? '').slice(0, 120) || null });
  else return json({ erro: 'ação inválida' }, 400);

  if (res.error) return json({ erro: 'falha ao processar' }, 500);
  if (!res.data) return json({ erro: 'não encontrado' }, 404); // mesmo corpo p/ inexistente, expirado, revogado
  // Logo da empresa (arquivo privado) como link temporário, para a página pública usar a identidade visual do prestador.
  const emp = (res.data as any)?.empresa;
  if (emp && typeof emp.logo_path === 'string' && emp.logo_path) { const s = await db.storage.from('midias').createSignedUrl(emp.logo_path, 3600); if (s.data?.signedUrl) emp.logo_url = s.data.signedUrl; }
  return json(res.data);
});
