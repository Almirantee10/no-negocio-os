// Acompanha o reembolso da garantia de 7 dias pelos avisos do Asaas. "Concluído" só é registrado quando o Asaas confirma (PAYMENT_REFUNDED).
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
const SITE = () => Deno.env.get('SITE_URL') ?? 'https://nonegocioos.com.br';
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
function corpo(titulo: string, linhas: string[]) {
  const verde = '#166534';
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table width="100%" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="padding:22px 28px 6px"><img src="${SITE()}/logo-horizontal.png" alt="No Negócio O.S." width="170" style="display:block;border:0;height:auto"></td></tr>
<tr><td style="background:${verde};color:#fff;padding:18px 28px;font-size:20px;font-weight:800">${titulo}</td></tr>
<tr><td style="padding:20px 28px;font-size:15px;line-height:22px;color:#0a0a0a">${linhas.map((l) => `<p style="margin:0 0 12px">${l}</p>`).join('')}<p style="margin:16px 0 0;font-size:13px;color:#52525b">Dúvidas? Fale com a gente pelo <a href="https://wa.me/5563992966374" style="color:${verde}">WhatsApp</a>.</p></td></tr>
<tr><td style="padding:14px 28px 22px;font-size:12px;color:#a1a1aa;text-align:center;border-top:1px solid #e4e4e7">No Negócio O.S. · Seu serviço organizado, seu negócio no controle.</td></tr></table></td></tr></table></body></html>`;
}
async function enviar(to: string, assunto: string, html: string) {
  const chave = Deno.env.get('RESEND_API_KEY')?.trim(); if (!chave) return;
  try { await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('EMAIL_REMETENTE') ?? 'No Negócio O.S. <ativacao@nonegocioos.com.br>', to: [to], subject: assunto, html }) }); } catch { /* o status já está salvo; o e-mail pode ser reenviado pela administração */ }
}

export async function acompanharReembolso(db: SupabaseClient, ev: any): Promise<void> {
  const p = ev.payment; if (!p?.id) return;
  const { data: rb } = await db.from('reembolsos').select('id, protocolo, email, nome, valor, status, empresa_id, contratacao_id').eq('asaas_payment_id', p.id).eq('tipo', 'reembolso_garantia').order('solicitado_em', { ascending: false }).limit(1).maybeSingle();
  if (!rb) return;
  const hist = (t: string, st: string) => db.rpc('reembolso_historico', { p_id: rb.id, p_texto: t, p_status: st });
  const jorn = (t: string, texto: string) => db.rpc('crm_jornada_pub', { p_email: rb.email, p_nome: rb.nome, p_marca: `ctr-${rb.contratacao_id}-${t}-${rb.protocolo}`, p_texto: texto });
  const nome = String(rb.nome ?? '').split(' ')[0];
  if (ev.event === 'PAYMENT_REFUND_IN_PROGRESS' && rb.status !== 'reembolso_concluido') { await hist('Asaas: reembolso em processamento.', 'reembolso_processando'); return; }
  if (ev.event === 'PAYMENT_REFUNDED' && rb.status !== 'reembolso_concluido') {
    await hist('Asaas confirmou o reembolso.', 'reembolso_concluido');
    if (p.transactionReceiptUrl) await db.from('reembolsos').update({ comprovante_url: p.transactionReceiptUrl }).eq('id', rb.id);
    await jorn('reembolso-concluido', 'Reembolso concluído (valor devolvido ao cliente).');
    if (rb.empresa_id) await db.rpc('notificar_assinatura', { p_empresa: rb.empresa_id, p_titulo: 'Reembolso concluído', p_corpo: `O reembolso de ${brl(rb.valor)} foi confirmado (protocolo ${rb.protocolo}).` });
    await enviar(rb.email, 'Seu reembolso foi concluído', corpo('Reembolso concluído', [`Olá, ${nome}! O reembolso integral de <strong>${brl(rb.valor)}</strong> foi concluído.`, `Protocolo: <strong>${rb.protocolo}</strong>`, 'O valor pode levar algum tempo para aparecer, conforme a forma de pagamento e a instituição financeira.']));
    return;
  }
  if (ev.event === 'PAYMENT_REFUND_DENIED' && rb.status !== 'reembolso_concluido') {
    await hist('Asaas recusou o processamento do reembolso. Pendência prioritária para a administração.', 'falha');
    await db.from('integracao_falhas').insert({ origem: 'asaas:reembolso', mensagem: `${rb.protocolo}: reembolso recusado pelo Asaas.` });
    await enviar(rb.email, 'Estamos acompanhando seu reembolso', corpo('Estamos cuidando do seu reembolso', [`Olá, ${nome}! Houve uma dificuldade no processamento do reembolso (protocolo <strong>${rb.protocolo}</strong>). Nossa equipe já foi acionada e vai concluir com prioridade.`]));
  }
}
