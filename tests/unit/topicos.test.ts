import { describe, expect, it } from 'vitest';
import { topicosDisponiveis, pendenciasFinalizacao, kmPendente } from '../../src/lib/topicos';
const ids = (c: any) => topicosDisponiveis(c).map((t) => t.id);
describe('tópicos da O.S.', () => {
  it('agro hora corrida tem horas e km; valor fechado não', () => {
    expect(ids({ tipoNegocio: 'agro', modalidade: 'hora_corrida' })).toEqual(expect.arrayContaining(['km_ini', 'km_fim', 'horas']));
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('horas');
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('km');
  });
  it('valor fechado com registro existente mantém o tópico', () => {
    expect(ids({ tipoNegocio: 'urbano', modalidade: 'valor_fechado', temHoras: true })).toContain('horas');
  });
  it('interna: Pagamento vem antes do Resumo financeiro e das Assinaturas; outros segmentos mantêm a ordem anterior', () => {
    const i = ids({ tipoNegocio: 'interna' }); expect(i.slice(-4)).toEqual(['pagamento', 'financeiro', 'pronta', 'assinaturas']);
    expect(ids({ tipoNegocio: 'urbano' }).slice(-3)).toEqual(['financeiro', 'pagamento', 'assinaturas']);
  });
  it('interna nunca tem horas/km e tem testes e mão de obra', () => {
    const i = ids({ tipoNegocio: 'interna', modalidade: 'hora_corrida', temHoras: true, temKm: true });
    expect(i).not.toContain('horas'); expect(i).not.toContain('km'); expect(i).toContain('qualidade');
    expect(topicosDisponiveis({ tipoNegocio: 'interna' })[0].rotulo).toBe('Cadastro'); expect(topicosDisponiveis({ tipoNegocio: 'interna' })[1].rotulo).toBe('Recebimento');
  });
  const base = { usaHoras: true, usaKm: true, modoHoras: 'automatico', iniciado: true, encerrado: false, deslocamentos: [{ km_ini: 10, km_fim: null }], diagnostico: '', servico: 'x', fotosObrigatorias: false, fotosAntes: 0, fotosDepois: 0, assinCliente: false, assinTecnico: true };
  it('pendências apontam o tópico', () => {
    const p = pendenciasFinalizacao(base);
    expect(p.map((x) => x.topico)).toEqual(['horas', 'km_fim', 'diagnostico', 'assinaturas']);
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
    const r = aplicarCobrancaAuto([] as any[], { horas: [{ seg: 3600, valor: null }], valorHora: 100, cobrarHora: true, kms: [], valorKm: null, cobrarKm: false, equipe: [{ nome: 'Ana', seg: 1800, valorHora: 80 }, { nome: 'Bia', seg: 7200, valorHora: null }] }, novo);
    expect(r.map((i: any) => [i.descricao, i.qtd, i.valor_unit])).toEqual([['Mão de obra (horas trabalhadas)', 1, 100], [rotuloMaoObraTec('Ana'), 0.5, 80], [rotuloMaoObraTec('Bia'), 2, 100]]);
    expect(r.every((i: any) => ehMaoObra(i.descricao))).toBe(true);
    // reaplicar substitui, não duplica
    expect(aplicarCobrancaAuto(r, { horas: [{ seg: 3600, valor: null }], valorHora: 100, cobrarHora: true, kms: [], valorKm: null, cobrarKm: false, equipe: [] }, novo)).toHaveLength(1);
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

import { segDeHoraMinuto, numeroBR, valorMaoObra, valorKmRegistro, horasDecimais } from '../../src/lib/fluxo';
describe('cálculos dos apontamentos', () => {
  it('3 h 30 min são 3,5 h e custam R$ 630,00 a R$ 180/h (nunca 3,30)', () => {
    const seg = segDeHoraMinuto('3', '30')!; expect(seg).toBe(12600); expect(horasDecimais(seg)).toBe(3.5); expect(valorMaoObra(seg, 180)).toBe(630);
  });
  it('rejeita minutos acima de 59, vazio e decimais', () => { expect(segDeHoraMinuto('1', '60')).toBeNull(); expect(segDeHoraMinuto('', '')).toBeNull(); expect(segDeHoraMinuto('1,5', '0')).toBeNull(); expect(segDeHoraMinuto('0', '1')).toBe(60); });
  it('1 h 20 min × R$ 100 = R$ 133,33 (sem erro de arredondamento das horas)', () => { expect(valorMaoObra(4800, 100)).toBe(133.33); });
  it('KM: valor = km × unitário em 2 casas', () => { expect(valorKmRegistro(40, 2.5)).toBe(100); expect(valorKmRegistro(33.3, 2.5)).toBe(83.25); });
  it('aceita números brasileiros', () => { expect(numeroBR('2,5')).toBe(2.5); expect(numeroBR('1.234,56')).toBe(1234.56); expect(numeroBR('45.250')).toBe(45250); expect(numeroBR('abc')).toBeNull(); expect(numeroBR('')).toBeNull(); });
  it('cobrança automática agrupa por valor: apontamento negociado a outro valor não altera os demais', () => {
    const r = aplicarCobrancaAuto([] as any[], { horas: [{ seg: 7200, valor: 180 }, { seg: 3600, valor: 200 }, { seg: 1800, valor: null }], valorHora: 180, cobrarHora: true, kms: [{ km: 10, valor: 2.5 }, { km: 20, valor: 3 }], valorKm: 2.5, cobrarKm: true }, (i: any) => i);
    const soma = r.reduce((a: number, i: any) => a + Math.round(i.qtd * i.valor_unit * 100), 0) / 100;
    expect(soma).toBe(2.5 * 180 + 200 + 25 + 60); // 2,5 h a 180 + 1 h a 200 + 10 km a 2,5 + 20 km a 3
    expect(r.filter((i: any) => i.tipo === 'servico')).toHaveLength(2);
  });
});

import { distribuicao } from '../../src/lib/resumoFinanceiro';
describe('distribuição do resumo', () => {
  it('percentuais somam 100 e ignoram zerados', () => {
    const f = distribuicao([{ id: 'horas', rotulo: '', valor: 900 }, { id: 'km', rotulo: '', valor: 300 }, { id: 'pecas', rotulo: '', valor: 450 }, { id: 'servicos', rotulo: '', valor: 0 }] as any);
    expect(f.map((x) => x.id)).toEqual(['horas', 'km', 'pecas']); expect(f.reduce((a, x) => a + x.pct, 0)).toBe(100); expect(f[0].pct).toBe(55);
  });
  it('vazio sem valores', () => { expect(distribuicao([{ id: 'horas', rotulo: '', valor: 0 }] as any)).toEqual([]); });
});

import { ajusteFinal } from '../../src/lib/money';
import { resumoFinanceiro as rf } from '../../src/lib/resumoFinanceiro';
describe('valor final negociado', () => {
  const itens = [
    { tipo: 'servico', descricao: 'Mão de obra (horas trabalhadas)', qtd: 5, valor_unit: 180, custo_unit: 0 },
    { tipo: 'deslocamento', descricao: 'Deslocamento (km percorridos)', qtd: 120, valor_unit: 2.5, custo_unit: 0 },
    { tipo: 'peca', descricao: 'Filtro', qtd: 1, valor_unit: 450, custo_unit: 0 },
  ] as any;
  it('valor menor vira desconto, sem mexer nos itens', () => {
    const a = ajusteFinal(itens, 0, 1500);
    expect(a).toMatchObject({ subtotal: 1650, desconto: 150, acrescimo: 0, total: 1500, negociado: 1500 });
  });
  it('valor maior vira acréscimo', () => {
    expect(ajusteFinal(itens, 0, 1700)).toMatchObject({ desconto: 0, acrescimo: 50, total: 1700 });
  });
  it('sem negociado usa o desconto manual e restaurar volta ao calculado', () => {
    expect(ajusteFinal(itens, 100, null)).toMatchObject({ desconto: 100, acrescimo: 0, total: 1550, negociado: null });
    expect(ajusteFinal(itens, 0, null).total).toBe(1650);
  });
  it('resumo inclui o acréscimo no total', () => {
    const a = ajusteFinal(itens, 0, 1700);
    const r = rf(itens, a.desconto, { tipoNegocio: 'agro', modalidade: 'hora_corrida', acrescimo: a.acrescimo });
    expect(r.total).toBe(1700); expect(r.acrescimo).toBe(50);
  });
  it('Hora e KM esconde Serviços (sem serviço lançado); Valor fechado esconde Mão de obra e KM', () => {
    const hk = topicosDisponiveis({ tipoNegocio: 'agro', modalidade: 'hora_corrida' }).map((t) => t.id);
    expect(hk).toEqual(['cadastro', 'geral', 'km_ini', 'horas', 'pecas', 'diagnostico', 'km_fim', 'fotos', 'despesas', 'financeiro', 'pagamento', 'assinaturas']);
    const vf = topicosDisponiveis({ tipoNegocio: 'agro', modalidade: 'valor_fechado' }).map((t) => t.id);
    expect(vf).toEqual(['cadastro', 'geral', 'servicos', 'pecas', 'diagnostico', 'fotos', 'despesas', 'financeiro', 'pagamento', 'assinaturas']);
    expect(topicosDisponiveis({ tipoNegocio: 'agro', modalidade: 'hora_corrida', temServicos: true }).map((t) => t.id)).toContain('servicos');
  });
});

import { calcularDeslocamento, deslocamentoDeTrabalho } from '../../src/lib/kmEtapas';
describe('etapas KM inicial e final', () => {
  it('CA-15/16: 25.000 → 25.150 = 150 km e R$ 375,00 a R$ 2,50/km', () => {
    expect(calcularDeslocamento(25000, '25.150', 2.5)).toEqual({ erro: null, km: 150, valor: 375 });
    expect(calcularDeslocamento(25000, '25150', 2.5).valor).toBe(375);
  });
  it('CA-17: KM final menor que o inicial é recusado com mensagem', () => {
    const r = calcularDeslocamento(25000, '24900', 2.5); expect(r.km).toBeNull(); expect(r.erro).toMatch(/não pode ser menor/);
  });
  it('CA-23: mudar a tarifa recalcula', () => { expect(calcularDeslocamento(100, '110', 3).valor).toBe(30); expect(calcularDeslocamento(100, '110', 4).valor).toBe(40); });
  it('sem KM final digitado não calcula nem acusa erro', () => { expect(calcularDeslocamento(100, '', 3)).toEqual({ erro: null, km: null, valor: null }); });
  it('escolhe o deslocamento em aberto, senão o último com KM inicial', () => {
    expect(deslocamentoDeTrabalho([{ km_ini: 1, km_fim: 2 }, { km_ini: 5, km_fim: null }] as any)).toMatchObject({ km_ini: 5 });
    expect(deslocamentoDeTrabalho([{ km_ini: 1, km_fim: 2 }, { km_ini: null, km_fim: null }] as any)).toMatchObject({ km_ini: 1 });
    expect(deslocamentoDeTrabalho([])).toBeNull();
  });
  it('assistência interna: pagamento, resumo, pronta para retirada e assinaturas no final', () => {
    const ids = topicosDisponiveis({ tipoNegocio: 'interna' }).map((x) => x.id);
    expect(ids.slice(-4)).toEqual(['pagamento', 'financeiro', 'pronta', 'assinaturas']);
    expect(topicosDisponiveis({ tipoNegocio: 'agro' }).map((x) => x.id)).not.toContain('pronta');
  });
  it('finalizar a interna exige marcar como pronta para retirada', () => {
    const base: any = { tipoNegocio: 'interna', usaHoras: false, usaKm: false, iniciado: false, encerrado: false, deslocamentos: [], diagnostico: 'x', servico: 'y', fotosObrigatorias: false, fotosAntes: 0, fotosDepois: 0, assinCliente: true, assinTecnico: true };
    expect(pendenciasFinalizacao({ ...base, exigeProntoRetirada: true, prontoRetirada: false }).map((p) => p.topico)).toEqual(['pronta']);
    expect(pendenciasFinalizacao({ ...base, exigeProntoRetirada: true, prontoRetirada: true })).toEqual([]);
  });
  it('CA-09/10/11/21/22: ordem das etapas e modalidades', () => {
    const ids = (c: any) => topicosDisponiveis(c).map((x) => x.id);
    expect(ids({ tipoNegocio: 'agro', modalidade: 'hora_corrida' })).toEqual(['cadastro', 'geral', 'km_ini', 'horas', 'pecas', 'diagnostico', 'km_fim', 'fotos', 'despesas', 'financeiro', 'pagamento', 'assinaturas']);
    expect(ids({ tipoNegocio: 'agro', modalidade: 'hora_corrida', modoKm: 'total' })).toEqual(expect.arrayContaining(['km']));
    expect(ids({ tipoNegocio: 'agro', modalidade: 'hora_corrida', modoKm: 'total' })).not.toContain('km_ini');
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('km_fim');
  });
});

describe('aba Cadastro', () => {
  it('é sempre a primeira etapa, em todos os segmentos e modalidades', () => {
    for (const c of [{ tipoNegocio: 'agro', modalidade: 'hora_corrida' }, { tipoNegocio: 'agro', modalidade: 'valor_fechado' }, { tipoNegocio: 'urbano', modalidade: 'hora_corrida' }, { tipoNegocio: 'urbano', modalidade: 'valor_fechado' }, { tipoNegocio: 'interna' }]) {
      const l = topicosDisponiveis(c as any); expect(l[0].id).toBe('cadastro'); expect(l[0].rotulo).toBe('Cadastro'); expect(l.filter((t) => t.id === 'cadastro')).toHaveLength(1); expect(l[1].id).toBe('geral');
    }
  });
});
