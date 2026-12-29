import { createClient } from 'jsr:@supabase/supabase-js@2';
import { enviarAtivacao, garantirUsuario } from './ativacao.ts';
import { enviarCompra } from './capi.ts';
import { acompanharReembolso } from './reembolso.ts';

// Recebe os avisos do Asaas. O acesso só é liberado aqui, após a confirmação REAL do pagamento — nunca ao gerar boleto ou Pix.
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
function igual(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const ASAAS = () => (Deno.env.get('ASAAS_AMBIENTE') === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3');
const mesSeguinte = (dueDate: string) => { const d = new Date(dueDate + 'T23:59:59-03:00'); d.setMonth(d.getMonth() + 1); return d.toISOString(); };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const esperado = Deno.env.get('ASAAS_WEBHOOK_TOKEN');
  const recebido = req.headers.get('asaas-access-token') ?? '';
  if (!esperado || !igual(recebido, esperado)) return json({ erro: 'não autorizado' }, 401);
  let ev: any; try { ev = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Sem duplicidade: o mesmo evento nunca é processado duas vezes.
  const idEvento = String(ev.id ?? `${ev.event}:${ev.payment?.id ?? ev.subscription?.id}:${ev.payment?.status ?? ''}`);
  const { error: dup } = await db.from('webhook_eventos').insert({ id: idEvento, tipo: ev.event, payload: ev });
  if (dup) return json({ ok: true, duplicado: true });

  const p = ev.payment; const sub = ev.subscription;
  if (['PAYMENT_REFUND_IN_PROGRESS', 'PAYMENT_REFUNDED', 'PAYMENT_REFUND_DENIED'].includes(ev.event)) { try { await acompanharReembolso(db, ev); } catch (x) { console.error('reembolso', (x as Error).message); } }
  const subId = p?.subscription ?? sub?.id;
  let a: any = null;
  if (subId) a = (await db.from('assinaturas').select('*').eq('asaas_subscription_id', subId).maybeSingle()).data;
  if (!a && (p?.externalReference || sub?.externalReference)) a = (await db.from('assinaturas').select('*').eq('empresa_id', p?.externalReference ?? sub?.externalReference).maybeSingle()).data;
  // Contratação "pagar primeiro": a conta só nasce após a confirmação REAL do pagamento. Ordem: registra o pagamento -> cria o usuário (sem e-mail)
  // -> empresa provisória + assinatura ativa + livro financeiro + CRM (tudo no banco) -> só então envia o e-mail de ativação em português.
  let ct: any = null; const antes = a?.status ?? null;
  const reg = (ok: boolean, detalhe: string, extra: Record<string, unknown> = {}) => db.rpc('integ_log', { p_origem: 'webhook', p_evento: String(ev.event), p_ok: ok, p_detalhe: detalhe, p_contratacao: ct?.id ?? null, p_empresa: a?.empresa_id ?? ct?.empresa_id ?? null, p_meta: { pagamento: p?.id ?? null, assinatura: subId ?? null, status_anterior: antes, ...extra } });
  if (!a && p && subId) {
    ct = (await db.from('contratacoes').select('*').eq('asaas_subscription_id', subId).maybeSingle()).data;
    if (ct) {
      const jorn = (t: string, texto: string) => db.rpc('crm_jornada_pub', { p_email: ct.email, p_nome: ct.nome, p_marca: `ctr-${ct.id}-${t}`, p_texto: texto });
      const agoraCt = new Date().toISOString();
      if (ev.event === 'PAYMENT_CONFIRMED' || ev.event === 'PAYMENT_RECEIVED') {
        try {
          if (ct.status_pagamento !== 'confirmado') await db.from('contratacoes').update({ status_pagamento: 'confirmado', pago_em: p.paymentDate ? new Date(p.paymentDate + 'T12:00:00-03:00').toISOString() : agoraCt, asaas_payment_id: p.id, ultima_sync_em: agoraCt, atualizado_em: agoraCt }).eq('id', ct.id);
          else await db.from('contratacoes').update({ ultima_sync_em: agoraCt }).eq('id', ct.id);
          ct = (await db.from('contratacoes').select('*').eq('id', ct.id).single()).data;
          const { uid, existente } = await garantirUsuario(db, ct);
          const temEmpresa = existente && !ct.user_id && ((await db.from('membros').select('user_id', { head: true, count: 'exact' }).eq('user_id', uid)).count ?? 0) > 0;
          if (temEmpresa) {   // conta já vinculada a outra empresa: nunca misturar, revisão manual (a senha da conta é preservada)
            await db.from('contratacoes').update({ status_ativacao: 'revisao_manual', atualizado_em: agoraCt }).eq('id', ct.id);
            await jorn('revisao', 'Pagamento confirmado, mas o e-mail já possuía uma conta. Requer revisão manual do suporte.');
            await reg(false, 'Pagamento confirmado, mas o e-mail já possui conta: revisão manual.');
            return json({ ok: true, revisao_manual: true });
          }
          if (!ct.user_id) await db.from('contratacoes').update({ user_id: uid }).eq('id', ct.id);
          const { error: epv } = await db.rpc('provisionar_contratacao', { p_id: ct.id, p_user: uid });
          if (epv) throw new Error('provisionar: ' + epv.message);
          const { error: eat } = await db.rpc('ativar_assinatura_contratacao', { p_id: ct.id });
          if (eat) throw new Error('ativar: ' + eat.message);
          a = (await db.from('assinaturas').select('*').eq('asaas_subscription_id', subId).maybeSingle()).data;
          // E-mail por último (e uma única vez): falha no e-mail não desfaz a liberação; fica registrada e pode ser reenviada.
          if (ct.email_status !== 'enviado') {
            const env = await enviarAtivacao(db, { ...ct, user_id: uid });
            if (env.ok) { await db.from('contratacoes').update({ status_ativacao: 'email_enviado', atualizado_em: agoraCt }).eq('id', ct.id).eq('status_ativacao', 'pago_provisionando'); await jorn('email', 'E-mail de ativação enviado ao cliente.'); }
            else await jorn('email-falhou', 'Falha no envio do e-mail de ativação. Reenviar pela Central Administrativa.');
          }
          // Compra para a Meta (API de Conversões): só aqui, após o pagamento confirmado e a conta liberada. Falha não afeta o cliente. A Meta descarta repetições pelo event_id.
          { const cv = await enviarCompra(ct, p); await db.rpc('integ_log', { p_origem: 'meta', p_evento: 'capi_purchase', p_ok: cv.ok, p_detalhe: cv.detalhe.slice(0, 300), p_contratacao: ct.id }); if (!cv.ok && cv.detalhe !== 'não configurado') await db.from('integracao_falhas').insert({ origem: 'meta:capi', mensagem: cv.detalhe.slice(0, 300) }); }
        } catch (x) {
          console.error('contratacao', (x as Error).message);
          await db.from('contratacoes').update({ ultimo_erro: (x as Error).message.slice(0, 300), atualizado_em: agoraCt }).eq('id', ct.id);
          await db.from('integracao_falhas').insert({ origem: 'asaas:webhook', mensagem: (x as Error).message.slice(0, 300) });
          await reg(false, (x as Error).message);
          await db.from('webhook_eventos').delete().eq('id', idEvento);   // o Asaas reenvia; a reconciliação (10 min) também corrige
          return json({ erro: 'tente novamente' }, 502);
        }
      } else {
        const novo: Record<string, string> = { PAYMENT_REFUNDED: 'estornado', PAYMENT_DELETED: 'cancelado', PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: 'recusado', PAYMENT_REPROVED_BY_RISK_ANALYSIS: 'recusado' };
        const st = novo[ev.event];
        if (st && ct.status_pagamento !== 'confirmado') {
          await db.from('contratacoes').update({ status_pagamento: st, atualizado_em: agoraCt }).eq('id', ct.id);
          await jorn(`pg-${st}`, st === 'recusado' ? 'Pagamento recusado.' : st === 'estornado' ? 'Pagamento estornado.' : 'Cobrança cancelada.');
        }
        await reg(true, 'Evento registrado (sem confirmação de pagamento).', { status_novo: st ?? ct.status_pagamento });
        return json({ ok: true, contratacao: ev.event });
      }
    }
  }
  if (!a) return json({ ok: true, ignorado: 'assinatura não encontrada' });   // 200 para o Asaas não ficar reenviando
  const notificar = (t: string, c: string) => db.rpc('notificar_assinatura', { p_empresa: a.empresa_id, p_titulo: t, p_corpo: c });
  const agora = new Date().toISOString();

  if (p) {
    const mapa: Record<string, string> = { PAYMENT_CREATED: 'pendente', PAYMENT_UPDATED: 'pendente', PAYMENT_CONFIRMED: 'confirmado', PAYMENT_RECEIVED: 'confirmado', PAYMENT_OVERDUE: 'vencido', PAYMENT_REFUNDED: 'estornado', PAYMENT_DELETED: 'cancelado' };
    const st = mapa[ev.event];
    if (st) {
      const { data: antes } = await db.from('assinatura_pagamentos').select('status').eq('asaas_payment_id', p.id).maybeSingle();
      if (!(antes?.status === 'confirmado' && st === 'pendente')) {
        await db.from('assinatura_pagamentos').upsert({ empresa_id: a.empresa_id, asaas_payment_id: p.id, asaas_subscription_id: subId, valor: p.value, taxa: p.netValue != null ? Math.max(0, Math.round((Number(p.value) - Number(p.netValue)) * 100) / 100) : 0, forma: p.billingType, status: st, vencimento: p.dueDate,
          pago_em: st === 'confirmado' ? (p.paymentDate ? new Date(p.paymentDate + 'T12:00:00-03:00').toISOString() : agora) : null, fatura_url: p.invoiceUrl ?? p.bankSlipUrl ?? null, comprovante_url: p.transactionReceiptUrl ?? null }, { onConflict: 'asaas_payment_id' });
      }
      if (st === 'confirmado' && a.status !== 'suspensa') {
        const primeira = !a.contratada_em; const estava = a.status;
        await db.from('assinaturas').update({ status: 'ativa', contratada_em: a.contratada_em ?? agora, proximo_vencimento: mesSeguinte(p.dueDate), forma_pagamento: p.billingType, periodo_fim: null, cancelamento_solicitado_em: null, avisos: {}, atualizada_em: agora }).eq('id', a.id);
        // Cupom de 1º mês: após o 1º pagamento confirmado a assinatura volta ao preço normal. Se falhar, o Asaas reenvia o aviso.
        if (a.promo_primeiro_mes && !a.promo_encerrada && subId && Deno.env.get('ASAAS_API_KEY')) {
          const { data: pl } = await db.from('planos').select('preco_mensal').eq('id', a.plano_id).maybeSingle();
          const normal = Math.round(Number(pl?.preco_mensal ?? 0) * (1 - Number(a.desconto_pct ?? 0) / 100) * 100) / 100;
          const r = normal > 0 ? await fetch(`${ASAAS()}/subscriptions/${subId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', access_token: Deno.env.get('ASAAS_API_KEY')!, 'User-Agent': 'no-negocio-os' }, body: JSON.stringify({ value: normal, updatePendingPayments: true }) }).catch(() => null) : null;
          if (!r?.ok) { await db.from('webhook_eventos').delete().eq('id', idEvento); console.error('promo: falha ao voltar ao preço normal', subId); return json({ erro: 'tente novamente' }, 502); }
          await db.from('assinaturas').update({ promo_encerrada: true }).eq('id', a.id);
        }
        if (primeira) await notificar('Assinatura contratada', 'Obrigado por assinar o NO NEGÓCIO O.S.! Todos os recursos estão liberados.');
        await notificar('Pagamento confirmado', `Recebemos seu pagamento de R$ ${Number(p.value).toFixed(2).replace('.', ',')}.`);
        if (['teste_expirado', 'vencida', 'cancelada'].includes(estava) || (estava === 'aguardando_pagamento' && a.trial_fim && new Date(a.trial_fim) < new Date())) await notificar('Acesso reativado', 'Seu acesso completo foi liberado automaticamente.');
      } else if (st === 'vencido' && a.status === 'ativa') {
        await db.from('assinaturas').update({ status: 'vencida', atualizada_em: agora }).eq('id', a.id);
      } else if (st === 'estornado' && a.status === 'ativa') {
        await db.from('assinaturas').update({ status: 'vencida', proximo_vencimento: new Date(Date.now() - 60 * 86400_000).toISOString(), atualizada_em: agora }).eq('id', a.id);
        await notificar('Pagamento estornado', 'O pagamento foi estornado e a conta voltou ao modo somente leitura.');
      }
    }
  } else if (ev.event === 'SUBSCRIPTION_DELETED' || ev.event === 'SUBSCRIPTION_INACTIVATED') {
    if (a.status !== 'cancelada') {
      const fim = a.status === 'ativa' && a.proximo_vencimento && new Date(a.proximo_vencimento) > new Date() ? a.proximo_vencimento : agora;
      await db.from('assinaturas').update({ status: 'cancelada', periodo_fim: fim, cancelamento_solicitado_em: agora, atualizada_em: agora }).eq('id', a.id);
      await notificar('Assinatura cancelada', 'Sua assinatura foi encerrada. Você mantém o acesso até o fim do período já pago.');
    }
  }
  const ctId = ct?.id ?? (await db.from('contratacoes').select('id').eq('empresa_id', a.empresa_id).maybeSingle()).data?.id;
  if (ctId && ev.event?.startsWith('SUBSCRIPTION_')) await db.from('contratacoes').update({ asaas_status: sub?.status ?? (ev.event === 'SUBSCRIPTION_DELETED' ? 'INACTIVE' : null), ultima_sync_em: agora }).eq('id', ctId);
  const depois = (await db.from('assinaturas').select('status').eq('id', a.id).maybeSingle()).data?.status ?? null;
  if (!ct && ctId) ct = { id: ctId };
  await reg(true, 'Evento processado.', { status_novo: depois });
  return json({ ok: true });
});
