import { describe, it, expect } from 'vitest';
import { crc16, pixPayload } from '../../src/lib/pix';
describe('pix', () => {
  it('crc16 ccitt-false', () => { expect(crc16('123456789')).toBe('29B1'); });
  it('payload estatico valido', () => {
    const p = pixPayload({ chave: 'fulano@exemplo.com', valor: 150.5, nome: 'Frio Bom Ltda', cidade: 'Jaragua do Sul' });
    expect(p.startsWith('000201')).toBe(true);
    expect(p).toContain('br.gov.bcb.pix');
    expect(p).toContain('540650.50'.replace('50.50', '150.50').replace('5406', '5406'));
    expect(p).toContain('5802BR');
    expect(p.slice(-8, -4)).toBe('6304');
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)));
  });
  it('sem valor omite campo 54 e normaliza acentos', () => {
    const p = pixPayload({ chave: '11999998888', nome: 'João Ação', cidade: 'São Paulo' });
    expect(p).not.toContain('54');
    expect(p).toContain('JOAO ACAO'); expect(p).toContain('SAO PAULO');
  });
  it('rejeita chave vazia', () => { expect(() => pixPayload({ chave: ' ', nome: 'A', cidade: 'B' })).toThrow(); });
});
