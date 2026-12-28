import { createClient } from 'jsr:@supabase/supabase-js@2';

// Cancelamento e reembolso (garantia de 7 dias). A chave do Asaas fica só aqui. Nunca se informa "reembolso concluído" antes do aviso do Asaas (webhook).
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const BASE = () => (Deno.env.get('ASAAS_AMBIENTE') === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3');
async function asaas(caminho: string, metodo = 'GET', corpo?: unknown) {
  const r = await fetch(BASE() + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', access_token: Deno.env.get('ASAAS_API_KEY')!, 'User-Agent': 'no-negocio-os' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text(); let d: any = null; try { d = t ? JSON.parse(t) : null; } catch { /* sem JSON */ }
  if (!r.ok) throw Object.assign(new Error(d?.errors?.[0]?.description ?? `Asaas ${r.status}`), { status: r.status });
  return d;
}
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((x) => x.toString(16).padStart(2, '0')).join('');
const SITE = () => Deno.env.get('SITE_URL') ?? 'https://nonegocioos.com.br';
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
const SUPORTE = 'https://wa.me/5563992966374';
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 160;

function html(titulo: string, linhas: string[], botao?: { t: string; u: string }) {
  const verde = '#166534';
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table width="100%" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="padding:22px 28px 6px"><img src="${SITE()}/logo-horizontal.png" alt="No Negócio O.S." width="170" style="display:block;border:0;height:auto"></td></tr>
<tr><td style="background:${verde};color:#fff;padding:18px 28px;font-size:20px;font-weight:800">${titulo}</td></tr>
<tr><td style="padding:20px 28px;font-size:15px;line-height:22px;color:#0a0a0a">${linhas.map((l) => `<p style="margin:0 0 12px">${l}</p>`).join('')}${botao ? `<p style="text-align:center;margin:20px 0"><a href="${botao.u}" style="background:${verde};color:#fff;text-decoration:none;font-weight:800;padding:13px 28px;border-radius:10px;display:inline-block">${botao.t}</a></p>` : ''}
<p style="margin:16px 0 0;font-size:13px;color:#52525b">Dúvidas? Fale com a gente pelo <a href="${SUPORTE}" style="color:${verde}">WhatsApp</a>.</p></td></tr>
<tr><td style="padding:14px 28px 22px;font-size:12px;color:#a1a1aa;text-align:center;border-top:1px solid #e4e4e7">No Negócio O.S. · Seu serviço organizado, seu negócio no controle.</td></tr></table></td></tr></table></body></html>`;
}
async function email(to: string, assunto: string, corpoHtml: string): Promise<boolean> {
  const chave = Deno.env.get('RESEND_API_KEY'); if (!chave) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('EMAIL_REMETENTE') ?? 'No Negócio O.S. <ativacao@nonegocioos.com.br>', to: [to], subject: assunto, html: corpoHtml }) });
    return r.ok;
  } catch { return false; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let b: { acao?: string; motivo?: string; email?: string; token?: string };
  try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'x';
  const livre = async (chave: string, max: number, seg: number) => { const l = await db.rpc('limite_pub', { p_chave: chave, p_max: max, p_janela_seg: seg }); return l.error || l.data !== false; };
  const motivo = String(b.motivo ?? '').trim().slice(0, 300) || null;

  // Efetiva o cancelamento (e o reembolso integral, se dentro da garantia) de uma contratação paga.
  async function executar(ct: any, origem: 'app' | 'publico', opcao: 'reembolso' | 'cancelar') {
    const agora = new Date();
    const ref = new Date(Math.max(new Date(ct.pago_em ?? ct.criado_em).getTime(), new Date(ct.email_enviado_em ?? ct.pago_em ?? ct.criado_em).getTime()));
    const dentro = agora.getTime() <= ref.getTime() + 7 * 86400_000;
    const reembolsar = opcao === 'reembolso' && dentro && !!ct.asaas_payment_id;
    if (opcao === 'reembolso' && !dentro) return { erro: 'O prazo de 7 dias da garantia já terminou. Você ainda pode cancelar a assinatura para impedir novas cobranças.', status: 409 };
    if (reembolsar) {
      const { data: ja } = await db.from('reembolsos').select('protocolo, status').eq('asaas_payment_id', ct.asaas_payment_id).eq('tipo', 'reembolso_garantia').neq('status', 'falha').maybeSingle();
      if (ja) return { ok: true, repetido: true, protocolo: ja.protocolo, status: ja.status };
    }
    const protocolo = (await db.rpc('gerar_protocolo', { p_prefixo: reembolsar ? 'REE' : 'CAN' })).data as string;
    const { data: r, error: ei } = await db.from('reembolsos').insert({ protocolo, tipo: reembolsar ? 'reembolso_garantia' : 'cancelamento', origem, empresa_id: ct.empresa_id, contratacao_id: ct.id, email: ct.email, nome: ct.nome, plano_codigo: ct.plano_codigo, forma: ct.forma,
      valor: Number(ct.valor), asaas_payment_id: ct.asaas_payment_id, asaas_subscription_id: ct.asaas_subscription_id, motivo, pago_em: ct.pago_em, acesso_em: ct.email_enviado_em ?? ct.pago_em, historico: [{ em: agora.toISOString(), texto: 'Solicitação recebida.' }] }).select('id').single();
    if (ei || !r) {
      if ((ei as any)?.code === '23505') { const { data: ja } = await db.from('reembolsos').select('protocolo, status').eq('asaas_payment_id', ct.asaas_payment_id).neq('status', 'falha').maybeSingle(); if (ja) return { ok: true, repetido: true, protocolo: ja.protocolo, status: ja.status }; }
      return { erro: 'Não foi possível registrar a solicitação agora. Tente novamente.', status: 500 };
    }
    const hist = (t: string, st?: string) => db.rpc('reembolso_historico', { p_id: r.id, p_texto: t, p_status: st ?? null });
    const jorn = (t: string, texto: string) => db.rpc('crm_jornada_pub', { p_email: ct.email, p_nome: ct.nome, p_marca: `ctr-${ct.id}-${t}-${protocolo}`, p_texto: texto });
    await jorn('cancel-pedido', reembolsar ? 'Cancelamento com reembolso solicitado (garantia de 7 dias).' : 'Cancelamento da assinatura solicitado.');
    // 1) impede novas cobranças: cancela a renovação automática no Asaas
    if (ct.asaas_subscription_id && Deno.env.get('ASAAS_API_KEY')) {
      try { await asaas(`/subscriptions/${ct.asaas_subscription_id}`, 'DELETE'); }
      catch (x) { if ((x as any).status !== 404) { await hist('Falha ao cancelar a renovação no Asaas: ' + (x as Error).message.slice(0, 160), 'falha'); await db.from('reembolsos').update({ erro: (x as Error).message.slice(0, 300) }).eq('id', r.id); await db.from('integracao_falhas').insert({ origem: 'asaas:cancelamento', mensagem: `${protocolo}: ${(x as Error).message.slice(0, 250)}` }); return { ok: true, protocolo, status: 'falha', mensagem: 'Recebemos sua solicitação (protocolo ' + protocolo + '). Houve uma dificuldade técnica e nossa equipe foi acionada para concluir o quanto antes.' }; } }
    }
    // 2) assinatura: com reembolso o acesso é encerrado agora; sem reembolso, mantém o período já pago
    if (ct.empresa_id) {
      const { data: a } = await db.from('assinaturas').select('id, status, proximo_vencimento').eq('empresa_id', ct.empresa_id).maybeSingle();
      if (a && a.status !== 'cancelada') {
        const fim = !reembolsar && a.status === 'ativa' && a.proximo_vencimento && new Date(a.proximo_vencimento) > agora ? new Date(a.proximo_vencimento) : agora;
        await db.from('assinaturas').update({ status: 'cancelada', cancelamento_solicitado_em: agora.toISOString(), periodo_fim: fim.toISOString(), atualizada_em: agora.toISOString() }).eq('id', a.id);
        ct.fim = fim.toISOString();
      }
      await db.rpc('notificar_assinatura', { p_empresa: ct.empresa_id, p_titulo: 'Assinatura cancelada', p_corpo: reembolsar ? `Recebemos seu pedido de cancelamento e reembolso (protocolo ${protocolo}).` : 'Sua assinatura foi cancelada. Nenhuma nova cobrança será feita.' });
    }
    await hist('Assinatura cancelada. Renovação automática encerrada.', 'assinatura_cancelada');
    await jorn('cancelada', 'Assinatura cancelada.');
    if (!reembolsar) {
      await email(ct.email, 'Cancelamento confirmado', html('Cancelamento confirmado', [`Olá, ${String(ct.nome).split(' ')[0]}! Sua assinatura foi cancelada e não haverá novas cobranças.`, `Protocolo: <strong>${protocolo}</strong>`]));
      return { ok: true, protocolo, status: 'assinatura_cancelada', acesso_ate: ct.fim ?? null };
    }
    // 3) reembolso integral pelo mecanismo oficial do Asaas (Pix, cartão ou boleto)
    try {
      await hist('Reembolso solicitado ao Asaas.', 'reembolso_solicitado');
      const rr = await asaas(`/payments/${ct.asaas_payment_id}/refund`, 'POST', { description: `Garantia de 7 dias - protocolo ${protocolo}` });
      await db.from('reembolsos').update({ comprovante_url: rr?.transactionReceiptUrl ?? null }).eq('id', r.id);
      await hist('Reembolso em processamento pelo Asaas.', 'reembolso_processando');
      await jorn('reembolso-pedido', 'Reembolso solicitado.');
      await email(ct.email, 'Recebemos seu pedido de cancelamento e reembolso', html('Pedido recebido', [`Olá, ${String(ct.nome).split(' ')[0]}! Recebemos seu pedido de cancelamento com reembolso integral de <strong>${brl(ct.valor)}</strong>.`, `Protocolo: <strong>${protocolo}</strong>`, 'Sua assinatura foi cancelada e não haverá novas cobranças. O reembolso está sendo processado e avisaremos quando for concluído. O prazo de crédito depende da forma de pagamento e da instituição financeira.']));
      return { ok: true, protocolo, status: 'reembolso_processando', valor: Number(ct.valor) };
    } catch (x) {
      const msg = (x as Error).message.slice(0, 300);
      await hist('Falha ao solicitar o reembolso: ' + msg, 'falha');
      await db.from('reembolsos').update({ erro: msg }).eq('id', r.id);
      await db.from('integracao_falhas').insert({ origem: 'asaas:reembolso', mensagem: `${protocolo}: ${msg.slice(0, 250)}` });
      await email(ct.email, 'Recebemos seu pedido de cancelamento', html('Pedido recebido', [`Olá, ${String(ct.nome).split(' ')[0]}! Sua assinatura foi cancelada e não haverá novas cobranças.`, `Protocolo: <strong>${protocolo}</strong>`, 'Tivemos uma dificuldade técnica ao enviar o reembolso e nossa equipe já foi acionada para concluí-lo com prioridade.']));
      return { ok: true, protocolo, status: 'falha', mensagem: 'Sua assinatura foi cancelada e recebemos o pedido de reembolso (protocolo ' + protocolo + '). Houve uma dificuldade técnica e nossa equipe foi acionada para concluir com prioridade.' };
    }
  }

  const acao = String(b.acao ?? '');
  // ───── Pelo aplicativo (proprietário logado) ─────
  if (acao === 'reembolso' || acao === 'cancelar') {
    const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: u } = await quem.auth.getUser(); if (!u?.user) return json({ erro: 'não autenticado' }, 401);
    if (!(await livre(`canc-u:${u.user.id}`, 10, 600))) return json({ erro: 'Muitas solicitações em pouco tempo. Aguarde alguns minutos.' }, 429);
    const { data: m } = await db.from('membros').select('empresa_id').eq('user_id', u.user.id).eq('ativo', true).eq('papel', 'proprietario').limit(1).maybeSingle();
    if (!m) return json({ erro: 'Somente o proprietário pode gerenciar a assinatura.' }, 403);
    const { data: ct } = await db.from('contratacoes').select('*').eq('empresa_id', m.empresa_id).eq('status_pagamento', 'confirmado').order('pago_em', { ascending: false }).limit(1).maybeSingle();
    if (!ct) return json({ erro: 'Nenhuma contratação paga encontrada para reembolso.' }, 404);
    const r: any = await executar(ct, 'app', acao === 'reembolso' ? 'reembolso' : 'cancelar');
    return json(r, r.status && r.erro ? r.status : 200);
  }

  // ───── Administração: reprocessa um reembolso que falhou (nunca nega: só tenta de novo) ─────
  if (acao === 'reprocessar') {
    const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: u } = await quem.auth.getUser(); if (!u?.user) return json({ erro: 'não autenticado' }, 401);
    const { data: adm } = await quem.rpc('sou_admin'); if (adm !== true) return json({ erro: 'acesso negado' }, 403);
    const { data: r } = await db.from('reembolsos').select('*').eq('id', String((b as any).id ?? '')).maybeSingle();
    if (!r || r.tipo !== 'reembolso_garantia' || r.status !== 'falha' || !r.asaas_payment_id) return json({ erro: 'Este pedido não está com falha ou não pode ser reprocessado.' }, 409);
    const hist = (tx: string, st?: string) => db.rpc('reembolso_historico', { p_id: r.id, p_texto: tx, p_status: st ?? null });
    if (r.asaas_subscription_id) { try { await asaas(`/subscriptions/${r.asaas_subscription_id}`, 'DELETE'); } catch (x) { if ((x as any).status !== 404) { await hist('Reprocessamento: falha ao cancelar a renovação: ' + (x as Error).message.slice(0, 160), 'falha'); return json({ erro: 'O Asaas não cancelou a renovação: ' + (x as Error).message }, 502); } } }
    try {
      await hist('Reprocessamento pela administração: reembolso solicitado ao Asaas.', 'reembolso_solicitado');
      const rr = await asaas(`/payments/${r.asaas_payment_id}/refund`, 'POST', { description: `Garantia de 7 dias - protocolo ${r.protocolo}` });
      await db.from('reembolsos').update({ erro: null, comprovante_url: rr?.transactionReceiptUrl ?? null }).eq('id', r.id);
      await hist('Reembolso em processamento pelo Asaas.', 'reembolso_processando');
      return json({ ok: true, status: 'reembolso_processando' });
    } catch (x) {
      const msg = (x as Error).message.slice(0, 300);
      await hist('Falha no reprocessamento: ' + msg, 'falha'); await db.from('reembolsos').update({ erro: msg }).eq('id', r.id);
      return json({ erro: 'O Asaas recusou novamente: ' + msg }, 502);
    }
  }

  // ───── Público (sem conta): confirmação por e-mail ─────
  if (acao === 'publico_pedir') {
    const em = String(b.email ?? '').trim().toLowerCase();
    const generico = json({ ok: true, mensagem: 'Se existir uma contratação paga com este e-mail, enviamos um link de confirmação. Ele vale por 1 hora.' });
    if (!emailOk(em)) return json({ erro: 'Informe um e-mail válido.' }, 422);
    if (!(await livre(`canc-ip:${ip}`, 8, 3600)) || !(await livre(`canc-em:${em}`, 3, 3600))) return json({ erro: 'Muitas tentativas. Tente novamente em alguns minutos.' }, 429);
    const { data: ct } = await db.from('contratacoes').select('id, nome').ilike('email', em).eq('status_pagamento', 'confirmado').order('pago_em', { ascending: false }).limit(1).maybeSingle();
    if (!ct) return generico;
    const tk = Array.from(crypto.getRandomValues(new Uint8Array(24))).map((x) => x.toString(16).padStart(2, '0')).join('');
    await db.from('cancelamento_tokens').insert({ hash: await sha(tk), contratacao_id: ct.id, expira_em: new Date(Date.now() + 3600_000).toISOString() });
    await email(em, 'Confirme seu pedido de cancelamento', html('Confirme seu pedido', [`Olá, ${String(ct.nome).split(' ')[0]}! Recebemos um pedido de cancelamento e reembolso para este e-mail.`, 'Para continuar, clique no botão abaixo. O link é pessoal e vale por 1 hora. Se não foi você, ignore este e-mail.'], { t: 'CONTINUAR PEDIDO', u: `${SITE()}/cancelar#t=${tk}` }));
    return generico;
  }
  if (acao === 'publico_info' || acao === 'publico_confirmar') {
    if (!(await livre(`canc-tk:${ip}`, 30, 600))) return json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, 429);
    const tk = String(b.token ?? ''); if (!/^[0-9a-f]{48}$/.test(tk)) return json({ erro: 'Link inválido ou expirado.' }, 400);
    const { data: t } = await db.from('cancelamento_tokens').select('hash, contratacao_id, expira_em, usado_em').eq('hash', await sha(tk)).maybeSingle();
    if (!t || t.usado_em || new Date(t.expira_em) < new Date()) return json({ erro: 'Link inválido ou expirado. Peça um novo link.' }, 400);
    const { data: ct } = await db.from('contratacoes').select('*').eq('id', t.contratacao_id).maybeSingle();
    if (!ct) return json({ erro: 'Contratação não encontrada.' }, 404);
    const ref = new Date(Math.max(new Date(ct.pago_em ?? ct.criado_em).getTime(), new Date(ct.email_enviado_em ?? ct.pago_em ?? ct.criado_em).getTime()));
    const prazo = new Date(ref.getTime() + 7 * 86400_000);
    if (acao === 'publico_info') return json({ plano: ct.plano_codigo, valor: Number(ct.valor), dentro_garantia: new Date() <= prazo, prazo_fim: prazo.toISOString() });
    const { error: eu } = await db.from('cancelamento_tokens').update({ usado_em: new Date().toISOString() }).eq('hash', t.hash).is('usado_em', null);
    if (eu) return json({ erro: 'Não foi possível concluir. Tente novamente.' }, 500);
    const r: any = await executar(ct, 'publico', new Date() <= prazo ? 'reembolso' : 'cancelar');
    return json(r, r.status && r.erro ? r.status : 200);
  }
  return json({ erro: 'ação inválida' }, 400);
});
