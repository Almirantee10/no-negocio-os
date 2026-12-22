// Garantias derivadas das O.S. concluídas (finalizado_em + garantia_dias). Lógica pura.
export type SituacaoGarantia = 'vigente' | 'vencendo' | 'vencida';
const DIA = 86400000;
export function fimGarantia(finalizadoEm: string, dias: number): Date { return new Date(new Date(finalizadoEm).getTime() + dias * DIA); }
export function diasRestantes(finalizadoEm: string, dias: number, agora = Date.now()): number { return Math.ceil((fimGarantia(finalizadoEm, dias).getTime() - agora) / DIA); }
export function situacaoGarantia(finalizadoEm: string, dias: number, agora = Date.now()): SituacaoGarantia {
  const r = diasRestantes(finalizadoEm, dias, agora); return r < 0 ? 'vencida' : r <= 30 ? 'vencendo' : 'vigente';
}
