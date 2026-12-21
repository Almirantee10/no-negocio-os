import { createClient } from 'jsr:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dh = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—');
const hm = (seg: number) => { const s = Math.max(0, Math.round(seg)); return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`; };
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
  cabecalho(emp: any, titulo: string, numero: string, logo?: any) {
    if (logo) { const h = this.desenhar(logo, this.W - this.M - 70, this.y + 8, 70, 50); void h; }
    this.linha(emp.nome, { b: true, s: 16 });
    const l = [emp.doc && `Doc: ${emp.doc}`, emp.telefone || emp.whatsapp, emp.email].filter(Boolean).join('  ·  '); if (l) this.linha(l, { cor: 0.35 });
    this.regua(); this.linha(`${titulo} ${numero}`, { b: true, s: 14 }); this.linha(`Emitido em ${data(new Date().toISOString())}`, { cor: 0.35 }); this.esp();
  }
  garantir(h: number) { if (this.y - h < 50) this.nova(); }
  async embutir(bytes: Uint8Array, caminho: string) {
    const e = caminho.toLowerCase();
    if (e.endsWith('.png')) return await this.pdf.embedPng(bytes);
    if (e.endsWith('.jpg') || e.endsWith('.jpeg')) return await this.pdf.embedJpg(bytes);
    return null;
  }
  // Desenha a imagem ajustada à caixa (sem distorcer) com o canto superior esquerdo em (x, topo).
  desenhar(img: any, x: number, topo: number, maxW: number, maxH: number) {
    const k = Math.min(maxW / img.width, maxH / img.height, 1); const w = img.width * k, h = img.height * k;
    this.page.drawImage(img, { x, y: topo - h, width: w, height: h }); return h;
  }
  // Assinatura: o app grava SVG com um unico <path d="..."> em viewBox 800x400.
  assinatura(svg: string | null, titulo: string, quando: string | null) {
    this.garantir(110);
    this.page.drawRectangle({ x: this.M, y: this.y - 80, width: 230, height: 80, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.8 });
    const m = svg?.match(/<path d="([^"]+)"/); const vb = svg?.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
    if (m && vb) { const k = Math.min(226 / Number(vb[1]), 76 / Number(vb[2])); this.page.drawSvgPath(m[1], { x: this.M + 2, y: this.y - 2, scale: k, borderColor: rgb(0, 0, 0), borderWidth: 1.4 / k }); }
    else this.page.drawText('(sem assinatura)', { x: this.M + 70, y: this.y - 44, size: 9, font: this.font, color: rgb(0.5, 0.5, 0.5) });
    this.y -= 92; this.linha(titulo, { b: true }); if (quando) this.linha(`Assinado em ${quando}`, { cor: 0.35 }); this.esp(6);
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
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  if (b.tipo === 'os') {
    const { data: o } = await user.from('ordens_servico').select('*, clientes(nome,whatsapp,telefone,doc), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const { data: itens } = await user.from('os_itens').select('tipo,descricao,qtd,valor_unit').eq('os_id', o.id).order('criado_em');
    const { data: desl } = await user.from('os_deslocamentos').select('veiculo,km_ini,km_fim,km_total').eq('os_id', o.id).order('criado_em');
    const { data: midias } = await user.from('os_midias').select('path,fase,tipo,legenda,criado_em').eq('os_id', o.id).eq('tipo', 'foto').order('criado_em');
    empresaId = o.empresa_id; nome = `os-${o.numero}`;
    // Baixa arquivos somente de caminhos da propria empresa (os caminhos vem de linhas ja liberadas pela RLS).
    const baixar = async (path?: string | null) => {
      if (!path || !path.startsWith(`${empresaId}/`)) return null;
      const { data: f } = await admin.storage.from('midias').download(path); return f ? new Uint8Array(await f.arrayBuffer()) : null;
    };
    let logo: any = null;
    if (emp.logo_path) { const lb = await baixar(emp.logo_path); if (lb) logo = await doc.embutir(lb, emp.logo_path).catch(() => null); }
    doc.cabecalho(emp, 'Ordem de Serviço', `#${o.numero}${o.versao > 1 ? ` (versão ${o.versao})` : ''}`, logo);
    doc.linha(`Cliente: ${o.clientes?.nome ?? ''}`, { b: true }); if (o.clientes?.doc) doc.linha(`Documento: ${o.clientes.doc}`);
    if (o.equipamentos) doc.linha(`Equipamento: ${o.equipamentos.nome} ${o.equipamentos.marca ?? ''} ${o.equipamentos.modelo ?? ''}`);
    doc.linha(`Técnico responsável: ${emp.responsavel ?? '—'}`);
    doc.linha(`Data do atendimento: ${data(o.iniciado_em ?? o.criado_em)}`);
    const mh = o.modo_horas ?? 'automatico'; const itensL = itens ?? [];
    const fim = o.encerrado_em ? new Date(o.encerrado_em).getTime() : null;
    const decorrido = o.iniciado_em && fim ? (fim - new Date(o.iniciado_em).getTime()) / 1000 : null;
    const efetivas = mh === 'manual_total' ? o.horas_manual_seg : mh === 'sem' || decorrido === null ? null : Math.max(0, decorrido - (o.pausa_total_seg ?? 0));
    if (o.usa_fluxo && emp.pdf_mostrar_horas !== false && mh !== 'sem' && efetivas) {
      if (mh !== 'manual_total' && o.iniciado_em) {
        doc.linha(`Início: ${dh(o.iniciado_em)}  ·  Término: ${dh(o.encerrado_em)}`, { b: true });
        doc.linha(`Tempo total decorrido: ${hm(decorrido!)}${o.pausa_total_seg ? `  ·  Pausas: ${hm(o.pausa_total_seg)}` : ''}`);
      }
      doc.linha(`Horas efetivamente trabalhadas: ${hm(efetivas)}${mh === 'manual_total' ? ' (informado manualmente)' : ''}`, { b: true });
      const mo = itensL.find((i: any) => i.descricao === 'Mão de obra (horas trabalhadas)');
      if (mo) doc.linha(`Valor da hora técnica: ${brl(mo.valor_unit)}  ·  Mão de obra: ${brl(Number(mo.qtd) * Number(mo.valor_unit))}`);
    } else if (o.iniciado_em || o.finalizado_em) doc.linha(`Início: ${dh(o.iniciado_em)} · Conclusão: ${dh(o.finalizado_em)}`);
    if (o.modo_km !== 'sem' && emp.pdf_mostrar_km !== false && (desl ?? []).length) {
      for (const d of desl!) doc.linha(`${d.veiculo ? d.veiculo + ' · ' : ''}${d.km_ini != null ? `KM inicial: ${Number(d.km_ini).toLocaleString('pt-BR')}  ·  KM final: ${Number(d.km_fim).toLocaleString('pt-BR')}  ·  ` : ''}Percorrido: ${Number(d.km_total).toLocaleString('pt-BR')} km`);
      const tk = desl!.reduce((a: number, d: any) => a + Number(d.km_total), 0);
      const dl = itensL.find((i: any) => i.descricao === 'Deslocamento (km percorridos)');
      doc.linha(`Total de quilômetros percorridos: ${tk.toLocaleString('pt-BR')} km${dl ? `  ·  Valor por km: ${brl(dl.valor_unit)}  ·  Deslocamento: ${brl(Number(dl.qtd) * Number(dl.valor_unit))}` : ''}`, { b: true });
    }
    doc.linha(`Status: ${o.status}`); doc.esp();
    for (const [r, v] of [['Solicitação', o.descricao], ['Observações iniciais', o.obs_iniciais], ['Defeito', o.defeito], ['Diagnóstico técnico', o.diagnostico], ['Serviços realizados', o.servico], ['Peças substituídas', o.pecas_trocadas], ['Materiais utilizados', o.materiais_usados], ['Observações técnicas', o.obs_tecnicas], ['Relatório técnico', o.relatorio], ['Serviços adicionais identificados', o.servicos_adicionais], ['Recomendações', o.recomendacoes]] as const) if (v) { doc.linha(r, { b: true }); doc.linha(String(v)); doc.esp(4); }
    doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto); if (Number(o.desconto) > 0) doc.linha(`Desconto: -${brl(o.desconto)}`); doc.linha(`TOTAL: ${brl(t.total)}`, { b: true, s: 13 });
    doc.esp(); if (o.garantia_dias) doc.linha(`Garantia: ${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    for (const [fase, titulo] of [['antes', 'Fotos antes do serviço'], ['depois', 'Fotos depois do serviço']] as const) {
      const fs = (midias ?? []).filter((m: any) => m.fase === fase).slice(0, 12); if (!fs.length) continue;
      doc.esp(10); doc.garantir(230); doc.linha(titulo, { b: true, s: 12 }); doc.esp(4);
      for (let i = 0; i < fs.length; i += 2) {
        doc.garantir(190); const topo = doc.y; let alt = 0;
        for (let j = 0; j < 2 && i + j < fs.length; j++) {
          const m: any = fs[i + j]; const x = doc.M + j * 260; const bytes = await baixar(m.path); const img = bytes ? await doc.embutir(bytes, m.path).catch(() => null) : null;
          if (img) alt = Math.max(alt, doc.desenhar(img, x, topo, 250, 150));
          else doc.page.drawText('(imagem indisponível)', { x, y: topo - 20, size: 9, font: doc.font });
          const leg = seguro(`${fase === 'antes' ? 'Antes' : 'Depois'} · ${dh(m.criado_em)}${m.legenda ? ' · ' + m.legenda : ''}`).slice(0, 60);
          doc.page.drawText(leg, { x, y: topo - 160, size: 8, font: doc.font, color: rgb(0.3, 0.3, 0.3) });
        }
        doc.y = topo - 175;
      }
    }
    doc.esp(10); doc.garantir(120); doc.linha('Assinaturas', { b: true, s: 12 }); doc.esp(4);
    const svgC = o.assinatura_cliente_path ? await baixar(o.assinatura_cliente_path) : null; const svgT = o.assinatura_tecnico_path ? await baixar(o.assinatura_tecnico_path) : null;
    doc.assinatura(svgC ? new TextDecoder().decode(svgC) : null, `Cliente: ${o.clientes?.nome ?? ''}`, dh(o.assinatura_cliente_em));
    doc.assinatura(svgT ? new TextDecoder().decode(svgT) : null, `Técnico: ${emp.responsavel ?? ''}`, dh(o.assinatura_tecnico_em));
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

  const path = `${empresaId}/pdf/${nome}-${Date.now()}.pdf`;
  const up = await admin.storage.from('midias').upload(path, bytes, { contentType: 'application/pdf' });
  if (up.error) return json({ erro: 'falha ao gerar o arquivo' }, 500);
  const { data: s } = await admin.storage.from('midias').createSignedUrl(path, 600);
  return json({ url: s?.signedUrl, nome: `${nome}.pdf`, expira_em_s: 600 });
});
