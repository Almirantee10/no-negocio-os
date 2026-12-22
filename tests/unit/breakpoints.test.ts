import { describe, expect, it } from 'vitest';
import { colunasDe, ehDesktop, faixaDe, larguraMaxima } from '../../src/lib/breakpoints';
describe('breakpoints', () => {
  it('faixas', () => { expect(faixaDe(390)).toBe('mobile'); expect(faixaDe(767)).toBe('mobile'); expect(faixaDe(768)).toBe('tablet'); expect(faixaDe(1023)).toBe('tablet'); expect(faixaDe(1024)).toBe('desktop'); expect(faixaDe(1439)).toBe('desktop'); expect(faixaDe(1440)).toBe('wide'); expect(faixaDe(2560)).toBe('wide'); });
  it('desktop', () => { expect(ehDesktop(1023)).toBe(false); expect(ehDesktop(1024)).toBe(true); });
  it('largura e colunas', () => { expect(larguraMaxima('mobile')).toBe(720); expect(colunasDe('desktop')).toBe(3); });
});
