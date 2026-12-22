import { describe, expect, it } from 'vitest';
import { diasAte, proximaAposRealizar, situacaoPrev } from '../../src/lib/preventiva';
describe('manutenção preventiva', () => {
  it('situação', () => { expect(situacaoPrev('2026-12-01', '2026-12-22')).toBe('atrasada'); expect(situacaoPrev('2026-12-22', '2026-12-22')).toBe('proxima'); expect(situacaoPrev('2027-01-21', '2026-12-22')).toBe('proxima'); expect(situacaoPrev('2027-02-01', '2026-12-22')).toBe('em_dia'); });
  it('dias', () => { expect(diasAte('2026-12-25', '2026-12-22')).toBe(3); expect(diasAte('2026-12-20', '2026-12-22')).toBe(-2); });
  it('próxima após realizar', () => { expect(proximaAposRealizar('2026-12-22', 6)).toBe('2027-06-22'); expect(proximaAposRealizar('2026-08-31', 6)).toBe('2027-02-28'); });
});
