import { describe, expect, it } from 'vitest';
import { itensDoModelo, mensagemRecebimento, MODELOS_PADRAO, normalizaModelo, resumoItens, validaRecebimento } from '../../src/lib/recebimento';
describe('recebimento', () => {
  it('modelo vira itens não testados', () => { const i = itensDoModelo(MODELOS_PADRAO.Celular); expect(i.length).toBeGreaterThan(5); expect(i.every((x) => x.estado === 'nao_testado')).toBe(true); });
  it('normaliza modelo editado', () => { expect(normalizaModelo(' Tela \n\ntela\nBateria ')).toEqual(['Tela', 'Bateria']); });
  it('resume estados', () => { expect(resumoItens([{ item: 'a', estado: 'boa' }, { item: 'b', estado: 'avaria', obs: 'x' }, { item: 'c', estado: 'boa' }])).toEqual({ boa: 2, avaria: 1, nao_testado: 0, nao_se_aplica: 0 }); });
  it('valida: avaria exige descrição, tipo e itens', () => {
    expect(validaRecebimento({ tipo_equipamento: '', itens: [], bloqueio_tela: false })).toMatch(/tipo/);
    expect(validaRecebimento({ tipo_equipamento: 'Celular', itens: [], bloqueio_tela: false })).toMatch(/vazio/);
    expect(validaRecebimento({ tipo_equipamento: 'Celular', itens: [{ item: 'Tela', estado: 'avaria' }], bloqueio_tela: false })).toMatch(/Tela/);
    expect(validaRecebimento({ tipo_equipamento: 'Celular', itens: [{ item: 'Tela', estado: 'avaria', obs: 'trincada' }], bloqueio_tela: false })).toBeNull();
  });
  it('mensagem sem senha e deixa claro que não é aprovação', () => {
    const m = mensagemRecebimento({ cliente: 'Ana', empresa: 'Loja X', protocolo: 'REC-2026-00001', equipamento: 'Celular Moto', avarias: ['Tela: trincada'], acessorios: 'carregador' });
    expect(m).toContain('REC-2026-00001'); expect(m).toContain('Tela: trincada'); expect(m).toContain('não é aprovação'); expect(m.toLowerCase()).not.toContain('senha');
  });
});
