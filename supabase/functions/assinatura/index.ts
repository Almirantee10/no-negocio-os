import { createClient } from 'jsr:@supabase/supabase-js@2';

// Cobrança da assinatura do NO NEGÓCIO O.S. pelo Asaas. A chave fica só aqui (secret ASAAS_API_KEY); o cliente nunca a vê
// e os dados do cartão são digitados na página de pagamento do Asaas, nunca neste sistema.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const FORMAS = ['PIX', 'BOLETO', 'CREDIT_CARD'];

const BASE = () => (Deno.env.get('ASAAS_AMBIENTE') === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3');
async function asaas(caminho: string, metodo = 'GET', corpo?: unknown) {
  const r = await fetch(BASE() + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', access_token: Deno.env.get('ASAAS_API_KEY')!, 'User-Agent': 'no-negocio-os' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text(); let d: any = null; try { d = t ? JSON.parse(t) : null; } catch { /* resposta sem JSON */ }
  if (!r.ok) throw new Error(d?.errors?.[0]?.description ?? `Asaas ${r.status}`);
  return d;
}
const hojeISO = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

function docValido(v: string): boolean {
  if (/^(\d)\1+$/.test(v)) return false;
  if (v.length === 11) {
    const d = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += Number(v[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
    return d(9) === Number(v[9]) && d(10) === Number(v[10]);
  }
  if (v.length === 14) {
    const d = (n: number) => { const ps = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2]; const r = ps.reduce((a, p, i) => a + p * Number(v[i]), 0) % 11; return r < 2 ? 0 : 11 - r; };
    return d(12) === Number(v[12]) && d(13) === Number(v[13]);
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: u } = await quem.auth.getUser(); if (!u?.user) return json({ erro: 'não autenticado' }, 401);
  let b: { acao?: string; forma?: string; cupom?: string; plano?: string; doc?: string };
  try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  { const lim = await db.rpc('limite_pub', { p_chave: `assin-u:${u.user.id}`, p_max: 30, p_janela_seg: 600 }); if (!lim.error && lim.data === false) return json({ erro: 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.' }, 429); }   // limite por usuário (se o banco falhar, não bloqueia)

  // Só o proprietário contrata, altera ou cancela.
  const { data: m } = await db.from('membros').select('empresa_id, papel').eq('user_id', u.user.id).eq('ativo', true).eq('papel', 'proprietario').limit(1).maybeSingle();
  if (!m) return json({ erro: 'Somente o proprietário pode gerenciar a assinatura.' }, 403);
  const { data: a } = await db.from('assinaturas').select('*, planos(codigo, nome, preco_mensal, preco_promo, max_usuarios)').eq('empresa_id', m.empresa_id).maybeSingle();
  const { data: e } = await db.from('empresas').select('nome, doc, email, telefone, whatsapp').eq('id', m.empresa_id).maybeSingle();
  if (!a || !e) return json({ erro: 'Assinatura não encontrada.' }, 404);


  // Escolha/troca de plano (PRO ou MASTER). Assinaturas já contratadas só mudam de valor quando o cliente troca de plano.
  async function trocarPlano(codigo: string) {
    if (!['pro', 'master'].includes(codigo)) return { erro: 'Plano inválido.' };
    if (a.planos?.codigo === 'vip') return { erro: 'Seu plano é o VIP. Para alterar as condições, fale com a nossa equipe.' };
    const { data: novo } = await db.from('planos').select('id, codigo, nome, preco_mensal, preco_promo, max_usuarios').eq('codigo', codigo).eq('ativo', true).maybeSingle();
    if (!novo) return { erro: 'Plano indisponível.' };
    if (novo.id === a.plano_id) return { ok: true, plano: a.planos };
    const { count } = await db.from('membros').select('user_id', { count: 'exact', head: true }).eq('empresa_id', m.empresa_id).eq('ativo', true);
    if ((count ?? 0) > novo.max_usuarios) return { erro: `O plano ${novo.nome} permite ${novo.max_usuarios} usuários e a empresa tem ${count} ativos. Desative usuários antes de trocar.` };
    await db.from('assinaturas').update({ plano_id: novo.id, valor_contratado: null, atualizada_em: new Date().toISOString() }).eq('id', a.id);
    a.plano_id = novo.id; a.planos = novo; a.valor_contratado = null;
    return { ok: true, plano: novo };
  }

  if (b.acao === 'cancelar') {
    if (a.status === 'cancelada') return json({ erro: 'A assinatura já está cancelada.' }, 409);
    if (a.asaas_subscription_id && Deno.env.get('ASAAS_API_KEY')) { try { await asaas(`/subscriptions/${a.asaas_subscription_id}`, 'DELETE'); } catch (x) { return json({ erro: 'Não foi possível cancelar agora. Tente novamente.' }, 502); } }
    const agora = new Date();
    let fim = agora;
    if (a.status === 'ativa' && a.proximo_vencimento && new Date(a.proximo_vencimento) > agora) fim = new Date(a.proximo_vencimento);   // mantém o período já pago
    else if (['em_teste', 'aguardando_pagamento'].includes(a.status) && a.trial_fim && new Date(a.trial_fim) > agora) fim = new Date(a.trial_fim);
    await db.from('assinaturas').update({ status: 'cancelada', cancelamento_solicitado_em: agora.toISOString(), periodo_fim: fim.toISOString(), atualizada_em: agora.toISOString() }).eq('id', a.id);
    await db.rpc('notificar_assinatura', { p_empresa: m.empresa_id, p_titulo: 'Assinatura cancelada', p_corpo: `Você mantém o acesso completo até ${fim.toLocaleDateString('pt-BR')}. Depois disso a conta fica em modo somente leitura.` });
    return json({ ok: true, acesso_ate: fim.toISOString() });
  }

  if (b.acao === 'mudar_plano') {
    if (a.status === 'cancelada') return json({ erro: 'Assinatura cancelada. Contrate novamente.' }, 409);
    const r: any = await trocarPlano(String(b.plano ?? '')); if (r.erro) return json({ erro: r.erro }, 422);
    if (a.asaas_subscription_id && Deno.env.get('ASAAS_API_KEY')) {
      const desc = Number(a.desconto_pct ?? 0); const promoAberta = !!a.promo_primeiro_mes && !a.promo_encerrada && r.plano.preco_promo != null;
      const valor = promoAberta ? Number(r.plano.preco_promo) : Math.round(Number(r.plano.preco_mensal) * (1 - desc / 100) * 100) / 100;
      try { await asaas(`/subscriptions/${a.asaas_subscription_id}`, 'PUT', { value: valor, description: `${r.plano.nome} - assinatura mensal`, updatePendingPayments: true }); } catch { return json({ erro: 'Plano alterado, mas não foi possível atualizar a cobrança agora. Tente novamente.' }, 502); }
    }
    return json({ ok: true });
  }

  // Cupom: 'percentual' (desconto fixo) ou 'primeiro_mes' (preço promocional só na 1ª mensalidade; depois, preço normal).
  async function cupomValido(cod: string): Promise<any> {
    const { data: c } = await db.from('cupons').select('*').eq('codigo', cod.trim().toUpperCase()).maybeSingle();
    if (!c || !c.ativo || (c.valido_ate && new Date(c.valido_ate) < new Date()) || (c.max_usos != null && c.usos >= c.max_usos && a.cupom !== c.codigo)) return null;
    if (c.tipo === 'primeiro_mes' && (a.promo_encerrada || a.status === 'ativa')) return 'usado';
    return c;
  }
  if (b.acao === 'validar_cupom') {
    const c = await cupomValido(String(b.cupom ?? '')); if (!c) return json({ erro: 'Cupom inválido ou expirado.' }, 422);
    if (c === 'usado') return json({ erro: 'Este cupom vale só para a primeira mensalidade e já foi utilizado por esta empresa.' }, 422);
    const { data: ps } = await db.from('planos').select('codigo, preco_mensal, preco_promo').in('codigo', ['pro', 'master']);
    return json({ ok: true, tipo: c.tipo, desconto_pct: c.desconto_pct, planos: (ps ?? []).map((p: any) => ({ codigo: p.codigo, normal: Number(p.preco_mensal), primeiro_mes: c.tipo === 'primeiro_mes' ? Number(p.preco_promo ?? p.preco_mensal) : Math.round(Number(p.preco_mensal) * (1 - Number(c.desconto_pct) / 100) * 100) / 100 })) });
  }

  if (!Deno.env.get('ASAAS_API_KEY')) return json({ erro: 'O pagamento online ainda não está configurado. Tente novamente em breve.' }, 503);
  if (!b.forma || !FORMAS.includes(b.forma)) return json({ erro: 'Escolha a forma de pagamento.' }, 400);

  if (b.acao === 'alterar_forma') {
    if (!a.asaas_subscription_id) return json({ erro: 'Você ainda não tem uma assinatura contratada.' }, 409);
    try { await asaas(`/subscriptions/${a.asaas_subscription_id}`, 'PUT', { billingType: b.forma, updatePendingPayments: true }); } catch { return json({ erro: 'Não foi possível alterar a forma de pagamento.' }, 502); }
    await db.from('assinaturas').update({ forma_pagamento: b.forma, atualizada_em: new Date().toISOString() }).eq('id', a.id);
    return json({ ok: true });
  }

  if (b.acao === 'criar') {
    if (a.status === 'ativa') return json({ erro: 'Sua assinatura já está ativa.' }, 409);
    if (b.plano) { const r: any = await trocarPlano(String(b.plano)); if (r.erro) return json({ erro: r.erro }, 422); }
    // CPF/CNPJ informado na própria tela de assinatura: valida e grava na empresa (só se ainda não houver um salvo).
    if (b.doc) {
      const novo = String(b.doc).replace(/\D/g, '');
      if (!docValido(novo)) return json({ erro: 'CPF ou CNPJ inválido. Confira os números.' }, 422);
      if (!(e.doc ?? '').replace(/\D/g, '') || !a.asaas_customer_id) {
        const { error: ed } = await db.from('empresas').update({ doc: novo, doc_tipo: novo.length === 11 ? 'cpf' : 'cnpj' }).eq('id', m.empresa_id);
        if (ed) return ed.code === '23505' ? json({ erro: 'Este CPF ou CNPJ já está cadastrado em outra conta.' }, 409) : json({ erro: 'Não foi possível salvar o CPF/CNPJ. Tente novamente.' }, 500);
        e.doc = novo;
      }
    }
    const doc = (e.doc ?? '').replace(/\D/g, '');
    if (doc.length !== 11 && doc.length !== 14) return json({ erro: 'Informe o CPF ou CNPJ para gerar a cobrança.' }, 422);
    // Já existe cobrança em aberto para esta forma? Reaproveita (evita duplicar).
    if (a.asaas_subscription_id && a.forma_pagamento === b.forma && !(b.cupom && b.cupom.trim().toUpperCase() !== a.cupom)) {
      const { data: aberta } = await db.from('assinatura_pagamentos').select('fatura_url').eq('empresa_id', m.empresa_id).in('status', ['pendente', 'vencido']).order('criado_em', { ascending: false }).limit(1).maybeSingle();
      if (aberta?.fatura_url) return json({ url: aberta.fatura_url, reaproveitada: true });
    }
    let desconto = Number(a.desconto_pct ?? 0); let cupom: string | null = a.cupom ?? null; let promo = !!a.promo_primeiro_mes && !a.promo_encerrada;
    if (b.cupom) {
      const c = await cupomValido(b.cupom);
      if (!c) return json({ erro: 'Cupom inválido ou expirado.' }, 422);
      if (c === 'usado') return json({ erro: 'Este cupom vale só para a primeira mensalidade e já foi utilizado por esta empresa.' }, 422);
      if (a.cupom !== c.codigo) {   // conta o uso uma única vez por empresa, sem corrida entre tentativas simultâneas
        const { data: ok } = await db.from('cupons').update({ usos: c.usos + 1 }).eq('id', c.id).eq('usos', c.usos).select('id');
        if (!ok?.length) return json({ erro: 'Não foi possível aplicar o cupom agora. Tente novamente.' }, 409);
      }
      if (c.tipo === 'primeiro_mes') promo = true; else desconto = Math.max(desconto, Number(c.desconto_pct));
      cupom = c.codigo;
    }
    // Sem cupom: preço normal. Com cupom de 1º mês: preço promocional agora; o webhook volta ao normal após o 1º pagamento.
    const vip = a.planos.codigo === 'vip';
    if (vip && !(Number(a.valor_contratado) > 0)) return json({ erro: 'As condições do Plano VIP ainda não foram definidas. Fale com a nossa equipe.' }, 409);
    const normal = vip ? Math.round(Number(a.valor_contratado) * 100) / 100 : Math.round(Number(a.planos.preco_mensal) * (1 - desconto / 100) * 100) / 100;
    const valor = !vip && promo && a.planos.preco_promo != null ? Number(a.planos.preco_promo) : normal;
    try {
      let cliente = a.asaas_customer_id;
      if (!cliente) {
        const c = await asaas('/customers', 'POST', { name: e.nome, email: u.user.email, cpfCnpj: doc, mobilePhone: (e.whatsapp ?? e.telefone ?? '').replace(/\D/g, '').replace(/^55/, '') || undefined, externalReference: m.empresa_id });
        cliente = c.id;
      }
      let sub = a.asaas_subscription_id;
      if (sub) { await asaas(`/subscriptions/${sub}`, 'PUT', { billingType: b.forma, value: valor, updatePendingPayments: true }); }
      else {
        const s = await asaas('/subscriptions', 'POST', { customer: cliente, billingType: b.forma, value: valor, nextDueDate: hojeISO(), cycle: 'MONTHLY', description: `${a.planos.nome} - assinatura mensal`, externalReference: m.empresa_id });
        sub = s.id;
      }
      const lista = await asaas(`/subscriptions/${sub}/payments`);
      const p = (lista?.data ?? []).find((x: any) => ['PENDING', 'OVERDUE'].includes(x.status)) ?? lista?.data?.[0];
      await db.from('assinaturas').update({ asaas_customer_id: cliente, asaas_subscription_id: sub, forma_pagamento: b.forma, desconto_pct: desconto, cupom, promo_primeiro_mes: promo, status: a.status === 'em_teste' && a.trial_fim && new Date(a.trial_fim) > new Date() ? 'em_teste' : 'aguardando_pagamento', atualizada_em: new Date().toISOString() }).eq('id', a.id);
      if (p) await db.from('assinatura_pagamentos').upsert({ empresa_id: m.empresa_id, asaas_payment_id: p.id, asaas_subscription_id: sub, valor: p.value, forma: p.billingType, status: 'pendente', vencimento: p.dueDate, fatura_url: p.invoiceUrl ?? p.bankSlipUrl ?? null }, { onConflict: 'asaas_payment_id' });
      return json({ url: p?.invoiceUrl ?? p?.bankSlipUrl ?? null });
    } catch (x) { return json({ erro: 'Não foi possível gerar a cobrança. Confira os dados da empresa e tente novamente.' }, 502); }
  }
  return json({ erro: 'ação inválida' }, 400);
});
