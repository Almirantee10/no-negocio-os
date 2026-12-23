import { describe, expect, it } from 'vitest';
import { validarAprovacao } from '../../src/lib/aprovacao';
describe('aprovação do orçamento (informativa)', () => {
  it('não exige nome, assinatura nem descrição', () => {
    expect(validarAprovacao({ forma: 'presencial', nome: '', obs: '', temAssinatura: false })).toBeNull();
    expect(validarAprovacao({ forma: 'whatsapp', nome: ' ', obs: '', temAssinatura: false })).toBeNull();
    expect(validarAprovacao({ forma: 'telefone', nome: 'Ana', obs: '', temAssinatura: false })).toBeNull();
  });
});
