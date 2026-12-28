import { describe, it, expect } from 'vitest';
import { categoriaTravada } from '../../src/lib/categoriaTravada';
describe('categoria principal travada', () => {
  it('só trava O.S. criadas a partir da data de corte', () => {
    expect(categoriaTravada('2026-12-20T10:00:00Z')).toBe(false);
    expect(categoriaTravada('2026-12-28T15:00:00Z')).toBe(true);
    expect(categoriaTravada('2027-01-05T10:00:00Z')).toBe(true);
    expect(categoriaTravada(null)).toBe(false);
  });
});
