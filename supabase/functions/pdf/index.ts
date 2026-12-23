import { createClient } from 'jsr:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import QRCode from 'npm:qrcode@1.5.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dh = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—');
const hm = (seg: number) => { const s = Math.max(0, Math.round(seg)); return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`; };
const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—');
const TIPOS: Record<string, string> = { servico: 'Serviço', peca: 'Peça', material: 'Material', deslocamento: 'Deslocamento', despesa: 'Despesa' };
// Helvetica padrao so cobre Latin-1: troca o que ficar fora
const seguro = (s: string) => s.replace(/[\u2022\u25CF]/g, '-').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x09\x0A\x20-\x7E\u00A0-\u00FF]/g, '?');

// Pix estático (BR Code) — mesmo algoritmo do app (src/lib/pix.ts).
function crc16(s: string): string { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
const limpa = (s: string, n: number) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, n);
function pixPayload(o: { chave: string; valor?: number; nome: string; cidade: string; txid?: string }): string {
  const conta = tlv('00', 'br.gov.bcb.pix') + tlv('01', o.chave.trim());
  const corpo = tlv('00', '01') + tlv('26', conta) + tlv('52', '0000') + tlv('53', '986') + (o.valor && o.valor > 0 ? tlv('54', o.valor.toFixed(2)) : '') + tlv('58', 'BR')
    + tlv('59', limpa(o.nome, 25) || 'RECEBEDOR') + tlv('60', limpa(o.cidade, 15) || 'BRASIL') + tlv('62', tlv('05', (o.txid ?? '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  const sem = corpo + '6304'; return sem + crc16(sem);
}
// O proprietário escolhe o que aparece nos documentos (padrão: tudo visível).
const mostra = (emp: any, k: string) => (emp?.doc_mostrar ?? {})[k] !== false;
const endereco = (e: any) => { const a = e ?? {}; const l1 = [a.logradouro ?? a.rua, a.numero, a.complemento].filter(Boolean).join(', '); const l2 = [a.bairro, [a.cidade, a.uf ?? a.estado].filter(Boolean).join('/')].filter(Boolean).join(' - '); return [l1, l2, a.cep && `CEP ${a.cep}`].filter(Boolean).join(' · '); };
const rotuloDoc = (emp: any) => (emp.tipo_cadastro === 'pf' ? 'CPF' : emp.tipo_cadastro ? 'CNPJ' : 'CPF/CNPJ');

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
    for (const i of itens) { this.col(`${TIPOS[i.tipo] ?? i.tipo}: ${i.descricao}`.slice(0, 62), this.M); this.col(Number(i.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 2 }), 360); this.col(brl(i.valor_unit), 420); this.col(brl(i.qtd * i.valor_unit), 495); this.y -= 13; }
    this.regua();
  }
  cabecalho(emp: any, titulo: string, numero: string, logo?: any) {
    if (logo && mostra(emp, 'logo')) { this.desenhar(logo, this.W - this.M - 70, this.y + 8, 70, 50); }
    this.linha(emp.nome_comercial || emp.nome_fantasia || emp.nome, { b: true, s: 16 });
    if (mostra(emp, 'razao_social') && emp.razao_social && emp.razao_social !== (emp.nome_comercial || emp.nome)) this.linha(`Razão social: ${emp.razao_social}`, { cor: 0.35 });
    const docL = [mostra(emp, 'cpf_cnpj') && emp.doc && `${rotuloDoc(emp)}: ${emp.doc}`, mostra(emp, 'cpf_cnpj') && emp.inscricao_estadual && `IE: ${emp.inscricao_estadual}`].filter(Boolean).join('  ·  '); if (docL) this.linha(docL, { cor: 0.35 });
    const end = mostra(emp, 'endereco') ? endereco(emp.endereco) : ''; if (end) this.linha(end, { cor: 0.35 });
    const l = [mostra(emp, 'telefone') && (emp.telefone || emp.whatsapp) && `Tel/WhatsApp: ${emp.whatsapp || emp.telefone}`, mostra(emp, 'email') && emp.email, mostra(emp, 'redes') && emp.site, mostra(emp, 'redes') && emp.instagram].filter(Boolean).join('  ·  '); if (l) this.linha(l, { cor: 0.35 });
    this.regua(); this.linha(`${titulo} ${numero}`, { b: true, s: 14 }); this.linha(`Emitido em ${data(new Date().toISOString())}`, { cor: 0.35 }); this.esp();
  }
  // Rodapé padrão: dados para pagamento, Pix + QR Code, condições, informações adicionais, agradecimento e numeração de páginas.
  rodape(c: { emp: any; pag?: any; total?: number; cond?: string | null; txid?: string }) {
    const { emp, pag } = c; const pix = pag?.pix_chave || emp.chave_pix; const benef = pag?.beneficiario || emp.nome;
    const temBanco = pag && (pag.banco || pag.agencia || pag.conta);
    if (mostra(emp, 'pagamento') && (pix || temBanco)) {
      this.garantir(pix && mostra(emp, 'qrcode') && pag?.pix_qr !== false ? 150 : 90); this.esp(8); this.regua(); this.linha('Dados para pagamento', { b: true, s: 12 });
      const topo = this.y;
      if (benef) this.linha(`Beneficiário: ${benef}${pag?.doc ? `  ·  ${pag.doc}` : ''}`);
      if (temBanco) this.linha(`Banco: ${[pag.banco, pag.codigo_banco && `(${pag.codigo_banco})`].filter(Boolean).join(' ')}  ·  Agência: ${pag.agencia ?? '—'}  ·  Conta: ${pag.conta ?? '—'}${pag.tipo_conta ? ` (${({ corrente: 'corrente', poupanca: 'poupança', pagamento: 'pagamento' } as any)[pag.tipo_conta]})` : ''}`);
      if (pix) this.linha(`Chave Pix${pag?.pix_tipo ? ` (${pag.pix_tipo})` : ''}: ${pix}`, { b: true });
      if (pix && mostra(emp, 'qrcode') && pag?.pix_qr !== false) {
        try {
          const payload = pixPayload({ chave: pix, valor: c.total, nome: benef || emp.nome, cidade: emp.endereco?.cidade ?? 'BRASIL', txid: c.txid });
          const q: any = QRCode.create(payload, { errorCorrectionLevel: 'M' }); const n = q.modules.size; const k = 96 / (n + 8); const x0 = this.W - this.M - 100; const y0 = Math.min(this.y, topo) - 2;
          this.page.drawRectangle({ x: x0 - 2, y: y0 - 100, width: 100, height: 100, color: rgb(1, 1, 1), borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5 });
          for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.modules.get(r, col)) this.page.drawRectangle({ x: x0 + (col + 4) * k - 2, y: y0 - (r + 5) * k, width: k + 0.2, height: k + 0.2, color: rgb(0, 0, 0) });
          this.page.drawText(seguro('Pix' + (c.total ? ` · ${brl(c.total)}` : '')), { x: x0 + 2, y: y0 - 110, size: 8, font: this.font });
          this.y = Math.min(this.y, y0 - 118);
        } catch { /* QR opcional: falha não derruba o documento */ }
      }
    }
    const cond = c.cond || emp.condicoes_pagamento_padrao; if (cond) { this.esp(4); this.linha(`Condições de pagamento: ${cond}`); }
    if (mostra(emp, 'info_adicional') && emp.info_adicional) this.linha(String(emp.info_adicional), { cor: 0.35 });
    if (mostra(emp, 'mensagem')) { this.esp(6); this.linha(emp.mensagem_agradecimento || 'Agradecemos pela confiança!', { b: true }); }
  }
  numerarPaginas() { const ps = this.pdf.getPages(); ps.forEach((pg: any, i: number) => pg.drawText(`Página ${i + 1} de ${ps.length}`, { x: this.W / 2 - 30, y: 24, size: 8, font: this.font, color: rgb(0.45, 0.45, 0.45) })); }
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
  async bytes() { this.numerarPaginas(); return await this.pdf.save(); }
}

function totais(itens: any[], desc: number, acr = 0) { const sub = itens.reduce((a, i) => a + Math.round(Number(i.qtd) * Number(i.valor_unit) * 100) / 100, 0); return { sub, total: Math.max(sub - Number(desc || 0) + Number(acr || 0), 0) }; }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'não autenticado' }, 401);
  let b: { tipo?: string; id?: string }; try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  if (!['os', 'orcamento', 'recibo', 'retirada', 'entrada'].includes(b.tipo ?? '') || !/^[0-9a-f-]{36}$/i.test(b.id ?? '')) return json({ erro: 'requisição inválida' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser(auth.replace(/^Bearer\s+/i, '')); if (!u?.user) return json({ erro: 'não autenticado' }, 401);

  // Toda leitura passa pela RLS do usuario: outra empresa / sem permissao => nao encontrado (403)
  let empresaId = '', bytes: Uint8Array, nome = '';
  const doc = await Doc.novo();
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const logoPara = async (emp: any) => {
    if (!emp?.logo_path || !String(emp.logo_path).startsWith(`${emp.id}/`)) return null;
    const { data: f } = await admin.storage.from('midias').download(emp.logo_path); if (!f) return null;
    return await doc.embutir(new Uint8Array(await f.arrayBuffer()), emp.logo_path).catch(() => null);
  };
  // Conta exibida: a escolhida no documento, senão a padrão (lida com service role: o documento já passou pela RLS do usuário).
  const contaPara = async (empId: string, escolhida?: string | null) => {
    const q = admin.from('dados_pagamento').select('*').eq('empresa_id', empId).eq('ativa', true);
    const { data } = escolhida ? await q.eq('id', escolhida).maybeSingle() : await q.eq('padrao', true).maybeSingle(); return data;
  };
  let rod: any = null;
  if (b.tipo === 'os') {
    const { data: o } = await user.from('ordens_servico').select('*, clientes(nome,whatsapp,telefone,doc), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const snap = o.documento_empresa; const emp = snap?.empresa ?? emp0; const pag = snap ? snap.pagamento : await contaPara(o.empresa_id, o.dados_pagamento_id);
    const { data: tm } = await admin.from('membros').select('nome').eq('empresa_id', o.empresa_id).eq('user_id', o.tecnico_id ?? '00000000-0000-0000-0000-000000000000').maybeSingle(); const tecnicoNome = tm?.nome ?? emp.responsavel ?? '—';
    const { data: itens } = await user.from('os_itens').select('tipo,descricao,qtd,valor_unit').eq('os_id', o.id).order('criado_em');
    const { data: desl } = await user.from('os_deslocamentos').select('veiculo,km_ini,km_fim,km_total').eq('os_id', o.id).order('criado_em');
    const { data: midias } = await user.from('os_midias').select('path,fase,tipo,legenda,criado_em').eq('os_id', o.id).eq('tipo', 'foto').order('criado_em');
    empresaId = o.empresa_id; nome = `os-${o.numero}`;
    // Baixa arquivos somente de caminhos da propria empresa (os caminhos vem de linhas ja liberadas pela RLS).
    const baixar = async (path?: string | null) => {
      if (!path || !path.startsWith(`${empresaId}/`)) return null;
      const { data: f } = await admin.storage.from('midias').download(path); return f ? new Uint8Array(await f.arrayBuffer()) : null;
    };
    const logo = await logoPara(emp);
    doc.cabecalho(emp, 'Ordem de Serviço', `#${o.numero}${o.versao > 1 ? ` (versão ${o.versao})` : ''}`, logo);
    doc.linha(`Cliente: ${o.clientes?.nome ?? ''}`, { b: true }); if (o.clientes?.doc) doc.linha(`Documento: ${o.clientes.doc}`);
    if (o.equipamentos) doc.linha(`Equipamento: ${o.equipamentos.nome} ${o.equipamentos.marca ?? ''} ${o.equipamentos.modelo ?? ''}`);
    doc.linha(`Técnico responsável: ${tecnicoNome}`);
    doc.linha(`Data do atendimento: ${data(o.iniciado_em ?? o.criado_em)}`);
    const mh = o.modo_horas ?? 'automatico'; const itensL = itens ?? [];
    const fim = o.encerrado_em ? new Date(o.encerrado_em).getTime() : null;
    const decorrido = o.iniciado_em && fim ? (fim - new Date(o.iniciado_em).getTime()) / 1000 : null;
    const ant = o.horas_anteriores_seg ?? 0;
    const efetivas = mh === 'manual_total' ? o.horas_manual_seg : mh === 'sem' ? null : decorrido === null ? (ant > 0 ? ant : null) : Math.max(0, decorrido - (o.pausa_total_seg ?? 0)) + ant;
    if (o.usa_fluxo && emp.pdf_mostrar_horas !== false && mh !== 'sem' && efetivas) {
      if (mh !== 'manual_total' && o.iniciado_em) {
        doc.linha(`Início: ${dh(o.iniciado_em)}  ·  Término: ${dh(o.encerrado_em)}`, { b: true });
        doc.linha(`Tempo total decorrido: ${hm(decorrido ?? 0)}${o.pausa_total_seg ? `  ·  Pausas: ${hm(o.pausa_total_seg)}` : ''}${ant ? `  ·  Apontamentos anteriores: ${hm(ant)}` : ''}`);
      }
      doc.linha(`Horas efetivamente trabalhadas: ${hm(efetivas)}${mh === 'manual_total' ? ' (informado manualmente)' : ''}`, { b: true });
      const mos = itensL.filter((i: any) => i.descricao === 'Mão de obra (horas trabalhadas)' || String(i.descricao).startsWith('Mão de obra (horas trabalhadas) · '));
      if (mos.length) doc.linha(`${mos.length === 1 ? `Valor da hora técnica: ${brl(mos[0].valor_unit)}` : 'Valor da hora técnica: conforme cada apontamento'}  ·  Mão de obra: ${brl(mos.reduce((a: number, i: any) => a + Math.round(Number(i.qtd) * Number(i.valor_unit) * 100) / 100, 0))}`);
    } else if (o.iniciado_em || o.finalizado_em) doc.linha(`Início: ${dh(o.iniciado_em)} · Conclusão: ${dh(o.finalizado_em)}`);
    if (o.modo_km !== 'sem' && emp.pdf_mostrar_km !== false && (desl ?? []).length) {
      for (const d of desl!.filter((x: any) => !(x.km_ini != null && x.km_fim == null))) doc.linha(`${d.veiculo ? d.veiculo + ' · ' : ''}${d.km_ini != null && d.km_fim != null ? `KM inicial: ${Number(d.km_ini).toLocaleString('pt-BR')}  ·  KM final: ${Number(d.km_fim).toLocaleString('pt-BR')}  ·  ` : ''}Percorrido: ${Number(d.km_total).toLocaleString('pt-BR')} km`);
      const tk = desl!.reduce((a: number, d: any) => a + Number(d.km_total), 0);
      const dls = itensL.filter((i: any) => i.descricao === 'Deslocamento (km percorridos)' || String(i.descricao).startsWith('Deslocamento (km percorridos) · '));
      doc.linha(`Total de quilômetros percorridos: ${tk.toLocaleString('pt-BR')} km${dls.length ? `  ·  ${dls.length === 1 ? `Valor por km: ${brl(dls[0].valor_unit)}` : 'Valor por km: conforme cada deslocamento'}  ·  Deslocamento: ${brl(dls.reduce((a: number, i: any) => a + Math.round(Number(i.qtd) * Number(i.valor_unit) * 100) / 100, 0))}` : ''}`, { b: true });
    }
    doc.linha(`Status: ${o.status}`); doc.esp();
    for (const [r, v] of [['Solicitação', o.descricao], ['Observações iniciais', o.obs_iniciais], ['Defeito', o.defeito], ['Diagnóstico técnico', o.diagnostico], ['Serviços realizados', o.servico], ['Peças substituídas', o.pecas_trocadas], ['Materiais utilizados', o.materiais_usados], ['Observações técnicas', o.obs_tecnicas], ['Relatório técnico', o.relatorio], ['Serviços adicionais identificados', o.servicos_adicionais], ['Recomendações', o.recomendacoes]] as const) if (v) { doc.linha(r, { b: true }); doc.linha(String(v)); doc.esp(4); }
    doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto, o.acrescimo); if (Number(o.desconto) > 0) doc.linha(`Desconto: -${brl(o.desconto)}`); if (Number(o.acrescimo) > 0) doc.linha(`Acréscimo: +${brl(o.acrescimo)}`); doc.linha(`TOTAL: ${brl(t.total)}`, { b: true, s: 13 });
    doc.esp(); if (o.garantia_dias) doc.linha(`Garantia: ${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    for (const [fase, titulo] of [['antes', 'Fotos antes do serviço'], ['outro', 'Fotos durante o serviço'], ['depois', 'Fotos depois do serviço']] as const) {
      const fs = (midias ?? []).filter((m: any) => m.fase === fase).slice(0, 12); if (!fs.length) continue;
      doc.esp(10); doc.garantir(230); doc.linha(titulo, { b: true, s: 12 }); doc.esp(4);
      for (let i = 0; i < fs.length; i += 2) {
        doc.garantir(190); const topo = doc.y; let alt = 0;
        for (let j = 0; j < 2 && i + j < fs.length; j++) {
          const m: any = fs[i + j]; const x = doc.M + j * 260; const bytes = await baixar(m.path); const img = bytes ? await doc.embutir(bytes, m.path).catch(() => null) : null;
          if (img) alt = Math.max(alt, doc.desenhar(img, x, topo, 250, 150));
          else doc.page.drawText('(imagem indisponível)', { x, y: topo - 20, size: 9, font: doc.font });
          const leg = seguro(`${fase === 'antes' ? 'Antes' : fase === 'outro' ? 'Durante' : 'Depois'} · ${dh(m.criado_em)}${m.legenda ? ' · ' + m.legenda : ''}`).slice(0, 60);
          doc.page.drawText(leg, { x, y: topo - 160, size: 8, font: doc.font, color: rgb(0.3, 0.3, 0.3) });
        }
        doc.y = topo - 175;
      }
    }
    doc.esp(10); doc.garantir(120); doc.linha('Assinaturas', { b: true, s: 12 }); doc.esp(4);
    const svgC = o.assinatura_cliente_path ? await baixar(o.assinatura_cliente_path) : null; const svgT = o.assinatura_tecnico_path ? await baixar(o.assinatura_tecnico_path) : null;
    doc.assinatura(svgC ? new TextDecoder().decode(svgC) : null, `Cliente: ${o.clientes?.nome ?? ''}`, dh(o.assinatura_cliente_em));
    rod = { emp, pag, total: t.total, cond: o.condicoes_pagamento, txid: `OS${o.numero}` };
    doc.assinatura(svgT ? new TextDecoder().decode(svgT) : null, `Técnico: ${tecnicoNome}`, dh(o.assinatura_tecnico_em));
  } else if (b.tipo === 'orcamento') {
    const { data: o } = await user.from('orcamentos').select('*, clientes(nome,doc)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const snap = o.documento_empresa; const emp = snap?.empresa ?? emp0; const pag = snap ? snap.pagamento : await contaPara(o.empresa_id, o.dados_pagamento_id);
    const { data: itens } = await user.from('orcamento_itens').select('tipo,descricao,qtd,valor_unit').eq('orcamento_id', o.id).order('id');
    empresaId = o.empresa_id; nome = `orcamento-${o.numero}`;
    doc.cabecalho(emp, 'Orçamento', `#${o.numero} (versão ${o.versao})`, await logoPara(emp));
    doc.linha(`Cliente: ${o.clientes?.nome ?? ''}`, { b: true }); doc.linha(`Válido até: ${o.validade ? data(o.validade + 'T12:00:00Z') : 'sem validade definida'}`); doc.esp();
    if (o.descricao) { doc.linha(String(o.descricao)); doc.esp(4); }
    doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto, o.acrescimo); if (Number(o.desconto) > 0) doc.linha(`Desconto: -${brl(o.desconto)}`); if (Number(o.acrescimo) > 0) doc.linha(`Acréscimo: +${brl(o.acrescimo)}`); doc.linha(`TOTAL: ${brl(t.total)}`, { b: true, s: 13 });
    doc.esp(); for (const [r, v] of [['Prazo de execução', o.prazo_execucao], ['Condições de pagamento', o.condicoes_pagamento], ['Garantia', o.garantia], ['Observações', o.obs]] as const) if (v) doc.linha(`${r}: ${v}`);
    if (o.aprovado_em) {
      const FORMA: Record<string, string> = { presencial: 'presencial, com assinatura', whatsapp: 'por WhatsApp', telefone: 'por telefone', portal: 'pelo link enviado ao cliente' };
      doc.esp(8); doc.garantir(150); doc.regua(); doc.linha('Aprovação do cliente', { b: true, s: 12 });
      doc.linha(`Aprovado${o.decidido_por_nome ? ` por ${o.decidido_por_nome}` : ''} em ${dh(o.aprovado_em)}${o.aprovacao_forma ? ` (${FORMA[o.aprovacao_forma] ?? o.aprovacao_forma})` : ''}, versão ${o.aprovado_versao ?? o.versao}.`);
      if (o.aprovacao_obs) doc.linha(`Registro: ${o.aprovacao_obs}`);
      if (o.aprovacao_assinatura_path && String(o.aprovacao_assinatura_path).startsWith(`${o.empresa_id}/`)) {
        const { data: f } = await admin.storage.from('midias').download(o.aprovacao_assinatura_path);
        doc.assinatura(f ? new TextDecoder().decode(new Uint8Array(await f.arrayBuffer())) : null, `Cliente: ${o.decidido_por_nome ?? o.clientes?.nome ?? ''}`, dh(o.aprovado_em));
      }
    }
    rod = { emp, pag, total: t.total, cond: o.condicoes_pagamento, txid: `ORC${o.numero}` };
  } else if (b.tipo === 'entrada') {
    // Recibo de entrada: id = id da O.S. (assistência interna). Comprovante de recebimento do aparelho para análise.
    const { data: o } = await user.from('ordens_servico').select('id,empresa_id,numero,descricao,documento_empresa,clientes(nome,doc), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: r } = await user.from('os_recebimento').select('protocolo,tipo_equipamento,acessorios,bloqueio_tela,obs_bloqueio,estado_geral,itens,recebido_em,assinatura_path,assinatura_em').eq('os_id', o.id).maybeSingle();
    if (!r) return json({ erro: 'o recebimento ainda não foi registrado' }, 409);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const emp = o.documento_empresa?.empresa ?? emp0;
    empresaId = o.empresa_id; nome = `recibo-entrada-${r.protocolo}`;
    doc.cabecalho(emp, 'Recibo de Entrada', `${r.protocolo}  ·  O.S. #${o.numero}`, await logoPara(emp));
    const eq: any = (o as any).equipamentos; const cl: any = (o as any).clientes;
    doc.linha(`Cliente: ${cl?.nome ?? ''}`, { b: true }); if (cl?.doc) doc.linha(`Documento: ${cl.doc}`);
    doc.linha(`Aparelho: ${r.tipo_equipamento}${eq ? ` — ${eq.nome} ${eq.marca ?? ''} ${eq.modelo ?? ''}` : ''}`);
    doc.linha(`Recebido em: ${dh(r.recebido_em)}`);
    if (o.descricao) doc.linha(`Problema relatado: ${o.descricao}`);
    doc.linha(`Acessórios recebidos: ${r.acessorios?.trim() || 'nenhum informado'}`);
    doc.linha(`Bloqueio de tela/senha: ${r.bloqueio_tela ? `sim${r.obs_bloqueio ? ` — ${r.obs_bloqueio}` : ''} (a senha não é registrada)` : 'não informado'}`);
    doc.esp(4); doc.regua(); doc.linha('Condições do aparelho na entrada', { b: true, s: 12 });
    const ROT: Record<string, string> = { boa: 'Boas condições', avaria: 'AVARIA', nao_testado: 'Não testado', nao_se_aplica: 'Não se aplica' };
    for (const it of (r.itens ?? []) as any[]) doc.linha(`• ${it.item}: ${ROT[it.estado] ?? it.estado}${it.obs ? ` — ${it.obs}` : ''}`);
    if (r.estado_geral) { doc.esp(4); doc.linha(`Estado geral: ${r.estado_geral}`); }
    const { data: extras } = await user.from('os_equipamentos_extra').select('ordem,tipo_equipamento,marca,modelo,acessorios_itens,itens,estado_geral').eq('os_id', o.id).order('ordem');
    for (const x of (extras ?? []) as any[]) {
      doc.esp(6); doc.regua(); doc.linha(`Equipamento ${x.ordem + 1}: ${x.tipo_equipamento}${x.marca ? ` — ${x.marca}` : ''}${x.modelo ? ` ${x.modelo}` : ''}`, { b: true, s: 12 });
      const acs = ((x.acessorios_itens ?? []) as any[]).map((a) => `${a.nome}${a.qtd > 1 ? ` (x${a.qtd})` : ''}`).join(', ');
      doc.linha(`Acessórios recebidos: ${acs || 'nenhum informado'}`);
      for (const it of (x.itens ?? []) as any[]) doc.linha(`• ${it.item}: ${ROT[it.estado] ?? it.estado}${it.obs ? ` — ${it.obs}` : ''}`);
      if (x.estado_geral) doc.linha(`Estado geral: ${x.estado_geral}`);
    }
    doc.esp(6); doc.regua();
    doc.linha('Este documento é o comprovante de recebimento do aparelho para análise. NÃO é aprovação de orçamento nem nota fiscal. O diagnóstico e o valor serão informados antes de qualquer serviço.', { s: 9, cor: 0.3 });
    doc.esp(8); doc.garantir(120);
    const baixarE = async (path?: string | null) => { if (!path || !path.startsWith(`${o.empresa_id}/`)) return null; const { data: f } = await admin.storage.from('midias').download(path); return f ? new Uint8Array(await f.arrayBuffer()) : null; };
    const svgE = r.assinatura_path ? await baixarE(r.assinatura_path) : null;
    doc.assinatura(svgE ? new TextDecoder().decode(svgE) : null, `Cliente: ${cl?.nome ?? ''}`, r.assinatura_em ? dh(r.assinatura_em) : null);
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null, total: undefined, cond: null };
  } else if (b.tipo === 'retirada') {
    // Termo de retirada: id = id da O.S. (assistência interna). Só existe depois que a retirada foi registrada.
    const { data: o } = await user.from('ordens_servico').select('id,empresa_id,numero,descricao,servico,garantia_dias,criado_em,documento_empresa,tipo_negocio,desconto,acrescimo,clientes(nome,doc), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: r } = await user.from('os_retirada').select('pronto_em,retirado_em,retirado_por_nome,retirado_documento,estado_conferido,obs,assinatura_path').eq('os_id', o.id).maybeSingle();
    if (!r?.pronto_em) return json({ erro: 'a retirada ainda não foi registrada' }, 409);
    const pendenteR = !r.retirado_em; // antes do registro: termo em branco para assinatura manual
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const emp = o.documento_empresa?.empresa ?? emp0;
    const { data: dg } = await user.from('os_diagnostico').select('defeito_constatado,solucao_proposta').eq('os_id', o.id).maybeSingle();
    const { data: itens } = await user.from('os_itens').select('tipo,descricao,qtd,valor_unit').eq('os_id', o.id).order('criado_em');
    empresaId = o.empresa_id; nome = `termo-retirada-os-${o.numero}`;
    doc.cabecalho(emp, 'Termo de Retirada', `O.S. #${o.numero}`, await logoPara(emp));
    const eq: any = (o as any).equipamentos; const cl: any = (o as any).clientes;
    doc.linha(`Cliente: ${cl?.nome ?? ''}`, { b: true }); if (cl?.doc) doc.linha(`Documento: ${cl.doc}`);
    if (eq) doc.linha(`Aparelho: ${eq.nome} ${eq.marca ?? ''} ${eq.modelo ?? ''}`);
    doc.linha(`Entrada: ${dh(o.criado_em)}  ·  Pronto em: ${dh(r.pronto_em)}${pendenteR ? '' : `  ·  Retirado em: ${dh(r.retirado_em)}`}`); doc.esp();
    for (const [rot, v] of [['Solicitação', o.descricao], ['Defeito constatado', dg?.defeito_constatado], ['Serviço realizado', o.servico || dg?.solucao_proposta]] as const) if (v) doc.linha(`${rot}: ${v}`);
    doc.esp(4); doc.regua(); doc.tabela(itens ?? []);
    const t = totais(itens ?? [], o.desconto, o.acrescimo); doc.linha(`Valor do serviço: ${brl(t.total)}`, { b: true });
    if (o.garantia_dias) doc.linha(`Garantia: ${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    doc.esp(10);
    doc.linha(`Declaro que retirei o aparelho acima descrito${pendenteR ? ' em ____/____/______' : ` em ${dh(r.retirado_em)}`}, que conferi o seu estado e recebi tudo o que foi entregue à assistência.`, { s: 11 }); doc.esp(4);
    doc.linha(pendenteR ? 'Retirado por (nome): ______________________________   Documento: ____________________' : `Retirado por: ${r.retirado_por_nome}${r.retirado_documento ? `  ·  Documento: ${r.retirado_documento}` : ''}`, { b: true });
    if (r.obs) doc.linha(`Observações: ${r.obs}`);
    doc.esp(8); doc.garantir(120);
    const baixarR = async (path?: string | null) => { if (!path || !path.startsWith(`${o.empresa_id}/`)) return null; const { data: f } = await admin.storage.from('midias').download(path); return f ? new Uint8Array(await f.arrayBuffer()) : null; };
    const svgR = r.assinatura_path ? await baixarR(r.assinatura_path) : null;
    doc.assinatura(svgR ? new TextDecoder().decode(svgR) : null, pendenteR ? 'Assinatura de quem retirou' : `Retirado por: ${r.retirado_por_nome}`, pendenteR ? '' : dh(r.retirado_em));
    doc.linha('Este documento é um termo de retirada e NÃO é nota fiscal.', { b: true });
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null, total: undefined, cond: null };
  } else {
    const { data: pg } = await user.from('pagamentos').select('id,valor,forma,pago_em,empresa_id,parcelas(numero,valor,contas_receber(descricao,clientes(nome,doc),ordens_servico(numero)))').eq('id', b.id).maybeSingle();
    if (!pg) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', pg.empresa_id).single();
    empresaId = pg.empresa_id; const par: any = (pg as any).parcelas; const cr = par?.contas_receber; nome = `recibo-${pg.id.slice(0, 8)}`;
    doc.cabecalho(emp, 'Recibo de pagamento', `nº ${pg.id.slice(0, 8).toUpperCase()}`, await logoPara(emp));
    doc.linha(`Recebemos de ${cr?.clientes?.nome ?? ''} a quantia de ${brl(pg.valor)}, em ${data(pg.pago_em)}, via ${pg.forma}.`, { s: 11 }); doc.esp();
    doc.linha(`Referente a: ${cr?.descricao ?? 'serviço prestado'}${cr?.ordens_servico ? ` (O.S. #${cr.ordens_servico.numero})` : ''} — parcela ${par?.numero}.`);
    doc.esp(20); doc.linha('Assinatura: ____________________________'); doc.esp(10);
    doc.linha('Este documento é um recibo de pagamento e NÃO é nota fiscal.', { b: true });
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null, total: undefined, cond: null };
  }
  if (rod) doc.rodape(rod);
  bytes = await doc.bytes();

  const path = `${empresaId}/pdf/${nome}-${Date.now()}.pdf`;
  const up = await admin.storage.from('midias').upload(path, bytes, { contentType: 'application/pdf' });
  if (up.error) return json({ erro: 'falha ao gerar o arquivo' }, 500);
  const { data: s } = await admin.storage.from('midias').createSignedUrl(path, 600);
  return json({ url: s?.signedUrl, nome: `${nome}.pdf`, expira_em_s: 600 });
});
