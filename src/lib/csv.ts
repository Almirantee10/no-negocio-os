// CSV compatível com Excel (separador ";", vírgula decimal, BOM UTF-8) — lógica pura, testável.
export type Celula = string | number | null | undefined;
const esc = (c: Celula): string => {
  if (c === null || c === undefined) return '';
  let s = typeof c === 'number' ? String(c).replace('.', ',') : String(c);
  if (/^[=+\-@\t\r]/.test(s) && typeof c === 'string') s = "'" + s; // evita injeção de fórmula ao abrir no Excel
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function paraCsv(cabecalho: string[], linhas: Celula[][]): string {
  return '\uFEFF' + [cabecalho, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n') + '\r\n';
}
// Resumo de rentabilidade (soma e margem média ponderada pela receita)
export type LinhaRent = { receita: number; custo_itens: number; custo_mao_obra: number; comissao: number; margem: number };
export function resumoRentabilidade(l: LinhaRent[]) {
  const receita = l.reduce((a, x) => a + x.receita, 0); const margem = l.reduce((a, x) => a + x.margem, 0);
  return { os: l.length, receita: Math.round(receita * 100) / 100, custo: Math.round(l.reduce((a, x) => a + x.custo_itens + x.custo_mao_obra + x.comissao, 0) * 100) / 100, margem: Math.round(margem * 100) / 100, margem_pct: receita > 0 ? Math.round((margem / receita) * 1000) / 10 : null };
}

/** Lê o CSV gerado por paraCsv (";" e aspas) de volta em linhas: o PDF usa exatamente os mesmos valores do Excel. */
export function lerCsv(csv: string): string[][] {
  const t = csv.replace(/^\uFEFF/, ''); const out: string[][] = []; let l: string[] = []; let c = ''; let q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i]!;
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ';') { l.push(c); c = ''; } else if (ch === '\n') { l.push(c); out.push(l); l = []; c = ''; } else if (ch !== '\r') c += ch; }
  if (c || l.length) { l.push(c); out.push(l); } return out;
}
const h = (x: unknown) => String(x ?? '').replace(/[&<>"]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[k]!));
export function htmlDeCsv(titulo: string, csv: string, filtros: string, empresa: string): string {
  const [cab = [], ...linhas] = lerCsv(csv);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${h(titulo)}</title><style>body{font-family:Inter,Arial,sans-serif;color:#18251D;margin:24px}h1{font-size:20px;margin:0 0 4px;color:#143D2C}p{margin:0 0 4px;color:#65736B;font-size:13px}table{border-collapse:collapse;width:100%;font-size:12px;margin-top:14px}th{background:#143D2C;color:#fff;text-align:left;padding:6px 8px}td{border-bottom:1px solid #DDE3DE;padding:6px 8px;vertical-align:top}tr:nth-child(even) td{background:#F5F6F5}@media print{body{margin:10mm}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>${h(titulo)}</h1><p>${h(empresa)}</p><p>${h(filtros)}</p><table><thead><tr>${cab.map((c) => `<th>${h(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><p style="margin-top:12px">${linhas.length} registro(s) · Grupo No Negócio</p></body></html>`;
}
