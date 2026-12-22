import { describe, expect, it } from 'vitest';
import { mensagemDocumento, nomeArquivoPdf } from '../../src/lib/pdfTexto';

describe('mensagem de envio do documento', () => {
  it('O.S. com cliente, número e empresa', () => {
    expect(mensagemDocumento('os', 'Maria Silva', 123, 'Frio Bom')).toBe('Olá, Maria Silva!\n\nSegue em anexo a ordem de serviço nº 123, referente ao atendimento realizado.\n\nAgradecemos pela confiança!\nFrio Bom');
  });
  it('orçamento e recibo usam o artigo correto', () => {
    expect(mensagemDocumento('orcamento', 'João', 7, 'X')).toContain('o orçamento nº 7');
    expect(mensagemDocumento('recibo', 'João', null, 'X')).toContain('o recibo,');
  });
  it('sem nome do cliente não deixa lixo', () => { expect(mensagemDocumento('os', '', 1, 'X').startsWith('Olá!')).toBe(true); });
  it('nome de arquivo seguro', () => { expect(nomeArquivoPdf('os 12/ç.pdf')).toBe('os_12_.pdf'); expect(nomeArquivoPdf('recibo-ab')).toBe('recibo-ab.pdf'); });
});
