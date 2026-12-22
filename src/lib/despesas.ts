// Geração de despesas parceladas e recorrentes (lógica pura).
export type ModoRepeticao = 'unica' | 'parcelada' | 'mensal';
export type ParcelaDespesa = { descricao: string; valor: number; vencimento: string };
const pad = (n: number) => String(n).padStart(2, '0');
// Soma meses mantendo o dia, limitado ao último dia do mês (31/01 + 1 mês = 28/02).
export function somarMeses(iso: string, meses: number): string {
  const [y, m, d] = iso.split('-').map(Number); const alvo = new Date(Date.UTC(y, m - 1 + meses, 1)); const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  return `${alvo.getUTCFullYear()}-${pad(alvo.getUTCMonth() + 1)}-${pad(Math.min(d, ultimo))}`;
}
export function gerarDespesas(descricao: string, valor: number, vencimento: string, modo: ModoRepeticao, n: number): ParcelaDespesa[] {
  if (modo === 'unica' || n <= 1) return [{ descricao, valor: Math.round(valor * 100) / 100, vencimento }];
  const qtd = Math.min(Math.max(Math.floor(n), 2), modo === 'mensal' ? 60 : 48);
  if (modo === 'mensal') return Array.from({ length: qtd }, (_, i) => ({ descricao: `${descricao} (${i + 1}/${qtd})`, valor: Math.round(valor * 100) / 100, vencimento: somarMeses(vencimento, i) }));
  // parcelada: divide o total em centavos; a diferença vai para a primeira parcela
  const cent = Math.round(valor * 100); const base = Math.floor(cent / qtd); const resto = cent - base * qtd;
  return Array.from({ length: qtd }, (_, i) => ({ descricao: `${descricao} (${i + 1}/${qtd})`, valor: (base + (i === 0 ? resto : 0)) / 100, vencimento: somarMeses(vencimento, i) }));
}
