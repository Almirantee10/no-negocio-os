import { createClient } from 'jsr:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—');
const TIPOS: Record<string, string> = { servico: 'Serviço', peca: 'Peça', material: 'Material', deslocamento: 'Deslocamento', despesa: 'Despesa' };
// Helvetica padrao so cobre Latin-1: troca o que ficar fora
const seguro = (s: string) => s.replace(/[^\x09\x0A\x20-\x7E\u00A0-\u00FF]/g, '?');

class Doc {
  pdf!: PDFDocument; page: any; font: any; bold: any; y = 800; W = 595; M = 40;
  static async novo() { const d = new Doc(); d.pdf = await PDFDocument.create(); d.font = await d.pdf.embedFont(StandardFonts.Helvetica); d.bold = await d.pdf.embedFont(StandardFonts.HelveticaBold); d.nova(); return d; }
  nova() { this.page = this.pdf.addPage([this.W, 842]); this.y = 800; }
  linha(t: string, o: { b?: boolean; s?: number; x?: number; cor?: number } = {}) {
    const s = o.s ?? 10; const f = o.b ? this.bold : this.font; const max = this.W - this.M * 2 - (o.x ?? 0);
    const palavras = seguro(t).split(/\s+/); let atual = '';
    const out: string[] = [];
    for (const p of palavras) { const tent = atual ? atual + ' ' + p : p; if (f.widthOfTextAtSize(tent, s) > max && atual) { out.push(atual); atual = p; } else atual = tent; }
    out.push(atual);
    for (const l of out) { if (this.y < 60) this.nova(); this.page.drawText(l, { x: this.M + (o.x ?? 0), y: this.y, size: s, font: f, color: rgb(o.cor ?? 0, o.cor ?? 0, o.cor ?? 0) }); this.y -= s + 4; }
  }
  esp(n = 8) { this.y -= n; }
  regua() { this.page.drawLine({ start: { x: this.M, y: this.y + 4 }, end: { x: this.W - this.M, y: this.y + 4 }, thickness: 0.8, color: rgb(0.7, 0.7, 0.7) }); this.y -= 6; }
  col(t: string, x: number, o: { b?: boolean; s?: number } = {}) { if (this.y < 60) this.nova(); this.page.drawText(seguro(t), { x, y: this.y, size: o.s ?? 9, font: o.b ? this.bold : this.font }); }
  tabela(itens: { tipo: string; descricao: string; qtd: number; valor_unit: number }[]) {
    this.col('Item', this.M, { b: true }); this.col('Qtd', 360, { b: true }); this.col('Unit.', 420, { b: true }); this.col('Total', 495, { b: true }); this.y -= 14;
    for (const i of itens) { this.col(`${TIPOS[i.tipo] ?? i.tipo}: ${i.descricao}`.slice(0, 62), this.M); this.col(String(i.qtd), 360); this.col(brl(i.valor_unit), 420); this.col(brl(i.qtd * i.valor_unit), 495); this.y -= 13; }
    this.regua();
  }
  cabecalho(emp: any, titulo: string, numero: string) {
    this.linha(emp.nome, { b: true, s: 16 });
    const l = [emp.doc && `Doc: ${emp.doc}`, emp.telefone || emp.whatsapp, emp.email].filter(Boolean).join('  ·  '); if (l) this.linha(l, { cor: 0.35 });
    this.regua(); this.linha(`${titulo} ${numero}`, { b: true, s: 14 }); this.linha(`Emitido em ${data(new Date().toISOString())}`, { cor: 0.35 }); this.esp();
  }
  async bytes() { return await this.pdf.save(); }
}

function totais(itens: any[], desc: number) { const sub = itens.reduce((a, i) => a + Number(i.qtd) * Number(i.valor_unit), 0); return { sub, total: Math.max(sub - Number(desc || 0), 0) }; }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'não autenticado' }, 401);
  let b: { tipo?: string; id?: string }; try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  if (!['os', 'orcamento', 'recibo'].includes(b.tipo ?? '') || !/^[0-9a-f-]{36}$/i.test(b.id ?? '')) return json({ erro: 'requisição inválida' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser(auth.replace(/^Bearer\s+/i, '')); if (!u?.user) return json({ erro: 'não autenticado' }, 401);

  // Toda leitura passa pela RLS do usuario: outra empresa / sem permissao => nao encontrado (403)
  let empresaId = '', bytes: Uint8Array, nome = '';
  const doc = await Doc.novo();
  if (b.tipo === 'os') {
    const { data: o } = await user.from('ordens_servico').select('*, clientes(nome,whatsapp,telefone,doc), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const { data: itens } = await user.from('os_itens').select('tipo,descricao,qtd,valor_unit').eq('os_id', o.id).order('criado_em');
    empresaId = o.empresa_id; nome = `os-${o.numero}`;
    doc.cabecalho(emp, 'Ordem de Serviço', `#${o.numero}`);
    doc.linha(`Cliente: ${o.clientes?.nome ?? ''}`, { b: true }); if (o.clientes?.doc) doc.linha(`Documento: ${o.clientes.doc}`);
    if (o.equipamentos) doc.linha(`Equipamento: ${o.equipamentos.nome} ${o.equipamentos.marca ?? ''} ${o.equipamentos.modelo ?? ''}`);
    doc.linha(`Status: ${o.status} · Início: ${data(o.iniciado_em)} · Conclusão: ${data(o.finalizado_em)}`); doc.esp();
    for (const [r, v] of [['Solicitação', o.descricao], ['Defeito informado', o.defeito], ['Diagnóstico', o.diagnostico], ['Serviço executado', o.servico], ['Relatório técnico', o.relatorio], ['Recomendações', o.recomendacoes]] as const) if (v) { doc.linha(r, { b: true }); doc.linha(String(v)); doc.esp(4); }
    doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto); if (Number(o.desconto) > 0) doc.linha(`Desconto: -${brl(o.desconto)}`); doc.linha(`TOTAL: ${brl(t.total)}`, { b: true, s: 13 });
    doc.esp(); if (o.garantia_dias) doc.linha(`Garantia: ${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    doc.esp(14);
    doc.linha(`Assinatura do cliente: ${o.assinatura_cliente_path ? 'registrada digitalmente no aplicativo' : '____________________________'}`);
    doc.linha(`Assinatura do técnico: ${o.assinatura_tecnico_path ? 'registrada digitalmente no aplicativo' : '____________________________'}`);
  } else if (b.tipo === 'orcamento') {
    const { data: o } = await user.from('orcamentos').select('*, clientes(nome,doc)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const { data: itens } = await user.from('orcamento_itens').select('tipo,descricao,qtd,valor_unit').eq('orcamento_id', o.id).order('id');
    empresaId = o.empresa_id; nome = `orcamento-${o.numero}`;
    doc.cabecalho(emp, 'Orçamento', `#${o.numero} (versão ${o.versao})`);
    doc.linha(`Cliente: ${o.clientes?.nome ?? ''}`, { b: true }); doc.linha(`Válido até: ${o.validade ? data(o.validade + 'T12:00:00Z') : 'sem validade definida'}`); doc.esp();
    if (o.descricao) { doc.linha(String(o.descricao)); doc.esp(4); }
    doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto); if (Number(o.desconto) > 0) doc.linha(`Desconto: -${brl(o.desconto)}`); doc.linha(`TOTAL: ${brl(t.total)}`, { b: true, s: 13 });
    doc.esp(); for (const [r, v] of [['Prazo de execução', o.prazo_execucao], ['Condições de pagamento', o.condicoes_pagamento], ['Garantia', o.garantia], ['Observações', o.obs]] as const) if (v) doc.linha(`${r}: ${v}`);
    if (emp.chave_pix) { doc.esp(); doc.linha(`Pagamento por Pix — chave: ${emp.chave_pix}`, { b: true }); }
  } else {
    const { data: pg } = await user.from('pagamentos').select('id,valor,forma,pago_em,empresa_id,parcelas(numero,valor,contas_receber(descricao,clientes(nome,doc),ordens_servico(numero)))').eq('id', b.id).maybeSingle();
    if (!pg) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', pg.empresa_id).single();
    empresaId = pg.empresa_id; const par: any = (pg as any).parcelas; const cr = par?.contas_receber; nome = `recibo-${pg.id.slice(0, 8)}`;
    doc.cabecalho(emp, 'Recibo de pagamento', `nº ${pg.id.slice(0, 8).toUpperCase()}`);
    doc.linha(`Recebemos de ${cr?.clientes?.nome ?? ''} a quantia de ${brl(pg.valor)}, em ${data(pg.pago_em)}, via ${pg.forma}.`, { s: 11 }); doc.esp();
    doc.linha(`Referente a: ${cr?.descricao ?? 'serviço prestado'}${cr?.ordens_servico ? ` (O.S. #${cr.ordens_servico.numero})` : ''} — parcela ${par?.numero}.`);
    doc.esp(20); doc.linha('Assinatura: ____________________________'); doc.esp(10);
    doc.linha('Este documento é um recibo de pagamento e NÃO é nota fiscal.', { b: true });
  }
  bytes = await doc.bytes();

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const path = `${empresaId}/pdf/${nome}-${Date.now()}.pdf`;
  const up = await admin.storage.from('midias').upload(path, bytes, { contentType: 'application/pdf' });
  if (up.error) return json({ erro: 'falha ao gerar o arquivo' }, 500);
  const { data: s } = await admin.storage.from('midias').createSignedUrl(path, 600);
  return json({ url: s?.signedUrl, nome: `${nome}.pdf`, expira_em_s: 600 });
});
