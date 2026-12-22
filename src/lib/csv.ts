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
