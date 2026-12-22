import { describe, expect, it } from 'vitest';
import { corSobre, hexValido } from '../../src/lib/cores';
describe('identidade visual', () => {
  it('valida hex de 6 dígitos', () => { expect(hexValido('#15803D')).toBe(true); expect(hexValido('15803D')).toBe(false); expect(hexValido('#fff')).toBe(false); expect(hexValido(null)).toBe(false); });
  it('texto legível sobre a cor', () => { expect(corSobre('#FFFF00')).toBe('#0A0A0A'); expect(corSobre('#111827')).toBe('#FFFFFF'); expect(corSobre('#15803D')).toBe('#FFFFFF'); });
});
