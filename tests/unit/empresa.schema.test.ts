import { describe, it, expect } from 'vitest';
import { cpfValido, cnpjValido, empresaSchema } from '../../src/lib/schemas/empresa';
import { categoriasPorSegmento, SEGMENTOS } from '../../src/lib/segmentos';

describe('CPF/CNPJ', () => {
  it('aceita CPF válido, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
  });
  it('rejeita CPF com dígito errado e sequência repetida', () => {
    expect(cpfValido('529.982.247-24')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
  });
  it('aceita CNPJ válido e rejeita inválido', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true);
    expect(cnpjValido('11.222.333/0001-80')).toBe(false);
  });
});

describe('empresaSchema', () => {
  const base = { nome: 'Frio Bom', responsavel: 'Carlos', segmento: 'ar-condicionado' };
  it('autônomo sem documento é aceito', () => {
    expect(empresaSchema.safeParse(base).success).toBe(true);
  });
  it('documento preenchido inválido é rejeitado', () => {
    const r = empresaSchema.safeParse({ ...base, doc: '123' });
    expect(r.success).toBe(false);
  });
  it('documento CPF válido define doc_tipo cpf', () => {
    const r = empresaSchema.safeParse({ ...base, doc: '529.982.247-25' });
    expect(r.success && r.data.doc_tipo).toBe('cpf');
    expect(r.success && r.data.doc).toBe('52998224725');
  });
  it('nome e responsável são obrigatórios', () => {
    expect(empresaSchema.safeParse({ ...base, nome: '  ' }).success).toBe(false);
    expect(empresaSchema.safeParse({ ...base, responsavel: '' }).success).toBe(false);
  });
  it('WhatsApp é normalizado para só dígitos', () => {
    const r = empresaSchema.safeParse({ ...base, whatsapp: '(11) 99999-0000' });
    expect(r.success && r.data.whatsapp).toBe('11999990000');
  });
});

describe('segmentos', () => {
  it('cada segmento sugere ao menos 3 categorias', () => {
    for (const s of SEGMENTOS) expect(categoriasPorSegmento(s.id).length).toBeGreaterThanOrEqual(3);
  });
  it('segmento desconhecido usa sugestões gerais', () => {
    expect(categoriasPorSegmento('xyz').length).toBeGreaterThanOrEqual(3);
  });
});
