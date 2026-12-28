import { describe, expect, it } from 'vitest';
import { validarAprovacao } from '../../src/lib/aprovacao';
describe('aprovação do orçamento (informativa)', () => {
  it('não exige nome, assinatura nem descrição', () => {
    expect(validarAprovacao({ forma: 'presencial', nome: '', obs: '', temAssinatura: false })).toBeNull();
    expect(validarAprovacao({ forma: 'whatsapp', nome: ' ', obs: '', temAssinatura: false })).toBeNull();
    expect(validarAprovacao({ forma: 'telefone', nome: 'Ana', obs: '', temAssinatura: false })).toBeNull();
  });
});

import { mensagemLinkAssinatura, validarAnexo, ROTULO_ASSINATURA } from '../../src/lib/aprovacao';
describe('assinatura do orçamento por link', () => {
  it('mensagem do WhatsApp traz cliente, número, valor, link e empresa', () => {
    const m = mensagemLinkAssinatura({ cliente: 'Maria', numero: 12, total: 'R$ 350,00', link: 'https://x.com/p/abc', empresa: 'Oficina Z' });
    expect(m).toContain('Olá, Maria!'); expect(m).toContain('Seu orçamento nº 12 está disponível para conferência e aprovação.'); expect(m).toContain('Valor total: R$ 350,00'); expect(m).toContain('https://x.com/p/abc'); expect(m.trim().endsWith('Oficina Z')).toBe(true);
  });
  it('anexo: só PDF/imagem até 10 MB', () => {
    expect(validarAnexo('application/pdf', 1000)).toBeNull(); expect(validarAnexo('image/jpeg', 11 * 1024 * 1024)).toMatch(/10 MB/); expect(validarAnexo('text/html', 10)).toMatch(/PDF/);
  });
  it('situações de assinatura separadas da situação comercial', () => { expect(Object.keys(ROTULO_ASSINATURA).length).toBe(6); });
});
