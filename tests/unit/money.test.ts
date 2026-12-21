import { describe, it, expect } from 'vitest';
import { aplicarDesconto, dividirParcelas, formatBRL, parseBRL, totalItens, type Item } from '../../src/lib/money';

describe('dividirParcelas', () => {
  it('R$100,00 em 3 => 33,34 + 33,33 + 33,33', () => { expect(dividirParcelas(100, 3)).toEqual([33.34, 33.33, 33.33]); });
  it('soma sempre fecha o total', () => {
    for (const [t, n] of [[0.1, 3], [999.99, 7], [1, 12], [250.5, 4]] as const) {
      const s = dividirParcelas(t, n).reduce((a, b) => Math.round((a + b) * 100) / 100, 0);
      expect(s).toBe(t);
    }
  });
  it('n inválido lança erro', () => { expect(() => dividirParcelas(100, 0)).toThrow(); });
});

describe('aplicarDesconto', () => {
  it('desconto maior que subtotal nunca deixa total negativo', () => { expect(aplicarDesconto(50, 80)).toBe(0); });
  it('desconto normal', () => { expect(aplicarDesconto(100, 15.5)).toBe(84.5); });
  it('desconto negativo é ignorado', () => { expect(aplicarDesconto(100, -5)).toBe(100); });
});

describe('totalItens', () => {
  const itens: Item[] = [
    { tipo: 'servico', descricao: 'Limpeza', qtd: 2, valor_unit: 150, custo_unit: 0 },
    { tipo: 'peca', descricao: 'Capacitor', qtd: 1, valor_unit: 40, custo_unit: 25 },
    { tipo: 'deslocamento', descricao: 'Km', qtd: 1, valor_unit: 20, custo_unit: 0 },
  ];
  it('subtotal, total com desconto, custo e margem', () => {
    expect(totalItens(itens, 10)).toEqual({ subtotal: 360, total: 350, custo: 25, margem: 325 });
  });
  it('evita erro de ponto flutuante', () => {
    expect(totalItens([{ tipo: 'peca', descricao: 'x', qtd: 3, valor_unit: 0.1, custo_unit: 0 }], 0).total).toBe(0.3);
  });
});

describe('formatBRL/parseBRL', () => {
  it('formata', () => { expect(formatBRL(1234.5)).toBe('R$ 1.234,50'); });
  it('interpreta vírgula e milhar', () => { expect(parseBRL('1.234,50')).toBe(1234.5); expect(parseBRL('12,5')).toBe(12.5); expect(parseBRL('abc')).toBe(0); });
});
