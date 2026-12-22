import { somarMeses } from './despesas';
export type SituacaoPrev = 'atrasada' | 'proxima' | 'em_dia';
export const hojeISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function diasAte(proxima: string, hoje = hojeISO()): number { return Math.round((Date.parse(proxima + 'T00:00:00Z') - Date.parse(hoje + 'T00:00:00Z')) / 86400000); }
export function situacaoPrev(proxima: string, hoje = hojeISO()): SituacaoPrev { const d = diasAte(proxima, hoje); return d < 0 ? 'atrasada' : d <= 30 ? 'proxima' : 'em_dia'; }
// Ao registrar a visita: a próxima data conta a partir da realização (não da data prevista).
export function proximaAposRealizar(realizadaEm: string, intervaloMeses: number): string { return somarMeses(realizadaEm, intervaloMeses); }
