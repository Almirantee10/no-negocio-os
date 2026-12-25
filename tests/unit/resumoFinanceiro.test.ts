import { describe, expect, it } from 'vitest';
import { resumoFinanceiro } from '../../src/lib/resumoFinanceiro';
import { ROTULO_DESLOC, ROTULO_MAO_OBRA } from '../../src/lib/fluxo';
const it_ = (tipo: any, descricao: string, qtd: number, valor_unit: number) => ({ tipo, descricao, qtd, valor_unit, custo_unit: 0 });
const itens = [it_('servico', 'Troca de válvula', 1, 150), it_('peca', 'Válvula', 1, 450), it_('servico', ROTULO_MAO_OBRA, 5, 180), it_('deslocamento', ROTULO_DESLOC, 120, 2.5), it_('despesa', 'Pedágio', 1, 30)];
const soma = (r: ReturnType<typeof resumoFinanceiro>) => Math.round(r.linhas.reduce((a, l) => a + l.valor, 0) * 100) / 100;
describe('resumo financeiro', () => {
  it('hora corrida mostra horas, km, despesas e fecha a conta', () => {
    const r = resumoFinanceiro(itens, 100, { tipoNegocio: 'urbano', modalidade: 'hora_corrida' });
    expect(r.linhas.map((l) => l.id)).toEqual(['servicos', 'pecas', 'horas', 'km', 'despesas']);
    expect(r.linhas.find((l) => l.id === 'horas')).toMatchObject({ valor: 900, detalhe: '05:00:00 × R$ 180,00/h' }); expect(r.linhas.find((l) => l.id === 'km')).toMatchObject({ valor: 300, detalhe: '120 km × R$ 2,50' });
    expect(r.subtotal).toBe(1830); expect(r.total).toBe(1730); expect(soma(r)).toBe(r.subtotal);
  });
  it('valor fechado não mostra horas/km mas não perde valor (soma em serviços)', () => {
    const r = resumoFinanceiro(itens, 0, { tipoNegocio: 'agro', modalidade: 'valor_fechado' });
    expect(r.linhas.map((l) => l.id)).toEqual(['servicos', 'pecas', 'despesas']); expect(r.linhas[0].valor).toBe(150 + 900 + 300); expect(soma(r)).toBe(r.subtotal); expect(r.total).toBe(1830);
  });
  it('assistência: mão de obra, peças, desconto e total; sem horas/km/deslocamento', () => {
    const r = resumoFinanceiro([it_('servico', 'Troca de tela', 1, 200), it_('peca', 'Tela', 1, 300), it_('despesa', 'Frete', 1, 20)], 50, { tipoNegocio: 'interna', modalidade: 'hora_corrida' });
    expect(r.linhas.map((l) => l.id)).toEqual(['maoObra', 'pecas']); expect(r.linhas[0].rotulo).toBe('Total da mão de obra'); expect(r.subtotal).toBe(520); expect(r.total).toBe(470);
  });
  it('desconto nunca passa do subtotal nem fica negativo; centavos sem erro de ponto flutuante', () => {
    expect(resumoFinanceiro([it_('servico', 'a', 3, 0.1)], 999, { modalidade: 'valor_fechado' }).total).toBe(0);
    const r = resumoFinanceiro([it_('servico', 'a', 3, 0.1)], -5, { modalidade: 'valor_fechado' }); expect(r.subtotal).toBe(0.3); expect(r.desconto).toBe(0); expect(r.total).toBe(0.3);
  });
  it('mão de obra não é contada duas vezes', () => { const r = resumoFinanceiro([it_('servico', ROTULO_MAO_OBRA, 2, 100)], 0, { tipoNegocio: 'urbano', modalidade: 'hora_corrida' }); expect(r.subtotal).toBe(200); expect(r.linhas.filter((l) => l.id === 'horas')).toHaveLength(1); expect(r.linhas.find((l) => l.id === 'servicos')!.valor).toBe(0); });
});

import { aplicarCobrancaAuto as _apl, horasPrecisas, cobrarAutoEfetivo } from '../../src/lib/fluxo';
describe('mão de obra do cronômetro no resumo (O.S. 25)', () => {
  it('00:02:03 × R$ 500/h = R$ 17,08 e total 12.517,08 com peça de 12.500', () => {
    const base = [{ tipo: 'peca', descricao: 'Pistão', qtd: 1, valor_unit: 12500, custo_unit: 0 }];
    const itens = _apl(base as any, { horas: [{ seg: 123, valor: null }], valorHora: 500, cobrarHora: true, kms: [], valorKm: null, cobrarKm: false }, (i) => ({ ...i, custo_unit: 0 }) as any);
    const r = resumoFinanceiro(itens as any, 0, { tipoNegocio: 'agro', modalidade: 'hora_corrida', valorHora: 500 });
    expect(r.linhas.find((l) => l.id === 'horas')).toMatchObject({ valor: 17.08, detalhe: '00:02:03 × R$ 500,00/h' });
    expect(r.total).toBe(12517.08);
  });
  it('horas com 8 casas e cobrança padrão', () => {
    expect(horasPrecisas(123)).toBe(0.03416667);
    expect(cobrarAutoEfetivo({})).toEqual({ hora: true, km: true });
    expect(cobrarAutoEfetivo({ orcamento_id: 'x' }).hora).toBe(false);
    expect(cobrarAutoEfetivo({ cobrar_hora: false }).hora).toBe(false);
  });
});
