// Filtro "Não recebidas" da lista de O.S. Funções puras (testadas em tests/unit/naoRecebidas.test.ts).
export type InfoFin = { total: number; saldo: number; recebido: number; venc: string | null };
export type StFinNr = 'nao' | 'parcial' | 'vencido' | 'definir';
export type ClasseNr = { grupo: 'aberta' | 'final'; total: number; recebido: number; saldo: number; venc: string | null; st: StFinNr };
export type SubNr = 'todas' | 'abertas' | 'finalizadas';
type OsMin = { id: string; status: string; total?: number | null; venc_pagamento?: string | null };

/** Monta o resumo por O.S. a partir das contas a receber com parcelas em aberto (mesma fonte do financeiro). */
export function infoDeContas(contas: { os_id: string | null; valor_total: number | string; parcelas: { valor: number | string; pago: number | string; vencimento: string }[] }[]): Record<string, InfoFin> {
  const out: Record<string, InfoFin> = {};
  for (const c of contas) {
    if (!c.os_id || !c.parcelas.length) continue;
    const saldo = Math.round(c.parcelas.reduce((a, p) => a + Math.max(Number(p.valor) - Number(p.pago), 0), 0) * 100) / 100; if (saldo <= 0.004) continue;
    const total = Number(c.valor_total); const venc = c.parcelas.filter((p) => Number(p.valor) - Number(p.pago) > 0).map((p) => p.vencimento).sort()[0] ?? null;
    out[c.os_id] = { total, saldo, recebido: Math.max(0, Math.round((total - saldo) * 100) / 100), venc };
  }
  return out;
}

/** null = não aparece em "Não recebidas" (recebida, cancelada ou sem cobrança). Aberta nunca é "vencida". */
export function classificarNaoRecebida(o: OsMin, info: Record<string, InfoFin>, hoje: string): ClasseNr | null {
  if (o.status === 'cancelada') return null;
  if (o.status === 'concluida') {
    const i = info[o.id]; if (!i || i.saldo <= 0.004) return null;
    const venc = i.venc ?? o.venc_pagamento ?? null;
    return { grupo: 'final', total: i.total, recebido: i.recebido, saldo: i.saldo, venc, st: i.venc && i.venc < hoje ? 'vencido' : i.recebido > 0 ? 'parcial' : 'nao' };
  }
  const total = Number(o.total ?? 0);
  if (!(total > 0)) return { grupo: 'aberta', total: 0, recebido: 0, saldo: 0, venc: o.venc_pagamento ?? null, st: 'definir' };
  return { grupo: 'aberta', total, recebido: 0, saldo: total, venc: o.venc_pagamento ?? null, st: 'nao' };
}
export const noSub = (c: ClasseNr, s: SubNr) => s === 'todas' || (s === 'abertas' ? c.grupo === 'aberta' : c.grupo === 'final');
export function contarSub(cs: (ClasseNr | null)[]): Record<SubNr, number> {
  const v = cs.filter(Boolean) as ClasseNr[]; return { todas: v.length, abertas: v.filter((c) => c.grupo === 'aberta').length, finalizadas: v.filter((c) => c.grupo === 'final').length };
}
// Cores suaves: amarelo não recebida, azul parcial, vermelho vencido (aberta sem valor fica neutra).
export const COR_NR: Record<StFinNr, { cor: string; fundo: string; rotulo: string }> = {
  nao: { cor: '#B45309', fundo: '#F59E0B22', rotulo: 'Não recebida' }, parcial: { cor: '#1D4ED8', fundo: '#2563EB1F', rotulo: 'Recebida parcialmente' },
  vencido: { cor: '#B91C1C', fundo: '#DC262622', rotulo: 'Pagamento vencido' }, definir: { cor: '#6B7280', fundo: '#9CA3AF22', rotulo: 'Valor a definir' },
};
