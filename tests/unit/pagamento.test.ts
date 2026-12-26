import { describe, expect, it } from 'vitest';
import { nParcelas, statusFinanceiro, validarPagamento, valorParcelas } from '../../src/lib/pagamento';
const base = { forma: 'pix', condicao: 'a_vista', venc: '', parcelas: '1', obs: '' };
describe('condições de pagamento', () => {
  it('à vista e a definir não exigem vencimento nem parcelas', () => { expect(validarPagamento(base)).toBeNull(); expect(validarPagamento({ ...base, condicao: 'a_definir', forma: 'a_definir' })).toBeNull(); });
  it('a prazo exige vencimento válido', () => { expect(validarPagamento({ ...base, condicao: 'a_prazo' })).toMatch(/vencimento/); expect(validarPagamento({ ...base, condicao: 'a_prazo', venc: '2027-01-10' })).toBeNull(); });
  it('parcelado exige 2 a 24 parcelas', () => {
    const p = { ...base, condicao: 'parcelado', venc: '2027-01-10' };
    expect(validarPagamento({ ...p, parcelas: '1' })).toMatch(/2 a 24/); expect(validarPagamento({ ...p, parcelas: '25' })).toMatch(/2 a 24/); expect(validarPagamento({ ...p, parcelas: '3' })).toBeNull();
    expect(nParcelas({ ...p, parcelas: '3' })).toBe(3); expect(nParcelas(base)).toBe(1);
  });
  it('divide em parcelas sem perder centavos', () => { const v = valorParcelas(100, 3); expect(v).toEqual({ valor: 33.33, primeira: 33.34 }); expect(valorParcelas(12517.08, 2).valor).toBe(6258.54); });
  it('status do cartão financeiro', () => {
    const ab = [{ vencimento: '2027-01-10', valor: 100, pago: 0 }];
    expect(statusFinanceiro(100, 100, [], '2027-01-01')).toBe('recebido');
    expect(statusFinanceiro(100, 0, ab, '2027-01-01')).toBe('a_receber');
    expect(statusFinanceiro(100, 0, ab, '2027-02-01')).toBe('vencido');
    expect(statusFinanceiro(100, 40, [{ vencimento: '2027-01-10', valor: 100, pago: 40 }], '2027-01-01')).toBe('parcial');
  });
});
