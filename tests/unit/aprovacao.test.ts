import { describe, expect, it } from 'vitest';
import { validarAprovacao } from '../../src/lib/aprovacao';
describe('aprovação do orçamento', () => {
  it('exige nome', () => expect(validarAprovacao({ forma: 'whatsapp', nome: ' ', obs: 'ok ok', temAssinatura: false })).toMatch(/quem/));
  it('presencial exige assinatura', () => { expect(validarAprovacao({ forma: 'presencial', nome: 'Ana', obs: '', temAssinatura: false })).toMatch(/assinatura/); expect(validarAprovacao({ forma: 'presencial', nome: 'Ana', obs: '', temAssinatura: true })).toBeNull(); });
  it('whatsapp/telefone exigem descrição', () => { expect(validarAprovacao({ forma: 'telefone', nome: 'Ana', obs: '', temAssinatura: false })).toMatch(/Descreva/); expect(validarAprovacao({ forma: 'telefone', nome: 'Ana', obs: 'ligou hoje', temAssinatura: false })).toBeNull(); });
});
