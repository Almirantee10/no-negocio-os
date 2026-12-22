import { describe, expect, it } from 'vitest';
import { topicosDisponiveis, pendenciasFinalizacao, kmPendente } from '../../src/lib/topicos';
const ids = (c: any) => topicosDisponiveis(c).map((t) => t.id);
describe('tópicos da O.S.', () => {
  it('agro hora corrida tem horas e km; valor fechado não', () => {
    expect(ids({ tipoNegocio: 'agro', modalidade: 'hora_corrida' })).toEqual(expect.arrayContaining(['km', 'horas']));
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('horas');
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('km');
  });
  it('valor fechado com registro existente mantém o tópico', () => {
    expect(ids({ tipoNegocio: 'urbano', modalidade: 'valor_fechado', temHoras: true })).toContain('horas');
  });
  it('interna nunca tem horas/km e tem testes e mão de obra', () => {
    const i = ids({ tipoNegocio: 'interna', modalidade: 'hora_corrida', temHoras: true, temKm: true });
    expect(i).not.toContain('horas'); expect(i).not.toContain('km'); expect(i).toContain('qualidade');
    expect(topicosDisponiveis({ tipoNegocio: 'interna' })[0].rotulo).toBe('Recebimento');
  });
  const base = { usaHoras: true, usaKm: true, modoHoras: 'automatico', iniciado: true, encerrado: false, deslocamentos: [{ km_ini: 10, km_fim: null }], diagnostico: '', servico: 'x', fotosObrigatorias: false, fotosAntes: 0, fotosDepois: 0, assinCliente: false, assinTecnico: true };
  it('pendências apontam o tópico', () => {
    const p = pendenciasFinalizacao(base);
    expect(p.map((x) => x.topico)).toEqual(['horas', 'km', 'diagnostico', 'assinaturas']);
  });
  it('sem uso de horas/km não cobra', () => {
    expect(pendenciasFinalizacao({ ...base, usaHoras: false, usaKm: false, diagnostico: 'a', assinCliente: true }).length).toBe(0);
  });
  it('kmPendente', () => { expect(kmPendente([{ km_ini: 1, km_fim: null }])).toBe(true); expect(kmPendente([{ km_ini: 1, km_fim: 2 }])).toBe(false); });
});

import { horasEfetivasSeg } from '../../src/lib/fluxo';
describe('horas com vários apontamentos', () => {
  const base = { modo_horas: 'automatico' as const, iniciado_em: '2026-01-01T10:00:00Z', encerrado_em: '2026-01-01T11:00:00Z', pausado_em: null, pausa_total_seg: 600 };
  it('soma apontamentos anteriores', () => {
    expect(horasEfetivasSeg({ ...base, horas_anteriores_seg: 7200 }, Date.parse('2026-01-02T00:00:00Z'))).toBe(7200 + 3000);
    expect(horasEfetivasSeg({ ...base }, 0)).toBe(3000);
  });
});

import { aplicarCobrancaAuto, ehMaoObra, rotuloMaoObraTec, segTempoTec } from '../../src/lib/fluxo';
import { resumoFinanceiro } from '../../src/lib/resumoFinanceiro';
describe('equipe de técnicos e resumo de hora corrida', () => {
  const novo = (i: any) => i;
  it('cria uma linha de mão de obra por técnico e reconhece todas como automáticas', () => {
    const r = aplicarCobrancaAuto([] as any[], { horasSeg: 3600, valorHora: 100, cobrarHora: true, km: 0, valorKm: null, cobrarKm: false, equipe: [{ nome: 'Ana', seg: 1800, valorHora: 80 }, { nome: 'Bia', seg: 7200, valorHora: null }] }, novo);
    expect(r.map((i: any) => [i.descricao, i.qtd, i.valor_unit])).toEqual([['Mão de obra (horas trabalhadas)', 1, 100], [rotuloMaoObraTec('Ana'), 0.5, 80], [rotuloMaoObraTec('Bia'), 2, 100]]);
    expect(r.every((i: any) => ehMaoObra(i.descricao))).toBe(true);
    // reaplicar substitui, não duplica
    expect(aplicarCobrancaAuto(r, { horasSeg: 3600, valorHora: 100, cobrarHora: true, km: 0, valorKm: null, cobrarKm: false, equipe: [] }, novo)).toHaveLength(1);
  });
  it('resumo soma as horas da equipe e mostra horas/KM com o valor unitário mesmo sem registros', () => {
    const itens: any[] = [{ tipo: 'servico', descricao: rotuloMaoObraTec('Ana'), qtd: 1, valor_unit: 80 }, { tipo: 'servico', descricao: 'Mão de obra (horas trabalhadas)', qtd: 2, valor_unit: 100 }];
    const r = resumoFinanceiro(itens, 0, { modalidade: 'hora_corrida', tipoNegocio: 'urbano' });
    expect(r.linhas.find((l) => l.id === 'horas')?.valor).toBe(280); expect(r.total).toBe(280);
    const v = resumoFinanceiro([], 0, { modalidade: 'hora_corrida', tipoNegocio: 'urbano', valorHora: 120, valorKm: 2.5 });
    expect(v.linhas.find((l) => l.id === 'horas')?.detalhe).toBe('0 h × R$ 120,00'); expect(v.linhas.find((l) => l.id === 'km')?.detalhe).toBe('0 km × R$ 2,50'); expect(v.total).toBe(0);
  });
  it('tempo do técnico adicional vem dos horários gravados menos as pausas', () => {
    const t = { iniciado_em: '2026-01-01T10:00:00Z', pausado_em: null, pausa_total_seg: 600, encerrado_em: null };
    expect(segTempoTec(t, new Date('2026-01-01T11:00:00Z').getTime())).toBe(3000);
    expect(segTempoTec({ ...t, encerrado_em: '2026-01-01T11:00:00Z', trabalhado_seg: 3000 }, 0)).toBe(3000);
  });
});
