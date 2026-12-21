import { describe, it, expect } from 'vitest';
import { intervaloVisao, paraIso, mensagemConflito, somaDias } from '../../src/lib/agenda';
describe('agenda', () => {
  it('intervalos', () => {
    expect(intervaloVisao('dia', '2026-12-21')).toEqual({ ini: '2026-12-21', fim: '2026-12-22' });
    expect(intervaloVisao('semana', '2026-12-21')).toEqual({ ini: '2026-12-20', fim: '2026-12-27' });
    expect(intervaloVisao('mes', '2026-12-21')).toEqual({ ini: '2026-12-01', fim: '2027-01-01' });
    expect(somaDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('paraIso valida', () => {
    expect(paraIso('2026-12-21', '09:30')).toBe('2026-12-21T12:30:00.000Z');
    expect(paraIso('21/12/2026', '09:30')).toBeNull();
    expect(paraIso('2026-12-21', '25:00')).toBeNull();
  });
  it('conflito legivel', () => {
    expect(mensagemConflito('conflicting key value violates exclusion constraint "agendamentos_tecnico_id_periodo_excl"')).toMatch(/já tem/);
    expect(mensagemConflito('outro erro')).toBeNull();
  });
});
