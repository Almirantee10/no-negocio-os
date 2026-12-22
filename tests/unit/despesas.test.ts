import { describe, expect, it } from 'vitest';
import { gerarDespesas, somarMeses } from '../../src/lib/despesas';
describe('despesas parceladas e recorrentes', () => {
  it('soma meses limitando ao fim do mês', () => { expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28'); expect(somarMeses('2026-11-15', 3)).toBe('2027-02-15'); expect(somarMeses('2024-01-31', 1)).toBe('2024-02-29'); });
  it('única', () => { expect(gerarDespesas('Peça', 100, '2026-12-22', 'unica', 5)).toEqual([{ descricao: 'Peça', valor: 100, vencimento: '2026-12-22' }]); });
  it('parcelada fecha o total em centavos', () => { const p = gerarDespesas('Compressor', 100, '2026-12-22', 'parcelada', 3); expect(p.map((x) => x.valor)).toEqual([33.34, 33.33, 33.33]); expect(Math.round(p.reduce((a, x) => a + x.valor, 0) * 100)).toBe(10000); expect(p[2].vencimento).toBe('2027-02-22'); expect(p[1].descricao).toBe('Compressor (2/3)'); });
  it('mensal repete o valor', () => { const p = gerarDespesas('Aluguel', 500, '2026-12-05', 'mensal', 12); expect(p).toHaveLength(12); expect(p.every((x) => x.valor === 500)).toBe(true); expect(p[11].vencimento).toBe('2027-11-05'); });
  it('limita a quantidade', () => { expect(gerarDespesas('x', 10, '2026-01-01', 'mensal', 500)).toHaveLength(60); expect(gerarDespesas('x', 10, '2026-01-01', 'parcelada', 500)).toHaveLength(48); });
});
