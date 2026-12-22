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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'x';
  if (limitado(ip)) return json({ erro: 'muitas tentativas' }, 429);

  let body: { token?: string; acao?: string; nome?: string };
  try { body = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const token = typeof body.token === 'string' ? body.token : '';
  if (token.length < 32 || token.length > 128) return json({ erro: 'não encontrado' }, 404);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let res;
  if (body.acao === 'ver') res = await db.rpc('portal_orcamento', { p_token: token });
  else if (body.acao === 'acompanhar') res = await db.rpc('portal_acompanhar', { p_token: token });
  else if (body.acao === 'aprovar' || body.acao === 'recusar')
    res = await db.rpc('portal_decidir_orcamento', { p_token: token, p_aprovar: body.acao === 'aprovar', p_nome: (body.nome ?? '').slice(0, 120) || null });
  else return json({ erro: 'ação inválida' }, 400);

  if (res.error) return json({ erro: 'falha ao processar' }, 500);
  if (!res.data) return json({ erro: 'não encontrado' }, 404); // mesmo corpo p/ inexistente, expirado, revogado
  return json(res.data);
});
