export type Item = { tipo: 'servico' | 'peca' | 'material' | 'deslocamento' | 'despesa'; descricao: string; qtd: number; valor_unit: number; custo_unit: number; produto_id?: string | null };

const c = (n: number) => Math.round(n * 100);

export function dividirParcelas(total: number, n: number): number[] {
  if (!Number.isInteger(n) || n < 1) throw new Error('número de parcelas inválido');
  const cents = c(total), base = Math.floor(cents / n), resto = cents % n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

export function aplicarDesconto(subtotal: number, desconto: number): number {
  const d = desconto > 0 ? desconto : 0;
  return Math.max(c(subtotal) - c(d), 0) / 100;
}

export function totalItens(itens: Item[], desconto: number) {
  const sub = itens.reduce((a, i) => a + Math.round(i.qtd * i.valor_unit * 100), 0);
  const custo = itens.reduce((a, i) => a + Math.round(i.qtd * i.custo_unit * 100), 0);
  const total = Math.max(sub - c(desconto > 0 ? desconto : 0), 0);
  return { subtotal: sub / 100, total: total / 100, custo: custo / 100, margem: (total - custo) / 100 };
}

// Valor final negociado: a diferença para o total calculado vira desconto (menor) ou acréscimo (maior); itens, horas e km nunca são alterados.
export function ajusteFinal(itens: Item[], descontoManual: number, negociado: number | null) {
  const sub = itens.reduce((a, i) => a + Math.round(i.qtd * i.valor_unit * 100), 0);
  if (negociado == null || !Number.isFinite(negociado) || negociado < 0) {
    const d = Math.min(c(descontoManual > 0 ? descontoManual : 0), sub);
    return { subtotal: sub / 100, desconto: d / 100, acrescimo: 0, total: (sub - d) / 100, negociado: null as number | null };
  }
  const n = c(negociado), diff = n - sub;
  return { subtotal: sub / 100, desconto: diff < 0 ? -diff / 100 : 0, acrescimo: diff > 0 ? diff / 100 : 0, total: n / 100, negociado: n / 100 };
}

export function formatBRL(v: number): string {
  const [i, d] = Math.abs(v).toFixed(2).split('.');
  return `${v < 0 ? '-' : ''}R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`;
}

export function parseBRL(s: string): number {
  const t = s.trim().replace(/[^\d.,-]/g, '');
  if (!t) return 0;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  return Number.isFinite(n) ? n : 0;
}
