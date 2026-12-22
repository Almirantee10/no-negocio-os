import { describe, expect, it } from 'vitest';
import { ATRASO_STAGGER, DURACAO, MAX_STAGGER, atrasoDe } from '../../src/lib/animacao';
describe('animação (princípios de UX)', () => {
  it('durações abaixo de 300 ms e stagger limitado', () => { expect(DURACAO.normal).toBeLessThan(300); expect(DURACAO.rapida).toBeLessThan(DURACAO.normal); expect(atrasoDe(0)).toBe(0); expect(atrasoDe(2)).toBe(2 * ATRASO_STAGGER); expect(atrasoDe(50)).toBe(MAX_STAGGER * ATRASO_STAGGER); expect(atrasoDe(-3)).toBe(0); });
});
