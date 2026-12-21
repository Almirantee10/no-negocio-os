import { describe, it, expect } from 'vitest';
import { clienteSchema, equipamentoSchema, whatsappLink } from '../../src/lib/schemas/cliente';

describe('clienteSchema', () => {
  it('exige nome', () => { expect(clienteSchema.safeParse({ nome: ' ' }).success).toBe(false); });
  it('normaliza whatsapp e contatos extras para dígitos', () => {
    const r = clienteSchema.safeParse({ nome: 'João', whatsapp: '(11) 99999-0000', contatos: [{ rotulo: ' Esposa ', numero: '11 3333-4444' }, { rotulo: '', numero: '' }] });
    expect(r.success && r.data.whatsapp).toBe('11999990000');
    expect(r.success && r.data.contatos).toEqual([{ rotulo: 'Esposa', numero: '1133334444' }]);
  });
  it('contato extra preenchido pela metade é rejeitado', () => {
    expect(clienteSchema.safeParse({ nome: 'J', contatos: [{ rotulo: 'Sócio', numero: '' }] }).success).toBe(false);
    expect(clienteSchema.safeParse({ nome: 'J', contatos: [{ rotulo: 'Sócio', numero: '123' }] }).success).toBe(false);
  });
  it('rejeita whatsapp com tamanho impossível', () => {
    expect(clienteSchema.safeParse({ nome: 'João', whatsapp: '123' }).success).toBe(false);
  });
  it('documento opcional, mas se vier precisa ser CPF/CNPJ válido', () => {
    expect(clienteSchema.safeParse({ nome: 'J', doc: '' }).success).toBe(true);
    expect(clienteSchema.safeParse({ nome: 'J', doc: '123' }).success).toBe(false);
    const r = clienteSchema.safeParse({ nome: 'J', doc: '529.982.247-25' });
    expect(r.success && r.data.doc).toBe('52998224725');
  });
  it('vazios viram null para o banco (evita conflito de unicidade em "")', () => {
    const r = clienteSchema.safeParse({ nome: 'J', doc: '', whatsapp: '' });
    expect(r.success && r.data.doc).toBeNull();
    expect(r.success && r.data.whatsapp).toBeNull();
  });
});

describe('equipamentoSchema', () => {
  it('exige nome e aceita ano plausível', () => {
    expect(equipamentoSchema.safeParse({ nome: '' }).success).toBe(false);
    expect(equipamentoSchema.safeParse({ nome: 'Split', ano_fabricacao: '1800' }).success).toBe(false);
    expect(equipamentoSchema.safeParse({ nome: 'Split', ano_fabricacao: '2022' }).success).toBe(true);
  });
});

describe('whatsappLink', () => {
  it('adiciona 55 quando ausente', () => { expect(whatsappLink('11999990000')).toBe('https://wa.me/5511999990000'); });
  it('não duplica 55', () => { expect(whatsappLink('5511999990000')).toBe('https://wa.me/5511999990000'); });
  it('inclui mensagem codificada', () => { expect(whatsappLink('11999990000', 'Olá, João!')).toBe('https://wa.me/5511999990000?text=Ol%C3%A1%2C%20Jo%C3%A3o!'); });
});
