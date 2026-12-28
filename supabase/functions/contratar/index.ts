import { createClient } from 'jsr:@supabase/supabase-js@2';
import { enviarAtivacao } from './ativacao.ts';

// Contratação "pagar primeiro": a pessoa escolhe o plano e paga sem criar conta. A conta só nasce depois da
// confirmação REAL do pagamento (webhook do Asaas). Esta função é pública; por isso valida tudo e limita tentativas.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const APP = () => Deno.env.get('APP_URL') ?? 'https://app.nonegocioos.com.br';
const BASE = () => (Deno.env.get('ASAAS_AMBIENTE') === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3');
async function asaas(caminho: string, metodo = 'GET', corpo?: unknown) {
  const r = await fetch(BASE() + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', access_token: Deno.env.get('ASAAS_API_KEY')!, 'User-Agent': 'no-negocio-os' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text(); let d: any = null; try { d = t ? JSON.parse(t) : null; } catch { /* sem JSON */ }
  if (!r.ok) throw new Error(d?.errors?.[0]?.description ?? `Asaas ${r.status}`);
  return d;
}
const hojeISO = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const emailOk = (e: string) => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 160;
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
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  let b: any; try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const ip = (req.headers.get('x-forwarded-for') ?? 'x').split(',')[0].trim();
  const livre = async (chave: string, max: number, seg: number) => (await db.rpc('limite_pub', { p_chave: chave, p_max: max, p_janela_seg: seg })).data === true;

  // ───── Acompanhar a contratação após o pagamento (pela chave secreta da compra) ─────
  if (b.acao === 'status') {
    if (!(await livre(`ctr-st:${ip}`, 120, 600))) return json({ erro: 'Muitas consultas. Aguarde um instante.' }, 429);
    const { data: c } = await db.from('contratacoes').select('status_pagamento, status_ativacao, plano_codigo, email').eq('acompanhar_token', String(b.token ?? '')).maybeSingle();
    if (!c) return json({ erro: 'Contratação não encontrada.' }, 404);
    const [u, d] = c.email.split('@'); const mascara = `${u.slice(0, 2)}${'*'.repeat(Math.max(1, u.length - 2))}@${d}`;
    return json({ pagamento: c.status_pagamento, ativacao: c.status_ativacao, plano: c.plano_codigo, email: mascara });
  }

  // ───── Reenvio do e-mail de ativação (resposta sempre genérica) ─────
  if (b.acao === 'reenviar' || b.acao === 'reenviar_email') {
    const generico = json({ ok: true, mensagem: 'Se existir uma contratação confirmada para este e-mail, enviaremos um novo link de ativação.' });
    let c: any = null;
    if (b.acao === 'reenviar') c = (await db.from('contratacoes').select('*').eq('acompanhar_token', String(b.token ?? '')).maybeSingle()).data;
    else {
      const e = String(b.email ?? '').trim().toLowerCase();
      if (!emailOk(e)) return generico;
      if (!(await livre(`ctr-rs-ip:${ip}`, 8, 3600)) || !(await livre(`ctr-rs:${e}`, 3, 3600))) return json({ erro: 'Muitas tentativas. Tente novamente em alguns minutos.' }, 429);
      c = (await db.from('contratacoes').select('*').ilike('email', e).eq('status_pagamento', 'confirmado').order('criado_em', { ascending: false }).limit(1).maybeSingle()).data;
    }
    if (!c) return generico;
    if (b.acao === 'reenviar' && !(await livre(`ctr-rs:${c.email}`, 3, 3600))) return json({ erro: 'Muitas tentativas. Tente novamente em alguns minutos.' }, 429);
    if (c.status_pagamento !== 'confirmado' || !c.user_id || !['email_enviado', 'pago_provisionando'].includes(c.status_ativacao)) return generico;
    try {
      const env = await enviarAtivacao(db, c);   // e-mail em português; registra status e histórico
      if (env.ok) {
        await db.from('contratacoes').update({ reenvios: (c.reenvios ?? 0) + 1, ultimo_reenvio_em: new Date().toISOString() }).eq('id', c.id);
        await db.rpc('crm_jornada_pub', { p_email: c.email, p_nome: c.nome, p_marca: `ctr-${c.id}-reenvio-${(c.reenvios ?? 0) + 1}`, p_texto: 'E-mail de ativação reenviado.' });
      }
    } catch (x) { console.error('reenvio', (x as Error).message); }
    return generico;
  }

  // ───── Iniciar a contratação ─────
  if (b.acao === 'criar') {
    if (!Deno.env.get('ASAAS_API_KEY')) return json({ erro: 'Pagamento indisponível no momento. Tente novamente em instantes.' }, 503);
    if (!(await livre(`ctr-ip:${ip}`, 12, 3600))) return json({ erro: 'Muitas tentativas. Tente novamente em alguns minutos.' }, 429);
    const nome = String(b.nome ?? '').trim().replace(/\s+/g, ' ');
    const email = String(b.email ?? '').trim().toLowerCase();
    const doc = String(b.doc ?? '').replace(/\D/g, '');
    const forma = String(b.forma ?? '');
    if (nome.length < 3 || nome.length > 120) return json({ erro: 'Informe seu nome completo.' }, 422);
    if (!emailOk(email)) return json({ erro: 'Informe um e-mail válido.' }, 422);
    if (!docValido(doc)) return json({ erro: 'CPF ou CNPJ inválido. Confira os números.' }, 422);
    if (!['PIX', 'CREDIT_CARD'].includes(forma)) return json({ erro: 'Escolha Pix ou cartão de crédito.' }, 422);
    if (b.aceite !== true) return json({ erro: 'Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.' }, 422);
    const { data: plano } = await db.from('planos').select('codigo, nome, preco_mensal').eq('codigo', String(b.plano ?? '')).in('codigo', ['pro', 'master']).maybeSingle();
    if (!plano) return json({ erro: 'Plano inválido.' }, 422);
    if (!(await livre(`ctr-em:${email}`, 6, 3600))) return json({ erro: 'Muitas tentativas para este e-mail. Tente novamente em alguns minutos.' }, 429);

    const { data: uid } = await db.rpc('usuario_por_email', { p_email: email });
    if (uid) return json({ erro: 'Este e-mail já está cadastrado. Entre na sua conta ou use "Esqueceu sua senha?".', codigo: 'email_existente' }, 409);
    const { data: docUso } = await db.rpc('doc_em_uso', { p_doc: doc });   // compara só os dígitos (o cadastro pode estar formatado)
    if (docUso) return json({ erro: 'Este CPF ou CNPJ já está cadastrado em outra conta.', codigo: 'doc_existente' }, 409);
    const { data: pago } = await db.from('contratacoes').select('id').eq('doc', doc).eq('status_pagamento', 'confirmado').limit(1);
    if (pago && pago.length) return json({ erro: 'Este CPF ou CNPJ já possui uma contratação paga. Confira seu e-mail de ativação.', codigo: 'doc_existente' }, 409);

    // Reaproveita uma contratação aberta (mesmo e-mail/plano/forma): evita cobrança duplicada.
    const { data: aberta } = await db.from('contratacoes').select('*').ilike('email', email).eq('plano_codigo', plano.codigo).eq('forma', forma).in('status_pagamento', ['aguardando_pagamento', 'pendente']).not('fatura_url', 'is', null).order('criado_em', { ascending: false }).limit(1).maybeSingle();
    if (aberta) return json({ url: aberta.fatura_url, token: aberta.acompanhar_token, reaproveitada: true });

    const valor = Number(plano.preco_mensal);
    let ctId: string | null = null;
    try {
      const { data: ct, error: ec } = await db.from('contratacoes').insert({ email, nome, doc, plano_codigo: plano.codigo, valor, forma, utm: b.utm && typeof b.utm === 'object' ? b.utm : {} }).select('id, acompanhar_token').single();
      if (ec || !ct) throw new Error('registro');
      ctId = ct.id;
      // Aceite dos termos: guarda data/hora, versões vigentes (publicadas; se ainda não houver publicação, a última minuta) e o texto exato aceito.
      { const v = async (tipo: string) => { const { data: d } = await db.from('documentos_legais').select('versao, status').eq('tipo', tipo).neq('status', 'arquivado').order('versao', { ascending: false }).limit(1).maybeSingle(); return d; };
        const [tv, pv] = await Promise.all([v('termos'), v('privacidade')]);
        await db.from('aceites_legais').insert({ contratacao_id: ct.id, email, termos_versao: tv?.versao ?? null, privacidade_versao: pv?.versao ?? null, versoes_publicadas: tv?.status === 'publicado' && pv?.status === 'publicado', texto_aceite: 'Li e aceito os Termos de Uso e declaro estar ciente da Política de Privacidade.', ip_hash: await (async () => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ip:' + ip)))).map((x) => x.toString(16).padStart(2, '0')).join(''))() }); }
      await db.rpc('crm_jornada_pub', { p_email: email, p_nome: nome, p_marca: `ctr-${ct.id}-plano`, p_texto: `Plano ${plano.nome} selecionado na página de vendas.` });
      await db.rpc('crm_jornada_pub', { p_email: email, p_nome: nome, p_marca: `ctr-${ct.id}-checkout`, p_texto: `Checkout iniciado (${forma === 'PIX' ? 'Pix' : 'cartão de crédito'}).` });
      const cli = await asaas('/customers', 'POST', { name: nome, email, cpfCnpj: doc, externalReference: ct.id });
      const sub = await asaas('/subscriptions', 'POST', { customer: cli.id, billingType: forma, value: valor, nextDueDate: hojeISO(), cycle: 'MONTHLY', description: `${plano.nome} - assinatura mensal`, externalReference: ct.id });
      const lista = await asaas(`/subscriptions/${sub.id}/payments`);
      const p = (lista?.data ?? [])[0];
      const url = p?.invoiceUrl ?? p?.bankSlipUrl ?? null;
      await db.from('contratacoes').update({ asaas_customer_id: cli.id, asaas_subscription_id: sub.id, asaas_payment_id: p?.id ?? null, fatura_url: url, status_pagamento: 'pendente', atualizado_em: new Date().toISOString() }).eq('id', ct.id);
      await db.rpc('crm_jornada_pub', { p_email: email, p_nome: nome, p_marca: `ctr-${ct.id}-pendente`, p_texto: `Pagamento pendente: aguardando ${forma === 'PIX' ? 'o Pix' : 'o cartão'} (R$ ${valor.toFixed(2).replace('.', ',')}).` });
      if (!url) throw new Error('sem fatura');
      return json({ url, token: ct.acompanhar_token });
    } catch (x) {
      console.error('contratar', (x as Error).message);
      if (ctId) await db.from('contratacoes').update({ status_pagamento: 'cancelado', atualizado_em: new Date().toISOString() }).eq('id', ctId);
      return json({ erro: 'Não foi possível gerar o pagamento agora. Confira os dados e tente novamente.' }, 502);
    }
  }
  return json({ erro: 'ação inválida' }, 400);
});
