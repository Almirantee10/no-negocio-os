import { describe, expect, it } from 'vitest';
import { paraCsv, resumoRentabilidade } from '../../src/lib/csv';
describe('csv', () => {
  it('usa ; vírgula decimal e BOM', () => { const c = paraCsv(['a', 'b'], [['x', 1.5]]); expect(c.startsWith('\uFEFF')).toBe(true); expect(c).toContain('a;b\r\nx;1,5\r\n'); });
  it('escapa aspas e quebras', () => { expect(paraCsv(['a'], [['diz "oi";\nfim']])).toContain('"diz ""oi"";\nfim"'); });
  it('neutraliza fórmulas', () => { expect(paraCsv(['a'], [['=1+1'], ['-x']])).toContain("'=1+1"); });
  it('vazios e números negativos', () => { expect(paraCsv(['a', 'b'], [[null, -2]])).toContain(';-2'); });
});
describe('resumo de rentabilidade', () => {
  it('soma e calcula margem ponderada', () => { const r = resumoRentabilidade([{ receita: 200, custo_itens: 50, custo_mao_obra: 20, comissao: 10, margem: 120 }, { receita: 100, custo_itens: 0, custo_mao_obra: 0, comissao: 0, margem: 100 }]); expect(r).toEqual({ os: 2, receita: 300, custo: 80, margem: 220, margem_pct: 73.3 }); });
  it('sem receita não divide por zero', () => { expect(resumoRentabilidade([]).margem_pct).toBeNull(); });
});
