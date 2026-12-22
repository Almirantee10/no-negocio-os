import { describe, expect, it } from 'vitest';
import { alternar, empresaUsaHoraCorrida, tiposDaEmpresa, usaHorasKm, validaTipos, rotuloTipo } from '../../src/lib/tiposNegocio';
describe('tipos de negócio', () => {
  it('interna não usa horas/km', () => { expect(usaHorasKm('interna')).toBe(false); expect(usaHorasKm('agro')).toBe(true); expect(usaHorasKm('urbano')).toBe(true); });
  it('valida seleção', () => { expect(validaTipos([])).not.toBeNull(); expect(validaTipos(['x'])).not.toBeNull(); expect(validaTipos(['agro', 'interna'])).toBeNull(); });
  it('alterna', () => { expect(alternar([], 'agro')).toEqual(['agro']); expect(alternar(['agro', 'interna'], 'agro')).toEqual(['interna']); });
  it('padrão urbano', () => { expect(tiposDaEmpresa(null)).toEqual(['urbano']); expect(tiposDaEmpresa({ tipos_negocio: ['interna'] })).toEqual(['interna']); });
  it('hora corrida', () => { expect(empresaUsaHoraCorrida(['interna'])).toBe(false); expect(empresaUsaHoraCorrida(['interna', 'urbano'])).toBe(true); });
  it('rótulo', () => { expect(rotuloTipo('interna')).toBe('Assistência técnica interna'); });
});
