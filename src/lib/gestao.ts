// Lógica pura do painel Gestão do negócio: períodos, agrupamento temporal, séries por técnico, cores e geometria da rosca.
// Sem acesso a dados: tudo é calculado a partir das linhas devolvidas por gestao_serie / gestao_situacao.

export type Gran = 'hora' | 'dia' | 'mes';
export type Metrica = 'faturado' | 'finalizadas' | 'horas' | 'abertas' | 'recebido';
export type LinhaSerie = { b: string; user_id: string | null; abertas: number; finalizadas: number; horas: number; faturado: number; recebido: number };
export type Bucket = { key: string; rotulo: string; ini: string; fim: string; futuro: boolean };
export const SEM_RESPONSAVEL = '00000000-0000-0000-0000-000000000000';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MESES_COMPLETOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const p2 = (n: number) => String(n).padStart(2, '0');
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y!, m! - 1, d!)); };
const fmt = (d: Date) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
export const somaDia = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
export const diasEntre = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000) + 1;
const ultimoDia = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12

export type PeriodoId = 'hoje' | '7d' | 'mes' | 'mes_ant' | 'ano' | 'custom';
export function resolverPeriodo(per: PeriodoId, ano: number, custom: { ini: string; fim: string } | null, hojeIso: string): { ini: string; fim: string } {
  const y = Number(hojeIso.slice(0, 4)), m = Number(hojeIso.slice(5, 7));
  switch (per) {
    case 'hoje': return { ini: hojeIso, fim: hojeIso };
    case '7d': return { ini: somaDia(hojeIso, -6), fim: hojeIso };
    case 'mes_ant': { const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1; return { ini: `${py}-${p2(pm)}-01`, fim: `${py}-${p2(pm)}-${p2(ultimoDia(py, pm))}` }; }
    case 'ano': return ano >= y ? { ini: `${y}-01-01`, fim: hojeIso } : { ini: `${ano}-01-01`, fim: `${ano}-12-31` };
    case 'custom': return custom && custom.ini && custom.fim && custom.fim >= custom.ini ? custom : { ini: `${y}-${p2(m)}-01`, fim: hojeIso };
    default: return { ini: `${y}-${p2(m)}-01`, fim: hojeIso };
  }
}

/** Hoje: hora a hora. Até 62 dias: dia a dia. Acima disso (ano, períodos longos): mês a mês. */
export function granularidade(ini: string, fim: string): Gran { const d = diasEntre(ini, fim); return d <= 1 ? 'hora' : d <= 62 ? 'dia' : 'mes'; }

/** Eixo do gráfico: todos os intervalos do período, inclusive os sem movimento. Visão anual sempre mostra Jan–Dez (meses futuros marcados). */
export function gerarBuckets(ini: string, fim: string, gran: Gran, hojeIso: string, horaAgora = 23): Bucket[] {
  const out: Bucket[] = [];
  if (gran === 'hora') { for (let h = 0; h < 24; h++) out.push({ key: `${ini} ${p2(h)}`, rotulo: `${p2(h)}h`, ini, fim: ini, futuro: ini > hojeIso || (ini === hojeIso && h > horaAgora) }); return out; }
  if (gran === 'dia') { const longo = diasEntre(ini, fim) > 31; for (let d = ini; d <= fim; d = somaDia(d, 1)) out.push({ key: d, rotulo: longo ? `${d.slice(8)}/${d.slice(5, 7)}` : d.slice(8), ini: d, fim: d, futuro: d > hojeIso }); return out; }
  const y0 = Number(ini.slice(0, 4)), m0 = Number(ini.slice(5, 7)); const y1 = Number(fim.slice(0, 4)); let m1 = Number(fim.slice(5, 7));
  const anual = y0 === y1 && m0 === 1; const ate = anual ? 12 : m1;
  let y = y0, m = m0;
  while (y < y1 || (y === y1 && m <= ate)) {
    const ini1 = `${y}-${p2(m)}-01`, fim1 = `${y}-${p2(m)}-${p2(ultimoDia(y, m))}`;
    out.push({ key: `${y}-${p2(m)}`, rotulo: y0 === y1 ? MESES[m - 1]! : `${MESES[m - 1]}/${String(y).slice(2)}`, ini: ini1 < ini ? ini : ini1, fim: fim1 > fim && !anual ? fim : fim1, futuro: ini1 > hojeIso });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

/** Período imediatamente comparável: mesmo intervalo do ano/mês anterior, ou a mesma duração logo antes. */
export function periodoAnterior(ini: string, fim: string): { ini: string; fim: string } {
  const y = Number(ini.slice(0, 4)), m = Number(ini.slice(5, 7)), d = Number(ini.slice(8)); const y2 = Number(fim.slice(0, 4)), m2 = Number(fim.slice(5, 7)), d2 = Number(fim.slice(8));
  if (m === 1 && d === 1 && y === y2) return { ini: `${y - 1}-01-01`, fim: `${y - 1}-${p2(m2)}-${p2(Math.min(d2, ultimoDia(y - 1, m2)))}` };
  if (d === 1 && y === y2 && m === m2) { const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1; return { ini: `${py}-${p2(pm)}-01`, fim: `${py}-${p2(pm)}-${p2(Math.min(d2, ultimoDia(py, pm)))}` }; }
  const n = diasEntre(ini, fim); return { ini: somaDia(ini, -n), fim: somaDia(ini, -1) };
}
export const variacaoPct = (atual: number, anterior: number): number | null => (anterior > 0 ? Math.round(((atual - anterior) / anterior) * 1000) / 10 : null);

const num = (v: unknown) => Number(v ?? 0) || 0;
/** Normaliza linhas da RPC (numeric chega como texto em alguns casos). */
export const normalizarSerie = (rows: any[]): LinhaSerie[] => (rows ?? []).map((r) => ({ b: String(r.b), user_id: r.user_id ?? null, abertas: num(r.abertas), finalizadas: num(r.finalizadas), horas: num(r.horas), faturado: num(r.faturado), recebido: num(r.recebido) }));

/** Valores por intervalo do eixo, somando os técnicos (ou só um, se `tec` informado). */
export function valoresPorBucket(rows: LinhaSerie[], buckets: Bucket[], m: Metrica, tec?: string | null): number[] {
  const idx = new Map(buckets.map((b, i) => [b.key, i])); const v = buckets.map(() => 0);
  for (const r of rows) { const i = idx.get(r.b); if (i == null) continue; if (tec !== undefined && tec !== null && (r.user_id ?? SEM_RESPONSAVEL) !== tec) continue; v[i]! += r[m]; }
  return v;
}
/** Total por técnico (O.S. sem responsável entram como SEM_RESPONSAVEL, para o total da equipe fechar com o geral). Cada O.S. conta uma vez: o valor fica com o responsável. */
export function totaisPorTecnico(rows: LinhaSerie[], m: Metrica): Map<string, number> {
  const t = new Map<string, number>(); for (const r of rows) { const k = r.user_id ?? SEM_RESPONSAVEL; t.set(k, (t.get(k) ?? 0) + r[m]); } return t;
}
export const totalGeral = (rows: LinhaSerie[], m: Metrica) => rows.reduce((a, r) => a + r[m], 0);

export const PALETA = ['#166534', '#2563EB', '#EA580C', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#475569', '#0284C7', '#65A30D', '#9333EA', '#B45309'];
export const COR_SEM_RESPONSAVEL = '#94A3B8';
/** Cor fixa por técnico: depende só da ordem dos identificadores da equipe, não do período nem do filtro. */
export function mapaCores(ids: string[]): Map<string, string> {
  const m = new Map<string, string>(); [...new Set(ids)].sort().forEach((id, i) => m.set(id, PALETA[i % PALETA.length]!)); m.set(SEM_RESPONSAVEL, COR_SEM_RESPONSAVEL); return m;
}

export const COR_STATUS: Record<string, string> = { aberta: '#64748B', agendada: '#7C3AED', em_deslocamento: '#0284C7', em_atendimento: '#16A34A', pausada: '#CA8A04', aguardando_orcamento: '#0D9488', aguardando_aprovacao: '#2563EB', aguardando_pecas: '#EA580C', em_execucao: '#15803D', aguardando_pagamento: '#DB2777', aguardando_finalizacao: '#9333EA', concluida: '#143D2C', cancelada: '#94A3B8' };

/** Caminho SVG de um segmento de rosca (ângulos em radianos a partir do topo, sentido horário). */
export function arcoRosca(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const cheio = a1 - a0 >= Math.PI * 2 - 1e-6; const fim = cheio ? a0 + Math.PI * 2 - 1e-4 : a1;
  const pt = (r: number, a: number) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`; const grande = fim - a0 > Math.PI ? 1 : 0;
  return `M ${pt(r1, a0)} A ${r1} ${r1} 0 ${grande} 1 ${pt(r1, fim)} L ${pt(r0, fim)} A ${r0} ${r0} 0 ${grande} 0 ${pt(r0, a0)} Z`;
}
export function fatiasRosca<T extends { valor: number }>(itens: T[]): (T & { a0: number; a1: number; pct: number })[] {
  const tot = itens.reduce((a, x) => a + x.valor, 0); let acc = 0;
  return itens.filter((x) => x.valor > 0).map((x) => { const a0 = (acc / tot) * Math.PI * 2; acc += x.valor; return { ...x, a0, a1: (acc / tot) * Math.PI * 2, pct: Math.round((x.valor / tot) * 1000) / 10 }; });
}
export const rotuloPeriodo = (ini: string, fim: string) => { const f = (s: string) => `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(0, 4)}`; return ini === fim ? f(ini) : `${f(ini)} a ${f(fim)}`; };

export type ItemComposicao = { id: 'mao_obra' | 'pecas' | 'km' | 'ajustes' | 'total'; rotulo: string; valor: number; sub?: string };
/** Composição do valor total da O.S.: mão de obra + peças/materiais + valor do KM (deslocamento). O que sobra (descontos, acréscimos ou O.S. sem responsável) aparece como "Ajustes", para a soma sempre fechar com o total. */
export function composicaoFaturado(l: { mao_obra: number | null; pecas_materiais: number | null; deslocamento: number | null; valor_total: number | null; km?: number | null }, comKm = true): ItemComposicao[] {
  const mo = Number(l.mao_obra ?? 0), pe = Number(l.pecas_materiais ?? 0), de = comKm ? Number(l.deslocamento ?? 0) : 0, tot = Number(l.valor_total ?? 0);
  const aj = Math.round((tot - mo - pe - de) * 100) / 100;
  const itens: ItemComposicao[] = [{ id: 'mao_obra', rotulo: 'Mão de obra', valor: mo }, { id: 'pecas', rotulo: 'Peças e materiais', valor: pe }];
  if (comKm) itens.push({ id: 'km', rotulo: 'Valor do KM', valor: de, sub: Number(l.km ?? 0) > 0 ? `${String(Math.round(Number(l.km) * 10) / 10).replace('.', ',')} km rodados` : undefined });
  if (Math.abs(aj) >= 0.01) itens.push({ id: 'ajustes', rotulo: 'Descontos, acréscimos e outros ajustes', valor: aj });
  itens.push({ id: 'total', rotulo: 'Valor total da O.S.', valor: tot });
  return itens;
}
