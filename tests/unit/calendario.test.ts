import { describe, expect, it } from 'vitest';
import { celulasDoMes, dataValida, mesDe, mudarMes } from '../../src/lib/calendario';
describe('calendário', () => {
  it('valida datas', () => { expect(dataValida('2026-02-28')).toBe(true); expect(dataValida('2026-02-30')).toBe(false); expect(dataValida('2024-02-29')).toBe(true); expect(dataValida('2026-13-01')).toBe(false); expect(dataValida('abc')).toBe(false); });
  it('navega meses', () => { expect(mudarMes(2026, 12, 1)).toEqual({ ano: 2027, mes: 1 }); expect(mudarMes(2026, 1, -1)).toEqual({ ano: 2025, mes: 12 }); });
  it('mês inicial', () => { expect(mesDe('2026-05-10', '2026-12-22')).toEqual({ ano: 2026, mes: 5 }); expect(mesDe('', '2026-12-22')).toEqual({ ano: 2026, mes: 12 }); });
  it('células do mês', () => { const c = celulasDoMes(2026, 12); expect(c.filter(Boolean)).toHaveLength(31); expect(c[0]).toBeNull(); expect(c[2]).toBe('2026-12-01'); });
});
