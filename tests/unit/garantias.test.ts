import { describe, expect, it } from 'vitest';
import { diasRestantes, situacaoGarantia } from '../../src/lib/garantias';
const fin = '2026-01-01T12:00:00Z'; const agora = (d: number) => new Date(fin).getTime() + d * 86400000;
describe('garantias', () => {
  it('vigente, vencendo, vencida', () => {
    expect(situacaoGarantia(fin, 180, agora(10))).toBe('vigente');
    expect(situacaoGarantia(fin, 90, agora(70))).toBe('vencendo');
    expect(situacaoGarantia(fin, 90, agora(95))).toBe('vencida');
  });
  it('dias restantes', () => { expect(diasRestantes(fin, 90, agora(60))).toBe(30); expect(diasRestantes(fin, 90, agora(90))).toBe(0); });
});
