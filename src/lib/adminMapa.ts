// Regras do mapa de clientes da Central Administrativa (puras e testáveis).
import type { Linha } from './admin';

export const REGIAO: Record<string, string> = {
  AC: 'Norte', AP: 'Norte', AM: 'Norte', PA: 'Norte', RO: 'Norte', RR: 'Norte', TO: 'Norte',
  AL: 'Nordeste', BA: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', PE: 'Nordeste', PI: 'Nordeste', RN: 'Nordeste', SE: 'Nordeste',
  DF: 'Centro-Oeste', GO: 'Centro-Oeste', MT: 'Centro-Oeste', MS: 'Centro-Oeste', ES: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', SP: 'Sudeste',
  PR: 'Sul', RS: 'Sul', SC: 'Sul',
};
export const regiaoDe = (uf?: string | null) => REGIAO[String(uf ?? '').toUpperCase()] ?? 'Não informada';
export type Geo = { id: string; lat: number; lng: number; precisao: 'endereco' | 'cep' | 'cidade' | 'estado'; os: number; ultima_os: string | null };
export type Ponto = { id: string; nome: string; cidade: string; uf: string; regiao: string; segmento: string; plano: string; status: string; nivel: string; usuarios: number; os: number; ultima: string | null; lat: number; lng: number; precisao: Geo['precisao']; whatsapp: string | null; valor: number | null };
export type Cor = 'segmento' | 'plano' | 'status' | 'nivel' | 'uf';

export function nivelUso(acoes30d?: number | null, ativada?: boolean | null): string {
  if (!ativada && !acoes30d) return 'Em implantação';
  if (!acoes30d) return 'Inativo';
  return acoes30d < 10 ? 'Baixa utilização' : 'Ativo';
}
export function montarPontos(linhas: Linha[], geos: Geo[]): Ponto[] {
  const g = new Map(geos.map((x) => [x.id, x]));
  const out: Ponto[] = [];
  for (const l of linhas) {
    const p = g.get(l.id); if (!p) continue;
    out.push({ id: l.id, nome: l.nome_fantasia || l.nome, cidade: l.cidade ?? '—', uf: (l.uf ?? '').toUpperCase(), regiao: regiaoDe(l.uf), segmento: (l.segmento ?? [])[0] ?? 'Não informado',
      plano: l.plano ?? 'Sem plano', status: l.status, nivel: nivelUso(l.acoes_30d, l.ativada), usuarios: l.usuarios ?? 0, os: p.os, ultima: l.ultimo_acesso ?? p.ultima_os,
      lat: p.lat, lng: p.lng, precisao: p.precisao, whatsapp: l.whatsapp ?? null, valor: l.valor_efetivo ?? null });
  }
  return out;
}
export const valorCor = (p: Ponto, por: Cor) => (por === 'segmento' ? p.segmento : por === 'plano' ? p.plano : por === 'status' ? p.status.replace(/_/g, ' ') : por === 'nivel' ? p.nivel : p.uf || '—');
const PALETA = ['#16A34A', '#2563EB', '#DC2626', '#EAB308', '#9333EA', '#EA580C', '#0891B2', '#DB2777', '#65A30D', '#6B7280'];
export function legenda(pontos: Ponto[], por: Cor): { rotulo: string; cor: string; n: number }[] {
  const m = new Map<string, number>(); pontos.forEach((p) => { const k = valorCor(p, por); m.set(k, (m.get(k) ?? 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([rotulo, n], i) => ({ rotulo, n, cor: PALETA[i % PALETA.length]! }));
}
export const contarPor = <T,>(xs: T[], f: (x: T) => string | null | undefined, peso: (x: T) => number = () => 1): [string, number][] => {
  const m = new Map<string, number>(); xs.forEach((x) => { const k = f(x); if (k) m.set(k, (m.get(k) ?? 0) + peso(x)); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
// Geocodificação: só cidade/UF (localização aproximada do município). Nunca usa a localização de usuários ou técnicos.
export const consultaGeo = (cidade?: string | null, uf?: string | null) => (cidade?.trim() ? `${cidade.trim()}, ${String(uf ?? '').trim()}, Brasil` : uf?.trim() ? `${uf.trim()}, Brasil` : null);
