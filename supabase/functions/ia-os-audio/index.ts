// BLOQUEADO: depende da chave do provedor de transcricao/IA (secret IA_API_KEY), ainda nao fornecida.
// Ja implementado e testado: limite por plano (public.reservar_uso_ia) e resolucao de rascunho (resolver.ts).
// Falta: chamar o provedor (transcricao + extracao) e conectar a saida a resolverRascunho. A IA nunca grava a O.S.
import { createClient } from 'jsr:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  if (!Deno.env.get('IA_API_KEY')) return json({ erro: 'ia_nao_configurada', mensagem: 'O assistente de IA ainda não está disponível.' }, 503);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'não autenticado' }, 401);
  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { empresa_id } = await req.json().catch(() => ({}));
  const { error } = await user.rpc('reservar_uso_ia', { p_empresa: empresa_id, p_tipo: 'os_audio' });
  if (error) return json({ erro: 'limite', mensagem: error.message }, error.code === 'LIA01' ? 429 : 403);
  return json({ erro: 'nao_implementado', mensagem: 'Integração com o provedor de IA pendente.' }, 501);
});
