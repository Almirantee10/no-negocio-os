// Condições de pagamento da O.S. Funções puras (testadas em tests/unit/pagamento.test.ts).
export const FORMAS_OS: [string, string][] = [['pix', 'PIX'], ['dinheiro', 'Dinheiro'], ['credito', 'Cartão de crédito'], ['debito', 'Cartão de débito'], ['boleto', 'Boleto'], ['transferencia', 'Transferência bancária'], ['outros', 'Outros'], ['a_definir', 'A definir']];
export const CONDICOES_OS: [string, string][] = [['a_vista', 'À vista'], ['a_prazo', 'A prazo'], ['parcelado', 'Parcelado'], ['a_definir', 'A definir']];
export const rotuloForma = (id?: string | null) => FORMAS_OS.find(([i]) => i === id)?.[1] ?? (id ? id : '—');
export const rotuloCondicao = (id?: string | null) => CONDICOES_OS.find(([i]) => i === id)?.[1] ?? '—';
export type CondPag = { forma: string; condicao: string; venc: string; parcelas: string; obs: string };
const dataOk = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + 'T12:00:00Z').getTime());
/** Campos adicionais só quando a condição pede: vencimento (a prazo/parcelado) e parcelas (parcelado). */
export const precisaVenc = (c: string) => c === 'a_prazo' || c === 'parcelado';
export const precisaParcelas = (c: string) => c === 'parcelado';
export function validarPagamento(c: CondPag): string | null {
  if (!FORMAS_OS.some(([i]) => i === c.forma)) return 'Escolha a forma de pagamento.';
  if (!CONDICOES_OS.some(([i]) => i === c.condicao)) return 'Escolha a condição de pagamento.';
  if (precisaVenc(c.condicao) && !dataOk(c.venc)) return 'Informe a data de vencimento (AAAA-MM-DD).';
  if (precisaParcelas(c.condicao)) { const n = Number(String(c.parcelas).trim()); if (!Number.isInteger(n) || n < 2 || n > 24) return 'Parcelado: informe de 2 a 24 parcelas.'; }
  return null;
}
export const nParcelas = (c: CondPag) => (precisaParcelas(c.condicao) ? Math.round(Number(c.parcelas) || 2) : 1);
/** Valor de cada parcela (a primeira absorve a diferença de centavos, como no banco). */
export function valorParcelas(total: number, n: number): { valor: number; primeira: number } {
  const c = Math.round(total * 100); const base = Math.floor(c / n); const resto = c - base * n; return { valor: base / 100, primeira: (base + resto) / 100 };
}
/** Status financeiro do cartão: verde recebido, amarelo a receber, vermelho vencido, azul parcial. */
export type StatusFin = 'recebido' | 'a_receber' | 'vencido' | 'parcial';
export function statusFinanceiro(total: number, recebido: number, parcelasAbertas: { vencimento: string; valor: number; pago: number }[], hoje: string): StatusFin {
  const saldo = Math.max(0, Math.round((total - recebido) * 100) / 100);
  if (saldo <= 0) return 'recebido';
  if (parcelasAbertas.some((p) => Number(p.valor) - Number(p.pago) > 0 && p.vencimento < hoje)) return 'vencido';
  return recebido > 0 ? 'parcial' : 'a_receber';
}
export const COR_STATUS_FIN: Record<StatusFin, { cor: string; rotulo: string }> = {
  recebido: { cor: '#16A34A', rotulo: 'Recebido' }, a_receber: { cor: '#F59E0B', rotulo: 'A receber' }, vencido: { cor: '#DC2626', rotulo: 'Vencido' }, parcial: { cor: '#2563EB', rotulo: 'Recebido parcialmente' },
};
