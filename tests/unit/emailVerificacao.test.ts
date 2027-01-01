import { describe, expect, it } from 'vitest';
import { dataPrazo, precisaAviso, prazoVencido } from '../../src/lib/emailVerificacao';
const base = { exigido: true, verificado: false, prazo_em: '2027-01-30T12:00:00Z', email: 'a@b.com' };
describe('aviso de confirmação de e-mail', () => {
  it('só avisa quem criou a conta pelo cadastro e ainda não confirmou', () => {
    expect(precisaAviso(base)).toBe(true); expect(precisaAviso({ ...base, verificado: true })).toBe(false); expect(precisaAviso({ ...base, exigido: false })).toBe(false); expect(precisaAviso(null)).toBe(false);
  });
  it('prazo de 30 dias e data no formato brasileiro', () => {
    expect(prazoVencido(base, Date.parse('2027-01-29T00:00:00Z'))).toBe(false); expect(prazoVencido(base, Date.parse('2027-01-31T00:00:00Z'))).toBe(true); expect(dataPrazo(base.prazo_em)).toBe('30/01/2027');
  });
});
