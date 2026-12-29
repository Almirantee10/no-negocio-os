import { describe, expect, it } from 'vitest';
import { modoAgro } from '../../src/lib/categoriasSeg';
describe('modoAgro', () => {
  it('só quando a empresa atende apenas o agro', () => {
    expect(modoAgro({ tipos_negocio: ['agro'] })).toBe(true);
    expect(modoAgro({ tipos_negocio: ['agro', 'urbano'] })).toBe(false);
    expect(modoAgro({ tipos_negocio: ['agro', 'interna'] })).toBe(false);
    expect(modoAgro({ tipos_negocio: ['urbano'] })).toBe(false);
  });
});
