// API de Conversões da Meta: avisa a COMPRA pelo servidor, só depois que o pagamento foi confirmado de verdade pelo Asaas.
// Não bloqueia nem desfaz a liberação do acesso se falhar. Dados pessoais vão criptografados (SHA-256), como a Meta exige.
// Segredos (só no painel do Supabase): META_CAPI_TOKEN e META_PIXEL_ID. Opcional, para testes: META_CAPI_TEST_CODE.
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((x) => x.toString(16).padStart(2, '0')).join('');
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export async function enviarCompra(ct: { id: string; email: string; nome: string; plano_codigo?: string | null }, p: { id: string; value: number | string; paymentDate?: string | null }): Promise<{ ok: boolean; detalhe: string }> {
  const token = Deno.env.get('META_CAPI_TOKEN')?.trim(); const pixel = Deno.env.get('META_PIXEL_ID')?.trim();
  if (!token || !pixel) return { ok: false, detalhe: 'não configurado' };
  try {
    const partes = norm(ct.nome).split(/\s+/).filter(Boolean);
    const user_data: Record<string, string[]> = { em: [await sha(norm(ct.email))], external_id: [await sha(ct.id)] };
    if (partes[0]) user_data.fn = [await sha(partes[0])];
    if (partes.length > 1) user_data.ln = [await sha(partes[partes.length - 1])];
    // O Asaas informa só a DATA do pagamento (sem hora). A Meta só atribui a compra a cliques em anúncios ANTERIORES ao horário do evento,
    // então usa-se o instante real em que o aviso de pagamento confirmado chega (segundos após o pagamento).
    const evento = { event_name: 'Purchase', event_time: Math.floor(Date.now() / 1000), event_id: `purchase-${p.id}`, action_source: 'website', event_source_url: 'https://nonegocioos.com.br/',
      user_data, custom_data: { currency: 'BRL', value: Number(p.value), content_name: ct.plano_codigo ?? undefined, content_type: 'product' } };
    const corpo: Record<string, unknown> = { data: [evento], access_token: token };
    const teste = Deno.env.get('META_CAPI_TEST_CODE')?.trim(); if (teste) corpo.test_event_code = teste;
    const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixel)}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(6000) });
    const txt = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
    if (!r.ok) return { ok: false, detalhe: `Meta respondeu ${r.status}: ${txt}` };
    return { ok: true, detalhe: `enviado${teste ? ' (modo teste)' : ''}: ${txt}` };
  } catch (e) { return { ok: false, detalhe: 'falha de rede: ' + (e as Error).name }; }
}
