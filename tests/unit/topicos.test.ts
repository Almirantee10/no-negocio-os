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
