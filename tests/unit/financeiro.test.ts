import { describe, expect, it } from 'vitest';
import { intervalo, variacao } from '../../src/lib/periodos';

describe('períodos e comparativo', () => {
  const h = new Date(2026, 4, 20); // 20/05/2026 (quarta)
  it('este mês', () => expect(intervalo('mes', h)).toEqual({ ini: '2026-05-01', fim: '2026-05-20' }));
  it('mês anterior', () => expect(intervalo('mes_ant', h)).toEqual({ ini: '2026-04-01', fim: '2026-04-30' }));
  it('ontem e hoje', () => { expect(intervalo('ontem', h).ini).toBe('2026-05-19'); expect(intervalo('hoje', h).fim).toBe('2026-05-20'); });
  it('esta semana começa no domingo', () => expect(intervalo('semana', h).ini).toBe('2026-05-17'));
  it('últimos 30 dias = 30 dias corridos', () => expect(intervalo('30d', h).ini).toBe('2026-04-21'));
  it('ano anterior', () => expect(intervalo('ano_ant', h)).toEqual({ ini: '2025-01-01', fim: '2025-12-31' }));
  it('variação % (sem base anterior não inventa número)', () => { expect(variacao(150, 100)).toBe(50); expect(variacao(50, 100)).toBe(-50); expect(variacao(10, 0)).toBeNull(); });
});
