import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import QRCode from 'npm:qrcode@1.5.4';

// ---------- formatação ----------
export const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const dh = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '');
export const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');
export const hm = (seg: number) => { const s = Math.max(0, Math.round(seg)); return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`; };
// Helvetica padrão só cobre Latin-1: troca o que ficar fora.
export const seguro = (s: string) => String(s ?? '').replace(/[\u2022\u25CF]/g, '-').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x09\x0A\x20-\x7E\u00A0-\u00FF]/g, '?');
export const mostra = (emp: any, k: string) => (emp?.doc_mostrar ?? {})[k] !== false;
export const rotuloDoc = (emp: any) => (emp.tipo_cadastro === 'pf' ? 'CPF' : emp.tipo_cadastro ? 'CNPJ' : 'CPF/CNPJ');
export const endereco = (e: any) => { const a = e ?? {}; const l1 = [a.logradouro ?? a.rua, a.numero, a.complemento].filter(Boolean).join(', '); const l2 = [a.bairro, [a.cidade, a.uf ?? a.estado].filter(Boolean).join('/')].filter(Boolean).join(' - '); return [l1, l2, a.cep && `CEP ${a.cep}`].filter(Boolean).join(' · '); };
export const pad = (n: number | string, k: number) => String(n).padStart(k, '0');
export const slugNome = (s?: string | null) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase()).join('').slice(0, 30) || 'Cliente';

// ---------- Pix estático (BR Code), mesmo algoritmo do app ----------
function crc16(s: string): string { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
const limpa = (s: string, n: number) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, n);
export function pixPayload(o: { chave: string; valor?: number; nome: string; cidade: string; txid?: string }): string {
  const conta = tlv('00', 'br.gov.bcb.pix') + tlv('01', o.chave.trim());
  const corpo = tlv('00', '01') + tlv('26', conta) + tlv('52', '0000') + tlv('53', '986') + (o.valor && o.valor > 0 ? tlv('54', o.valor.toFixed(2)) : '') + tlv('58', 'BR')
    + tlv('59', limpa(o.nome, 25) || 'RECEBEDOR') + tlv('60', limpa(o.cidade, 15) || 'BRASIL') + tlv('62', tlv('05', (o.txid ?? '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  const sem = corpo + '6304'; return sem + crc16(sem);
}

// ---------- cores ----------
type RGB = [number, number, number];
const hexRgb = (h: string): RGB => { const m = h.replace('#', ''); return [parseInt(m.slice(0, 2), 16) / 255, parseInt(m.slice(2, 4), 16) / 255, parseInt(m.slice(4, 6), 16) / 255]; };
const lum = ([r, g, b]: RGB) => { const f = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t];
const BRANCO: RGB = [1, 1, 1]; const PRETO: RGB = [0.08, 0.09, 0.1];
export const VERDE: RGB = [0.09, 0.64, 0.29]; export const VERMELHO: RGB = [0.86, 0.15, 0.15]; export const AMARELO: RGB = [0.96, 0.62, 0.04]; export const CINZA: RGB = [0.6, 0.62, 0.66];
const col = (c: RGB) => rgb(c[0], c[1], c[2]);

export type Meta = { titulo: string; numero: string; vinculo?: string | null; status?: string | null; idDoc: string };
export type Celula = string | { t: string; dot?: RGB; b?: boolean };

export class Doc {
  pdf!: PDFDocument; page: any; font: any; bold: any; W = 595; H = 842; M = 40; y = 0; FOOT = 62;
  emp: any; meta!: Meta; brand: RGB = [0.09, 0.4, 0.2]; acc: RGB = [0.09, 0.4, 0.2]; onBrand: RGB = BRANCO; logo: any = null;
  get cw() { return this.W - this.M * 2; }

  static async novo(emp: any, meta: Meta, logoBytes?: Uint8Array | null, logoPath?: string | null) {
    const d = new Doc(); d.emp = emp; d.meta = meta;
    d.pdf = await PDFDocument.create(); d.font = await d.pdf.embedFont(StandardFonts.Helvetica); d.bold = await d.pdf.embedFont(StandardFonts.HelveticaBold);
    const c = String(emp?.cor_primaria ?? '').trim(); if (/^#?[0-9a-f]{6}$/i.test(c)) d.brand = hexRgb(c.startsWith('#') ? c : '#' + c);
    d.onBrand = lum(d.brand) > 0.42 ? PRETO : BRANCO; // contraste do texto sobre a cor da empresa
    d.acc = lum(d.brand) > 0.5 ? mix(d.brand, PRETO, 0.5) : d.brand; // cor para texto sobre fundo branco
    if (logoBytes && logoPath) { const e = logoPath.toLowerCase(); try { d.logo = e.endsWith('.png') ? await d.pdf.embedPng(logoBytes) : (e.endsWith('.jpg') || e.endsWith('.jpeg')) ? await d.pdf.embedJpg(logoBytes) : null; } catch { d.logo = null; } }
    d.nova(); return d;
  }

  // ----- texto -----
  w(t: string, s: number, b = false) { return (b ? this.bold : this.font).widthOfTextAtSize(seguro(t), s); }
  wrap(t: string, s: number, b: boolean, maxW: number): string[] {
    const out: string[] = [];
    for (const par of seguro(t).split('\n')) {
      let atual = '';
      for (const p0 of par.split(/\s+/).filter(Boolean)) {
        let p = p0;
        while (this.w(p, s, b) > maxW) { // palavra maior que a coluna: quebra por caracteres
          let k = p.length; while (k > 1 && this.w(p.slice(0, k), s, b) > maxW) k--;
          if (atual) { out.push(atual); atual = ''; }
          out.push(p.slice(0, k)); p = p.slice(k);
        }
        const tent = atual ? atual + ' ' + p : p;
        if (this.w(tent, s, b) > maxW && atual) { out.push(atual); atual = p; } else atual = tent;
      }
      out.push(atual);
    }
    return out;
  }
  txt(t: string, x: number, y: number, o: { s?: number; b?: boolean; cor?: RGB; right?: boolean } = {}) {
    const s = o.s ?? 9.5; const f = o.b ? this.bold : this.font; const tx = seguro(t); const xx = o.right ? x - f.widthOfTextAtSize(tx, s) : x;
    this.page.drawText(tx, { x: xx, y, size: s, font: f, color: col(o.cor ?? PRETO) });
  }
  linhaH(y: number, cor: RGB = [0.88, 0.89, 0.91], esp = 0.6, x1 = this.M, x2 = this.W - this.M) { this.page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness: esp, color: col(cor) }); }

  // ----- páginas -----
  nova() { this.page = this.pdf.addPage([this.W, this.H]); if (this.pdf.getPageCount() === 1) this.cabecalho(); else this.cabCompacto(); }
  ensure(h: number) { if (this.y - h < this.FOOT) { this.nova(); return true; } return false; }
  esp(n = 8) { this.y -= n; }
  get nomeEmp() { const e = this.emp; return String(e.nome_comercial || e.nome_fantasia || e.nome || ''); }

  cabecalho() {
    const e = this.emp; const topo = this.H - 38; let esqX = this.M; let baseLogo = topo;
    if (this.logo && mostra(e, 'logo')) { const k = Math.min(96 / this.logo.width, 54 / this.logo.height, 1); const lw = this.logo.width * k, lh = this.logo.height * k; this.page.drawImage(this.logo, { x: this.M, y: topo - lh, width: lw, height: lh }); esqX = this.M + lw + 12; baseLogo = topo - lh; }
    const maxEsq = this.W - this.M - 215 - esqX - 10; let y = topo - 12;
    for (const l of this.wrap(this.nomeEmp, 14, true, maxEsq)) { this.txt(l, esqX, y, { s: 14, b: true, cor: this.acc }); y -= 16; }
    const info: string[] = [];
    if (mostra(e, 'razao_social') && e.razao_social && e.razao_social !== this.nomeEmp) info.push(String(e.razao_social));
    if (mostra(e, 'cpf_cnpj') && e.doc) info.push(`${rotuloDoc(e)}: ${e.doc}${e.inscricao_estadual ? `  ·  IE: ${e.inscricao_estadual}` : ''}`);
    if (mostra(e, 'telefone') && (e.whatsapp || e.telefone)) info.push(`Tel/WhatsApp: ${e.whatsapp || e.telefone}`);
    if (mostra(e, 'email') && e.email) info.push(String(e.email));
    const end = mostra(e, 'endereco') ? endereco(e.endereco) : ''; if (end) info.push(end);
    for (const i of info) for (const l of this.wrap(i, 8.5, false, maxEsq)) { this.txt(l, esqX, y, { s: 8.5, cor: [0.38, 0.4, 0.44] }); y -= 11; }
    const fimEsq = Math.min(y, baseLogo);
    // lado direito: documento
    const rx = this.W - this.M; let ry = topo - 14; let sz = 15; while (sz > 10 && this.w(this.meta.titulo, sz, true) > 215) sz--;
    this.txt(this.meta.titulo, rx, ry, { s: sz, b: true, cor: this.acc, right: true }); ry -= 17;
    this.txt(`Nº ${this.meta.numero}`, rx, ry, { s: 11, b: true, right: true }); ry -= 14;
    if (this.meta.vinculo) { this.txt(this.meta.vinculo, rx, ry, { s: 9, cor: [0.3, 0.32, 0.36], right: true }); ry -= 12; }
    this.txt(`Emitido em ${data(new Date().toISOString())}`, rx, ry, { s: 9, cor: [0.3, 0.32, 0.36], right: true }); ry -= 12;
    if (this.meta.status) { this.txt(`Status: ${this.meta.status}`, rx, ry, { s: 9, b: true, cor: this.acc, right: true }); ry -= 12; }
    const base = Math.min(fimEsq, ry) - 6; this.linhaH(base, this.brand, 1.6); this.y = base - 16;
  }
  cabCompacto() {
    const topo = this.H - 34; this.txt(this.nomeEmp, this.M, topo, { s: 9, b: true, cor: this.acc });
    this.txt(`${this.meta.titulo}  ·  Nº ${this.meta.numero}`, this.W - this.M, topo, { s: 9, right: true, cor: [0.3, 0.32, 0.36] });
    this.linhaH(topo - 7, this.brand, 1); this.y = topo - 24;
  }

  // ----- blocos -----
  secao(titulo: string, minimo = 70) {
    this.ensure(minimo); this.y -= 8;
    this.page.drawRectangle({ x: this.M, y: this.y - 10, width: 3, height: 13, color: col(this.brand) });
    this.txt(titulo, this.M + 9, this.y - 7, { s: 11, b: true, cor: this.acc }); this.y -= 19; this.linhaH(this.y + 2); this.y -= 7;
  }
  campos(pares: [string, any][], cols = 2) {
    const ps = pares.filter(([, v]) => v != null && String(v).trim() !== '' && String(v) !== '—'); if (!ps.length) return false;
    const gap = 14; const cellW = (this.cw - gap * (cols - 1)) / cols;
    for (let i = 0; i < ps.length; i += cols) {
      const row = ps.slice(i, i + cols).map(([r, v]) => ({ r, ls: this.wrap(String(v), 9.5, false, cellW) }));
      const h = 13 + Math.max(...row.map((c) => c.ls.length)) * 12 + 3; this.ensure(h);
      row.forEach((c, j) => { const x = this.M + j * (cellW + gap); this.txt(c.r.toUpperCase(), x, this.y - 8, { s: 7, b: true, cor: [0.45, 0.47, 0.52] }); c.ls.forEach((l, k) => this.txt(l, x, this.y - 20 - k * 12, { s: 9.5 })); });
      this.y -= h;
    }
    return true;
  }
  bloco(rotulo: string, valor?: string | null) {
    if (!valor || !String(valor).trim()) return;
    const ls = this.wrap(String(valor), 9.5, false, this.cw); this.ensure((rotulo ? 14 : 0) + Math.min(ls.length, 3) * 12);
    if (rotulo) { this.txt(rotulo, this.M, this.y - 9, { s: 8.5, b: true, cor: [0.3, 0.32, 0.36] }); this.y -= 14; }
    for (const l of ls) { this.ensure(12); this.txt(l, this.M, this.y - 8, { s: 9.5 }); this.y -= 12; }
    this.y -= 5;
  }
  aviso(t: string) {
    const ls = this.wrap(t, 8.5, false, this.cw - 16); const h = ls.length * 11 + 12; this.ensure(h + 4);
    this.page.drawRectangle({ x: this.M, y: this.y - h, width: this.cw, height: h, color: col([0.96, 0.97, 0.98]) });
    ls.forEach((l, k) => this.txt(l, this.M + 8, this.y - 14 - k * 11, { s: 8.5, cor: [0.35, 0.37, 0.42] })); this.y -= h + 8;
  }
  // Tabela com cabeçalho repetido nas páginas seguintes e sem cortar linhas.
  tabela(cols: { t: string; w: number; a?: 'l' | 'r' | 'c' }[], rows: Celula[][]) {
    if (!rows.length) return;
    const tot = cols.reduce((a, c) => a + c.w, 0); const ws = cols.map((c) => (c.w / tot) * this.cw); const xs: number[] = []; ws.reduce((a, w, i) => { xs[i] = a; return a + w; }, this.M);
    const cab = () => {
      this.page.drawRectangle({ x: this.M, y: this.y - 18, width: this.cw, height: 18, color: col(mix(this.brand, BRANCO, 0.86)) });
      cols.forEach((c, i) => { const x = c.a === 'r' ? xs[i] + ws[i] - 6 - this.w(c.t, 8, true) : c.a === 'c' ? xs[i] + ws[i] / 2 - this.w(c.t, 8, true) / 2 : xs[i] + 6; this.txt(c.t, x, this.y - 12, { s: 8, b: true, cor: this.acc }); });
      this.y -= 18;
    };
    const medir = (r: Celula[]) => { const ls = r.map((c, i) => { const t = typeof c === 'string' ? c : c.t; return this.wrap(t, 9, typeof c !== 'string' && !!c.b, ws[i] - 12 - (typeof c !== 'string' && c.dot ? 12 : 0)); }); return { ls, h: Math.max(...ls.map((l) => l.length)) * 11.5 + 8 }; };
    const m0 = medir(rows[0]); this.ensure(18 + m0.h); cab();
    rows.forEach((r, ri) => {
      const m = ri === 0 ? m0 : medir(r);
      if (this.y - m.h < this.FOOT) { this.nova(); cab(); }
      if (ri % 2 === 1) this.page.drawRectangle({ x: this.M, y: this.y - m.h, width: this.cw, height: m.h, color: col([0.975, 0.98, 0.985]) });
      r.forEach((c, i) => {
        const obj = typeof c === 'string' ? null : c; let x0 = xs[i] + 6;
        if (obj?.dot) { this.page.drawEllipse({ x: x0 + 3.5, y: this.y - 9, xScale: 3.5, yScale: 3.5, color: col(obj.dot) }); x0 += 12; }
        m.ls[i].forEach((l, k) => { const x = cols[i].a === 'r' ? xs[i] + ws[i] - 6 - this.w(l, 9, !!obj?.b) : cols[i].a === 'c' ? xs[i] + ws[i] / 2 - this.w(l, 9, !!obj?.b) / 2 : x0; this.txt(l, x, this.y - 12 - k * 11.5, { s: 9, b: !!obj?.b }); });
      });
      this.linhaH(this.y - m.h, [0.91, 0.92, 0.94], 0.5); this.y -= m.h;
    });
    this.y -= 8;
  }
  resumo(linhas: [string, number, boolean?][], total: [string, number]) {
    const bw = 250; const x = this.W - this.M - bw; this.ensure(linhas.length * 16 + 52);
    for (const [r, v, neg] of linhas) { this.txt(r, x, this.y - 10, { s: 9.5, cor: [0.3, 0.32, 0.36] }); this.txt((neg ? '- ' : '') + brl(v), x + bw, this.y - 10, { s: 9.5, b: true, right: true }); this.y -= 16; }
    this.y -= 4; this.page.drawRectangle({ x, y: this.y - 32, width: bw, height: 32, color: col(this.brand) });
    this.txt(total[0], x + 12, this.y - 20, { s: 11, b: true, cor: this.onBrand }); this.txt(brl(total[1]), x + bw - 12, this.y - 21, { s: 15, b: true, cor: this.onBrand, right: true }); this.y -= 44;
  }
  // Destaque do valor total (orçamentos, recibos)
  destaque(rot: string, valor: number) { this.resumo([], [rot, valor]); }
  async fotos(titulo: string, itens: { img: any | null; legenda: string; vazio?: string }[]) {
    if (!itens.length) return;
    this.secao(titulo, 230); const gap = 12; const cellW = (this.cw - gap) / 2; const maxH = 170;
    for (let i = 0; i < itens.length; i += 2) {
      const par = itens.slice(i, i + 2).map((it) => { if (!it.img) return { it, w: cellW, h: 60, k: 0 }; const k = Math.min(cellW / it.img.width, maxH / it.img.height, 1); return { it, w: it.img.width * k, h: it.img.height * k, k }; });
      const caps = par.map((p) => this.wrap(p.it.legenda, 8, false, cellW)); const h = Math.max(...par.map((p) => p.h)) + 6 + Math.max(...caps.map((c) => c.length)) * 10 + 10;
      this.ensure(h);
      par.forEach((p, j) => { const x = this.M + j * (cellW + gap);
        if (p.it.img) this.page.drawImage(p.it.img, { x, y: this.y - p.h, width: p.w, height: p.h });
        else { this.page.drawRectangle({ x, y: this.y - 60, width: cellW, height: 60, color: col([0.94, 0.95, 0.96]) }); this.txt(p.it.vazio ?? '(imagem indisponível)', x + 10, this.y - 34, { s: 8.5, cor: CINZA }); }
        caps[j].forEach((l, k) => this.txt(l, x, this.y - p.h - 12 - k * 10, { s: 8, cor: [0.35, 0.37, 0.42] })); });
      this.y -= h;
    }
  }
  // Assinaturas: coletadas aparecem desenhadas; as demais ficam em branco para assinatura manual (documento impresso).
  assinaturas(lista: { svg: string | null; titulo: string; quando?: string | null; sub?: string | null }[], titulo = 'Assinaturas') {
    if (!lista.length) return;
    this.ensure(150); this.secao(titulo, 0); const gap = 20; const bw = (this.cw - gap) / 2; const bh = 64;
    for (let i = 0; i < lista.length; i += 2) {
      this.ensure(bh + 46);
      lista.slice(i, i + 2).forEach((a, j) => {
        const bx = this.M + j * (bw + gap); this.page.drawRectangle({ x: bx, y: this.y - bh, width: bw, height: bh, borderColor: col([0.75, 0.77, 0.8]), borderWidth: 0.7 });
        const m = a.svg?.match(/<path d="([^"]+)"/); const vb = a.svg?.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
        if (m && vb) { const k = Math.min((bw - 6) / Number(vb[1]), (bh - 6) / Number(vb[2])); this.page.drawSvgPath(m[1], { x: bx + 3, y: this.y - 3, scale: k, borderColor: rgb(0, 0, 0), borderWidth: 1.4 / k }); }
        this.txt(a.titulo, bx, this.y - bh - 12, { s: 9, b: true });
        let dy = 24; if (a.sub) { this.txt(a.sub, bx, this.y - bh - dy, { s: 8.5, cor: [0.3, 0.32, 0.36] }); dy += 12; }
        this.txt(a.quando ? `Assinado em ${a.quando}` : 'Data: ____/____/________', bx, this.y - bh - dy, { s: 8.5, cor: [0.38, 0.4, 0.44] });
      });
      this.y -= bh + (lista.slice(i, i + 2).some((a) => a.sub) ? 48 : 36);
    }
  }
  // Dados para pagamento (somente documentos financeiros)
  pagamento(c: { pag?: any; total?: number; cond?: string | null; txid?: string }) {
    const emp = this.emp; const { pag } = c; const pix = pag?.pix_chave || emp.chave_pix; const benef = pag?.beneficiario || emp.nome; const temBanco = pag && (pag.banco || pag.agencia || pag.conta);
    if (mostra(emp, 'pagamento') && (pix || temBanco)) {
      const comQr = pix && mostra(emp, 'qrcode') && pag?.pix_qr !== false; this.ensure(comQr ? 150 : 90); this.secao('Dados para pagamento', 0); const topo = this.y;
      const lin = (t: string, b = false) => { for (const l of this.wrap(t, 9.5, b, this.cw - (comQr ? 120 : 0))) { this.txt(l, this.M, this.y - 9, { s: 9.5, b }); this.y -= 12; } };
      if (benef) lin(`Beneficiário: ${benef}${pag?.doc ? `  ·  ${pag.doc}` : ''}`);
      if (temBanco) lin(`Banco: ${[pag.banco, pag.codigo_banco && `(${pag.codigo_banco})`].filter(Boolean).join(' ')}  ·  Agência: ${pag.agencia ?? '-'}  ·  Conta: ${pag.conta ?? '-'}${pag.tipo_conta ? ` (${({ corrente: 'corrente', poupanca: 'poupança', pagamento: 'pagamento' } as any)[pag.tipo_conta] ?? pag.tipo_conta})` : ''}`);
      if (pix) lin(`Chave Pix${pag?.pix_tipo ? ` (${pag.pix_tipo})` : ''}: ${pix}`, true);
      if (comQr) {
        try {
          const payload = pixPayload({ chave: pix, valor: c.total, nome: benef || emp.nome, cidade: emp.endereco?.cidade ?? 'BRASIL', txid: c.txid });
          const q: any = QRCode.create(payload, { errorCorrectionLevel: 'M' }); const n = q.modules.size; const k = 92 / (n + 8); const x0 = this.W - this.M - 100; const y0 = topo - 2;
          this.page.drawRectangle({ x: x0 - 2, y: y0 - 100, width: 100, height: 100, color: rgb(1, 1, 1), borderColor: col([0.85, 0.86, 0.88]), borderWidth: 0.5 });
          for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.modules.get(r, cc)) this.page.drawRectangle({ x: x0 + (cc + 4) * k - 2, y: y0 - (r + 5) * k, width: k + 0.2, height: k + 0.2, color: rgb(0, 0, 0) });
          this.txt('Pix' + (c.total ? ` · ${brl(c.total)}` : ''), x0 + 2, y0 - 110, { s: 8 }); this.y = Math.min(this.y, y0 - 118);
        } catch { /* QR opcional */ }
      }
    }
    const cond = c.cond || emp.condicoes_pagamento_padrao; if (cond) this.bloco('Condições de pagamento', String(cond));
    if (mostra(emp, 'info_adicional') && emp.info_adicional) this.bloco('Informações adicionais', String(emp.info_adicional));
    if (mostra(emp, 'mensagem')) { this.ensure(24); this.y -= 4; this.txt(emp.mensagem_agradecimento || 'Agradecemos pela confiança!', this.M, this.y - 9, { s: 9.5, b: true, cor: this.acc }); this.y -= 18; }
  }
  // Embute imagem PNG/JPG
  async embutir(bytes: Uint8Array, caminho: string) {
    const e = caminho.toLowerCase();
    try { if (e.endsWith('.png')) return await this.pdf.embedPng(bytes); if (e.endsWith('.jpg') || e.endsWith('.jpeg')) return await this.pdf.embedJpg(bytes); } catch { /* imagem inválida */ }
    return null;
  }
  rodapes() {
    const ps = this.pdf.getPages(); const tel = this.emp.whatsapp || this.emp.telefone; const esq = `${this.nomeEmp}${tel && mostra(this.emp, 'telefone') ? ` · ${tel}` : ''}`;
    ps.forEach((pg: any, i: number) => {
      this.page = pg; this.linhaH(46, [0.86, 0.87, 0.89], 0.6);
      this.txt(this.wrap(esq, 7.5, false, 270)[0], this.M, 34, { s: 7.5, cor: [0.45, 0.47, 0.52] });
      this.txt(`${this.meta.idDoc}  ·  Página ${i + 1} de ${ps.length}`, this.W - this.M, 34, { s: 7.5, cor: [0.45, 0.47, 0.52], right: true });
    });
  }
  async bytes() { this.rodapes(); return await this.pdf.save(); }
}
