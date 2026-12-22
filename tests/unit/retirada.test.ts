import { describe, expect, it } from 'vitest';
import { mensagemPronto, validarRetirada } from '../../src/lib/retirada';
describe('retirada', () => {
  it('mensagem com primeiro nome e empresa', () => expect(mensagemPronto({ cliente: 'Maria da Silva', empresa: 'Cel Fix', numero: 7 })).toBe('Olá, Maria! Seu aparelho (O.S. #7) está pronto para retirada na Cel Fix.'));
  it('inclui saldo só quando há valor', () => { expect(mensagemPronto({ cliente: 'Ana', numero: 1, saldo: 80, valorFmt: 'R$ 80,00' })).toContain('R$ 80,00'); expect(mensagemPronto({ cliente: 'Ana', numero: 1, saldo: 0, valorFmt: 'R$ 0,00' })).not.toContain('Valor'); });
  it('valida nome e conferência', () => { expect(validarRetirada({ nome: ' ', conferido: true })).toMatch(/quem/); expect(validarRetirada({ nome: 'João', conferido: false })).toMatch(/conferiu/); expect(validarRetirada({ nome: 'João', conferido: true })).toBeNull(); });
});
