import { describe, expect, it } from 'vitest';
import { arcoRosca, fatiasRosca, gerarBuckets, granularidade, mapaCores, normalizarSerie, periodoAnterior, resolverPeriodo, SEM_RESPONSAVEL, totaisPorTecnico, totalGeral, valoresPorBucket, variacaoPct } from '../../src/lib/gestao';

describe('gestao: períodos e agrupamento', () => {
  it('resolve os períodos', () => {
    expect(resolverPeriodo('mes_ant', 2026, null, '2026-01-15')).toEqual({ ini: '2025-12-01', fim: '2025-12-31' });
    expect(resolverPeriodo('mes_ant', 2026, null, '2026-03-10')).toEqual({ ini: '2026-02-01', fim: '2026-02-28' });
    expect(resolverPeriodo('ano', 2026, null, '2026-06-30')).toEqual({ ini: '2026-01-01', fim: '2026-06-30' });
    expect(resolverPeriodo('ano', 2025, null, '2026-06-30')).toEqual({ ini: '2025-01-01', fim: '2025-12-31' });
    expect(resolverPeriodo('7d', 2026, null, '2026-06-30')).toEqual({ ini: '2026-06-24', fim: '2026-06-30' });
    expect(resolverPeriodo('custom', 2026, { ini: '2026-02-01', fim: '2026-02-10' }, '2026-06-30')).toEqual({ ini: '2026-02-01', fim: '2026-02-10' });
  });
  it('agrupa por hora, dia ou mês conforme a duração', () => {
    expect(granularidade('2026-06-30', '2026-06-30')).toBe('hora'); expect(granularidade('2026-06-01', '2026-06-30')).toBe('dia');
    expect(granularidade('2026-01-01', '2026-06-30')).toBe('mes'); expect(granularidade('2025-01-01', '2025-12-31')).toBe('mes');
  });
  it('visão anual tem 12 meses e marca os futuros', () => {
    const b = gerarBuckets('2026-01-01', '2026-06-30', 'mes', '2026-06-30');
    expect(b.map((x) => x.rotulo)).toEqual(['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']);
    expect(b.filter((x) => x.futuro).length).toBe(6); expect(b[0]!.futuro).toBe(false);
    expect(gerarBuckets('2025-01-01', '2025-12-31', 'mes', '2026-06-30').every((x) => !x.futuro)).toBe(true);
  });
  it('mês a dia e dia a hora', () => {
    expect(gerarBuckets('2026-02-01', '2026-02-28', 'dia', '2026-06-30').length).toBe(28);
    const h = gerarBuckets('2026-06-30', '2026-06-30', 'hora', '2026-06-30', 10); expect(h.length).toBe(24); expect(h[11]!.futuro).toBe(true); expect(h[10]!.futuro).toBe(false);
  });
  it('período anterior comparável', () => {
    expect(periodoAnterior('2026-01-01', '2026-06-30')).toEqual({ ini: '2025-01-01', fim: '2025-06-30' });
    expect(periodoAnterior('2026-03-01', '2026-03-31')).toEqual({ ini: '2026-02-01', fim: '2026-02-28' });
    expect(periodoAnterior('2026-06-24', '2026-06-30')).toEqual({ ini: '2026-06-17', fim: '2026-06-23' });
    expect(variacaoPct(150, 100)).toBe(50); expect(variacaoPct(10, 0)).toBeNull();
  });
});

describe('gestao: séries', () => {
  const rows = normalizarSerie([
    { b: '2026-01', user_id: 'a', abertas: 2, finalizadas: 1, horas: '3.5', faturado: '100', recebido: 0 },
    { b: '2026-01', user_id: null, abertas: 1, finalizadas: 1, horas: 0, faturado: 50, recebido: 0 },
    { b: '2026-02', user_id: 'b', abertas: 0, finalizadas: 2, horas: 4, faturado: 300, recebido: 10 },
  ]);
  const buckets = gerarBuckets('2026-01-01', '2026-02-28', 'mes', '2026-06-01');
  it('soma por intervalo e por técnico sem duplicar', () => {
    expect(valoresPorBucket(rows, buckets, 'faturado').slice(0, 3)).toEqual([150, 300, 0]);
    expect(valoresPorBucket(rows, buckets, 'faturado', 'a').slice(0, 2)).toEqual([100, 0]);
    expect(valoresPorBucket(rows, buckets, 'finalizadas', SEM_RESPONSAVEL)[0]).toBe(1);
    const t = totaisPorTecnico(rows, 'faturado'); expect(t.get('a')).toBe(100); expect(t.get(SEM_RESPONSAVEL)).toBe(50);
    expect([...t.values()].reduce((a, b) => a + b, 0)).toBe(totalGeral(rows, 'faturado'));
  });
  it('cores estáveis por técnico, independentes da ordem de chegada', () => {
    const a = mapaCores(['x', 'a', 'm']); const b = mapaCores(['m', 'x', 'a']); expect(a.get('a')).toBe(b.get('a')); expect(a.get('x')).toBe(b.get('x'));
    expect(new Set(['a', 'm', 'x'].map((i) => a.get(i))).size).toBe(3);
  });
});

describe('gestao: rosca', () => {
  it('percentuais fecham e zeros não entram', () => {
    const f = fatiasRosca([{ id: 'a', valor: 1 }, { id: 'b', valor: 3 }, { id: 'c', valor: 0 }]);
    expect(f.map((x) => x.id)).toEqual(['a', 'b']); expect(f[0]!.pct).toBe(25); expect(f[1]!.pct).toBe(75); expect(f[1]!.a1).toBeCloseTo(Math.PI * 2);
  });
  it('um único segmento gera caminho válido', () => { expect(arcoRosca(50, 50, 30, 45, 0, Math.PI * 2)).toMatch(/^M .* Z$/); });
});

import { composicaoFaturado } from '../../src/lib/gestao';
describe('gestao: composição do faturado', () => {
  it('mão de obra + peças + KM fecham com o total, com ajustes quando houver', () => {
    const c = composicaoFaturado({ mao_obra: 100, pecas_materiais: 50, deslocamento: 30, valor_total: 180, km: 12.5 });
    expect(c.map((x) => x.id)).toEqual(['mao_obra', 'pecas', 'km', 'total']); expect(c[2]!.sub).toBe('12,5 km rodados');
    const d = composicaoFaturado({ mao_obra: 100, pecas_materiais: 50, deslocamento: 30, valor_total: 170 });
    expect(d.find((x) => x.id === 'ajustes')!.valor).toBe(-10);
    expect(composicaoFaturado({ mao_obra: 100, pecas_materiais: 0, deslocamento: 0, valor_total: 100 }, false).map((x) => x.id)).toEqual(['mao_obra', 'pecas', 'total']);
  });
});
