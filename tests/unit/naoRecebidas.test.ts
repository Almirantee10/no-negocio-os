import { describe, expect, it } from 'vitest';
import { classificarNaoRecebida as c, contarSub, infoDeContas, noSub } from '../../src/lib/naoRecebidas';
const hoje = '2027-02-01';
const info = infoDeContas([
  { os_id: 'a', valor_total: 100, parcelas: [{ valor: 100, pago: 0, vencimento: '2027-03-01' }] },
  { os_id: 'b', valor_total: 100, parcelas: [{ valor: 100, pago: 40, vencimento: '2027-03-01' }] },
  { os_id: 'v', valor_total: 100, parcelas: [{ valor: 50, pago: 0, vencimento: '2027-01-10' }, { valor: 50, pago: 0, vencimento: '2027-04-10' }] },
  { os_id: 'z', valor_total: 100, parcelas: [{ valor: 100, pago: 100, vencimento: '2027-01-10' }] },
]);
describe('Não recebidas', () => {
  it('finalizada sem recebimento = não recebida; parcial = azul; vencida = vermelho', () => {
    expect(c({ id: 'a', status: 'concluida' }, info, hoje)).toMatchObject({ grupo: 'final', st: 'nao', saldo: 100, recebido: 0 });
    expect(c({ id: 'b', status: 'concluida' }, info, hoje)).toMatchObject({ st: 'parcial', saldo: 60, recebido: 40 });
    expect(c({ id: 'v', status: 'concluida' }, info, hoje)).toMatchObject({ st: 'vencido', venc: '2027-01-10' });
  });
  it('totalmente recebida, cancelada e finalizada sem cobrança não aparecem', () => {
    expect(c({ id: 'z', status: 'concluida' }, info, hoje)).toBeNull(); expect(c({ id: 'a', status: 'cancelada' }, info, hoje)).toBeNull(); expect(c({ id: 'sem', status: 'concluida' }, info, hoje)).toBeNull();
  });
  it('aberta: saldo = total, nunca vencida; sem valor mostra "Valor a definir"', () => {
    expect(c({ id: 'x', status: 'em_atendimento', total: 250, venc_pagamento: '2020-01-01' }, info, hoje)).toMatchObject({ grupo: 'aberta', st: 'nao', saldo: 250 });
    expect(c({ id: 'y', status: 'aberta', total: 0 }, info, hoje)).toMatchObject({ grupo: 'aberta', st: 'definir', saldo: 0 });
  });
  it('subfiltros e contadores', () => {
    const l = [c({ id: 'a', status: 'concluida' }, info, hoje), c({ id: 'x', status: 'aberta', total: 10 }, info, hoje), c({ id: 'z', status: 'concluida' }, info, hoje)];
    expect(contarSub(l)).toEqual({ todas: 2, abertas: 1, finalizadas: 1 }); expect(noSub(l[0]!, 'abertas')).toBe(false); expect(noSub(l[1]!, 'abertas')).toBe(true); expect(noSub(l[0]!, 'todas')).toBe(true);
  });
});
