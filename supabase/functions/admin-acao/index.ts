import { createClient } from 'jsr:@supabase/supabase-js@2';

// Ações do painel da plataforma que precisam de segredo no servidor: cobrança no Asaas, cancelamento da recorrência
// e link de redefinição de senha. Só administradores da plataforma com a permissão certa; tudo vai para o histórico.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const BASE = () => (Deno.env.get('ASAAS_AMBIENTE') === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3');
async function asaas(caminho: string, metodo = 'GET', corpo?: unknown) {
  const r = await fetch(BASE() + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', access_token: Deno.env.get('ASAAS_API_KEY')!, 'User-Agent': 'no-negocio-os' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text(); let d: any = null; try { d = t ? JSON.parse(t) : null; } catch { /* sem JSON */ }
  if (!r.ok) throw new Error(d?.errors?.[0]?.description ?? `Asaas ${r.status}`);
  return d;
}
const hojeISO = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: u } = await quem.auth.getUser(); if (!u?.user) return json({ erro: 'não autenticado' }, 401);
  let b: { acao?: string; empresa_id?: string };
  try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const chave = b.acao === 'reset_senha' ? 'empresas.contato' : 'cobranca';
  const { data: ok } = await db.rpc('admin_pode_servidor', { p_uid: u.user.id, p_chave: chave });
  if (!ok) return json({ erro: 'Seu perfil não tem permissão para esta ação.' }, 403);
  if (!b.empresa_id) return json({ erro: 'empresa não informada' }, 400);
  const log = (tipo: string, descricao: string) => db.from('admin_historico').insert({ empresa_id: b.empresa_id, admin_id: u.user.id, tipo, descricao });
  const falha = (origem: string, msg: string) => db.from('integracao_falhas').insert({ origem, mensagem: msg.slice(0, 300), empresa_id: b.empresa_id });

  const { data: dono } = await db.from('membros').select('user_id').eq('empresa_id', b.empresa_id).eq('papel', 'proprietario').eq('ativo', true).limit(1).maybeSingle();

  if (b.acao === 'reset_senha') {
    if (!dono) return json({ erro: 'A empresa não tem proprietário ativo.' }, 404);
    const { data: au } = await db.auth.admin.getUserById(dono.user_id); const email = au?.user?.email;
    if (!email) return json({ erro: 'Proprietário sem e-mail.' }, 404);
    const { data: l, error } = await db.auth.admin.generateLink({ type: 'recovery', email });
    if (error || !l?.properties?.action_link) return json({ erro: 'Não foi possível gerar o link agora.' }, 502);
    await log('senha', 'Link de redefinição de senha gerado para o proprietário (a senha não é visível à administração).');
    return json({ link: l.properties.action_link });
  }

  const { data: a } = await db.from('assinaturas').select('*, planos(preco_mensal)').eq('empresa_id', b.empresa_id).maybeSingle();
  const { data: e } = await db.from('empresas').select('nome, doc, telefone, whatsapp').eq('id', b.empresa_id).maybeSingle();
  if (!a || !e) return json({ erro: 'Assinatura não encontrada.' }, 404);

  if (b.acao === 'cancelar_asaas') {
    if (a.asaas_subscription_id && Deno.env.get('ASAAS_API_KEY')) {
      try { await asaas(`/subscriptions/${a.asaas_subscription_id}`, 'DELETE'); await log('cancelamento', 'Cobrança recorrente cancelada no Asaas.'); }
      catch (x) { await falha('asaas:cancelar', String((x as Error).message)); return json({ erro: 'Não foi possível cancelar a cobrança recorrente no Asaas.' }, 502); }
    }
    return json({ ok: true });
  }

  if (b.acao === 'cobranca') {
    if (!Deno.env.get('ASAAS_API_KEY')) return json({ erro: 'O Asaas ainda não está configurado (chave da API pendente).' }, 503);
    const { data: aberta } = await db.from('assinatura_pagamentos').select('fatura_url').eq('empresa_id', b.empresa_id).in('status', ['pendente', 'vencido']).not('fatura_url', 'is', null).order('criado_em', { ascending: false }).limit(1).maybeSingle();
    if (aberta?.fatura_url) { await log('cobranca', 'Link da cobrança em aberto reenviado ao administrador.'); return json({ url: aberta.fatura_url, reaproveitada: true }); }
    const doc = (e.doc ?? '').replace(/\D/g, '');
    if (doc.length !== 11 && doc.length !== 14) return json({ erro: 'A empresa não tem CPF/CNPJ válido cadastrado.' }, 422);
    if (!dono) return json({ erro: 'A empresa não tem proprietário ativo.' }, 404);
    const { data: au } = await db.auth.admin.getUserById(dono.user_id);
    const valor = Number(a.valor_contratado ?? Math.round(Number(a.planos.preco_mensal) * (1 - Number(a.desconto_pct ?? 0) / 100) * 100) / 100);
    try {
      let cliente = a.asaas_customer_id;
      if (!cliente) { const c = await asaas('/customers', 'POST', { name: e.nome, email: au?.user?.email, cpfCnpj: doc, mobilePhone: (e.whatsapp ?? e.telefone ?? '').replace(/\D/g, '').replace(/^55/, '') || undefined, externalReference: b.empresa_id }); cliente = c.id; }
      let sub = a.asaas_subscription_id;
      if (!sub) { const s = await asaas('/subscriptions', 'POST', { customer: cliente, billingType: 'UNDEFINED', value: valor, nextDueDate: hojeISO(), cycle: 'MONTHLY', description: 'NO NEGÓCIO O.S. PRO - assinatura mensal', externalReference: b.empresa_id }); sub = s.id; }
      const lista = await asaas(`/subscriptions/${sub}/payments`);
      const p = (lista?.data ?? []).find((x: any) => ['PENDING', 'OVERDUE'].includes(x.status)) ?? lista?.data?.[0];
      // Só muda para "aguardando pagamento" quem está em teste/expirado; cortesias, liberações e suspensões continuam como estão.
      const novo: Record<string, unknown> = { asaas_customer_id: cliente, asaas_subscription_id: sub, atualizada_em: new Date().toISOString() };
      if (['em_teste', 'teste_expirado'].includes(a.status)) novo.status = 'aguardando_pagamento';
      await db.from('assinaturas').update(novo).eq('id', a.id);
      if (p) await db.from('assinatura_pagamentos').upsert({ empresa_id: b.empresa_id, asaas_payment_id: p.id, asaas_subscription_id: sub, valor: p.value, forma: p.billingType, status: 'pendente', vencimento: p.dueDate, fatura_url: p.invoiceUrl ?? p.bankSlipUrl ?? null }, { onConflict: 'asaas_payment_id' });
      await log('cobranca', `Cobrança gerada (R$ ${valor.toFixed(2).replace('.', ',')}).`);
      return json({ url: p?.invoiceUrl ?? p?.bankSlipUrl ?? null });
    } catch (x) { await falha('asaas:cobranca', String((x as Error).message)); return json({ erro: 'Não foi possível gerar a cobrança. Confira os dados da empresa e a configuração do Asaas.' }, 502); }
  }
  return json({ erro: 'ação inválida' }, 400);
});
