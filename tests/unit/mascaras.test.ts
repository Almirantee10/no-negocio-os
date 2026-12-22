import { describe, expect, it } from 'vitest';
import { mascaraCep, mascaraCpfCnpj, mascaraTelefone } from '../../src/lib/mascaras';
describe('máscaras', () => {
  it('CPF', () => { expect(mascaraCpfCnpj('12345678901')).toBe('123.456.789-01'); expect(mascaraCpfCnpj('1234')).toBe('123.4'); });
  it('CNPJ', () => { expect(mascaraCpfCnpj('12345678000195')).toBe('12.345.678/0001-95'); });
  it('limita tamanho e ignora letras', () => { expect(mascaraCpfCnpj('abc123456789012345678')).toBe('12.345.678/9012-34'); });
  it('telefone fixo e celular', () => { expect(mascaraTelefone('4733334444')).toBe('(47) 3333-4444'); expect(mascaraTelefone('47999998888')).toBe('(47) 99999-8888'); expect(mascaraTelefone('4')).toBe('(4'); expect(mascaraTelefone('')).toBe(''); });
  it('remove 55 de números completos', () => { expect(mascaraTelefone('5547999998888')).toBe('(47) 99999-8888'); });
  it('CEP', () => { expect(mascaraCep('89251000')).toBe('89251-000'); expect(mascaraCep('892')).toBe('892'); });
});
