import { describe, expect, it } from 'vitest';
import { RECURSOS, colunaVisivel, recursosDaEmpresa, recursosDaOs, rotuloColuna } from '../../src/lib/recursos';
describe('recursos por segmento', () => {
  it('assistência não usa horas/km/fazenda e usa recebimento e diagnóstico', () => { const r = RECURSOS.interna; expect([r.horas, r.km, r.deslocamento, r.fazenda, r.horimetro, r.horaCorrida]).toEqual([false, false, false, false, false, false]); expect([r.recebimento, r.etiqueta, r.retirada, r.diagnostico]).toEqual([true, true, true, true]); });
  it('agro tem fazenda e horímetro; urbano não; nenhum dos dois tem recebimento', () => { expect(RECURSOS.agro.fazenda && RECURSOS.agro.horimetro).toBe(true); expect(RECURSOS.urbano.fazenda).toBe(false); expect(RECURSOS.agro.recebimento || RECURSOS.urbano.recebimento || RECURSOS.urbano.retirada).toBe(false); });
  it('empresa mista soma recursos; O.S. usa o tipo dela', () => { const m = recursosDaEmpresa(['urbano', 'interna']); expect(m.horas && m.recebimento).toBe(true); expect(m.fazenda).toBe(false); expect(recursosDaOs('interna').horas).toBe(false); expect(recursosDaOs('xx').horas).toBe(true); });
  it('kanban: vocabulário da oficina só para assistência pura', () => { expect(rotuloColuna('abertas', 'Abertas', ['interna'])).toBe('Equipamento recebido'); expect(rotuloColuna('abertas', 'Abertas', ['interna', 'urbano'])).toBe('Abertas'); expect(colunaVisivel('pausadas', ['interna'])).toBe(false); expect(colunaVisivel('pausadas', ['agro'])).toBe(true); });
});
import { indicadoresAssistencia } from '../../src/lib/recursos';
describe('indicadores da assistência', () => {
  it('conta só O.S. internas por situação', () => {
    const os = [{ status: 'aberta', tipo_negocio: 'interna', previsto_em: null }, { status: 'aguardando_aprovacao', tipo_negocio: 'interna', previsto_em: '2020-01-01' }, { status: 'em_atendimento', tipo_negocio: 'interna', previsto_em: null }, { status: 'aguardando_finalizacao', tipo_negocio: 'interna', previsto_em: null }, { status: 'concluida', tipo_negocio: 'interna', previsto_em: null, finalizado_em: '2026-02-10' }, { status: 'aberta', tipo_negocio: 'urbano', previsto_em: null }];
    expect(indicadoresAssistencia(os, '2026-02-01')).toEqual({ recebidos: 1, aguardando_aprovacao: 1, aguardando_pecas: 0, em_reparo: 1, prontos: 1, entregues: 1, atrasados: 1 });
  });
});
